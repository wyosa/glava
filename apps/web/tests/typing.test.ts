import { expect, test } from 'bun:test'
import { typeKey } from '../app/lib/typing'

// What is on the screen after these keys, one right after another.
const type = (...keys: string[]) => keys.reduce((typed, key) => typeKey(typed, key, typed !== '') ?? typed, '')

test('the words are typed, corrected and dropped', () => {
   expect(type('м', 'и', 'р')).toBe('мир')
   expect(type('и', ' ', 'м')).toBe('и м')
   expect(type('м', 'и', 'Backspace')).toBe('м')
   expect(type('м', 'и', 'Escape')).toBe('')
})

test('a letter after a pause starts anew, and Backspace still corrects what was typed', () => {
   expect(typeKey('толс', 'м', false)).toBe('м')
   expect(typeKey('толс', 'Backspace', false)).toBe('тол')
})

test('other keys stay with the browser', () => {
   for (const key of ['Shift', 'ArrowDown', 'F5', 'Tab', 'Enter', ' ', '/', 'Escape', 'Backspace']) {
      expect([key, typeKey('', key, false)]).toEqual([key, undefined])
   }
   expect(typeKey('толс', ' ', false)).toBeUndefined()
})
