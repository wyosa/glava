import { S3Client } from 'bun'
import { existsSync, linkSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, utimesSync } from 'node:fs'
import { join } from 'node:path'
import { env } from './env'
import { newId } from './id'

export interface S3Settings {
   endpoint: string
   region: string
   bucket: string
   accessKeyId: string
   secretAccessKey: string
}

type Kind = 'books' | 'images'
type Key = `${Kind}/${string}`

export const bookKey = (name: string): Key => `books/${name}`
export const imageKey = (name: string): Key => `images/${name}`

export const WEEK = 7 * 24 * 60 * 60 * 1000
const TRY_AGAIN_AFTER = 10 * 60 * 1000
// Whoever has just found a file on the disk opens it within this.
const OPEN_WITHIN = 100

function rangeOf(header: string | undefined): { from: string; to: string } | undefined {
   const [, from = '', to = ''] = header?.match(/^bytes=(\d*)-(\d*)$/) ?? []
   return from + to === '' ? undefined : { from, to }
}

// partOf answers with a file of the disk or with the part of it that is asked for, as S3 does.
function partOf(file: Bun.BunFile, header: string | undefined): Response {
   const range = rangeOf(header)
   if (range === undefined) {
      return new Response(file.stream(), { headers: { 'content-length': String(file.size) } })
   }
   const { from, to } = range
   // «bytes=-500» asks for the last 500 bytes.
   const start = from === '' ? Math.max(0, file.size - Number(to)) : Number(from)
   const end = from === '' || to === '' ? file.size - 1 : Math.min(Number(to), file.size - 1)
   if (start > end) {
      return new Response(null, { status: 416, headers: { 'content-range': `bytes */${file.size}` } })
   }
   return new Response(file.slice(start, end + 1).stream(), {
      status: 206,
      headers: { 'content-length': String(end - start + 1), 'content-range': `bytes ${start}-${end}/${file.size}` },
   })
}

