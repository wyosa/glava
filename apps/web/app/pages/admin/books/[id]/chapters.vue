<script setup lang="ts">
import { IconChevronLeft } from '@tabler/icons-vue'
import ChapterEditor from '~/components/admin/ChapterEditor.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import { useBook } from '~/composables/useBooks'
import { t } from '~/lib/i18n'
import { idsOf, soundOf } from '~/lib/timeline'

const route = useRoute('admin-books-id-chapters')
const { id } = route.params
const { data: book, error, refetch } = useBook(id)
// The editor counts its times by the files of the recording, so with other files it starts anew.
const recording = computed(() => (book.value ? idsOf(soundOf(book.value)) : ''))
useHead({ title: () => t('chapterEditor.title') })
</script>

<template>
   <AppLoading v-if="!book" :error="error" @retry="refetch()" />
   <div v-else>
      <NuxtLink :to="{ name: 'admin-books-id', params: { id } }" class="flex items-center gap-1 text-muted hover:text-ink">
         <IconChevronLeft class="size-5" />{{ book.title }}
      </NuxtLink>
      <h1 class="mt-1 mb-5 text-2xl font-bold">{{ t('chapterEditor.title') }}</h1>
      <ChapterEditor v-if="recording" :key="recording" :book="book" />
      <p v-else class="text-muted">{{ t('chapterEditor.needsAudio') }}</p>
   </div>
</template>
