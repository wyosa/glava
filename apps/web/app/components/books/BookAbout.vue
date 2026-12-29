<script setup lang="ts">
import type { Book } from '~/lib/types'
import { t } from '~/lib/i18n'

const { book } = defineProps<{ book: Book }>()
// A text longer than this is folded.
const LONG = 500
const isOpen = ref(false)
const isLong = computed(() => book.description.length > LONG)
</script>

<template>
   <section v-if="book.description">
      <h2 class="text-lg font-bold">{{ t('book.about') }}</h2>
      <p class="mt-2 leading-relaxed whitespace-pre-line" :class="isLong && !isOpen && 'line-clamp-6'">{{ book.description }}</p>
      <button v-if="isLong && !isOpen" type="button" class="mt-1 text-primary" @click="isOpen = true">
         {{ t('book.more') }}
      </button>
   </section>
</template>
