import type { ReadSection } from '../app/lib/bookSearch'
import { describe, expect, test } from 'bun:test'
import { blocksOf, plainText, readAnswer } from '../app/lib/answers'
import { recapPoint } from '../app/lib/bookRecap'
import { toPlain } from '../app/lib/bookSearch'

const read = (...sections: { text: string; chapters?: { title: string; at: number }[] }[]): ReadSection[] =>
   sections.map(({ text, chapters = [] }, section) => ({
      section,
      text,
      plain: toPlain(text),
      chapters: [{ title: 'of the section before', at: -1 }, ...chapters],
   }))

describe('the place a retelling goes up to', () => {
   const long = 'слово '.repeat(1000)
   const book = read(
      { text: 'Название' },
      { text: long, chapters: [{ title: 'Глава 1', at: 0 }] },
      {
         text: long + long,
         chapters: [
            { title: 'Глава 2', at: 0 },
            { title: 'Глава 3', at: long.length },
         ],
      },
   )

   test('is the beginning of the chapter on the screen', () => {
      expect(recapPoint(book, { section: 2, at: 0.3 })).toEqual({ chapter: 'Глава 2', until: { section: 2, at: 0 } })
      expect(recapPoint(book, { section: 2, at: 0.7 })).toEqual({ chapter: 'Глава 3', until: { section: 2, at: 0.5 } })
      // The page ends right before the chapter, so the person has not come to it.
      expect(recapPoint(book, { section: 2, at: 0.5 })?.chapter).toBe('Глава 2')
   })

   test('is the page itself in the first chapter and in a book without contents', () => {
      const seen = { section: 1, at: 0.9 }
      expect(recapPoint(book, seen)).toEqual({ chapter: '', until: seen })
      expect(recapPoint(read({ text: long }), { section: 0, at: 1 })).toEqual({ chapter: '', until: { section: 0, at: 1 } })
   })

   test('is nowhere at the very beginning', () => {
      expect(recapPoint(book, { section: 1, at: 0.05 })).toBeUndefined()
      expect(recapPoint([], { section: 0, at: 0 })).toBeUndefined()
   })
})

describe('the marks of an answer', () => {
   test('become titles, lists and bold words', () => {
      const answer = '## Париж\n\n**Равич** – хирург.\n- **Жоан**, певица\n* Морозов\n\n---\n\nКонец'
      expect(blocksOf(answer)).toEqual([
         { type: 'title', words: [{ text: 'Париж', isStrong: false }] },
         {
            type: 'text',
            words: [
               { text: 'Равич', isStrong: true },
               { text: ' – хирург.', isStrong: false },
            ],
         },
         {
            type: 'item',
            words: [
               { text: 'Жоан', isStrong: true },
               { text: ', певица', isStrong: false },
            ],
         },
         { type: 'item', words: [{ text: 'Морозов', isStrong: false }] },
         { type: 'text', words: [{ text: 'Конец', isStrong: false }] },
      ])
      expect(plainText(answer)).toBe('Париж\n\nРавич – хирург.\n\n– Жоан, певица\n\n– Морозов\n\nКонец')
   })

   test('do not show themselves while they are being written', () => {
      for (const half of ['#', '##', '-', '**']) {
         expect(blocksOf(half)).toEqual([])
      }
      expect(blocksOf('**Рав')).toEqual([{ type: 'text', words: [{ text: 'Рав', isStrong: true }] }])
   })
})

describe('an answer of the server', () => {
   const stream = (...parts: string[]) => {
      const bytes = new TextEncoder().encode(parts.join(''))
      // Cut in the middle of letters and of events, as a network does.
      const pieces = Array.from({ length: Math.ceil(bytes.length / 7) }, (_, i) => bytes.slice(i * 7, (i + 1) * 7))
      const body = new ReadableStream<Uint8Array>({
         start(controller) {
            for (const piece of pieces) {
               controller.enqueue(piece)
            }
            controller.close()
         },
      })
      return new Response(body) as never
   }
   const event = (said: object) => `data: ${JSON.stringify(said)}\n\n`
   const hear = async (response: never) => {
      let text = ''
      for await (const words of readAnswer(response)) {
         text += words
      }
      return text
   }

   test('comes whole through pieces of any size', async () => {
      const words = ['Равич ', 'и Жоан'].map((text) => event({ type: 'text', text }))
      expect(await hear(stream(...words, event({ type: 'end' })))).toBe('Равич и Жоан')
   })

   test('fails when it is cut off or refused', async () => {
      expect(hear(stream(event({ type: 'text', text: 'Равич' })))).rejects.toThrow('cut off')
      const refusal = event({ type: 'refusal', reason: { code: 'modelSilent' } })
      expect(hear(stream(refusal))).rejects.toMatchObject({ detail: { data: { code: 'modelSilent' } } })
      const refused = Response.json({ code: 'tooManyQuestions' }, { status: 429 }) as never
      expect(hear(refused)).rejects.toMatchObject({ statusCode: 429 })
   })
})
