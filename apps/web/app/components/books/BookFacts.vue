<script setup lang="ts">
import type { Book } from '~/lib/types'
import { IconStarFilled } from '@tabler/icons-vue'
import { count, decimal, duration, numberText, readingTime, yearText } from '~/lib/format'
import { t } from '~/lib/i18n'

const { book } = defineProps<{ book: Book }>()

const facts = computed(() => {
   const length = book.files.reduce((sum, { durationMs }) => sum + durationMs, 0)
   return [
      { name: t('book.pages'), value: book.pages === null ? undefined : numberText(book.pages) },
      { name: t('book.readingTime'), value: book.pages === null ? undefined : readingTime(book.pages) },
      { name: t('book.length'), value: length > 0 ? duration(length) : undefined },
      { name: t('book.year'), value: book.year === null ? undefined : yearText(book.year) },
      { name: t('words.language'), value: book.language ? t(`languages.${book.language}`) : undefined },
      { name: t('book.age'), value: book.age === null ? undefined : `${book.age}+` },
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
         {{ count(book.ratings, 'count.ratings') }}
      </p>
   </div>
</template>
