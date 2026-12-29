import { expect, test } from 'bun:test'
import { placeIn, readyText, targetOf, textTitle, usualText } from '../app/lib/bookTexts'

const bookOf = (ids: string[], chosenTextId: string | null = null, lastTextId: string | null = null) => ({
   files: ids.map((id) => ({ id, type: 'epub' as const })),
   progress: { chosenTextId, lastTextId },
})

test('"Read" asks only when there is a choice and it is not remembered', () => {
   expect(readyText(bookOf([]))).toBeUndefined()
   expect(readyText(bookOf(['a']))?.id).toBe('a')
   expect(readyText({ ...bookOf(['a', 'b']), progress: null })).toBeUndefined()
   expect(readyText(bookOf(['a', 'b'], null, 'b'))).toBeUndefined()
   expect(readyText(bookOf(['a', 'b'], 'b'))?.id).toBe('b')
   expect(readyText(bookOf(['a', 'b'], 'gone'))).toBeUndefined()
})

test('a reader that is not told what to open takes what was read last', () => {
   expect(usualText(bookOf(['a', 'b']))?.id).toBe('a')
   expect(usualText(bookOf(['a', 'b'], null, 'b'))?.id).toBe('b')
   expect(usualText(bookOf(['a', 'b'], 'a', 'b'))?.id).toBe('a')
})

test('a place belongs to its text, and an answer of an older version tells of the only one', () => {
   const place = { cfi: 'cfi', section: null, at: null, updatedAt: '2026-12-29' }
   const old = { textCfi: 'old', textSection: 2, textAt: 0.5, updatedAt: '2026-12-28' }
   const progress = { ...old, texts: [{ ...place, fileId: 'a' }] }
   expect(placeIn(progress, 'a')).toMatchObject(place)
   expect(placeIn(progress, 'b')).toBeUndefined()
   expect(placeIn(null, 'a')).toBeUndefined()
   expect(placeIn(old, 'a')).toEqual({ cfi: 'old', section: 2, at: 0.5, updatedAt: '2026-12-28' })
   expect(targetOf(place)).toBe('cfi')
   expect(targetOf({ cfi: 'cfi', section: 2, at: 0.5 })).toEqual({ section: 2, at: 0.5 })
})

test('a text is called as the editor has named it, or as its file', () => {
   expect(textTitle({ title: null, name: 'Игрок.EPUB' })).toBe('Игрок')
   expect(textTitle({ title: 'Перевод Рудницкого', name: 'a.epub' })).toBe('Перевод Рудницкого')
})
