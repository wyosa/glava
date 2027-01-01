<script setup lang="ts">
import type { Status } from '#shared/books'
import { IconBooks } from '@tabler/icons-vue'
import { STATUSES } from '#shared/books'
import BookGrid from '~/components/books/BookGrid.vue'
import BookShelf from '~/components/books/BookShelf.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import AppTitleTabs from '~/components/ui/AppTitleTabs.vue'
import { useMyBooks, useShelves } from '~/composables/useBooks'
import { useSaved } from '~/composables/useSaved'
import { t } from '~/lib/i18n'
import { statuses } from '~/lib/statuses'

const route = useRoute()
const saved = useSaved()
type Tab = Status | 'saved'

const { data: counts } = useShelves()
const tabs = computed(() => [
   ...(['reading', 'want', 'done', 'dropped'] as const).map((value) => ({
      value,
      label: t(statuses[value].name),
      count: counts.value?.[value],
   })),
   ...(saved.cards.length > 0 || route.query.tab === 'saved'
      ? [{ value: 'saved' as const, label: t('library.saved'), count: saved.cards.length }]
      : []),
])
// The tab is in the address, so a step back from a book returns to it.
const tab = computed<Tab>({
   get: () => [...STATUSES, 'saved' as const].find((value) => value === route.query.tab) ?? 'reading',
   set: (value) => void navigateTo({ name: 'my', query: { tab: value } }, { replace: true }),
})

// The books kept on this device are known without a connection; the rest of a card comes with the answer of the server.
const { data: books } = useMyBooks(() => tab.value === 'saved')
const savedBooks = computed(() => saved.cards.map((card) => books.value?.find(({ id }) => id === card.id) ?? card))
useHead({ title: () => tabs.value.find(({ value }) => value === tab.value)?.label })
</script>

<template>
   <div>
      <h1 class="sr-only">{{ t('nav.library') }}</h1>
      <AppTitleTabs v-model="tab" :tabs="tabs">
         <template v-for="{ value } in tabs" :key="value" #[value]>
            <BookShelf v-if="value !== 'saved'" :status="value" />
            <BookGrid v-else-if="savedBooks.length > 0" :books="savedBooks" class="mt-4 md:mt-5" />
            <AppEmpty v-else :icon="IconBooks" :title="t('common.empty')" :text="t('library.empty.saved')" />
         </template>
      </AppTitleTabs>
   </div>
</template>
