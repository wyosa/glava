import { expect, test } from 'bun:test'
import { byRole } from '../app/lib/people'
import { bookTitle, playingTitle } from '../app/lib/titles'

const martin = { name: 'Джордж Мартин', role: 'author' } as const

test('a book is named by its author, title and year', () => {
   expect(bookTitle({ title: 'Битва королей', year: 2008, century: null, authors: [martin] })).toBe(
      'Джордж Мартин. Битва королей (2008)',
   )
})

test('a work of an unknown year is named with its century', () => {
   const authors = [{ name: 'Гомер', role: 'author' as const }]
   expect(bookTitle({ title: 'Одиссея', year: null, century: -8, authors })).toBe('Гомер. Одиссея (8th\u00A0c.\u00A0BC)')
})

test('a book without a year or an author is named by the rest', () => {
   expect(bookTitle({ title: 'Битва королей', year: null, century: null, authors: [martin] })).toBe(
      'Джордж Мартин. Битва королей',
   )
   expect(bookTitle({ title: 'Битва королей', year: 2008, century: null, authors: [] })).toBe('Битва королей (2008)')
})

test('the name of a book has all its authors, but no translators or narrators', () => {
   const authors = [
      { name: 'Аркадий Стругацкий', role: 'author' },
      { name: 'Иван Петров', role: 'narrator' },
      { name: 'Борис Стругацкий', role: 'author' },
      { name: 'Анна Иванова', role: 'translator' },
   ] as const
   expect(bookTitle({ title: 'Пикник на обочине', year: 1972, century: null, authors: [...authors] })).toBe(
      'Аркадий Стругацкий, Борис Стругацкий. Пикник на обочине (1972)',
   )
})

test('people with the same role stand together, the authors first', () => {
   const arkady = { name: 'Аркадий Стругацкий', role: 'author' } as const
   const ivan = { name: 'Иван Петров', role: 'narrator' } as const
   const boris = { name: 'Борис Стругацкий', role: 'author' } as const
   expect(byRole([ivan, arkady, boris])).toEqual([
      { role: 'author', people: [arkady, boris] },
      { role: 'narrator', people: [ivan] },
   ])
   expect(byRole([])).toEqual([])
})

test('the chapter that plays goes before its book', () => {
   expect(playingTitle('Глава 1', 'Триумфальная арка')).toBe('Глава 1 / Триумфальная арка')
   expect(playingTitle(undefined, 'Триумфальная арка')).toBe('Триумфальная арка')
})
