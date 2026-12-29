<script setup lang="ts">
import { IconBooks } from '@tabler/icons-vue'
import BookGrid from '~/components/books/BookGrid.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import { useSeriesPage } from '~/composables/useBooks'

const route = useRoute('series-id')
const { data: series, error, refetch } = useSeriesPage(() => route.params.id)
useHead({ title: () => series.value && `Серия «${series.value.name}»` })
</script>

<template>
   <AppLoading v-if="!series" :error="error" @retry="refetch()" />
   <div v-else>
      <p class="text-muted">Серия</p>
      <h1 class="mb-5 text-[22px] font-bold wrap-anywhere md:text-2xl">
         {{ series.name }} <span class="font-medium text-muted">{{ series.books.length }}</span>
      </h1>
      <BookGrid v-if="series.books.length > 0" :books="series.books" numbered />
      <AppEmpty v-else :icon="IconBooks" title="Книг пока нет" />
   </div>
</template>
