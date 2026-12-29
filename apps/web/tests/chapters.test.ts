import type { Job } from '../server/features/chapters/store'
import type { Reason } from '../shared/refusals'
import { beforeAll, beforeEach, expect, test } from 'bun:test'
import { db } from '../server/core/db'
import { refusal, writeReason } from '../server/core/errors'
import { files } from '../server/core/schema'
import { findChapters } from '../server/features/chapters/find'
import { findLastJob, insertPhrase, requeueInterrupted, takeJob, updateJob } from '../server/features/chapters/store'
import { register, send } from './client'
import { playModel } from './model'

interface Editor {
   chapters: { fileId: string; startMs: number; title: string }[]
   isDraft: boolean
   job?: { status: string; error: Reason | null }
}

// Two parts of a recording, a question to the model for each.
const PHRASES = 10_000
const FILE = 'recording'
let editor: { cookie: string }
let reader: { cookie: string }
let bookId = ''
// What the model was shown, call by call; an answer is a failure when there is none for the call.
let asked: string[] = []
let failsAt = -1

// The model that names every phrase about a chapter, and one phrase it was never shown.
function answer(material: string): unknown {
   asked.push(material)
   if (asked.length - 1 === failsAt) {
      return new Response('overloaded', { status: 529 })
   }
   const chapters = [...material.matchAll(/^\[(\d+),.*?\] (Глава \d+)/gm)].map(([, id, title]) => ({ id: Number(id), title }))
   return { chapters: [...chapters, { id: 999_999, title: 'Выдумка' }] }
}
playModel(answer)

const readEditor = async (): Promise<Editor> =>
   (await (await send('GET', `/editor/books/${bookId}/chapters`, { cookie: editor.cookie })).json()) as Editor
const readPublished = async (): Promise<{ title: string }[]> => {
   const book = await (await send('GET', `/books/${bookId}`, { cookie: reader.cookie })).json()
   return (book as { chapters: { title: string }[] }).chapters
}
const job = (): Job => {
   const last = findLastJob(bookId)
   if (last === undefined) {
      throw new Error('There is no job')
   }
   return last
}

beforeAll(async () => {
   editor = await register('chapter editor', 'editor')
   reader = await register('chapter reader', 'user')
   const card = { title: 'Аудио', description: '', cover: null, age: null, year: null, language: null, series: null }
   const made = await send('POST', '/books', { cookie: editor.cookie, body: { ...card, authors: [], genres: [] } })
   bookId = ((await made.json()) as { id: string }).id

   db.insert(files)
      .values([
         { id: FILE, bookId, type: 'audio', path: 'a.mp3', name: 'a.mp3', size: 1, durationMs: 40_000_000 },
         // A text that cannot be read: the model has to find the chapters itself.
         { id: 'broken', bookId, type: 'epub', path: 'broken.epub', name: 'broken.epub', size: 1 },
      ])
      .run()
   db.transaction(() => {
      for (let n = 0; n < PHRASES; n += 1) {
         // A chapter every 1000 phrases, some of them without a pause.
         const startMs = n * 4000
         insertPhrase({
            fileId: FILE,
            n,
            startMs,
            endMs: startMs + (n % 2000 === 999 ? 4000 : 3500),
            text: n % 1000 === 0 ? `Глава ${n / 1000 + 1}` : 'Обычная фраза.',
         })
      }
   })
})
beforeEach(() => {
   asked = []
   failsAt = -1
})

test('only editors prepare chapters', async () => {
   for (const [method, path] of [
      ['GET', 'chapters'],
      ['PUT', 'chapters'],
      ['POST', 'job'],
      ['POST', 'suggest'],
   ] as const) {
      const body = method === 'GET' ? undefined : { chapters: [], publish: true }
      expect((await send(method, `/editor/books/${bookId}/${path}`, { cookie: reader.cookie, body })).status).toBe(403)
   }
})

test('the search does not start without an EPUB', async () => {
   const card = { title: 'Без текста', description: '', cover: null, age: null, year: null, language: null, series: null }
   const made = await send('POST', '/books', { cookie: editor.cookie, body: { ...card, authors: [], genres: [] } })
   const { id } = (await made.json()) as { id: string }
   db.insert(files)
      .values({ id: 'alone', bookId: id, type: 'audio', path: 'c.mp3', name: 'c.mp3', size: 1, durationMs: 1000 })
      .run()

   expect((await send('POST', `/editor/books/${id}/job`, { cookie: editor.cookie })).status).toBe(409)
   expect(findLastJob(id)).toBeUndefined()
})

