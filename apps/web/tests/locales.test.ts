import { afterEach, describe, expect, test } from 'bun:test'
import { count, decimal, megabytes, publishedText, yearText } from '../app/lib/format'
import { locale, pickLocale } from '../app/lib/i18n'
import { placeInSeries } from '../app/lib/series'
import en from '../app/locales/en.json'
import ru from '../app/locales/ru.json'

interface Tree {
   [key: string]: string | Tree
}
const linesOf = (tree: Tree, path = ''): [string, string][] =>
   Object.entries(tree).flatMap(([key, value]) =>
      typeof value === 'string' ? [[path + key, value] as [string, string]] : linesOf(value, `${path}${key}.`),
   )
const messages = { ru: new Map(linesOf(ru)), en: new Map(linesOf(en)) }
const gapsOf = (text: string) => [...new Set(text.match(/\{\w+\}/g))].sort()

const files = [...new Bun.Glob('app/**/*.{ts,vue}').scanSync('.')]
const code = await Promise.all(files.map(async (path) => ({ path, text: await Bun.file(path).text() })))

afterEach(() => {
   locale.value = 'en'
})

describe('the words of the app', () => {
   test('are the same in every language: the keys, the gaps and the forms of a number', () => {
      expect([...messages.ru.keys()]).toEqual([...messages.en.keys()])
      for (const [key, text] of messages.ru) {
         const other = messages.en.get(key) ?? ''
         expect([key, gapsOf(text)]).toEqual([key, gapsOf(other)])
         const forms = [text, other].map((one) => one.split(' | ').length)
         expect([key, forms]).toEqual([key, forms[0] === 1 ? [1, 1] : [3, 2]])
      }
   })

   test('are all in use', () => {
      const all = code.map(({ text }) => text).join('\n')
      // A key put together from parts, like `roles.${role}`, uses everything under its first part.
      const groups = [...all.matchAll(/`([\w.]+\.)\$\{/g)].map(([, group = '']) => group)
      const unused = [...messages.en.keys()].filter(
         (key) => !all.includes(`'${key}'`) && !groups.some((group) => key.startsWith(group)),
      )
      expect(unused).toEqual([])
   })

   test('stand nowhere but in the dictionaries', () => {
      // The name of the language itself and the letter the search does not tell from its neighbour.
      const allowed = /'Русский'|'ё', 'е'/g
      const strays = code.flatMap(({ path, text }) =>
         text
            .replaceAll(allowed, '')
            .split('\n')
            .filter((line) => /\p{Script=Cyrillic}/u.test(line) && !/^\s*(?:\/\/|<!--)/.test(line))
            .map((line) => `${path}: ${line.trim()}`),
      )
      expect(strays).toEqual([])
   })
})

test('the app takes the first language of the browser it knows, and English when it knows none', () => {
   expect(pickLocale(['ru-RU', 'en'])).toBe('ru')
   expect(pickLocale(['uk', 'ru', 'en-US'])).toBe('ru')
   expect(pickLocale(['de-DE', 'en-GB', 'ru'])).toBe('en')
   expect(pickLocale(['', 'fr'])).toBe('en')
   expect(pickLocale([])).toBe('en')
})

test('numbers and years are written as the language does', () => {
   expect([1, 2, 1200].map((n) => count(n, 'count.books'))).toEqual(['1 book', '2 books', '1,200 books'])
   expect(decimal(4.5)).toBe('4.5')

   locale.value = 'ru'
   expect([1, 3, 5, 11, 21, 0].map((n) => count(n, 'count.books'))).toEqual([
      '1 книга',
      '3 книги',
      '5 книг',
      '11 книг',
      '21 книга',
      '0 книг',
   ])
   expect(count(1200, 'count.books')).toBe('1\u00A0200 книг')
   expect(decimal(4.5)).toBe('4,5')
   expect(megabytes(1536 * 1024 * 1024)).toBe('1,5 ГБ')
   expect(yearText(-442)).toBe('442\u00A0до\u00A0н.\u00A0э.')
   expect(publishedText({ century: -8 }, 'long')).toBe('VIII\u00A0век\u00A0до\u00A0н.\u00A0э.')
   expect([1, 4, 9, 12, 14, 19, 21, 30].map((century) => publishedText({ century }))).toEqual(
      ['I', 'IV', 'IX', 'XII', 'XIV', 'XIX', 'XXI', 'XXX'].map((number) => `${number}\u00A0в.`),
   )
})

test('the place in a series is a word up to ten, then a number', () => {
   expect([1, 2, 10, 11].map(placeInSeries)).toEqual([
      'First in the series',
      'Second in the series',
      'Tenth in the series',
      'Book 11 in the series',
   ])

   locale.value = 'ru'
   expect([2, 0, 1.5, 11].map(placeInSeries)).toEqual([
      'Вторая в серии',
      'Книга 0 в серии',
      'Книга 1,5 в серии',
      'Книга 11 в серии',
   ])
})
