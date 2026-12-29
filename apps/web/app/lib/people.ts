import type { AuthorRole } from '#shared/books'

export const authorRoleNames: Record<AuthorRole, string> = {
   author: 'Автор',
   translator: 'Перевод',
   narrator: 'Читает',
}

// authorNames leaves out who only translated the book or reads it aloud.
export const authorNames = (authors: { name: string; role: AuthorRole }[]): string =>
   authors
      .filter(({ role }) => role === 'author')
      .map(({ name }) => name)
      .join(', ')

// pageOf is the public page of a person: at the address they made, or at the one everybody has.
export function pageOf({ id, handle }: { id: string; handle?: string | null }) {
   return typeof handle === 'string'
      ? { name: 'handle' as const, params: { handle } }
      : { name: 'people-id' as const, params: { id } }
}
