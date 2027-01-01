<script setup lang="ts">
import type { Exchange } from '~/composables/useBookHelper'
import { IconCheck, IconCopy, IconPlayerStopFilled, IconRefresh } from '@tabler/icons-vue'
import { useClipboard } from '@vueuse/core'
import AppButton from '~/components/ui/AppButton.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { blocksOf, plainText } from '~/lib/answers'
import { t } from '~/lib/i18n'

// bare: what the answer is about stands over it already.
const { exchange } = defineProps<{ exchange: Exchange; bare?: boolean }>()
defineEmits<{ repeat: [isAnew: boolean]; stop: [] }>()

const blocks = computed(() => blocksOf(exchange.text))
const { copy, copied, isSupported } = useClipboard({ legacy: true })
const button = 'size-9 text-muted'
</script>

<template>
   <article :aria-busy="exchange.isBusy">
      <header v-if="exchange.title" class="mb-2 wrap-break-word">
         <h3 class="font-semibold">{{ exchange.title }}</h3>
         <p v-if="exchange.hint" class="text-sm text-muted">{{ exchange.hint }}</p>
      </header>
      <blockquote
         v-if="exchange.quote && !bare"
         class="mb-2 line-clamp-3 border-l-2 border-primary pl-3 text-sm wrap-break-word text-muted"
      >
         {{ exchange.quote }}
      </blockquote>

      <div v-if="exchange.isBusy && blocks.length === 0" role="status" class="space-y-2.5 py-1.5">
         <span class="sr-only">{{ t('helper.thinking') }}</span>
         <div
            v-for="width in ['w-full', 'w-11/12', 'w-2/3']"
            :key="width"
            class="h-3 animate-pulse rounded-full bg-current/10"
            :class="width"
         />
      </div>
      <div class="space-y-2.5 leading-relaxed wrap-break-word">
         <component
            :is="block.type === 'title' ? 'h4' : 'p'"
            v-for="(block, i) in blocks"
            :key="i"
            :class="{
               'pt-2 font-semibold first:pt-0': block.type === 'title',
               'relative pl-4 before:absolute before:top-[0.7em] before:left-0.5 before:size-1.5 before:rounded-full before:bg-primary':
                  block.type === 'item',
            }"
         >
            <template v-for="(words, k) in block.words" :key="k">
               <strong v-if="words.isStrong" class="font-semibold">{{ words.text }}</strong>
               <template v-else>{{ words.text }}</template>
            </template>
         </component>
      </div>

      <div v-if="exchange.error" class="mt-2 space-y-2">
         <AppRefusal :text="exchange.error" />
         <AppButton type="button" variant="soft" @click="$emit('repeat', false)">{{ t('common.retry') }}</AppButton>
      </div>
      <div v-else class="mt-1 -ml-2 flex h-9 items-center">
         <AppIconButton v-if="exchange.isBusy" :label="t('helper.stop')" :class="button" @click="$emit('stop')"
            ><IconPlayerStopFilled class="size-4.5"
         /></AppIconButton>
         <template v-else>
            <AppIconButton
               v-if="isSupported && exchange.text"
               :label="copied ? t('helper.copied') : t('helper.copy')"
               :class="button"
               @click="copy(plainText(exchange.text))"
               ><IconCheck v-if="copied" class="size-4.5 text-done" /><IconCopy v-else class="size-4.5"
            /></AppIconButton>
            <AppIconButton :label="t('helper.again')" :class="button" @click="$emit('repeat', true)"
               ><IconRefresh class="size-4.5"
            /></AppIconButton>
         </template>
      </div>
   </article>
</template>
