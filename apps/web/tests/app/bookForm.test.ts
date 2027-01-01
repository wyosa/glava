import type { Suggestion } from '~/lib/types'
import { expect, test } from 'bun:test'
import { emptyBook, withSuggestion } from '~/lib/bookForm'

const suggestion: Suggestion = { ...emptyBook(), cover: null }

test('a suggested year takes the place of a century, and the other way round', () => {
   const epic = { ...emptyBook(), century: -8 }
   expect(withSuggestion(epic, { ...suggestion, year: -750 })).toMatchObject({ year: -750, century: null })
   expect(withSuggestion({ ...emptyBook(), year: -750 }, { ...suggestion, century: -8 })).toMatchObject({
      year: null,
      century: -8,
   })
   expect(withSuggestion(epic, suggestion)).toMatchObject({ year: null, century: -8 })
})
