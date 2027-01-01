<script setup lang="ts">
import { IconArrowUp } from '@tabler/icons-vue'
import { LONGEST_QUESTION } from '#shared/answers'
import { t } from '~/lib/i18n'

const { autofocus } = defineProps<{ label: string; autofocus?: boolean }>()
const emit = defineEmits<{ ask: [question: string] }>()

const question = ref('')
// A window that is open already does not give the focus to what appears in it.
const field = useTemplateRef<HTMLTextAreaElement>('field')
onMounted(() => {
   if (autofocus) {
      field.value?.focus()
   }
})

function send(): void {
   const asked = question.value.trim()
   if (asked !== '') {
      question.value = ''
      emit('ask', asked)
   }
}

// Enter that ends a word of Chinese or Japanese does not send it.
function onEnter(event: KeyboardEvent): void {
   if (!event.shiftKey && !event.isComposing) {
      event.preventDefault()
      send()
   }
}
</script>

<template>
   <form class="flex items-end gap-2 rounded-3xl bg-surface p-1.5 pl-4" @submit.prevent="send">
      <!-- Smaller letters would make an iPhone zoom in on the field. -->
      <textarea
         ref="field"
         v-model="question"
         rows="1"
         enterkeyhint="send"
         :maxlength="LONGEST_QUESTION"
         :autofocus="autofocus"
         :placeholder="label"
         :aria-label="label"
         class="field-sizing-content max-h-32 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-base outline-none placeholder:text-muted"
         @keydown.enter="onEnter"
      />
      <button
         type="submit"
         :disabled="question.trim() === ''"
         :aria-label="t('helper.send')"
         class="grid size-9 shrink-0 place-items-center rounded-full bg-fill text-white transition hover:bg-fill-strong disabled:opacity-35"
      >
         <IconArrowUp class="size-5" />
      </button>
   </form>
</template>
