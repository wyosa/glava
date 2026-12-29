<script setup lang="ts">
import type { BookFilter } from '~/lib/bookFilter'
import FilterGroup from '~/components/admin/FilterGroup.vue'
import FilterRow from '~/components/admin/FilterRow.vue'
import { useBookList, useFilterOptions } from '~/composables/useBooks'
import { FILE_FILTERS } from '~/lib/bookFilter'
import { t } from '~/lib/i18n'

defineProps<{ isWhole: boolean }>()
const emit = defineEmits<{ reset: [] }>()
const filter = defineModel<BookFilter>({ required: true })

const { data: books } = useBookList({})
const { genre: genres, author: authors } = useFilterOptions()
const files = computed(() =>
   FILE_FILTERS.map(({ id, name, fits }) => ({ id, name: t(name), books: books.value?.filter(fits).length })),
)
</script>

<template>
   <div class="space-y-5">
      <FilterRow :name="t('nav.allBooks')" :books="books?.length" :picked="isWhole" @click="emit('reset')" />
      <FilterGroup
         :title="t('words.files')"
         :options="files"
         :model-value="filter.files"
         @update:model-value="filter = { ...filter, files: $event }"
      />
      <FilterGroup
         :title="t('words.genres')"
         :options="genres"
         :model-value="filter.genre"
         @update:model-value="filter = { ...filter, genre: $event }"
      />
      <FilterGroup
         :title="t('words.authors')"
         :options="authors"
         :model-value="filter.author"
         @update:model-value="filter = { ...filter, author: $event }"
      />
   </div>
</template>
