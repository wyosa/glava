<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { CardLike } from '~/lib/types'
import { IconChevronRight } from '@tabler/icons-vue'
import BookCard from '~/components/books/BookCard.vue'
import { useColumns } from '~/composables/useColumns'
import { t } from '~/lib/i18n'

// One line of the books of an author or of a series. When they do not fit, its last place leads to all of them.
const { books } = defineProps<{ books: CardLike[]; to: RouteLocationRaw; numbered?: boolean }>()

const columns = useColumns(useTemplateRef('line'))
const hasMore = computed(() => columns.value > 0 && books.length > columns.value)
const shown = computed(() => books.slice(0, hasMore.value ? columns.value - 1 : columns.value))
</script>

<template>
   <div
      ref="line"
      class="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-x-4 md:grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] md:gap-x-5"
   >
      <BookCard v-for="book in shown" :key="book.id" :book="book" :numbered="numbered" small />
      <NuxtLink
         v-if="hasMore"
         :to="to"
         class="flex aspect-2/3 flex-col items-center justify-center gap-3 self-end rounded-xl bg-surface p-2 text-center text-sm font-semibold text-primary transition hover:bg-soft"
      >
         <span class="grid size-10 place-items-center rounded-full bg-raised"><IconChevronRight class="size-5" /></span>
         {{ t('common.showMore') }}
      </NuxtLink>
   </div>
</template>
