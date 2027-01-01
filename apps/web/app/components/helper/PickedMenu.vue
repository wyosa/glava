<script setup lang="ts">
import { IconCopy, IconMessageCircleQuestion, IconSparkles } from '@tabler/icons-vue'
import { useClipboard, useMediaQuery } from '@vueuse/core'
import { t } from '~/lib/i18n'

// What can be done with the words that are selected in a book. Every further action of this kind is one more button here.
const { text } = defineProps<{ text: string }>()
const emit = defineEmits<{ explain: []; ask: []; done: [] }>()

// A phone has copying in a menu of its own, which it shows beside this one.
const isTouched = useMediaQuery('(pointer: coarse)')
const { copy, isSupported } = useClipboard({ legacy: true })

async function copyText(): Promise<void> {
   await copy(text)
   emit('done')
}

const button =
   'flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold whitespace-nowrap hover:bg-current/6 [&_svg]:size-5'
</script>

<template>
   <div role="toolbar" :aria-label="t('helper.actions')" class="flex p-1">
      <button type="button" :class="button" @click="$emit('explain')">
         <IconSparkles class="text-primary" />{{ t('helper.explain') }}
      </button>
      <button type="button" :class="button" @click="$emit('ask')"><IconMessageCircleQuestion />{{ t('helper.ask') }}</button>
      <button v-if="isSupported && !isTouched" type="button" :class="button" @click="copyText()">
         <IconCopy />{{ t('helper.copy') }}
      </button>
   </div>
</template>
