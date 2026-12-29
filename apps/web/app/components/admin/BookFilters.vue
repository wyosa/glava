<script setup lang="ts">
import type { BookFilter } from '~/lib/bookFilter'
import FilterGroup from '~/components/admin/FilterGroup.vue'
import FilterRow from '~/components/admin/FilterRow.vue'
import { useBookList, useFilterOptions } from '~/composables/useBooks'
import { FILE_FILTERS } from '~/lib/bookFilter'

defineProps<{ isWhole: boolean }>()
const emit = defineEmits<{ reset: [] }>()
const filter = defineModel<BookFilter>({ required: true })

const { data: books } = useBookList({})
const { genre: genres, author: authors } = useFilterOptions()
const files = computed(() => FILE_FILTERS.map(({ id, name, fits }) => ({ id, name, books: books.value?.filter(fits).length })))
</script>

<template>
   <div class="space-y-5">
      <FilterRow name="Все книги" :books="books?.length" :picked="isWhole" @click="emit('reset')" />
      <FilterGroup
         title="Файлы"
         :options="files"
         :model-value="filter.files"
         @update:model-value="filter = { ...filter, files: $event }"
      />
      <FilterGroup
         title="Жанры"
         :options="genres"
         :model-value="filter.genre"
         @update:model-value="filter = { ...filter, genre: $event }"
      />
      <FilterGroup
         title="Авторы"
         :options="authors"
         :model-value="filter.author"
         @update:model-value="filter = { ...filter, author: $event }"
      />
   </div>
</template>
