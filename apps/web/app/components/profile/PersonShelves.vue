<script setup lang="ts">
import type { Status } from '#shared/books'
import type { MessageKey } from '~/lib/i18n'
import type { CardLike, Person } from '~/lib/types'
import BookCard from '~/components/books/BookCard.vue'
import PersonBooks from '~/components/profile/PersonBooks.vue'
import AppCount from '~/components/ui/AppCount.vue'
import { useColumns } from '~/composables/useColumns'
import { useJobs } from '~/composables/useJobs'
import { t } from '~/lib/i18n'

// The books of a person by their status. Shelves that fit in one line stand side by side in it.
const { person } = defineProps<{ person: Person }>()

interface Shelf {
   status: Status
   title: string
   books: CardLike[]
   total: number
}

// In the order of the library: the two that stay short come first and meet in one line, the one that only grows goes after them.
const titles: [Status, MessageKey][] = [
   ['reading', 'person.reads'],
   ['want', 'person.want'],
   ['done', 'statuses.done'],
   ['dropped', 'statuses.dropped'],
]
const shelves = computed(() =>
   titles
      .map(([status, title]): Shelf => ({ status, title: t(title), books: person[status], total: person.totals[status] }))
      .filter(({ total }) => total > 0),
)

const columns = useColumns(useTemplateRef('ruler'))
const { jobOf } = useJobs()
const lines = computed(() => {
   const packed: [Shelf, ...Shelf[]][] = []
   let left = 0
   for (const shelf of columns.value > 0 ? shelves.value : []) {
      const line = packed.at(-1)
      if (line !== undefined && shelf.total <= left) {
         line.push(shelf)
      } else {
         packed.push([shelf])
         left = columns.value
      }
      left -= shelf.total
   }
   return packed
})
</script>

<template>
   <div>
      <!-- It is empty to count right: a heading over several books would keep their columns in a window that gets narrower. -->
      <div ref="ruler" class="book-columns grid" />
      <template v-for="line in lines" :key="line[0].status">
         <PersonBooks v-if="line[0].total > columns" v-bind="line[0]" :address="person.id" class="mt-9" />
         <!-- The headings are one row and the books below another, so all the books of the line stand level. -->
         <div v-else class="book-columns mt-9 grid">
            <template v-for="{ status, title, books, total } in line" :key="status">
               <h2 class="row-start-1 mb-5 self-end text-lg font-bold md:text-xl" :style="{ gridColumn: `span ${total}` }">
                  {{ title }}&nbsp;<AppCount :n="total" />
               </h2>
               <BookCard v-for="book in books" :key="book.id" :book="book" :job="jobOf(book.id)" personal class="row-start-2" />
            </template>
         </div>
      </template>
   </div>
</template>
