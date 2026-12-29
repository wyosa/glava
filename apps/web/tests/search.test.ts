import type { ReadSection } from '../app/lib/bookSearch'
import { expect, test } from 'bun:test'
import { findIn, MOST_FOUND, toPlain } from '../app/lib/bookSearch'

const section = (n: number, text: string, chapters: ReadSection['chapters'] = []): ReadSection => ({
   section: n,
   text,
   plain: toPlain(text),
   chapters: [{ title: '', at: -1 }, ...chapters],
})
const text = 'Зелёная лампа горела\n   всю ночь. ЗЕЛЕНАЯ лампа погасла.'
const book = [
   section(0, 'Обложка'),
   section(3, text, [
      { title: 'Глава 1', at: 0 },
      { title: 'Глава 2', at: 34 },
   ]),
]

test('finds words whatever the letters, «ё» and the line ends', () => {
   const found = findIn(book, 'зеленая Лампа')
   expect(found.map(({ section: n, from, to, match }) => [n, from, to, match])).toEqual([
      [3, 0, 13, 'Зелёная лампа'],
      [3, 34, 47, 'ЗЕЛЕНАЯ лампа'],
   ])
   expect(found.map(({ chapter }) => chapter)).toEqual(['Глава 1', 'Глава 2'])
   expect(findIn(book, 'горела всю')[0]).toMatchObject({ match: 'горела всю', after: ' ночь. ЗЕЛЕНАЯ лампа' })
})

test('one letter finds nothing, and the signs of a pattern are only signs', () => {
   expect(findIn(book, 'а')).toEqual([])
   expect(findIn(book, 'ночь.*')).toEqual([])
   expect(findIn([section(0, 'Что? (Да)')], '? (д')).toHaveLength(1)
})

test('a frequent word gives only the first places', () => {
   expect(findIn([section(0, 'да нет '.repeat(500))], 'да')).toHaveLength(MOST_FOUND)
})
