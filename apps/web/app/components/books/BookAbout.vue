<script setup lang="ts">
import type { Book } from '~/lib/types'
import { useElementSize } from '@vueuse/core'
import { t } from '~/lib/i18n'

const { book } = defineProps<{ book: Book }>()
// Only the screen knows whether the text fits into the lines it is given.
const text = useTemplateRef<HTMLElement>('text')
const { width } = useElementSize(text)
const isOpen = ref(false)
const isCut = ref(false)
watch(
   [width, () => book.description],
   () => {
      isCut.value = text.value !== null && text.value.scrollHeight > text.value.clientHeight + 1
   },
   { flush: 'post' },
)
</script>

<template>
   <section v-if="book.description">
      <h2 class="text-lg font-bold">{{ t('book.about') }}</h2>
      <p ref="text" class="mt-2 leading-relaxed whitespace-pre-line" :class="!isOpen && 'line-clamp-6'">
         {{ book.description }}
      </p>
      <button v-if="isCut && !isOpen" type="button" class="mt-1 text-primary" @click="isOpen = true">
         {{ t('book.more') }}
      </button>
   </section>
</template>
