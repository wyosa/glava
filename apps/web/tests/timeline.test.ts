import { expect, test } from 'bun:test'
import { inBook, segmentsOf, trackAt, tracksOf } from '../app/lib/timeline'

const files = [
   { id: 'a', name: 'Часть 1.mp3', durationMs: 60_000 },
   { id: 'b', name: 'Часть 2.mp3', durationMs: 90_000 },
]

test('files without chapters are chapters', () => {
   expect(segmentsOf(files, [])).toEqual([
      { title: 'Часть 1', start: 0, end: 60_000 },
      { title: 'Часть 2', start: 60_000, end: 150_000 },
   ])
})

test('chapters cover the book without gaps', () => {
   const chapters = [
      { fileId: 'a', startMs: 1200, title: 'Глава 1' },
      { fileId: 'a', startMs: 30_000, title: 'Глава 2' },
      { fileId: 'b', startMs: 20_000, title: 'Глава 3' },
   ]
   expect(segmentsOf(files, chapters)).toEqual([
      { title: 'Глава 1', start: 0, end: 30_000 },
      { title: 'Глава 2', start: 30_000, end: 60_000 },
      { title: 'Beginning', start: 60_000, end: 80_000 },
      { title: 'Глава 3', start: 80_000, end: 150_000 },
   ])
})

test('a moment of the book and a moment of a file are one moment', () => {
   const tracks = tracksOf(files)
   expect(trackAt(tracks, 59_999)?.id).toBe('a')
   expect(trackAt(tracks, 60_000)?.id).toBe('b')
   expect(inBook(tracks, 'b', 5000)).toBe(65_000)
   expect(inBook(tracks, 'gone', 5000)).toBeUndefined()
})
