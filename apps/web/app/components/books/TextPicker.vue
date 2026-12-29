<script setup lang="ts">
import type { Book } from '~/lib/types'
import AppSheet from '~/components/ui/AppSheet.vue'
import AppSwitch from '~/components/ui/AppSwitch.vue'
import { useBookMarks } from '~/composables/useBooks'
import { textsOf, textTitle } from '~/lib/bookTexts'
import { count } from '~/lib/format'
import { t } from '~/lib/i18n'

// Asks which text of the book to read: another translation, another edition or a volume.
const { book } = defineProps<{ book: Book }>()
const open = defineModel<boolean>('open', { required: true })
const { chooseText } = useBookMarks()

const chosenId = computed(() => book.progress?.chosenTextId ?? null)
const isKept = ref(false)
watch(open, () => {
   isKept.value = chosenId.value !== null
})

const texts = computed(() =>
   textsOf(book).map((text) => {
      const percent = Math.round((book.progress?.texts.find(({ fileId }) => fileId === text.id)?.percent ?? 0) * 100)
      return {
         id: text.id,
         title: textTitle(text),
         isLast: book.progress?.lastTextId === text.id,
         facts: [text.pages !== null && count(text.pages, 'count.pages'), percent > 0 && t('texts.progress', { percent })].filter(
            Boolean,
         ),
      }
   }),
)

// Reading does not wait for it: without a network the app asks once more next time.
function choose(textId: string | null): void {
   if (textId !== chosenId.value) {
      void chooseText({ id: book.id, textId }).catch(console.error)
   }
}

// Switched off, it lets the choice go at once, whether the person picks a text now or not.
function keep(isOn: boolean): void {
   isKept.value = isOn
   if (!isOn) {
      choose(null)
   }
}

async function read(textId: string): Promise<void> {
   if (isKept.value) {
      choose(textId)
   }
   await navigateTo({ name: 'read-id', params: { id: book.id }, query: { text: textId } })
}
</script>

<template>
   <AppSheet v-model:open="open" :title="t('texts.which')">
      <ul class="space-y-2">
         <li v-for="{ id, title, isLast, facts } in texts" :key="id">
            <button
               type="button"
               class="w-full rounded-2xl border-2 px-4 py-3 text-left transition hover:bg-surface"
               :class="isLast ? 'border-primary' : 'border-line'"
               :autofocus="isLast"
               @click="read(id)"
            >
               <span v-if="isLast" class="block text-xs font-semibold text-primary">{{ t('texts.last') }}</span>
               <span class="line-clamp-2 font-medium wrap-anywhere">{{ title }}</span>
               <span v-if="facts.length > 0" class="block text-sm text-muted">{{ facts.join(' · ') }}</span>
            </button>
         </li>
      </ul>
      <AppSwitch :model-value="isKept" :label="t('texts.keep')" class="mt-3" @update:model-value="keep" />
      <p class="text-sm text-muted">{{ t('texts.keepHint') }}</p>
   </AppSheet>
</template>
