<script setup lang="ts">
import type { BookPages } from '~/lib/bookPages'
import { chapterAt, placeText, restText } from '~/lib/bookPages'

// What stands under the text. A phone has room only for the page.
const { pages, screen } = defineProps<{ pages: BookPages; screen: number }>()
</script>

<template>
   <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-4 text-xs tabular-nums *:opacity-60">
      <span class="invisible truncate md:visible">{{ chapterAt(pages, screen)?.title }}</span>
      <!-- A guess would jump to another number in half a second. -->
      <span :class="!pages.isExact && 'invisible'">{{ placeText(pages, screen) }}</span>
      <span class="invisible truncate text-right" :class="pages.isExact && 'md:visible'">{{ restText(pages, screen) }}</span>
   </div>
</template>
