import type { EntryKey } from '@pinia/colada'
import { useInfiniteQuery } from '@pinia/colada'

interface Part {
   books: { id: string }[]
   total: number
   next: number | null
}

interface Options<Answer extends Part> {
   key: EntryKey
   // The first part has no place in its address: this is the one that opens without a network, see pwa.ts.
   load: (query: { from?: string }) => Promise<Answer>
   enabled?: boolean
   staleTime?: number
   placeholderData?: (previous: { pages: Answer[]; pageParams: number[] } | undefined) => typeof previous
}

// A step back finds the list as long as it was, also after an hour in a book: a short one could not return to its place.
const KEPT = 60 * 60_000

// useParts holds a long list of books, which comes from the server a part at a time. AppMore at its end asks for the next.
export function useParts<Answer extends Part>(options: () => Options<Answer>) {
   const { data, error, isPlaceholderData, asyncStatus, hasNextPage, refetch, loadNextPage } = useInfiniteQuery(() => {
      const { load, ...rest } = options()
      return {
         ...rest,
         query: async ({ pageParam }: { pageParam: number }) => load(pageParam === 0 ? {} : { from: String(pageParam) }),
         initialPageParam: 0,
         getNextPageParam: ({ next }: Answer) => next,
         gcTime: KEPT,
      }
   })
   const first = computed(() => data.value?.pages[0])
   // A new book on top moves the others down, and the last one of a part comes again in the next.
   const books = computed(
      () =>
         data.value && [
            ...new Map(
               data.value.pages.flatMap((part): Answer['books'][number][] => part.books).map((book) => [book.id, book]),
            ).values(),
         ],
   )
   async function loadMore(): Promise<void> {
      await loadNextPage()
      // The list has changed since its first part came: a book that is gone has moved another one past the border.
      if (data.value?.pages.at(-1)?.total !== first.value?.total) {
         await refetch()
      }
   }
   return {
      first,
      books,
      total: computed(() => first.value?.total),
      error,
      asyncStatus,
      isPlaceholderData,
      refetch,
      // For AppMore.
      rest: computed(() => ({
         shown: books.value?.length ?? 0,
         hasMore: hasNextPage.value || (data.value === undefined && error.value !== null),
         busy: asyncStatus.value === 'loading',
         error: error.value,
      })),
      loadMore,
   }
}
