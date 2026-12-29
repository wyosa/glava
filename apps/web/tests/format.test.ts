import { expect, test } from 'bun:test'
import { readingTime, yearText } from '../app/lib/format'

test('the time to read is rounded: to five minutes, and from an hour on to half an hour', () => {
   expect(readingTime(1)).toBe('about 5 min')
   expect(readingTime(20)).toBe('about 40 min')
   expect(readingTime(31)).toBe('about 1 h')
   expect(readingTime(45)).toBe('about 1.5 h')
   expect(readingTime(159)).toBe('about 5 h')
   expect(readingTime(474)).toBe('about 15 h')
})

test('a year before our era says so', () => {
   expect(yearText(1996)).toBe('1996')
   expect(yearText(-442)).toBe('442\u00A0BC')
})
