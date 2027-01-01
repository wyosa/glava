import type { Said } from '../shared/answers'
import type { Locale } from '../shared/locales'
import { beforeAll, describe, expect, test } from 'bun:test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { zipSync } from 'fflate'
import { db } from '../server/core/db'
import { files, recaps } from '../server/core/schema'
import { around, mentions, textBefore } from '../server/features/answers/text'
import { addBook, register, send, written as writtenBy } from './client'
import { playModel, written } from './model'

let asked: string[] = []
let calls = 0
let answer: () => unknown = () => written('Ответ')

playModel((_material, _instructions, messages) => {
   asked = messages
   calls += 1
   return answer()
})

const chapters = [
   'Глава первая. Равич встретил на мосту Жоан.',
   'Глава вторая. Морозов играл с Равичем в шахматы.',
   'Глава третья. Хааке сидел в кафе. Равич узнал его.',
]

async function addText(id: string, cookie: string): Promise<string> {
   const bytes = (value: string) => new TextEncoder().encode(value)
   const items = chapters.map((_, i) => `<item id="c${i}" href="c${i}.xhtml" media-type="application/xhtml+xml"/>`)
   const spine = chapters.map((_, i) => `<itemref idref="c${i}"/>`)
   const epub = zipSync({
      'META-INF/container.xml': bytes('<container><rootfiles><rootfile full-path="book.opf"/></rootfiles></container>'),
      'book.opf': bytes(`<package><manifest>${items.join('')}</manifest><spine>${spine.join('')}</spine></package>`),
      ...Object.fromEntries(chapters.map((text, i) => [`c${i}.xhtml`, bytes(`<html><body><p>${text}</p></body></html>`)])),
   })
   // All tests share one database, and books.test.ts expects to find a single book by Remarque.
   const book = await addBook(cookie, { title: 'Триумфальная арка', authors: writtenBy('Автор арки') })
   const folder = join(process.env.DATA_DIR ?? '', 'books')
   mkdirSync(folder, { recursive: true })
   writeFileSync(join(folder, `${id}.epub`), epub)
   db.insert(files)
      .values({ id, bookId: book, type: 'epub', path: `${id}.epub`, name: 'arc.epub', size: epub.length })
      .run()
   return book
}

async function hear(response: Response): Promise<Said[]> {
   expect(response.headers.get('content-type')).toContain('text/event-stream')
   const events = (await response.text()).split('\n\n').filter((event) => event !== '')
   return events.map((event) => JSON.parse(event.replace('data: ', '')) as Said)
}
const textOf = (said: Said[]) => said.map((one) => (one.type === 'text' ? one.text : '')).join('')

let book = ''
let cookie = ''
beforeAll(async () => {
   const editor = await register('answers editor', 'editor')
   book = await addText('arc', editor.cookie)
   cookie = (await register('answers reader', 'user')).cookie
})

const post = async (what: string, body: object, as = cookie) =>
   send('POST', `/answers/${book}/${what}`, { cookie: as, body: { textId: 'arc', locale: 'ru' satisfies Locale, ...body } })
const question = (fields: object = {}) => ({ question: 'Кто такой Морозов?', seen: { section: 1, at: 1 }, turns: [], ...fields })

