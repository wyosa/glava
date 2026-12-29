import type { Link } from '../shared/links'
import type { Playback } from '../shared/player'
import { beforeAll, describe, expect, test } from 'bun:test'
import { eq, inArray } from 'drizzle-orm'
import { db } from '../server/core/db'
import { books, files, phrases } from '../server/core/schema'
import { linkPhrases } from '../server/features/chapters/link'
import { findUnlinked, linksOf, linkText } from '../server/features/chapters/service'
import { saveLinks } from '../server/features/chapters/store'
import { isInside, isWhole, linkAt, voiceAt } from '../shared/links'
import { register, send } from './client'

const link = (fileId: string, ms: number, [section, at, percent]: [number, number, number]): Link => ({
   fileId,
   ms,
   section,
   at,
   percent,
})
// Two files; the first phrase of the text sounds after the credits.
const links = [
   link('one', 10_000, [1, 0, 0.1]),
   link('one', 20_000, [1, 0.5, 0.2]),
   link('two', 0, [2, 0, 0.3]),
   link('two', 30_000, [2, 0.8, 0.4]),
]

describe('a place in the text and in the recording', () => {
   test('a moment belongs to the phrase that sounds', () => {
      expect(linkAt(links, { fileId: 'one', ms: 19_999 })).toBe(links[0])
      expect(linkAt(links, { fileId: 'two', ms: 99_000 })).toBe(links[3])
      expect(linkAt(links, { fileId: 'one', ms: 3000 })).toBe(links[0])
      expect(linkAt(links, { fileId: 'gone', ms: 0 })).toBeUndefined()
      expect(linkAt([], { fileId: 'one', ms: 0 })).toBeUndefined()
   })

   test('a page is read from the phrase before it', () => {
      expect(voiceAt(links, { section: 1, at: 0.7 })).toEqual({ fileId: 'one', ms: 20_000 })
      expect(voiceAt(links, { section: 2, at: 0.8 })).toEqual({ fileId: 'two', ms: 30_000 })
   })

   test('a chapter is read from its own first phrase, though it stands a word later', () => {
      const chapters = [link('one', 0, [1, 0, 0]), link('one', 5000, [1, 0.9, 0.2]), link('one', 9000, [3, 0.01, 0.3])]
      expect(voiceAt(chapters, { section: 3, at: 0 })).toEqual({ fileId: 'one', ms: 9000 })
      // A picture between the chapters.
      expect(voiceAt(chapters, { section: 2, at: 0 })).toEqual({ fileId: 'one', ms: 9000 })
      expect(voiceAt(chapters, { section: 1, at: 0.95 })).toEqual({ fileId: 'one', ms: 5000 })
      expect(voiceAt([], { section: 1, at: 0 })).toBeUndefined()
   })

   test('the cover is the beginning of the recording, and what is not recorded has no place in it', () => {
      expect(voiceAt(links, { section: 0, at: 0 })).toEqual({ fileId: 'one', ms: 0 })
      expect(voiceAt(links, { section: 2, at: 0.9 })).toBeUndefined()
      expect(voiceAt(links, { section: 7, at: 0 })).toBeUndefined()
      expect(isWhole(links)).toBe(false)
   })

   test('a text has what sounds between its first and its last phrase', () => {
      expect(isInside(links, { fileId: 'one', ms: 10_000 })).toBe(true)
      expect(isInside(links, { fileId: 'two', ms: 29_999 })).toBe(true)
      expect(isInside(links.slice(2), { fileId: 'two', ms: 0 })).toBe(true)
      for (const ms of [0, 9999]) {
         expect(isInside(links, { fileId: 'one', ms })).toBe(false)
      }
      expect(isInside(links, { fileId: 'two', ms: 30_000 })).toBe(false)
      expect(isInside(links, { fileId: 'gone', ms: 0 })).toBe(false)
   })
})

