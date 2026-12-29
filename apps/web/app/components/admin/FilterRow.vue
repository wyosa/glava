<script setup lang="ts">
import { numberText } from '~/lib/format'

defineProps<{ name: string; books: number | undefined; picked: boolean }>()
</script>

<template>
   <button
      type="button"
      :aria-pressed="picked"
      class="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left transition-colors hover:bg-surface focus-visible:-outline-offset-2 aria-pressed:bg-soft aria-pressed:font-semibold aria-pressed:text-primary md:h-9 md:text-[15px]"
   >
      <span class="min-w-0 flex-1 truncate">{{ name }}</span>
      <span class="shrink-0 text-sm font-normal" :class="!picked && 'text-muted'">{{
         books === undefined ? '' : numberText(books)
      }}</span>
   </button>
</template>
