<script setup lang="ts">
import { IconBooks } from '@tabler/icons-vue'
import BookGrid from '~/components/books/BookGrid.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import { useSeriesPage } from '~/composables/useBooks'
import { t } from '~/lib/i18n'

const route = useRoute('series-id')
const { data: series, error, refetch } = useSeriesPage(() => route.params.id)
useHead({ title: () => series.value && t('book.seriesNamed', { name: series.value.name }) })
</script>

<template>
   <AppLoading v-if="!series" :error="error" @retry="refetch()" />
   <div v-else>
      <p class="text-muted">{{ t('words.series') }}</p>
      <h1 class="mb-5 text-[22px] font-bold wrap-anywhere md:text-2xl">
         {{ series.name }} <span class="font-medium text-muted">{{ series.books.length }}</span>
      </h1>
      <BookGrid v-if="series.books.length > 0" :books="series.books" numbered />
      <AppEmpty v-else :icon="IconBooks" :title="t('common.noBooks')" />
   </div>
</template>
