import type { MaybeRefOrGetter } from 'vue'
import type { Status } from '#shared/books'
import type { BookFilter } from '~/lib/bookFilter'
import { useMutation, useQuery, useQueryCache } from '@pinia/colada'
import { parseResponse } from 'hono/client'
import { useParts } from '~/composables/useParts'
import { api } from '~/lib/api'

interface BookWish extends BookFilter {
   search?: string | undefined
}

export function useBookList(wish: MaybeRefOrGetter<BookWish>, enabled: MaybeRefOrGetter<boolean> = true) {
   return useParts(() => {
      const wanted = toValue(wish)
      return {
         key: ['books', 'list', { ...wanted }],
         load: async (from) => parseResponse(api.catalog.$get({ query: { ...wanted, ...from } })),
         enabled: toValue(enabled),
         // The grid stays while the next one loads.
         placeholderData: (previous) => previous,
      }
   })
}

// How many books have a text, a recording or nothing yet.
export function useHoldings() {
   return useQuery({ key: ['books', 'holdings'], query: async () => parseResponse(api.catalog.files.$get()) })
}

export const bookQuery = (id: string) => ({
   key: ['books', 'one', id],
   query: async () => parseResponse(api.books[':id'].$get({ param: { id } })),
})

export function useBook(id: MaybeRefOrGetter<string>) {
   return useQuery(() => bookQuery(toValue(id)))
}

// The phrases of the recording in a text. They change only with the files of the book.
export const linksQuery = (id: string, text: string) => ({
   key: ['links', id, text],
   query: async () => parseResponse(api.my.books[':id'].links[':text'].$get({ param: { id, text } })),
   staleTime: 5 * 60_000,
})

export function useSeriesPage(id: MaybeRefOrGetter<string>) {
   return useParts(() => {
      const param = { id: toValue(id) }
      return {
         key: ['books', 'series', param.id],
         load: async (query) => parseResponse(api.series[':id'].$get({ param, query })),
      }
   })
}

// Every book with a mark of the person at once. Only the list of what is kept on the device needs it.
export function useMyBooks(enabled: MaybeRefOrGetter<boolean>) {
   return useQuery({ key: ['books', 'my'], query: async () => parseResponse(api.my.books.$get()), enabled })
}

export function useShelf(status: MaybeRefOrGetter<Status>) {
   return useParts(() => {
      const param = { status: toValue(status) }
      return {
         key: ['books', 'shelf', param.status],
         load: async (query) => parseResponse(api.my.shelves[':status'].$get({ param, query })),
      }
   })
}

// How many books stand on every shelf of the person.
export function useShelves() {
   return useQuery({ key: ['books', 'shelves'], query: async () => parseResponse(api.my.shelves.$get()) })
}

export function useAuthorPage(id: MaybeRefOrGetter<string>) {
   return useParts(() => {
      const param = { id: toValue(id) }
      return {
         key: ['books', 'author', param.id],
         load: async (query) => parseResponse(api.authors[':id'].$get({ param, query })),
      }
   })
}

export function useGenres() {
   return useQuery({ key: ['books', 'genres'], query: async () => parseResponse(api.genres.$get()) })
}

export function useAuthors(enabled: MaybeRefOrGetter<boolean> = true) {
   return useQuery({ key: ['books', 'authors'], query: async () => parseResponse(api.authors.$get()), enabled })
}

export type FilterBy = 'genre' | 'author'

// What the grid can be narrowed to; without books an option would lead to an empty page.
export function useFilterOptions(by: FilterBy) {
   const { data, error, refetch } = by === 'genre' ? useGenres() : useAuthors()
   const options = computed(() =>
      data.value
         ?.map(({ id, name, books, written = books }: { id: string; name: string; books: number; written?: number }) => ({
            id,
            name,
            books: written,
         }))
         .filter(({ books }) => books > 0),
   )
   return { options, error, refetch }
}

// Every key of a book starts with 'books', so one call refreshes whatever a change shows up in.
export function useRefreshBooks() {
   const cache = useQueryCache()
   return async () => cache.invalidateQueries({ key: ['books'] })
}

export function useBookMarks() {
   const onSettled = useRefreshBooks()
   // A text opens at once from now on; without one the person is asked again.
   const { mutateAsync: chooseText } = useMutation({
      mutation: async ({ id, textId }: { id: string; textId: string | null }) =>
         parseResponse(api.my.books[':id'].chosen.$put({ param: { id }, json: { textId } })),
      onSettled,
   })
   const {
      mutateAsync: setStatus,
      variables: marked,
      isLoading: isMarking,
   } = useMutation({
      mutation: async ({ id, status }: { id: string; status: Status | null }) =>
         parseResponse(api.my.books[':id'].status.$put({ param: { id }, json: { status } })),
      onSettled,
   })
   const {
      mutateAsync: setRating,
      variables,
      isLoading,
   } = useMutation({
      mutation: async ({ id, value }: { id: string; value: number | null }) =>
         parseResponse(api.my.books[':id'].rating.$put({ param: { id }, json: { value } })),
      onSettled,
   })
   // What was just picked, until the book comes back with it: without this the stars blink with the old rating.
   const pickedRating = computed(() => (isLoading.value ? variables.value?.value : undefined))
   // The same for the heart: a long list comes back part by part.
   const pickedStatus = computed(() => (isMarking.value ? marked.value?.status : undefined))
   // The list of books hears of it when the reader closes.
   const openText = async (id: string, textId: string) =>
      parseResponse(api.my.books[':id'].opened.$put({ param: { id }, json: { textId } }))
   return { chooseText, openText, setStatus, setRating, pickedRating, pickedStatus }
}
