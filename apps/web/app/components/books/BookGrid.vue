<script setup lang="ts">
import type { CardLike } from '~/lib/types'
import BookCard from '~/components/books/BookCard.vue'

defineProps<{ books: CardLike[]; personal?: boolean; editing?: boolean; numbered?: boolean }>()
</script>

<!-- Covers differ in height: a card takes two rows, so the books of a line stand on one shelf and their titles align. -->
<template>
   <div
      class="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-x-5 gap-y-7 md:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] md:gap-x-8 md:gap-y-11"
   >
      <BookCard v-for="book in books" :key="book.id" :book="book" :personal="personal" :editing="editing" :numbered="numbered" />
   </div>
</template>
