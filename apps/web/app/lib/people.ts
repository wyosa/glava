import type { AuthorRole } from '#shared/books'
import { AUTHOR_ROLES } from '#shared/books'

// authorNames leaves out who only translated the book or reads it aloud.
export const authorNames = (authors: { name: string; role: AuthorRole }[]): string =>
   authors
      .filter(({ role }) => role === 'author')
      .map(({ name }) => name)
      .join(', ')

// byRole puts everybody who did the same for a book together: the authors first, then who translated it and who reads it aloud.
export const byRole = <Person extends { role: AuthorRole }>(people: Person[]): { role: AuthorRole; people: Person[] }[] =>
   AUTHOR_ROLES.map((role) => ({ role, people: people.filter((person) => person.role === role) })).filter(
      (group) => group.people.length > 0,
   )

// pageOf is the public page of a person: at the address they made, or at the one everybody has.
export function pageOf({ id, handle }: { id: string; handle?: string | null }) {
   return typeof handle === 'string'
      ? { name: 'handle' as const, params: { handle } }
      : { name: 'people-id' as const, params: { id } }
}
