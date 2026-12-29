<script setup lang="ts">
import { IconBooks, IconMoodEmpty } from '@tabler/icons-vue'
import BookGrid from '~/components/books/BookGrid.vue'
import SearchBox from '~/components/books/SearchBox.vue'
import TypedWords from '~/components/books/TypedWords.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import { useBookList, useFilterOptions } from '~/composables/useBooks'
import { useTyping } from '~/composables/useTyping'
import { t } from '~/lib/i18n'

const route = useRoute()
const text = (value: unknown) => (typeof value === 'string' && value !== '' ? value : undefined)
const filter = computed(() => ({
   search: text(route.query.search),
   genre: text(route.query.genre),
   author: text(route.query.author),
}))

const { data: books, error, refetch } = useBookList(filter)
const { genre: genres, author: authors } = useFilterOptions()
const { typed, isShown, found, clear } = useTyping(books)
watch(filter, clear)

const author = computed(() => authors.value.find(({ id }) => id === filter.value.author))
const chosen = computed(() => {
   if (filter.value.search !== undefined) {
      return t('home.results', { query: filter.value.search })
   }
   return author.value?.name ?? genres.value.find(({ id }) => id === filter.value.genre)?.name
})
useHead({ title: () => chosen.value ?? t('home.title') })
</script>

<template>
   <div>
      <SearchBox class="md:hidden" />
      <template v-if="books">
         <h1 class="mt-6 mb-5 text-[22px] font-bold md:mt-0 md:text-2xl">
            {{ found ? t('home.results', { query: typed.trim() }) : (chosen ?? t('nav.allBooks')) }}
            <span class="font-medium text-muted">{{ found?.size ?? books.length }}</span>
         </h1>
         <BookGrid v-if="books.length > 0" :books="books" :found="found" />
         <AppEmpty
            v-else-if="filter.search"
            :icon="IconMoodEmpty"
            :title="t('common.nothingFound')"
            :text="t('home.checkTitle')"
         />
         <AppEmpty
            v-else-if="filter.genre || filter.author"
            :icon="IconBooks"
            :title="t('common.empty')"
            :text="t('home.emptySection')"
         >
            <AppButton as-child variant="soft"
               ><NuxtLink :to="{ name: 'index' }">{{ t('nav.allBooks') }}</NuxtLink></AppButton
            >
         </AppEmpty>
         <AppEmpty v-else :icon="IconBooks" :title="t('common.noBooks')" :text="t('home.noBooksText')" />
      </template>
      <AppLoading v-else :error="error" @retry="refetch()" />
      <TypedWords :words="typed" :open="isShown" :nothing="found?.size === 0" />
   </div>
</template>