test('phrases find their place in another translation, and the credits have none before the text', () => {
   let seed = 3
   const random = (): number => {
      seed = (seed * 48_271) % 2_147_483_647
      return seed / 2_147_483_647
   }
   const letters = 'абвгдежзиклмнопрст'
   const word = (): string => Array.from({ length: 7 }, () => letters[Math.floor(random() * letters.length)]).join('')
   const dictionary = Array.from({ length: 2000 }, word)
   const write = (length: number) => Array.from({ length }, () => dictionary[Math.floor(random() ** 2 * 2000)] ?? '')
   const texts = [[], write(900), write(900), write(900)]
   // Only the two first chapters are recorded.
   const spoken = [...(texts[1] ?? []), ...(texts[2] ?? [])].map((one) => (random() < 0.5 ? one : word()))
   // The second chapter begins after a pause, and its first sentence has no word in common with the text.
   const at = (i: number) => i * 1000 + (i < 100 ? 0 : 3000)
   const said = Array.from({ length: spoken.length / 9 }, (_, i) => ({
      fileId: 'a',
      startMs: at(i),
      endMs: at(i) + 900,
      text: i === 100 ? Array.from({ length: 9 }, word).join(' ') : spoken.slice(i * 9, i * 9 + 9).join(' '),
   }))
   const placed = linkPhrases(
      texts.map((words) => words.join(' ')),
      said,
   )
   for (const i of [5, 50, 95, 105, 150, 190]) {
      const { section = -1, at: share = -1 } = placed[i] ?? {}
      expect(section).toBe(i < 100 ? 1 : 2)
      // Within a phrase or two.
      expect(Math.abs(share - (i % 100) / 100)).toBeLessThan(0.025)
   }
   expect(placed.findIndex((place) => place?.section === 2)).toBe(100)
   expect(Math.max(...placed.map((place) => place?.section ?? 0))).toBe(2)
   expect(linkPhrases([], said).every((place) => place === undefined)).toBe(true)
})

