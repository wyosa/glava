<script setup lang="ts">
import { IconBooks, IconMoodEmpty } from '@tabler/icons-vue'
import BookGrid from '~/components/books/BookGrid.vue'
import SearchBox from '~/components/books/SearchBox.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import { useBookList, useFilterOptions } from '~/composables/useBooks'

const route = useRoute()
const text = (value: unknown) => (typeof value === 'string' && value !== '' ? value : undefined)
const filter = computed(() => ({
   search: text(route.query.search),
   genre: text(route.query.genre),
   author: text(route.query.author),
}))

const { data: books, error, refetch } = useBookList(filter)
const { genre: genres, author: authors } = useFilterOptions()

const author = computed(() => authors.value.find(({ id }) => id === filter.value.author))
const chosen = computed(() => {
   if (filter.value.search !== undefined) {
      return `По запросу «${filter.value.search}»`
   }
   return author.value?.name ?? genres.value.find(({ id }) => id === filter.value.genre)?.name
})
useHead({ title: () => chosen.value ?? 'глава — личная библиотека в ваших руках' })
</script>

<template>
   <div>
      <SearchBox class="md:hidden" />
      <template v-if="books">
         <h1 class="mt-6 mb-5 text-[22px] font-bold md:mt-0 md:text-2xl">
            {{ chosen ?? 'Все книги' }} <span class="font-medium text-muted">{{ books.length }}</span>
         </h1>
         <BookGrid v-if="books.length > 0" :books="books" />
         <AppEmpty
            v-else-if="filter.search"
            :icon="IconMoodEmpty"
            title="Ничего не нашлось"
            text="Проверьте название или поищите по автору"
         />
         <AppEmpty
            v-else-if="filter.genre || filter.author"
            :icon="IconBooks"
            title="Здесь пока пусто"
            text="В этом разделе ещё нет книг"
         >
            <AppButton as-child variant="soft"><NuxtLink :to="{ name: 'index' }">Все книги</NuxtLink></AppButton>
         </AppEmpty>
         <AppEmpty v-else :icon="IconBooks" title="Книг пока нет" text="Здесь появится вся библиотека" />
      </template>
      <AppLoading v-else :error="error" @retry="refetch()" />
   </div>
</template>
