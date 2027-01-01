import type { InferRequestType, InferResponseType } from 'hono/client'
import type { api } from '~/lib/api'

export type Book = InferResponseType<(typeof api.books)[':id']['$get']>
export type Card = Book['more'][number]
export type Person = InferResponseType<(typeof api.people)[':address']['$get']>
export type PersonNow = NonNullable<InferResponseType<(typeof api.people)[':address']['now']['$get'], 200>['now']>
export type PictureChange = NonNullable<InferRequestType<typeof api.people.me.$put>['json']['banner']>
export type Suggestion = InferResponseType<(typeof api.editor.books)[':id']['suggest']['$post'], 200>
export type EditorState = InferResponseType<(typeof api.editor.books)[':id']['chapters']['$get']>
export type ActiveJob = InferResponseType<typeof api.editor.jobs.$get>[number]
export type Author = InferResponseType<typeof api.authors.$get>[number]
export type AuthorPage = InferResponseType<(typeof api.authors)[':id']['$get'], 200>

// What a cover and a card need: the grids of the public page know less about a book.
export type CardLike = Pick<Card, 'id' | 'title' | 'cover' | 'authors'> & Partial<Card>
