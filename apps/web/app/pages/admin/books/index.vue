<script setup lang="ts">
import type { BookFilter } from '~/lib/bookFilter'
import { IconAdjustmentsHorizontal, IconBooks, IconMoodEmpty, IconPlus } from '@tabler/icons-vue'
import { HOLDINGS } from '#shared/books'
import BookFilters from '~/components/admin/BookFilters.vue'
import NewBookSheet from '~/components/admin/NewBookSheet.vue'
import BookGrid from '~/components/books/BookGrid.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppMore from '~/components/ui/AppMore.vue'
import AppSearch from '~/components/ui/AppSearch.vue'
import AppSheet from '~/components/ui/AppSheet.vue'
import { useBookList } from '~/composables/useBooks'
import { useFind } from '~/composables/useFind'
import { count } from '~/lib/format'
import { t } from '~/lib/i18n'
import { queryText } from '~/lib/query'

const route = useRoute()

// What is asked for is in the address, so a step back from a book returns to it.
const { typed, words } = useFind()
const filter = computed<BookFilter>({
   get: () => ({
      genre: queryText(route.query.genre),
      author: queryText(route.query.author),
      files: HOLDINGS.find((holding) => holding === route.query.files),
   }),
   set: (value) => void show({ find: words.value, ...value }),
})
const picked = computed(() => Object.values(filter.value).filter((value) => value !== undefined).length)
const isWhole = computed(() => picked.value === 0 && words.value === undefined)

async function show(query: BookFilter & { find?: string | undefined }): Promise<void> {
   await navigateTo({ name: 'admin-books', query: { ...query } }, { replace: true })
}

const { books, total, error, refetch, rest, loadMore } = useBookList(() => ({ search: words.value, ...filter.value }))

const newOpen = ref(false)
const filtersOpen = ref(false)
</script>

<template>
   <div class="md:flex md:items-start md:gap-8 lg:gap-10">
      <h1 class="sr-only">{{ t('words.books') }}</h1>
      <!-- On a computer the menu stays beside the grid and scrolls by itself; its end comes out from under the player. -->
      <aside
         :aria-label="t('admin.searchAndFilters')"
         class="mb-6 md:sticky md:top-18 md:-mx-1 md:mb-0 md:max-h-[calc(100dvh-4.5rem)] md:w-58 md:shrink-0 md:overflow-y-auto md:overscroll-contain md:px-1 md:pt-1 md:pb-48 md:[scrollbar-width:none] lg:w-66"
      >
         <AppSearch v-model="typed" :label="t('admin.findBook')" />
         <div class="mt-3 flex gap-2">
            <AppButton class="flex-1" @click="newOpen = true"><IconPlus />{{ t('common.add') }}</AppButton>
            <AppButton variant="soft" class="flex-1 md:hidden" @click="filtersOpen = true">
               <IconAdjustmentsHorizontal />{{ t('admin.filters') }}<template v-if="picked > 0">, {{ picked }}</template>
            </AppButton>
         </div>
         <BookFilters v-model="filter" :is-whole="isWhole" class="mt-5 max-md:hidden" @reset="show({})" />
      </aside>

      <div class="min-w-0 flex-1 md:pt-1">
         <AppLoading v-if="!books" :error="error" @retry="refetch()" />
         <template v-else-if="books.length > 0">
            <BookGrid :books="books" editing />
            <AppMore v-bind="rest" @more="loadMore()" />
         </template>
         <AppEmpty v-else-if="isWhole" :icon="IconBooks" :title="t('common.noBooks')" :text="t('admin.noBooksText')" />
         <AppEmpty v-else :icon="IconMoodEmpty" :title="t('common.nothingFound')" :text="t('admin.checkFilters')">
            <AppButton variant="soft" @click="show({})">{{ t('admin.showAllBooks') }}</AppButton>
         </AppEmpty>
      </div>

      <AppSheet v-model:open="filtersOpen" :title="t('admin.filters')">
         <BookFilters v-model="filter" :is-whole="isWhole" class="-mx-3" @reset="show({})" />
         <!-- The shadow hides the rows that pass under the button down to the edge of the sheet. -->
         <div class="sticky bottom-0 bg-panel pt-3 shadow-[0_3rem_0_var(--color-panel)]">
            <AppButton size="lg" class="w-full" @click="filtersOpen = false">
               {{ total ? count(total, 'admin.showBooks') : t('common.close') }}
            </AppButton>
         </div>
      </AppSheet>
      <NewBookSheet v-model:open="newOpen" />
   </div>
</template>
