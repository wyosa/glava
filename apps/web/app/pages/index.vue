<script setup lang="ts">
import { IconBooks, IconMoodEmpty } from '@tabler/icons-vue'
import BookGrid from '~/components/books/BookGrid.vue'
import SearchBox from '~/components/books/SearchBox.vue'
import TypedWords from '~/components/books/TypedWords.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppCount from '~/components/ui/AppCount.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppMore from '~/components/ui/AppMore.vue'
import { useBookList, useFilterOptions } from '~/composables/useBooks'
import { useTyping } from '~/composables/useTyping'
import { t } from '~/lib/i18n'
import { queryText } from '~/lib/query'
import { toTop } from '~/lib/scroll'

const route = useRoute()
const filter = computed(() => ({
   search: queryText(route.query.search),
   genre: queryText(route.query.genre),
   author: queryText(route.query.author),
}))

const { books, total, error, refetch, isPlaceholderData, rest, loadMore } = useBookList(filter)

// While the next books load, the ones before stay on the screen, and so does the title over them.
const answered = shallowRef(filter.value)
watch([filter, isPlaceholderData], () => {
   if (!isPlaceholderData.value) {
      answered.value = filter.value
   }
})
// New books are seen from the first one. After the page has changed, but before BookGrid looks where its cards have come to:
// they glide from where they were on the screen.
watch(answered, toTop, { flush: 'post' })

const { options: genres } = useFilterOptions('genre')
const { options: authors } = useFilterOptions('author')
const { typed, isShown } = useTyping(() => (isPlaceholderData.value ? undefined : books.value))

const author = computed(() => authors.value?.find(({ id }) => id === answered.value.author))
const chosen = computed(() => {
   if (answered.value.search !== undefined) {
      return t('home.results', { query: answered.value.search })
   }
   return author.value?.name ?? genres.value?.find(({ id }) => id === answered.value.genre)?.name
})
useHead({ title: () => chosen.value ?? t('home.title') })
</script>

<template>
   <div>
      <SearchBox class="md:hidden" @list="toTop" />
      <template v-if="books">
         <h1 class="mt-6 mb-5 text-[22px] font-bold md:mt-0 md:text-2xl">
            {{ chosen ?? t('nav.allBooks') }} <AppCount :n="total" />
         </h1>
         <BookGrid :books="books" />
         <AppMore v-bind="rest" @more="loadMore()" />
         <!-- It waits for the books that go. -->
         <Transition
            enter-active-class="transition-opacity delay-150 duration-300 ease-out"
            enter-from-class="opacity-0"
            leave-active-class="hidden"
         >
            <AppEmpty
               v-if="books.length === 0 && answered.search"
               :icon="IconMoodEmpty"
               :title="t('common.nothingFound')"
               :text="t('home.checkTitle')"
            >
               <AppButton as-child variant="soft"
                  ><NuxtLink :to="{ name: 'index' }">{{ t('common.clearSearch') }}</NuxtLink></AppButton
               >
            </AppEmpty>
            <AppEmpty
               v-else-if="books.length === 0 && (answered.genre || answered.author)"
               :icon="IconBooks"
               :title="t('common.empty')"
               :text="t('home.emptySection')"
            >
               <AppButton as-child variant="soft"
                  ><NuxtLink :to="{ name: 'index' }">{{ t('nav.allBooks') }}</NuxtLink></AppButton
               >
            </AppEmpty>
            <AppEmpty
               v-else-if="books.length === 0"
               :icon="IconBooks"
               :title="t('common.noBooks')"
               :text="t('home.noBooksText')"
            />
         </Transition>
      </template>
      <AppLoading v-else :error="error" @retry="refetch()" />
      <TypedWords :words="typed" :open="isShown" />
   </div>
</template>
