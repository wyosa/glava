<script setup lang="ts">
import { IconChevronLeft } from '@tabler/icons-vue'
import ChapterEditor from '~/components/admin/ChapterEditor.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import { useBook } from '~/composables/useBooks'

const route = useRoute('admin-books-id-chapters')
const { id } = route.params
const { data: book, error, refetch } = useBook(id)
useHead({ title: 'Главы аудио' })
</script>

<template>
   <AppLoading v-if="!book" :error="error" @retry="refetch()" />
   <div v-else>
      <NuxtLink :to="{ name: 'admin-books-id', params: { id } }" class="flex items-center gap-1 text-muted hover:text-ink">
         <IconChevronLeft class="size-5" />{{ book.title }}
      </NuxtLink>
      <h1 class="mt-1 mb-5 text-2xl font-bold">Главы аудио</h1>
      <ChapterEditor v-if="book.files.some(({ type }) => type === 'audio')" :book="book" />
      <p v-else class="text-muted">Сначала загрузите аудио на странице книги</p>
   </div>
</template>
