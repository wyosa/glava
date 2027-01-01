export const STATUSES = ['want', 'reading', 'done', 'dropped'] as const
export type Status = (typeof STATUSES)[number]

export const RATING = { min: 0.5, max: 5, step: 0.5 } as const

export const AUTHOR_ROLES = ['author', 'translator', 'narrator'] as const
export type AuthorRole = (typeof AUTHOR_ROLES)[number]

export interface NamedBook {
   title: string
   authors: { name: string; role: AuthorRole }[]
}

// isNamed tells whether a book can be recognised without its files: by the title and the author.
export function isNamed({ title, authors }: NamedBook): boolean {
   return title.trim() !== '' && authors.some(({ name, role }) => role === 'author' && name.trim() !== '')
}

export const FILE_TYPES = ['epub', 'audio'] as const
export type FileType = (typeof FILE_TYPES)[number]

// What an editor looks for among the books: those with a text, with a recording or with nothing yet.
export const HOLDINGS = ['text', 'audio', 'none'] as const
export type Holding = (typeof HOLDINGS)[number]

export const AUDIO_EXTENSIONS = ['mp3', 'm4a', 'm4b', 'aac']

export function fileTypeOf(name: string): FileType | undefined {
   const extension = name.split('.').pop()?.toLowerCase() ?? ''
   if (extension === 'epub') {
      return 'epub'
   }
   return AUDIO_EXTENSIONS.includes(extension) ? 'audio' : undefined
}

// plain makes texts comparable: «Ёлка» and «елка» are one word.
export function plain(text: string): string {
   return text.trim().toLowerCase().replaceAll('ё', 'е')
}

// wordsOf leaves out the signs: a search looks only for the words.
export const wordsOf = (text: string): string[] => plain(text).match(/[\p{L}\p{N}]+/gu) ?? []
