import type { Match, Phrase } from '../server/features/chapters/match'
import { expect, test } from 'bun:test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { zipSync } from 'fflate'
import { db } from '../server/core/db'
import { files } from '../server/core/schema'
import { findChapters } from '../server/features/chapters/find'
import { checkMatches } from '../server/features/chapters/guess'
import { isAnnouncement, matchEditions } from '../server/features/chapters/match'
import { findLastJob, insertJob, insertPhrase, listChapters, updateJob } from '../server/features/chapters/store'
import { register, send } from './client'
import { playModel } from './model'

const WORDS_IN_PHRASE = 8
let asked: string[] = []
let answer: unknown

// The same numbers every time: a test must not depend on luck.
let seed = 1
const random = (): number => {
   seed = (seed * 48_271) % 2_147_483_647
   return seed / 2_147_483_647
}
const letters = 'абвгдежзиклмнопрстуфхцчшэюя'
const word = (): string => Array.from({ length: 7 }, () => letters[Math.floor(random() * letters.length)]).join('')
const dictionary = Array.from({ length: 3000 }, word)
const write = (length: number): string[] =>
   Array.from({ length }, () => dictionary[Math.floor(random() ** 2 * dictionary.length)] ?? '')
// Another translation keeps a word out of two.
const translate = (words: string[]): string[] => words.map((one) => (random() < 0.5 ? one : word()))

const chapters = Array.from({ length: 4 }, () => write(800))

playModel((material) => {
   asked.push(material)
   return answer
})

// bookOf makes an EPUB with two parts, each on a page of its own with nothing but its name, and all chapters on one page.
function bookOf(texts: string[][]): Uint8Array {
   const text = (value: string) => new TextEncoder().encode(value)
   const point = (title: string, target: string, inside = '') =>
      `<navPoint><navLabel><text>${title}</text></navLabel><content src="${target}"/>${inside}</navPoint>`
   const chapter = (n: number) => point(String(n), `text.xhtml#c${n}`)
   const page = (id: string) => `<item id="${id}" href="${id}.xhtml" media-type="application/xhtml+xml"/>`
   return zipSync({
      'META-INF/container.xml': text('<container><rootfiles><rootfile full-path="book.opf"/></rootfiles></container>'),
      'book.opf': text(
         `<package><manifest>${page('text')}${page('one')}<item id="n" href="toc.ncx" media-type="application/x-dtbncx+xml"/></manifest>
         <spine><itemref idref="one"/><itemref idref="text"/></spine></package>`,
      ),
      'toc.ncx': text(
         `<ncx><docTitle><text>Книга</text></docTitle><navMap>${point('Часть первая &amp; главная', 'one.xhtml', chapter(1) + chapter(2))}
         ${point('Часть вторая', 'text.xhtml#p2', chapter(3) + chapter(4))}</navMap></ncx>`,
      ),
      'one.xhtml': text('<html><head><title>Часть</title></head><body><h1>Часть первая</h1></body></html>'),
      'text.xhtml': text(
         `<html><body>${texts
            .map(
               (words, i) =>
                  `${i === 2 ? '<h1 id="p2">Часть вторая</h1>' : ''}<h2 id="c${i + 1}">${i + 1}</h2><p>${words.join(' ')}</p>`,
            )
            .join('')}</body></html>`,
      ),
   })
}

test('chapters nobody announces are found by the text of another translation, without the model', async () => {
   const { cookie } = await register('matching editor', 'editor')
   const card = { title: 'Книга', description: '', cover: null, age: null, year: null, language: null, series: null }
   const made = await send('POST', '/books', { cookie, body: { ...card, authors: [], genres: [] } })
   const { id: bookId } = (await made.json()) as { id: string }
   const folder = join(process.env.DATA_DIR ?? '', 'books')
   mkdirSync(folder, { recursive: true })
   writeFileSync(join(folder, 'matching.epub'), bookOf(chapters))
   db.insert(files)
      .values([
         { id: 'matching-text', bookId, type: 'epub', path: 'matching.epub', name: 'book.epub', size: 1 },
         {
            id: 'matching-audio',
            bookId,
            type: 'audio',
            path: 'b.mp3',
            name: 'b.mp3',
            size: 1,
            durationMs: 1_000_000,
            position: 1,
         },
      ])
      .run()

   // The recording is the credits and the first three chapters; the third is announced.
   const spoken = ['Станислав Писатель, «Название книги», перевод с польского Ивана Переводчика, читает Сергей Рассказчик.']
   const starts: number[] = []
   for (const [i, words] of chapters.slice(0, 3).entries()) {
      starts.push(spoken.length)
      if (i === 2) {
         spoken.push('Глава третья.')
      }
      const translated = translate(words)
      for (let from = 0; from < translated.length; from += WORDS_IN_PHRASE) {
         spoken.push(translated.slice(from, from + WORDS_IN_PHRASE).join(' '))
      }
   }
   spoken.forEach((text, n) => {
      insertPhrase({ fileId: 'matching-audio', n, startMs: n * 3000, endMs: n * 3000 + 2500, text })
   })
   insertJob(bookId)
   const job = findLastJob(bookId)
   if (job === undefined) {
      throw new Error('There is no job')
   }
   // The queue is one for all tests.
   updateJob(job.id, { status: 'done' })

   asked = []
   await findChapters(job)
   expect(asked).toEqual([])
   expect(listChapters(bookId, true).map(({ startMs, title }) => ({ phrase: startMs / 3000, title }))).toEqual([
      { phrase: starts[0] ?? 0, title: 'Часть первая & главная. Глава 1' },
      { phrase: starts[1] ?? 0, title: 'Глава 2' },
      { phrase: starts[2] ?? 0, title: 'Часть вторая. Глава 3' },
   ])
})

