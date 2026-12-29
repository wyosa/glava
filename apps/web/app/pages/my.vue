<script setup lang="ts">
import type { Status } from '#shared/books'
import type { CardLike } from '~/lib/types'
import { IconBooks } from '@tabler/icons-vue'
import { STATUSES } from '#shared/books'
import BookGrid from '~/components/books/BookGrid.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppTitleTabs from '~/components/ui/AppTitleTabs.vue'
import { useMyBooks } from '~/composables/useBooks'
import { useSaved } from '~/composables/useSaved'
import { statuses } from '~/lib/statuses'

const route = useRoute()
const { data: books, error, refetch } = useMyBooks()
const saved = useSaved()
type Tab = Status | 'saved'

// The books kept on this device are known without a connection; the rest of a card comes with the answer of the server.
function booksOf(tab: Tab): CardLike[] | undefined {
   return tab === 'saved'
      ? saved.cards.map((card) => books.value?.find(({ id }) => id === card.id) ?? card)
      : books.value?.filter((book) => book.status === tab)
}
const count = (tab: Tab) => booksOf(tab)?.length

const tabs = computed(() => [
   ...(['reading', 'want', 'done'] as const).map((value) => ({ value, label: statuses[value].name, count: count(value) })),
   ...(saved.cards.length > 0 || route.query.tab === 'saved'
      ? [{ value: 'saved' as const, label: 'На устройстве', count: count('saved') }]
      : []),
])
// The tab is in the address, so a step back from a book returns to it.
const tab = computed<Tab>({
   get: () => [...STATUSES, 'saved' as const].find((value) => value === route.query.tab) ?? 'reading',
   set: (value) => void navigateTo({ name: 'my', query: { tab: value } }, { replace: true }),
})
const emptyTexts: Record<Tab, string> = {
   reading: 'Откройте книгу, и она появится здесь',
   want: 'Отметьте книгу сердечком, и она появится здесь',
   done: 'Здесь соберутся книги, которые вы дочитали',
   saved: 'Сохранить книгу можно на её странице',
}
useHead({ title: () => tabs.value.find(({ value }) => value === tab.value)?.label })
</script>

<template>
   <div>
      <h1 class="sr-only">Библиотека</h1>
      <AppTitleTabs v-model="tab" :tabs="tabs">
         <template v-for="{ value } in tabs" :key="value" #[value]>
            <AppLoading v-if="!booksOf(value)" :error="error" @retry="refetch()" />
            <BookGrid v-else-if="booksOf(value)?.length" :books="booksOf(value) ?? []" class="mt-4 md:mt-5" />
            <AppEmpty v-else :icon="IconBooks" title="Здесь пока пусто" :text="emptyTexts[value]">
               <AppButton v-if="value !== 'saved'" as-child variant="soft"
                  ><NuxtLink :to="{ name: 'index' }">Выбрать книгу</NuxtLink></AppButton
               >
            </AppEmpty>
         </template>
      </AppTitleTabs>
   </div>
</template>
