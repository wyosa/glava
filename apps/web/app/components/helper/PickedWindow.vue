<script setup lang="ts">
import type { BookHelper } from '~/composables/useBookHelper'
import type { PickedWords } from '~/composables/usePicked'
import { useMediaQuery, useWindowSize } from '@vueuse/core'
import PickedMenu from '~/components/helper/PickedMenu.vue'
import PickedTalk from '~/components/helper/PickedTalk.vue'
import QuestionField from '~/components/helper/QuestionField.vue'
import AppBubble from '~/components/ui/AppBubble.vue'
import AppSheet from '~/components/ui/AppSheet.vue'
import { t } from '~/lib/i18n'

// The menu at the selected words, and the talk about them: on a computer it opens in the same place, on a phone as a sheet.
// The menu keeps off the header, whose height is taken. A window with an answer needs all the room there is.
const { helper, words, taken } = defineProps<{ helper: BookHelper; words: PickedWords; taken: number }>()

const isWide = useMediaQuery('(min-width: 48rem)')
const isTouched = useMediaQuery('(pointer: coarse)')
const { height } = useWindowSize()

// A phone draws its own menu over the words and two handles under them. Ours stands clear of both.
const MENU = 64
const HANDLES = 20
const OWN_MENU = 72
const hasRoomUnder = computed(() => (words.box?.bottom ?? 0) + HANDLES + MENU < height.value)
const under = computed(() => ({ side: 'bottom' as const, offset: HANDLES }))
const over = computed(() => ({ side: 'top' as const, offset: isTouched.value ? OWN_MENU : 2 }))

// Words that fill the screen leave no room at their sides. Then the window points at their last line and lies over the others.
const LINE = 24
const TALK = 360
const above = computed(() => (words.isTalking ? 0 : taken))
const box = computed(() => {
   if (words.box === undefined) {
      return undefined
   }
   const { top, bottom } = words.box
   const room = Math.max(top - above.value, height.value - bottom)
   return room < (words.isTalking ? TALK : MENU) ? { ...words.box, top: Math.max(top, bottom - LINE) } : words.box
})

// The window takes the larger side and stays there while the answer grows.
const talkSide = computed(() => {
   const { top = 0, bottom = 0 } = box.value ?? {}
   return { side: top > height.value - bottom ? ('top' as const) : ('bottom' as const), offset: 2 }
})
const place = computed(() => {
   if (words.isTalking) {
      return talkSide.value
   }
   return isTouched.value && hasRoomUnder.value ? under.value : over.value
})

// Without an answer there is only the question to write, so the field has the focus.
const field = computed(() =>
   words.talk.length > 0 ? { label: t('helper.askMore') } : { label: t('helper.askAbout'), autofocus: true },
)

const isBubble = computed({
   get: () => words.picked !== undefined && (isWide.value || !words.isTalking),
   set: (isOpen) => {
      if (!isOpen) {
         words.close()
      }
   },
})
const isSheet = computed({
   get: () => words.isTalking && !isWide.value,
   set: (isOpen) => {
      if (!isOpen) {
         words.close()
      }
   },
})

// A press on the text is for the book to answer: the same tap must not turn the page as well.
function onOutside(target: EventTarget | null): void {
   if (!(target instanceof Element && target.closest('[data-book]') !== null)) {
      words.close()
   }
}
</script>

<template>
   <AppBubble
      v-model:open="isBubble"
      :label="words.isTalking ? t('helper.about') : t('helper.actions')"
      :box="box"
      v-bind="place"
      :taken="above"
      :class="words.isTalking ? 'w-104 rounded-3xl' : ''"
      @outside="onOutside"
   >
      <template v-if="words.isTalking">
         <div class="overflow-y-auto overscroll-contain rounded-t-[inherit] px-4 pt-4">
            <PickedTalk :helper="helper" :words="words" />
         </div>
         <div class="p-3 pt-2"><QuestionField v-bind="field" @ask="words.ask" /></div>
      </template>
      <PickedMenu
         v-else-if="words.picked"
         :text="words.picked.text"
         @explain="words.explain()"
         @ask="words.begin()"
         @done="words.close()"
      />
   </AppBubble>
   <AppSheet v-model:open="isSheet" :title="t('helper.about')" clear class="max-h-[75dvh]">
      <PickedTalk :helper="helper" :words="words" />
      <template #footer><QuestionField v-bind="field" @ask="words.ask" /></template>
   </AppSheet>
</template>