describe('what the model is shown', () => {
   test('ends where the person is', () => {
      expect(textBefore(chapters, { section: 1, at: 0 })).toBe(chapters[0]!)
      expect(textBefore(chapters, { section: 1, at: 1 })).toBe(`${chapters[0]}\n\n${chapters[1]}`)
      const letters = chapters[1]!.match(/\p{L}/gu)!.length
      expect(textBefore(chapters, { section: 1, at: 'ГлававтораяМорозов'.length / letters })).toEndWith('Глава вторая. Морозов')
      expect(textBefore(chapters, { section: 9, at: 0 })).toBe(chapters.join('\n\n'))
      expect(textBefore(chapters, { section: 0, at: 0 })).toBe('')
   })

   test('around a fragment goes no further than the page', () => {
      const text = `${'а'.repeat(3000)} слово ${'б'.repeat(3000)}`
      const letters = 6005
      const span = { section: 0, from: 3000 / letters, to: 3005 / letters }
      const shown = (at: number) => around([text], span, { section: 0, at })
      expect(shown(3105 / letters)).toEndWith(`>>>слово<<< ${'б'.repeat(100)}`)
      expect(shown(1).length).toBeLessThan(2300)
      // A page that has been turned back meanwhile does not take the fragment away.
      expect(shown(0)).toEndWith('>>>слово<<<')
   })

   test('a number is marked too, though it has no letters', () => {
      const at = 'Было'.length / 'Былогода'.length
      expect(around(['Было 1926 года.'], { section: 0, from: at, to: at }, { section: 0, at: 1 })).toBe('Было>>>1926<<<года.')
   })

   test('a name is looked for in every form, and only before the fragment', () => {
      const from = { section: 2, from: 1, to: 1 }
      expect(mentions(chapters, { ...from, from: 0 }, 'Равич').join()).toContain('Равич встретил')
      expect(mentions(chapters, { section: 1, from: 0, to: 1 }, 'Морозов')).toEqual([])
      expect(mentions(['Артём ушёл.', 'Артема нет.'], { section: 1, from: 0, to: 1 }, 'Артема')).toEqual(['Артём ушёл.'])
      expect(mentions(chapters, from, 'он')).toEqual([])
      expect(mentions(chapters, from, 'Равич узнал его в кафе сразу')).toEqual([])
   })

   test('of a name that is everywhere takes the first places and the last ones', () => {
      const text = Array.from({ length: 50 }, (_, i) => `Равич ${i} ${'слово '.repeat(120)}`).join('')
      const found = mentions([text], { section: 0, from: 1, to: 1 }, 'Равича')
      expect(found).toHaveLength(7)
      expect(found[0]).toStartWith('Равич 0')
      expect(found.at(-1)).toContain('Равич 49')
   })
})

test('a question is answered word by word from what has been read', async () => {
   answer = () => written('Друг ', 'Равича — ', 'швейцар.')
   const said = await hear(await post('question', question()))
   expect(said).toEqual([
      { type: 'text', text: 'Друг ' },
      { type: 'text', text: 'Равича – ' },
      { type: 'text', text: 'швейцар.' },
      { type: 'end' },
   ])
   const [rules, text, last] = asked
   expect(rules).toContain('Write in Russian')
   expect(text).toContain('"Триумфальная арка", Автор арки')
   expect(text).toContain('Морозов играл')
   expect(text).not.toContain('Хааке')
   expect(last).toBe('Кто такой Морозов?')
})

test('a question goes on from the ones before and names the fragment', async () => {
   const turns = [{ question: 'Кто такая Жоан?', answer: 'Певица.' }]
   const before = 'ГлаватретьяХаакесиделвкафе'.length
   const letters = chapters[2]!.match(/\p{L}/gu)!.length
   const fragment = { quote: 'Равич', letters: { section: 2, from: before / letters, to: (before + 5) / letters } }
   await hear(await post('question', question({ turns, fragment, locale: 'en' })))
   expect(asked[0]).toContain('Write in English')
   expect(asked.slice(2, 4)).toEqual(['Кто такая Жоан?', 'Певица.'])
   expect(asked[4]).toContain('"Равич"')
   // The name is there twice, and the second one is meant.
   expect(asked[4]).toContain('>>>Равич<<< узнал его.')
   expect(asked[4]).toEndWith('Кто такой Морозов?')
})

test('an explanation sees the place and the earlier mentions, not the whole book', async () => {
   await hear(await post('explain', { quote: 'Равич', letters: { section: 2, from: 0.6, to: 0.7 }, seen: { section: 2, at: 1 } }))
   expect(asked).toHaveLength(2)
   expect(asked[1]).toContain('Хааке')
   expect(asked[1]).toContain('Earlier in the book:')
   expect(asked[1]).toContain('встретил на мосту')
})

