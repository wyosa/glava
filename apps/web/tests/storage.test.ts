import { afterAll, beforeEach, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readdirSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { bookKey, imageKey, openStorage, WEEK } from '../server/core/storage'

// A small S3 with one bucket. What the client signs is checked by the real one, see tools/ci/smoke.sh.
const objects = new Map<string, { bytes: Uint8Array<ArrayBuffer>; at: number }>()
const nothing = (_key: string) => false
const s3 = { refuses: nothing, slow: 0 }

const listOf = (prefix: string, after: string) => {
   // Two in a part, so that a long list comes in several.
   const keys = [...objects.keys()].filter((key) => key.startsWith(prefix) && key > after).sort()
   const contents = keys
      .slice(0, 2)
      .map(
         (key) =>
            `<Contents><Key>${key}</Key><LastModified>${new Date(objects.get(key)!.at).toISOString()}</LastModified></Contents>`,
      )
   const next = keys.length > 2 ? `<IsTruncated>true</IsTruncated><NextContinuationToken>${keys[1]}</NextContinuationToken>` : ''
   return new Response(`<ListBucketResult>${contents.join('')}${next}</ListBucketResult>`)
}

const server = Bun.serve({
   port: 0,
   fetch: async (request) => {
      const { pathname, searchParams } = new URL(request.url)
      const key = pathname.replace(/^\/glava\/?/, '')
      if (s3.refuses(key)) {
         return new Response(null, { status: 503 })
      }
      if (request.method === 'PUT') {
         const bytes = await request.bytes()
         await Bun.sleep(s3.slow)
         objects.set(key, { bytes, at: Date.now() })
         return new Response()
      }
      if (request.method === 'DELETE') {
         objects.delete(key)
         return new Response(null, { status: 204 })
      }
      if (searchParams.has('list-type')) {
         return listOf(searchParams.get('prefix') ?? '', searchParams.get('continuation-token') ?? '')
      }
      const bytes = objects.get(key)?.bytes
      if (bytes === undefined) {
         return new Response(null, { status: 404 })
      }
      const [, from, to] = request.headers.get('range')?.match(/^bytes=(\d+)-(\d+)$/) ?? []
      if (from === undefined) {
         return new Response(bytes, { headers: { 'content-length': String(bytes.length) } })
      }
      const part = bytes.slice(Number(from), Number(to) + 1)
      const headers = { 'content-range': `bytes ${from}-${Number(from) + part.length - 1}/${bytes.length}` }
      return new Response(part, { status: 206, headers })
   },
})
const settings = {
   endpoint: `http://localhost:${server.port}`,
   region: 'garage',
   bucket: 'glava',
   accessKeyId: 'key',
   secretAccessKey: 'secret',
}

let root = ''
beforeEach(() => {
   root = mkdtempSync(join(process.env.DATA_DIR ?? '', 'storage-'))
   objects.clear()
   Object.assign(s3, { refuses: nothing, slow: 0 })
})
afterAll(async () => server.stop(true))

const text = async (answer: Response) => [answer.status, await answer.text()]
const onDisk = (folder: string) => readdirSync(join(root, folder)).sort()
function put(storage: ReturnType<typeof openStorage>, name: string, body = name): void {
   const path = storage.temporary()
   writeFileSync(path, body)
   storage.place(path, bookKey(name))
}

test('a new file moves to S3 and is read from both places in the same way', async () => {
   const storage = openStorage(root, settings)
   s3.slow = 50
   put(storage, 'war.mp3', 'war and peace')
   const read = async () => [
      await text(await storage.open(bookKey('war.mp3'))),
      await text(await storage.open(bookKey('war.mp3'), 'bytes=4-6')),
      (await storage.open(bookKey('war.mp3'), 'bytes=4-6')).headers.get('content-range'),
      await storage.withFile(bookKey('war.mp3'), async (path) => Bun.file(path).text()),
      new TextDecoder().decode(await storage.head(bookKey('war.mp3'), 3)),
   ]
   expect(onDisk('books')).toEqual(['war.mp3'])
   const before = await read()
   await storage.settled()

   expect([onDisk('books'), [...objects.keys()]]).toEqual([[], ['books/war.mp3']])
   expect(before).toEqual([[200, 'war and peace'], [206, 'and'], 'bytes 4-6/13', 'war and peace', 'war'])
   expect(await read()).toEqual(before)
   // The copy a program has read from is gone.
   expect(onDisk('uploads')).toEqual([])
   expect((await storage.open(bookKey('nobody.mp3'))).status).toBe(404)
   expect(await storage.withFile(bookKey('nobody.mp3'), async (path) => Promise.resolve(existsSync(path)))).toBe(false)
})

test('while S3 is away nothing is lost, and what lay on the disk before it moves too', async () => {
   put(openStorage(root), 'old.epub')
   expect(onDisk('books')).toEqual(['old.epub'])

   s3.refuses = () => true
   const storage = openStorage(root, settings)
   put(storage, 'new.epub')
   await storage.settled()
   expect(onDisk('books')).toEqual(['new.epub', 'old.epub'])
   expect(await text(await storage.open(bookKey('new.epub')))).toEqual([200, 'new.epub'])
   // It is not the same as a file that is gone.
   expect(await storage.open(bookKey('moved.epub')).catch(({ message }: Error) => message)).toContain('S3 answered 503')

   s3.refuses = nothing
   storage.moveOut()
   await storage.settled()
   expect([onDisk('books'), [...objects.keys()].sort()]).toEqual([[], ['books/new.epub', 'books/old.epub']])
})

test('a program keeps the file it reads when that moves meanwhile', async () => {
   const storage = openStorage(root, settings)
   put(storage, 'long.mp3')
   const read = await storage.withFile(bookKey('long.mp3'), async (path) => {
      await storage.settled()
      return [onDisk('books'), await Bun.file(path).text()]
   })
   expect(read).toEqual([[], 'long.mp3'])
   expect(onDisk('uploads')).toEqual([])
})

test('a file S3 does not take holds up nobody', async () => {
   put(openStorage(root), 'a.mp3')
   put(openStorage(root), 'b.mp3')
   s3.refuses = (key) => key === 'books/a.mp3'
   const storage = openStorage(root, settings)
   storage.moveOut()
   await storage.settled()
   expect([onDisk('books'), [...objects.keys()]]).toEqual([['a.mp3'], ['books/b.mp3']])
})

test('a file deleted on its way does not stay in S3', async () => {
   const storage = openStorage(root, settings)
   s3.slow = 100
   put(storage, 'regret.mp3')
   await Bun.sleep(30)
   storage.remove(bookKey('regret.mp3'))
   await storage.settled()
   expect([onDisk('books'), objects.size]).toEqual([[], 0])

   s3.slow = 0
   put(storage, 'later.mp3')
   await storage.settled()
   storage.remove(bookKey('later.mp3'))
   await Bun.sleep(50)
   expect(objects.size).toBe(0)
})

test('old pictures nobody needs are swept away on the disk and in S3', async () => {
   const storage = openStorage(root, settings)
   const bytes = new Uint8Array(1)
   const old = Date.now() - WEEK - 60_000
   for (const name of ['a', 'b', 'c', 'needed']) {
      objects.set(imageKey(`${name}.jpg`), { bytes, at: old })
   }
   objects.set(imageKey('new.jpg'), { bytes, at: Date.now() })
   objects.set(bookKey('old.mp3'), { bytes, at: old })
   writeFileSync(join(root, 'images', 'waits.jpg'), '')
   utimesSync(join(root, 'images', 'waits.jpg'), old / 1000, old / 1000)

   await storage.sweep('images', (name) => name === 'needed.jpg')
   expect(onDisk('images')).toEqual([])
   expect([...objects.keys()].sort()).toEqual(['books/old.mp3', 'images/needed.jpg', 'images/new.jpg'])
})
