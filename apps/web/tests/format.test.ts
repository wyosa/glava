import { expect, test } from 'bun:test'
import { readingTime } from '../app/lib/format'

test('the time to read is rounded: to five minutes, and from an hour on to half an hour', () => {
   expect(readingTime(1)).toBe('около 5 мин')
   expect(readingTime(20)).toBe('около 40 мин')
   expect(readingTime(31)).toBe('около 1 ч')
   expect(readingTime(45)).toBe('около 1,5 ч')
   expect(readingTime(159)).toBe('около 5 ч')
   expect(readingTime(474)).toBe('около 15 ч')
})
