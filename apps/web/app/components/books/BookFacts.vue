<script setup lang="ts">
import type { Book } from '~/lib/types'
import { IconStarFilled } from '@tabler/icons-vue'
import { LANGUAGES } from '#shared/languages'
import { count, decimal, duration, readingTime } from '~/lib/format'

const { book } = defineProps<{ book: Book }>()

const facts = computed(() => {
   const length = book.files.reduce((sum, { durationMs }) => sum + durationMs, 0)
   return [
      { name: 'Количество страниц', value: book.pages?.toLocaleString('ru') },
      { name: 'Время чтения', value: book.pages === null ? undefined : readingTime(book.pages) },
      { name: 'Длительность', value: length > 0 ? duration(length) : undefined },
      { name: 'Первая публикация', value: book.year?.toString() },
      { name: 'Язык', value: book.language ? LANGUAGES[book.language] : undefined },
      { name: 'Возрастное ограничение', value: book.age === null ? undefined : `${book.age}+` },
   ].filter(({ value }) => value !== undefined)
})
</script>

<template>
   <div class="space-y-4 text-muted">
      <dl v-if="facts.length > 0" class="space-y-2">
         <div v-for="{ name, value } in facts" :key="name" class="flex justify-between gap-x-1 md:justify-start">
            <dt>{{ name }}</dt>
            <dd class="font-medium text-ink">{{ value }}</dd>
         </div>
      </dl>
      <p v-if="book.rating" class="flex items-center gap-1.5 text-sm">
         <IconStarFilled class="size-4.5 text-accent" />
         <strong class="text-lg text-ink">{{ decimal(book.rating) }}</strong>
         {{ count(book.ratings, 'оценка', 'оценки', 'оценок') }}
      </p>
   </div>
</template>
