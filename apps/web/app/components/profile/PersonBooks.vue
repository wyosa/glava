<script setup lang="ts">
import type { Status } from '#shared/books'
import type { CardLike } from '~/lib/types'
import BookGrid from '~/components/books/BookGrid.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppCount from '~/components/ui/AppCount.vue'
import AppMore from '~/components/ui/AppMore.vue'
import { useColumns } from '~/composables/useColumns'
import { usePersonShelf } from '~/composables/usePeople'
import { t } from '~/lib/i18n'

// The first line of a person's books and a button that opens the rest. books are the first of them, total is how many there are.
const { address, status, books, total } = defineProps<{
   title: string
   address: string
   status: Status
   books: CardLike[]
   total: number
}>()

const columns = useColumns(useTemplateRef('grid'))
// An open list stays open when the person comes back from a book.
const isOpen = useState(`person-books:${address}:${status}`, () => false)
const { books: all, rest, loadMore } = usePersonShelf(() => ({ address, status }), isOpen)
const shown = computed(() => (isOpen.value ? (all.value ?? books) : books.slice(0, columns.value)))
const isCut = computed(() => !isOpen.value && columns.value > 0 && total > columns.value)
</script>

<template>
   <section>
      <h2 class="mb-5 text-lg font-bold md:text-xl">{{ title }}&nbsp;<AppCount :n="total" /></h2>
      <BookGrid ref="grid" :books="shown" personal />
      <AppMore v-if="isOpen" v-bind="rest" @more="loadMore()" />
      <AppButton v-if="isCut" variant="soft" class="mx-auto mt-6 flex" @click="isOpen = true">{{
         t('common.showMore')
      }}</AppButton>
   </section>
</template>