test('a failed search goes on from where it stopped and repeats no chapter', async () => {
   await send('POST', `/editor/books/${bookId}/job`, { cookie: editor.cookie })
   await send('POST', `/editor/books/${bookId}/job`, { cookie: editor.cookie })
   expect(takeJob()?.id).toBe(job().id)
   expect(takeJob()).toBeUndefined()

   failsAt = 1
   expect(findChapters(job())).rejects.toThrow('modelRefused')
   await Bun.sleep(20)
   expect(job().cursor).toBe(5000)
   // A stop of the server leaves the job «running»; the next start takes it again.
   requeueInterrupted()
   expect(takeJob()?.cursor).toBe(5000)

   asked = []
   failsAt = -1
   await findChapters(job())
   expect(asked.length).toBe(1)
   // The model reads the places where a chapter may begin, not the whole book, and knows what is found already.
   expect(asked[0]?.match(/Обычная фраза/g)?.length).toBeLessThan(5000 / 4)
   expect(asked[0]).toContain('Already found before: Глава 1; Глава 2; Глава 3; Глава 4; Глава 5')
   updateJob(job().id, { status: 'done' })

   const { chapters, isDraft } = await readEditor()
   expect(isDraft).toBe(true)
   expect(chapters.map(({ title }) => title)).toEqual(Array.from({ length: 10 }, (_, i) => `Глава ${i + 1}`))
   expect(chapters[3]).toEqual({ fileId: FILE, startMs: 12_000_000, title: 'Глава 4' })
})

test('readers see chapters only after the editor publishes them', async () => {
   expect(await readPublished()).toEqual([])
   const path = `/editor/books/${bookId}/chapters`
   const chapters = [{ fileId: FILE, startMs: 0, title: 'Начало' }]

   await send('PUT', path, { cookie: editor.cookie, body: { chapters, publish: true } })
   expect(await readPublished()).toMatchObject(chapters)
   expect((await readEditor()).isDraft).toBe(false)

   await send('PUT', path, { cookie: editor.cookie, body: { chapters: [{ ...chapters[0], title: 'Правка' }], publish: false } })
   expect(await readPublished()).toMatchObject(chapters)
   expect((await readEditor()).chapters).toMatchObject([{ title: 'Правка' }])
})

test('a chapter stands only in a recording of its own book', async () => {
   const chapters = [{ fileId: 'alone', startMs: 0, title: 'Чужая' }]
   for (const fileId of ['alone', 'gone']) {
      const body = { chapters: [{ ...chapters[0], fileId }], publish: true }
      expect((await send('PUT', `/editor/books/${bookId}/chapters`, { cookie: editor.cookie, body })).status).toBe(409)
   }
   expect(await readPublished()).toMatchObject([{ title: 'Начало' }])
})

test('a failed search listens first to what was uploaded since', async () => {
   const press = async () => send('POST', `/editor/books/${bookId}/job`, { cookie: editor.cookie })
   updateJob(job().id, { status: 'failed', step: 'chapters', cursor: 5000 })
   await press()
   expect(job()).toMatchObject({ status: 'queued', step: 'chapters', cursor: 5000 })

   updateJob(job().id, { status: 'failed' })
   db.insert(files).values({ id: 'second', bookId, type: 'audio', path: 'b.mp3', name: 'b.mp3', size: 1, durationMs: 1000 }).run()
   await press()
   expect(job()).toMatchObject({ status: 'queued', step: 'transcribe', cursor: 0 })
})

test('the editor learns why a search has failed, but not what has broken inside', async () => {
   const told = async (error: string) => {
      updateJob(job().id, { status: 'failed', error })
      return (await readEditor()).job?.error
   }
   const reason = { code: 'speechUnrecognized', values: { file: 'a.mp3' } } as const
   expect(await told(writeReason(refusal(422, reason.code, reason.values)))).toEqual(reason)
   expect(await told(writeReason(new Error('ENOENT /data/books/a.mp3')))).toEqual({ code: 'broken' })
   // Before the codes a job kept the words themselves.
   expect(await told('OpenRouter did not answer')).toEqual({ code: 'broken' })
})