test('a retelling is told once for everybody who comes to the same chapter', async () => {
   const recap = (fields: object = {}) => ({ until: { section: 1, at: 0 }, length: 'short', ...fields })
   answer = () => written('Равич встретил ', 'Жоан.')
   const before = calls
   expect(textOf(await hear(await post('recap', recap())))).toBe('Равич встретил Жоан.')
   expect(asked[1]).not.toContain('Морозов')
   const other = await register('answers second reader', 'user')
   expect(textOf(await hear(await post('recap', recap(), other.cookie)))).toBe('Равич встретил Жоан.')
   expect(calls).toBe(before + 1)

   // Another length, another language and another place are other retellings.
   for (const fields of [{ length: 'long' }, { locale: 'en' }, { until: { section: 2, at: 0 } }]) {
      await hear(await post('recap', recap(fields)))
   }
   expect(calls).toBe(before + 4)

   answer = () => written('Иначе.')
   expect(textOf(await hear(await post('recap', recap({ isAnew: true }))))).toBe('Иначе.')
   expect(textOf(await hear(await post('recap', recap())))).toBe('Иначе.')

   expect(await (await post('recap', recap({ until: { section: 0, at: 0 } }))).json()).toEqual({ code: 'nothingRead' })
})

test('an answer that breaks off says so and is not kept', async () => {
   const kept = db.select().from(recaps).all().length
   const broken = JSON.stringify({ error: { message: 'overloaded' }, choices: [{ delta: { content: '' } }] })
   answer = () => new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: 'Сначала' } }] })}\n\ndata: ${broken}\n\n`)
   const said = await hear(await post('recap', { until: { section: 2, at: 1 }, length: 'short' }))
   expect(said).toEqual([
      { type: 'text', text: 'Сначала' },
      { type: 'refusal', reason: { code: 'modelSilent' } },
   ])
   expect(db.select().from(recaps).all()).toHaveLength(kept)

   // Before the first word it is an ordinary refusal.
   answer = () => new Response('no', { status: 402 })
   const refused = await post('question', question())
   expect(refused.status).toBe(502)
   expect(await refused.json()).toEqual({ code: 'modelRefused', values: { status: 402 } })
   answer = () => written()
   expect((await post('question', question())).status).toBe(502)
})

test('only who is signed in may ask, and only about a text of this book', async () => {
   answer = () => written('Ответ')
   expect((await send('GET', '/answers')).status).toBe(401)
   expect(await (await send('GET', '/answers', { cookie })).json()).toEqual({ isOn: true })
   for (const what of ['question', 'explain', 'recap']) {
      expect((await post(what, question(), '')).status).toBe(401)
   }
   expect((await post('question', question({ textId: 'another' }))).status).toBe(404)
   expect(
      (await send('POST', `/answers/nothing/question`, { cookie, body: { textId: 'arc', locale: 'ru', ...question() } })).status,
   ).toBe(404)
   expect((await post('question', question({ question: ' ' }))).status).toBe(400)
   expect((await post('question', question({ seen: { section: 0, at: 2 } }))).status).toBe(400)
})

test('nobody asks without end, and a retelling that is known costs nothing', async () => {
   const { cookie: eager } = await register('answers eager', 'user')
   answer = () => written('Ответ')
   const ask = async () => (await post('question', question(), eager)).status
   const statuses = await Promise.all(Array.from({ length: 61 }, ask))
   expect(statuses.filter((status) => status === 200)).toHaveLength(60)
   expect(statuses.filter((status) => status === 429)).toHaveLength(1)
   expect(textOf(await hear(await post('recap', { until: { section: 1, at: 0 }, length: 'short' }, eager)))).toBe('Иначе.')
   expect(await ask()).toBe(429)
   expect((await post('question', question())).status).toBe(200)
})