test('the search trusts the text that was read aloud, and a second volume adds its own chapters', () => {
   const texts = Array.from({ length: 8 }, () => write(700))
   const contentsOf = (all: string[][], from = 0) =>
      all.map((words, i) => ({ title: `Глава ${from + i + 1}`, depth: 1, text: words.join(' ') }))
   const phrases = texts.flat().reduce<Phrase[]>((all, one, i) => {
      const last = all.at(-1)
      if (last !== undefined && i % WORDS_IN_PHRASE !== 0) {
         last.text += ` ${one}`
         return all
      }
      return [...all, { fileId: 'a', startMs: all.length * 3000, endMs: all.length * 3000 + 2500, text: one }]
   }, [])
   const starts = texts.map((_, i) => Math.floor((i * 700) / WORDS_IN_PHRASE))
   const near = (found: number[]) => found.every((phrase, i) => Math.abs(phrase - (starts[i] ?? -9)) <= 1)

   const read = contentsOf(texts)
   const other = contentsOf(texts.map(translate))
   // The words of the recording with nothing but two parts in the contents.
   const parts = contentsOf([texts.slice(0, 4).flat(), texts.slice(4).flat()])
   expect(matchEditions([other, read], phrases).contents).toBe(read)
   expect(matchEditions([read, other, []], phrases).contents).toBe(read)
   expect(matchEditions([parts, other], phrases).contents).toBe(other)
   expect(matchEditions([], phrases)).toMatchObject({ contents: [], matches: [], next: 0 })

   const volumes = [contentsOf(texts.slice(4), 4), contentsOf(texts.slice(0, 4))]
   const { matches, next } = matchEditions(volumes, phrases)
   expect(matches.map(({ title }) => title)).toEqual(read.map(({ title }) => title))
   expect(near(matches.map(({ phrase }) => phrase))).toBe(true)
   expect(next).toBe(phrases.length)
})

test('the model settles an uncertain chapter by the end of the one before it', async () => {
   const phrases: Phrase[] = Array.from({ length: 100 }, (_, n) => ({
      fileId: 'a',
      startMs: n * 1000,
      endMs: n * 1000 + 900,
      text: `Фраза ${n}`,
   }))
   const match = (title: string, phrase: number): Match => ({ title, phrase, isSure: false, before: 'Он уснул.', after: 'Утро.' })
   asked = []
   answer = {
      chapters: [
         { n: 0, id: 21 },
         { n: 1, id: null },
         { n: 2, id: 99 },
      ],
   }
   const settled = await checkMatches([match('Глава 1', 20), match('Глава 2', 40), match('Глава 3', 60)], phrases)

   // The second is not in the recording, and for the third the model named a phrase it was not shown.
   expect(settled.map(({ title, phrase }) => [title, phrase])).toEqual([
      ['Глава 1', 21],
      ['Глава 3', 60],
   ])
   expect(asked.length).toBe(1)
   expect(asked[0]).toContain('The end of the text before it: Он уснул.')
   expect(asked[0]).not.toContain('Фраза 80')
})

test('only the name or the number of a chapter is an announcement', () => {
   for (const text of [
      'Глава вторая.',
      'Глава 12. Возвращение.',
      'Часть первая',
      'Глава двадцать третья.',
      'Третья.',
      'Эпилог.',
      'Chapter one.',
   ]) {
      expect([text, isAnnouncement({ text })]).toEqual([text, true])
   }
   for (const text of [
      'Глава семьи встал.',
      'Часть людей ушла.',
      'Вторник.',
      'Заключение врача было коротким.',
      'Он открыл книгу.',
      '',
   ]) {
      expect([text, isAnnouncement({ text })]).toEqual([text, false])
   }
})
