<script setup lang="ts">
import type { CardLike } from '~/lib/types'
import BookCard from '~/components/books/BookCard.vue'

// found: the books that fit what is being typed. The others stay in their places, dim and out of use.
const { books, found } = defineProps<{
   books: CardLike[]
   found?: Set<string> | undefined
   personal?: boolean
   editing?: boolean
   numbered?: boolean
}>()
const grid = useTemplateRef<HTMLElement>('grid')

const isOnScreen = (card: Element): boolean => {
   const { top, bottom } = card.getBoundingClientRect()
   const middle = (top + bottom) / 2
   return middle > 0 && middle < window.innerHeight
}

// What was found may lie far below the screen, and then the whole screen would only go dim.
watch(
   () => found,
   () => {
      const cards = [...(grid.value?.children ?? [])].filter((_, index) => found?.has(books[index]?.id ?? ''))
      if (!cards.some(isOnScreen)) {
         cards[0]?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }
   },
   { flush: 'post' },
)
</script>

<!-- Covers differ in height: a card takes two rows, so the books of a line stand on one shelf and their titles align. -->
<template>
   <div
      ref="grid"
      class="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-x-5 gap-y-7 md:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] md:gap-x-8 md:gap-y-11"
   >
      <BookCard
         v-for="book in books"
         :key="book.id"
         :book="book"
         :personal="personal"
         :editing="editing"
         :numbered="numbered"
         :inert="found !== undefined && !found.has(book.id)"
         class="transition duration-200 inert:opacity-15 inert:grayscale"
      />
   </div>
</template>
