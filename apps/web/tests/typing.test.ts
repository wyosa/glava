import { expect, test } from 'bun:test'
import { fitting, typeKey } from '../app/lib/typing'

const books = [
   { id: 'karenina', title: 'Анна Каренина', authors: 'Лев Толстой' },
   { id: 'peace', title: 'Война и мир', authors: 'Лев Толстой' },
   { id: 'trees', title: 'Ёлка', authors: '' },
]
const found = (typed: string) => [...fitting(books, typed)]
// What is on the screen after these keys, one right after another.
const type = (...keys: string[]) => keys.reduce((typed, key) => typeKey(typed, key, typed !== '') ?? typed, '')

test('a book fits when every typed word starts a word of its title or author', () => {
   expect(found('толс')).toEqual(['karenina', 'peace'])
   expect(found('ТОЛСТОЙ ан')).toEqual(['karenina'])
   expect(found('елк')).toEqual(['trees'])
   // «на» is inside «Анна», and a letter inside a word would leave almost every book lit.
   expect(found('на')).toEqual([])
})

test('the words are typed, corrected and dropped', () => {
   expect(type('м', 'и', 'р')).toBe('мир')
   expect(type('и', ' ', 'м')).toBe('и м')
   expect(type('м', 'и', 'Backspace')).toBe('м')
   expect(type('м', 'и', 'Escape')).toBe('')
})

test('a letter starts anew once the words have left the screen, and Backspace still corrects them', () => {
   expect(typeKey('толс', 'м', false)).toBe('м')
   expect(typeKey('толс', 'Backspace', false)).toBe('тол')
})

test('other keys stay with the browser', () => {
   for (const key of ['Shift', 'ArrowDown', 'F5', 'Tab', 'Enter', ' ', '/', 'Escape', 'Backspace']) {
      expect([key, typeKey('', key, false)]).toEqual([key, undefined])
   }
   expect(typeKey('толс', ' ', false)).toBeUndefined()
})
