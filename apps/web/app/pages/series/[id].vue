<script setup lang="ts">
import { IconBooks } from '@tabler/icons-vue'
import BookGrid from '~/components/books/BookGrid.vue'
import AppCount from '~/components/ui/AppCount.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppMore from '~/components/ui/AppMore.vue'
import { useSeriesPage } from '~/composables/useBooks'
import { t } from '~/lib/i18n'

const route = useRoute('series-id')
const { first: series, books, total, error, refetch, rest, loadMore } = useSeriesPage(() => route.params.id)
useHead({ title: () => series.value && t('book.seriesNamed', { name: series.value.name }) })
</script>

<template>
   <AppLoading v-if="!series || !books" :error="error" @retry="refetch()" />
   <div v-else>
      <p class="text-muted">{{ t('words.series') }}</p>
      <h1 class="mb-5 text-[22px] font-bold wrap-anywhere md:text-2xl">{{ series.name }} <AppCount :n="total" /></h1>
      <template v-if="books.length > 0">
         <BookGrid :books="books" numbered />
         <AppMore v-bind="rest" @more="loadMore()" />
      </template>
      <AppEmpty v-else :icon="IconBooks" :title="t('common.noBooks')" />
   </div>
</template>
