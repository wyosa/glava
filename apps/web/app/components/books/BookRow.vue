<script setup lang="ts">
import type { Card } from '~/lib/types'
import { IconAlignLeft2, IconHeadphones, IconStarFilled } from '@tabler/icons-vue'
import BookCover from '~/components/books/BookCover.vue'
import { decimal, duration, numberText, percentRead, publishedText } from '~/lib/format'
import { t } from '~/lib/i18n'
import { showsPlace, statuses } from '~/lib/statuses'

const { book } = defineProps<{ book: Card }>()

const published = computed(() => publishedText(book))
const pages = computed(() => (book.pages === null ? undefined : t('format.pages', { n: numberText(book.pages) })))
const formats = computed(() => [
   ...(book.hasText ? [{ name: t('words.text'), icon: IconAlignLeft2, size: pages.value }] : []),
   ...(book.hasAudio
      ? [{ name: t('words.audio'), icon: IconHeadphones, size: book.durationMs > 0 ? duration(book.durationMs) : undefined }]
      : []),
])
const status = computed(() => (book.status ? statuses[book.status] : undefined))
const percent = computed(() => (showsPlace(book.status) ? percentRead(book.percent ?? 0) : 0))
</script>

<!-- Spans only: the row lies inside a link. On a phone the icons stand for the words that do not fit. -->
<template>
   <span class="flex items-center gap-3">
      <BookCover :book="book" class="w-12 shrink-0" />
      <span class="min-w-0 flex-1">
         <span class="flex items-center gap-3">
            <span class="min-w-0 flex-1">
               <span class="flex items-baseline gap-1">
                  <span class="truncate text-[15px] leading-5 font-medium">{{ book.title }}</span>
                  <span v-if="published" class="shrink-0 text-sm text-muted">{{ published }}</span>
               </span>
               <span class="block truncate text-sm text-muted">{{ book.authors || t('book.noAuthor') }}</span>
            </span>
            <span v-if="status" class="flex shrink-0 items-center gap-1.5 pr-1.5 text-[13px] text-muted">
               <component :is="status.picked" class="size-4.5" :class="status.color" aria-hidden="true" />
               <span class="max-md:sr-only">{{ t(status.name) }}</span>
               <span v-if="percent > 0" class="font-medium text-ink">{{ percent }}%</span>
            </span>
         </span>
         <span
            v-if="formats.length > 0 || book.rating"
            class="mt-1.5 flex flex-wrap items-center gap-1.5 text-[13px] whitespace-nowrap"
         >
            <span
               v-for="{ name, icon, size } in formats"
               :key="name"
               class="flex h-6 items-center gap-1 rounded-full bg-ink/5 px-2 text-muted"
            >
               <component :is="icon" class="size-4" aria-hidden="true" />
               <span :class="size && 'max-md:sr-only'">{{ name }}</span>
               <span v-if="size" class="font-medium text-ink">{{ size }}</span>
            </span>
            <span v-if="book.rating" class="ml-1 flex items-center gap-1 font-medium">
               <IconStarFilled class="size-3.5 text-accent" :aria-label="t('book.rating')" />{{ decimal(book.rating) }}
            </span>
         </span>
      </span>
   </span>
</template>
