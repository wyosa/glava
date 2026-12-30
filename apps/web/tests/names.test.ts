import { expect, test } from 'bun:test'
import { matching, startingWith } from '../app/lib/matching'

const rows = ['Исторический роман', 'Лев Толстой', 'Роман', 'Роман в стихах', 'Сёстры'].map((name) => ({ name }))
const found = (query: string) => matching(rows, query).map(({ name }) => name)

test('an empty search keeps every name in its place', () => {
   expect(found(' ')).toEqual(rows.map(({ name }) => name))
})

test('the closest name comes first', () => {
   expect(found('роман')).toEqual(['Роман', 'Роман в стихах', 'Исторический роман'])
})

test('words are found in any order, in any case and without «ё»', () => {
   expect(found('толстой лев')).toEqual(['Лев Толстой'])
   expect(found('СЕСТРЫ')).toEqual(['Сёстры'])
})

test('a name nobody has is not found', () => {
   expect(found('детектив')).toEqual([])
})

test('the search of books names an author by the beginnings of words, in any order', () => {
   const authors = ['Харуки Мураками', 'Лев Толстой', 'Пётр Клеменс', 'Gabriel García Márquez'].map((name) => ({ name }))
   const named = (query: string) => startingWith(authors, query).map(({ name }) => name)
   expect(named('мураками')).toEqual(['Харуки Мураками'])
   expect(named('мур, хар')).toEqual(['Харуки Мураками'])
   expect(named('ПЕТР')).toEqual(['Пётр Клеменс'])
   expect(named('garcia')).toEqual(['Gabriel García Márquez'])
   // «Клеменс» only has these letters inside, and nobody has written «Норвежский лес» under such a name.
   expect(named('лем')).toEqual([])
   expect(named('мураками лес')).toEqual([])
   expect(named(' – ')).toEqual([])
})
