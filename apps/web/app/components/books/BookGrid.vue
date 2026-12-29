<script setup lang="ts">
import type { CardLike } from '~/lib/types'
import BookCard from '~/components/books/BookCard.vue'
import { useJobs } from '~/composables/useJobs'

const { books } = defineProps<{ books: CardLike[]; personal?: boolean; editing?: boolean; numbered?: boolean }>()

const { jobOf } = useJobs()
const grid = useTemplateRef('grid')
// The cards that are about to go, with their places on the screen; off the screen a card has none.
let going = new Map<HTMLElement, Record<string, string> | undefined>()

// The places are read before anything moves. A cover lower than its neighbours starts below the top of its card.
onBeforeUpdate(() => {
   const staying = new Set(books.map(({ id }) => id))
   const cards = [...((grid.value?.$el as Element | undefined)?.querySelectorAll<HTMLElement>(':scope > [data-book]') ?? [])]
   going = new Map(
      cards
         .filter(({ dataset }) => !staying.has(dataset.book ?? ''))
         .map((card) => {
            const { left, top, bottom, width } = card.getBoundingClientRect()
            const paddingTop = (card.firstElementChild?.getBoundingClientRect().top ?? top) - top
            const place = { left: `${left}px`, top: `${top}px`, width: `${width}px`, paddingTop: `${paddingTop}px` }
            return [card, bottom > 0 && top < window.innerHeight ? place : undefined]
         }),
   )
})

// A card that goes fades out where it was, but out of the grid: the others close up at the same time and need not wait.
// It is fixed to the screen, so the page may become shorter or go back to its top meanwhile. The first card to go takes all
// of them out: one by one they would make the browser lay out a page of a thousand books a thousand times.
function lift(): void {
   for (const [card, place] of going) {
      Object.assign(card.style, place === undefined ? { display: 'none' } : { ...place, position: 'fixed' })
   }
   going.clear()
}
</script>

<!-- Covers differ in height: a card takes two rows, so the books of a line stand on one shelf and their titles align. -->
<template>
   <TransitionGroup
      ref="grid"
      tag="div"
      enter-active-class="transition-opacity duration-300 ease-out"
      enter-from-class="opacity-0"
      leave-active-class="pointer-events-none transition-opacity duration-200 ease-out"
      leave-to-class="opacity-0"
      move-class="z-1 transition-transform duration-400 ease-in-out"
      class="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-x-5 gap-y-7 md:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] md:gap-x-8 md:gap-y-11"
      @before-leave="lift"
   >
      <BookCard
         v-for="book in books"
         :key="book.id"
         :data-book="book.id"
         :book="book"
         :personal="personal"
         :editing="editing"
         :numbered="numbered"
         :job="jobOf(book.id)"
      />
   </TransitionGroup>
</template>
