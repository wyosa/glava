<script setup lang="ts">
import type { CardLike } from '~/lib/types'
import BookGrid from '~/components/books/BookGrid.vue'
import AppButton from '~/components/ui/AppButton.vue'
import { useColumns } from '~/composables/useColumns'
import { t } from '~/lib/i18n'

// The first line of a person's books and a button that opens the rest.
// name tells this list from the others: an open one stays open when the person comes back from a book.
const { books, name } = defineProps<{ title: string; books: CardLike[]; name: string }>()

const columns = useColumns(useTemplateRef('grid'))
const isOpen = useState(`person-books:${name}`, () => false)
const shown = computed(() => (isOpen.value ? books : books.slice(0, columns.value)))
const hasMore = computed(() => columns.value > 0 && books.length > shown.value.length)
</script>

<template>
   <section>
      <h2 class="mb-5 text-xl font-bold">
         {{ title }} <span class="font-medium text-muted">{{ books.length }}</span>
      </h2>
      <BookGrid ref="grid" :books="shown" personal />
      <AppButton v-if="hasMore" variant="soft" class="mx-auto mt-6 flex" @click="isOpen = true">{{
         t('common.showMore')
      }}</AppButton>
   </section>
</template>
