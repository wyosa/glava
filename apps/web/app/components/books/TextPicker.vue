<script setup lang="ts">
import type { Book } from '~/lib/types'
import { IconBook, IconCheck } from '@tabler/icons-vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppSheet from '~/components/ui/AppSheet.vue'
import AppSwitch from '~/components/ui/AppSwitch.vue'
import { useBookMarks } from '~/composables/useBooks'
import { textsOf, textTitle, usualText } from '~/lib/bookTexts'
import { count, percentRead } from '~/lib/format'
import { t } from '~/lib/i18n'

// Asks which text of the book to read: another translation, another edition or a volume.
const { book } = defineProps<{ book: Book }>()
const open = defineModel<boolean>('open', { required: true })
const { chooseText } = useBookMarks()

const chosenId = computed(() => book.progress?.chosenTextId ?? null)
const isKept = ref(false)
const pickedId = ref<string>()
watch(open, () => {
   isKept.value = chosenId.value !== null
   pickedId.value = usualText(book)?.id
})

const texts = computed(() =>
   textsOf(book).map((text) => {
      const percent = percentRead(book.progress?.texts.find(({ fileId }) => fileId === text.id)?.percent ?? 0)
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

async function read(): Promise<void> {
   const text = pickedId.value
   if (isKept.value && text !== undefined) {
      choose(text)
   }
   await navigateTo({ name: 'read-id', params: { id: book.id }, query: { text } })
}
</script>

<template>
   <AppSheet v-model:open="open" :title="t('texts.which')">
      <RadioGroupRoot v-model="pickedId" :aria-label="t('texts.which')" class="space-y-2">
         <RadioGroupItem
            v-for="{ id, title, isLast, facts } in texts"
            :key="id"
            :value="id"
            class="flex w-full items-center gap-3 rounded-2xl border-2 border-line px-4 py-3 text-left transition hover:bg-surface data-[state=checked]:border-primary"
            :autofocus="id === pickedId"
         >
            <span class="min-w-0 flex-1">
               <span v-if="isLast" class="block text-xs font-semibold text-primary">{{ t('texts.last') }}</span>
               <span class="line-clamp-2 font-medium wrap-anywhere">{{ title }}</span>
               <span v-if="facts.length > 0" class="block text-sm text-muted">{{ facts.join(' · ') }}</span>
            </span>
            <RadioGroupIndicator><IconCheck class="size-5 text-primary" /></RadioGroupIndicator>
         </RadioGroupItem>
      </RadioGroupRoot>
      <AppSwitch :model-value="isKept" :label="t('texts.keep')" class="mt-3" @update:model-value="keep" />
      <p class="text-sm text-muted">{{ t('texts.keepHint') }}</p>
      <template #footer>
         <AppButton size="lg" class="w-full" @click="read"><IconBook />{{ t('book.read') }}</AppButton>
      </template>
   </AppSheet>
</template>
