<script setup lang="ts">
import type { BookFilter } from '~/lib/bookFilter'
import { HOLDINGS } from '#shared/books'
import FilterGroup from '~/components/admin/FilterGroup.vue'
import FilterRow from '~/components/admin/FilterRow.vue'
import { useBookList, useFilterOptions, useHoldings } from '~/composables/useBooks'
import { FILE_FILTERS } from '~/lib/bookFilter'
import { t } from '~/lib/i18n'

defineProps<{ isWhole: boolean }>()
const emit = defineEmits<{ reset: [] }>()
const filter = defineModel<BookFilter>({ required: true })

const { total } = useBookList({})
const { data: holdings } = useHoldings()
const { options: genres, error: genresError, refetch: refetchGenres } = useFilterOptions('genre')
const { options: authors, error: authorsError, refetch: refetchAuthors } = useFilterOptions('author')
const files = computed(() => FILE_FILTERS.map(({ id, name }) => ({ id, name: t(name), books: holdings.value?.[id] })))
</script>

<template>
   <div class="space-y-5">
      <FilterRow :name="t('nav.allBooks')" :books="total" :picked="isWhole" @click="emit('reset')" />
      <FilterGroup
         :title="t('words.files')"
         :options="files"
         :model-value="filter.files"
         @update:model-value="filter = { ...filter, files: HOLDINGS.find((holding) => holding === $event) }"
      />
      <FilterGroup
         :title="t('words.genres')"
         :options="genres"
         :error="genresError"
         :model-value="filter.genre"
         @update:model-value="filter = { ...filter, genre: $event }"
         @retry="refetchGenres()"
      />
      <FilterGroup
         :title="t('words.authors')"
         :options="authors"
         :error="authorsError"
         :model-value="filter.author"
         @update:model-value="filter = { ...filter, author: $event }"
         @retry="refetchAuthors()"
      />
   </div>
</template>
