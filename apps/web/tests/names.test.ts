import { expect, test } from 'bun:test'
import { matching } from '../app/lib/matching'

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
