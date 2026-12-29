import type { MaybeRefOrGetter } from 'vue'
import type { Status } from '#shared/books'
import { useMutation, useQuery, useQueryCache } from '@pinia/colada'
import { parseResponse } from 'hono/client'
import { api } from '~/lib/api'

export function useBookList(
   filter: MaybeRefOrGetter<{ search?: string; genre?: string; author?: string }>,
   enabled: MaybeRefOrGetter<boolean> = true,
) {
   return useQuery({
      key: () => ['books', 'list', toValue(filter)],
      query: async () => parseResponse(api.books.$get({ query: toValue(filter) })),
      enabled,
      // The grid stays while the next one loads.
      placeholderData: (previous) => previous,
   })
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
   return useQuery({
      key: () => ['books', 'series', toValue(id)],
      query: async () => parseResponse(api.series[':id'].$get({ param: { id: toValue(id) } })),
   })
}

export function useMyBooks() {
   return useQuery({ key: ['books', 'my'], query: async () => parseResponse(api.my.books.$get()) })
}

export function useAuthorPage(id: MaybeRefOrGetter<string>) {
   return useQuery({
      key: () => ['books', 'author', toValue(id)],
      query: async () => parseResponse(api.authors[':id'].$get({ param: { id: toValue(id) } })),
   })
}

export function useGenres() {
   return useQuery({ key: ['books', 'genres'], query: async () => parseResponse(api.genres.$get()) })
}

export function useAuthors() {
   return useQuery({ key: ['books', 'authors'], query: async () => parseResponse(api.authors.$get()) })
}

export type FilterBy = 'genre' | 'author'

// What the grid can be narrowed to; without books an option would lead to an empty page.
export function useFilterOptions() {
   const { data: genres } = useGenres()
   const { data: authors } = useAuthors()
   return {
      genre: computed(() => genres.value?.filter(({ books }) => books > 0) ?? []),
      author: computed(
         () =>
            authors.value?.filter(({ written }) => written > 0).map(({ id, name, written }) => ({ id, name, books: written })) ??
            [],
      ),
   }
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
   const { mutateAsync: setStatus } = useMutation({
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
   // The list of books hears of it when the reader closes.
   const openText = async (id: string, textId: string) =>
      parseResponse(api.my.books[':id'].opened.$put({ param: { id }, json: { textId } }))
   return { chooseText, openText, setStatus, setRating, pickedRating }
}