describe('one place for reading and listening', () => {
   let cookie: string
   let n = 0
   const ask = async (method: string, path: string, body?: unknown) => send(method, path, { cookie, body })
   const place = async (): Promise<Record<string, unknown> & { texts: { fileId: string }[] }> =>
      ((await (await ask('GET', '/books/pair')).json()) as { progress: never }).progress
   const inText = async (textId: string) => (await place()).texts.find(({ fileId }) => fileId === textId)
   const read = async (section: number, at: number, more: object = {}) =>
      (
         await ask('PUT', '/my/books/pair/text', { cfi: `cfi-${section}-${at}`, percent: 0.5, place: { section, at }, ...more })
      ).json()
   const hear = async (fileId: string, ms: number, more: object = {}) => {
      n += 1
      const news = { bookId: 'pair', fileId, ms, age: 0, isPlaying: false, speed: 1, sleep: null, keep: false, claims: true }
      const response = await ask('PUT', '/my/player', { ...news, n, continues: false, ...more })
      return ((await response.json()) as { playback: Playback }).playback
   }

   beforeAll(async () => {
      ;({ cookie } = await register('one place', 'user'))
      db.insert(books).values({ id: 'pair', title: 'Пара' }).run()
      const file = { bookId: 'pair', path: 'p', name: 'p', size: 1 }
      db.insert(files)
         .values([
            { ...file, id: 'pair-text', type: 'epub' },
            { ...file, id: 'one', type: 'audio', position: 1, durationMs: 60_000 },
            { ...file, id: 'two', type: 'audio', position: 2, durationMs: 60_000 },
         ])
         .run()
      const said = links.map(({ fileId, ms }, i) => ({ fileId, n: i, startMs: ms, endMs: ms + 1, text: 'слово' }))
      db.insert(phrases).values(said).run()
   })

   // The tests of other files leave books without links in the same database; the worker takes them one by one.
   async function nextUnlinked(): Promise<string | undefined> {
      for (let next = findUnlinked(); next !== undefined; next = findUnlinked()) {
         if (next.bookId === 'pair') {
            return next.textId
         }
         await linkText(next)
      }
      return undefined
   }

   test('the worker sees a transcript that is not linked, and the server the links it has made', async () => {
      expect(await nextUnlinked()).toBe('pair-text')
      expect(linksOf('pair-text')).toEqual([])
      saveLinks(
         'pair-text',
         links.map(({ fileId, section, at, percent }, i) => ({ fileId, n: i, place: { section, at, percent } })),
      )
      expect(await nextUnlinked()).toBeUndefined()
      expect(linksOf('pair-text')).toEqual(links)
      // An older version of the app does not name the text.
      for (const path of ['/my/books/pair/links/pair-text', '/my/books/pair/links']) {
         expect(await (await ask('GET', path)).json()).toEqual(links)
         expect((await send('GET', path)).status).toBe(401)
      }
   })

   test('a page moves the sound, and the sound moves the page', async () => {
      await hear('one', 12_000)
      expect(await place()).toMatchObject({ audioFileId: 'one', textSection: 1, textAt: 0, percent: 0.1 })
      expect(await read(2, 0.5)).toMatchObject({ isTaken: true, voice: { fileId: 'two', ms: 0 } })
      expect(await place()).toMatchObject({
         audioFileId: 'two',
         audioMs: 0,
         textCfi: 'cfi-2-0.5',
         textSection: null,
         percent: 0.5,
      })
      // The player goes on from the page, though this device names its old place.
      expect(await hear('one', 12_000, { continues: true })).toMatchObject({ fileId: 'two', ms: 0 })
      expect(await place()).toMatchObject({ textSection: 2, textAt: 0 })
   })

   test('while the sound goes on, a page turned meanwhile is only a look aside', async () => {
      await hear('one', 20_000, { isPlaying: true })
      expect(await read(2, 0.5)).toEqual({ isTaken: false })
      expect(await place()).toMatchObject({ audioFileId: 'one', audioMs: 20_000, textSection: 1 })
      await hear('one', 21_000)
   })

   test('a page that is not in the recording leaves the sound where it was', async () => {
      expect(await read(5, 0)).toMatchObject({ isTaken: true, voice: null })
      expect(await place()).toMatchObject({ audioFileId: 'one', audioMs: 21_000, textCfi: 'cfi-5-0' })
   })

   test('the end of a recording of a part is not the end of the book', async () => {
      await hear('two', 60_000)
      expect(await place()).toMatchObject({ status: 'reading', percent: 0.4 })
   })

   test('a page turned without a network does not take the place of a newer one', async () => {
      await read(1, 0.6)
      expect(await read(1, 0, { age: 60_000 })).toEqual({ isTaken: false })
      expect((await place()).textCfi).toBe('cfi-1-0.6')
   })

   test('an older app that tells no place still keeps its page', async () => {
      expect(await (await ask('PUT', '/my/books/pair/text', { cfi: 'old', percent: 0.2 })).json()).toMatchObject({
         isTaken: true,
         voice: null,
      })
      expect(await place()).toMatchObject({ textCfi: 'old', textSection: null, percent: 0.2 })
   })

   test('another text has a place of its own, and the recording joins the two', async () => {
      const file = { bookId: 'pair', type: 'epub' as const, path: 'q', size: 1 }
      db.insert(files)
         .values({ ...file, id: 'pair-other', name: 'other', position: 3 })
         .run()
      await read(1, 0.2, { textId: 'pair-text' })
      expect(linksOf('pair-other')).toEqual([])
      expect(await inText('pair-other')).toBeUndefined()

      expect(await read(9, 0.3, { textId: 'pair-other', percent: 0.9 })).toMatchObject({ isTaken: true, voice: null })
      expect(await place()).toMatchObject({ lastTextId: 'pair-other', percent: 0.9 })
      expect(await inText('pair-other')).toMatchObject({ cfi: 'cfi-9-0.3', section: null, percent: 0.9 })
      expect(await inText('pair-text')).toMatchObject({ cfi: 'cfi-1-0.2', section: null, percent: 0.5 })

      expect(await nextUnlinked()).toBe('pair-other')
      // The same story in other words: every phrase stands five sections later.
      saveLinks(
         'pair-other',
         links.map(({ fileId, section, at, percent }, i) => ({ fileId, n: i, place: { section: section + 5, at, percent } })),
      )
      expect(await nextUnlinked()).toBeUndefined()
      await Bun.sleep(2)
      expect(await read(7, 0.8, { textId: 'pair-other' })).toMatchObject({ isTaken: true, voice: { fileId: 'two', ms: 30_000 } })
      expect(await inText('pair-other')).toMatchObject({ cfi: 'cfi-7-0.8', section: null })
      expect(await inText('pair-text')).toMatchObject({ cfi: 'cfi-1-0.2', section: 2, at: 0.8 })
      await hear('one', 20_000)
      expect(await inText('pair-other')).toMatchObject({ section: 6, at: 0.5 })
      expect(await inText('pair-text')).toMatchObject({ section: 1, at: 0.5 })
   })

   test('the book is as far as the text the person opens, though no page of it is turned', async () => {
      await hear('two', 5000)
      await read(9, 0.3, { textId: 'pair-other', percent: 0.002 })
      expect(await place()).toMatchObject({ lastTextId: 'pair-other', percent: 0.002 })
      const { updatedAt } = await place()
      expect((await ask('PUT', '/my/books/pair/opened', { textId: 'pair-text' })).status).toBe(200)
      // The voice has read this text to here, and the page of the other one does not count in it.
      expect(await place()).toMatchObject({ lastTextId: 'pair-text', percent: 0.3, updatedAt })
   })

   test('a page turned without a network counts in a book that has only been opened since', async () => {
      const file = { bookId: 'fresh', type: 'epub' as const, path: 'f', name: 'f', size: 1 }
      db.insert(books).values({ id: 'fresh', title: 'Новая' }).run()
      db.insert(files)
         .values([
            { ...file, id: 'fresh-1' },
            { ...file, id: 'fresh-2', position: 1 },
         ])
         .run()
      expect((await ask('PUT', '/my/books/fresh/opened', { textId: 'fresh-1' })).status).toBe(200)
      const page = { textId: 'fresh-1', cfi: 'x', percent: 0.1, age: 60_000 }
      expect(await (await ask('PUT', '/my/books/fresh/text', page)).json()).toMatchObject({ isTaken: true, voice: null })
      expect(await (await ask('GET', '/books/fresh')).json()).toMatchObject({ progress: { status: 'reading', percent: 0.1 } })
      db.delete(books).where(eq(books.id, 'fresh')).run()
   })

   test('a page of one text that comes late is kept, though another one was read since', async () => {
      await read(1, 0.3, { textId: 'pair-text' })
      await Bun.sleep(60)
      await read(6, 0.7, { textId: 'pair-other' })
      expect(await read(1, 0.4, { textId: 'pair-text', age: 40 })).toEqual({ isTaken: false })
      expect(await inText('pair-text')).toMatchObject({ cfi: 'cfi-1-0.4' })
      expect(await place()).toMatchObject({ lastTextId: 'pair-other' })
   })

   test('the second volume does not move the place in the first one', async () => {
      const volume = (from: number, to: number) =>
         links.map(({ fileId, section, at, percent }, i) => ({
            fileId,
            n: i,
            place: i >= from && i < to ? { section, at, percent } : undefined,
         }))
      const file = { bookId: 'pair', type: 'epub' as const, path: 'v', name: 'v', size: 1 }
      db.delete(files)
         .where(inArray(files.id, ['pair-text', 'pair-other']))
         .run()
      db.insert(files)
         .values([
            { ...file, id: 'volume-1' },
            { ...file, id: 'volume-2', position: 3 },
         ])
         .run()
      saveLinks('volume-1', volume(0, 2))
      saveLinks('volume-2', volume(2, 4))
      await read(1, 0.1, { textId: 'volume-1' })
      await Bun.sleep(2)
      expect(await read(2, 0.5, { textId: 'volume-2' })).toMatchObject({ isTaken: true, voice: { fileId: 'two', ms: 0 } })
      expect(await inText('volume-1')).toMatchObject({ cfi: 'cfi-1-0.1', section: null })
      await hear('two', 10_000)
      expect(await inText('volume-1')).toMatchObject({ cfi: 'cfi-1-0.1', section: null })
      expect(await inText('volume-2')).toMatchObject({ section: 2, at: 0 })
   })

   test('a text that is gone, or is of another book, takes no pages', async () => {
      db.insert(books).values({ id: 'lonely', title: 'Чужая' }).run()
      db.insert(files).values({ id: 'lonely-text', bookId: 'lonely', type: 'epub', path: 'r', name: 'r', size: 1 }).run()
      for (const textId of ['pair-text', 'lonely-text', 'one']) {
         const page = { textId, cfi: 'x', percent: 0.1 }
         expect((await ask('PUT', '/my/books/pair/text', page)).status).toBe(404)
         expect((await ask('PUT', '/my/books/pair/chosen', { textId })).status).toBe(404)
      }
      db.delete(books).where(eq(books.id, 'lonely')).run()
      db.delete(books).where(eq(books.id, 'pair')).run()
   })
})