// The recordings, the texts and the pictures. Every new file lands on the disk. With S3 it moves on from there in the
// background, and until then it is read from the disk. So nothing is lost while S3 is away, and a site that gets it later
// moves by itself.
export function openStorage(root: string, settings?: S3Settings) {
   const pathOf = (key: string) => join(root, key)
   for (const name of ['books', 'images', 'uploads']) {
      mkdirSync(pathOf(name), { recursive: true })
   }
   // The client reads a whole file into the memory to send it, so the files go by signed addresses.
   const bucket = settings && new S3Client(settings)

   // temporary is a place for a file that is not ready yet, or that is needed only for a while.
   const temporary = (name = newId()) => pathOf(`uploads/${name}`)

   // The files that are in S3 already and still lie on the disk for a moment.
   const moved = new Set<string>()
   const isOnDisk = (key: string) => !moved.has(key) && existsSync(pathOf(key))

   async function open(key: Key, range?: string): Promise<Response> {
      if (isOnDisk(key)) {
         return partOf(Bun.file(pathOf(key)), range)
      }
      if (bucket === undefined) {
         return new Response(null, { status: 404 })
      }
      const headers = range === undefined || rangeOf(range) === undefined ? undefined : { range }
      const { status, body, headers: given } = await fetch(bucket.presign(key), { headers })
      if (status === 200 || status === 206) {
         return new Response(body, { status, headers: pick(given, ['content-length', 'content-range']) })
      }
      await body?.cancel()
      if (status === 404 || status === 416) {
         return new Response(null, { status, headers: pick(given, ['content-range']) })
      }
      throw new Error(`S3 answered ${status} for ${key}`)
   }

   // head reads the first bytes, or nothing when there is no such file.
   async function head(key: Key, length: number): Promise<Uint8Array | undefined> {
      const answer = await open(key, `bytes=0-${length - 1}`)
      return answer.ok ? answer.bytes() : undefined
   }

   // hold gives a file of the disk a second name, under which it stays when the first one moves to S3.
   function hold(key: Key, name: string): boolean {
      try {
         linkSync(pathOf(key), name)
      } catch {
         return false
      }
      // The sweep goes by the time of a file, and this one may be old.
      utimesSync(name, new Date(), new Date())
      return true
   }

   // withFile serves the programs that read only from the disk. A file that is gone is just not there, as on a disk; S3 that
   // does not answer throws, and the work has to be done another time.
   async function withFile<T>(key: Key, work: (path: string) => Promise<T>): Promise<T> {
      if (bucket === undefined) {
         return work(pathOf(key))
      }
      const copy = temporary()
      try {
         const answer = hold(key, copy) ? undefined : await open(key)
         if (answer?.ok === true) {
            await Bun.write(copy, answer)
         }
         return await work(copy)
      } finally {
         rmSync(copy, { force: true })
      }
   }

   // place takes a finished file in: a half-written one could be read or move away.
   function place(path: string, key: Key): void {
      renameSync(path, pathOf(key))
      moveOut()
   }

   function remove(key: Key): void {
      rmSync(pathOf(key), { force: true })
      bucket?.delete(key).catch(console.error)
   }

   async function moveFile(key: string): Promise<void> {
      if (bucket === undefined || !existsSync(pathOf(key))) {
         return
      }
      const file = Bun.file(pathOf(key))
      const { size } = file
      const { ok, status } = await fetch(bucket.presign(key, { method: 'PUT' }), { method: 'PUT', body: file })
      if (!ok || (await bucket.file(key).stat()).size !== size) {
         throw new Error(`${key} did not get to S3, the answer was ${status}`)
      }
      moved.add(key)
      await Bun.sleep(OPEN_WITHIN)
      const isDeleted = !existsSync(pathOf(key))
      rmSync(pathOf(key), { force: true })
      moved.delete(key)
      if (isDeleted) {
         // Somebody has done it while the file was on its way.
         await bucket.delete(key)
      }
   }

   async function moveAll(): Promise<void> {
      const failures: unknown[] = []
      for (const kind of ['books', 'images']) {
         for (const name of readdirSync(pathOf(kind))) {
            await moveFile(`${kind}/${name}`).catch((error: unknown) => failures.push(error))
         }
      }
      if (failures.length > 0) {
         throw new Error(`Files left on the disk for now: ${failures.length}`, { cause: failures[0] })
      }
   }

   // moveOut goes through the disk once more after every call, one file at a time.
   let last: Promise<void> = Promise.resolve()
   let isAsked = false
   let again: Timer | undefined
   function moveOut(): void {
      if (bucket === undefined || isAsked) {
         return
      }
      isAsked = true
      last = last
         .then(async () => {
            isAsked = false
            await moveAll()
         })
         .catch((error: unknown) => {
            console.error(error)
            clearTimeout(again)
            again = setTimeout(moveOut, TRY_AGAIN_AFTER).unref()
         })
   }

   function sweepFolder(folder: string, isNeeded: (name: string) => boolean): void {
      for (const name of readdirSync(pathOf(folder))) {
         const path = pathOf(`${folder}/${name}`)
         if (!isNeeded(name) && Date.now() - statSync(path).mtimeMs > WEEK) {
            rmSync(path, { force: true })
         }
      }
   }

   // sweep deletes what nobody needs and what is older than a week: something new may wait in a form that is still open.
   async function sweep(kind: Kind, isNeeded: (name: string) => boolean): Promise<void> {
      sweepFolder(kind, isNeeded)
      let from: string | undefined
      do {
         const part = await bucket?.list({ prefix: `${kind}/`, continuationToken: from })
         for (const { key, lastModified = '' } of part?.contents ?? []) {
            if (!isNeeded(key.slice(kind.length + 1)) && Date.now() - Date.parse(lastModified) > WEEK) {
               await bucket?.delete(key)
            }
         }
         from = part?.isTruncated === true ? part.nextContinuationToken : undefined
      } while (from !== undefined)
   }

   return {
      uploads: pathOf('uploads'),
      temporary,
      open,
      head,
      withFile,
      place,
      remove,
      moveOut,
      // For the tests: the files are where they have to be.
      settled: async () => last,
      sweep,
      sweepUploads: () => {
         sweepFolder('uploads', () => false)
      },
   }
}

function pick(headers: Headers, names: string[]): Record<string, string> {
   return Object.fromEntries(names.flatMap((name) => (headers.has(name) ? [[name, headers.get(name) ?? '']] : [])))
}

export const storage = openStorage(env.dataDir, env.s3)
