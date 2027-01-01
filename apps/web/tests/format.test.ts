import { expect, test } from 'bun:test'
import { percentRead, publishedText, readingTime, yearText } from '../app/lib/format'

test('the time to read is rounded: to five minutes, and from an hour on to half an hour', () => {
   expect(readingTime(1)).toBe('about 5 min')
   expect(readingTime(20)).toBe('about 40 min')
   expect(readingTime(31)).toBe('about 1 h')
   expect(readingTime(45)).toBe('about 1.5 h')
   expect(readingTime(159)).toBe('about 5 h')
   expect(readingTime(474)).toBe('about 15 h')
})

test('the first pages of a thick book are one percent, not none', () => {
   expect(percentRead(0)).toBe(0)
   expect(percentRead(0.0007)).toBe(1)
   expect(percentRead(0.0824)).toBe(8)
   expect(percentRead(1)).toBe(100)
})

test('a year before our era says so', () => {
   expect(yearText(1996)).toBe('1996')
   expect(yearText(-442)).toBe('442\u00A0BC')
})

test('a book is dated by its year, or by the century when nobody knows the year', () => {
   expect(publishedText({ year: 1866, century: null }, 'long')).toBe('1866')
   expect(publishedText({ year: null, century: -8 }, 'long')).toBe('8th\u00A0century\u00A0BC')
   expect(publishedText({ year: null, century: -8 })).toBe('8th\u00A0c.\u00A0BC')
   expect([1, 2, 3, 11, 12, 21].map((century) => publishedText({ century }))).toEqual(
      ['1st', '2nd', '3rd', '11th', '12th', '21st'].map((number) => `${number}\u00A0c.`),
   )
   expect(publishedText({ year: null, century: null })).toBeUndefined()
   // A card an older app has kept on the device.
   expect(publishedText({ year: null })).toBeUndefined()
})
