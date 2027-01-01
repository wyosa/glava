<script setup lang="ts">
import type { BookHelper } from '~/composables/useBookHelper'
import type { PickedWords } from '~/composables/usePicked'
import HelperAnswer from '~/components/helper/HelperAnswer.vue'

// The talk about the words that were selected: the explanation first, then whatever is asked about them.
const { helper, words } = defineProps<{ helper: BookHelper; words: PickedWords }>()

// A new question comes into sight with its answer under it, which is then read from its beginning.
const list = useTemplateRef<HTMLElement>('list')
watch(
   () => words.talk.length,
   (length) => {
      if (length > 1) {
         list.value?.lastElementChild?.scrollIntoView({ block: 'start', behavior: 'smooth' })
      }
   },
   { flush: 'post' },
)
</script>

<template>
   <div ref="list" class="space-y-3">
      <blockquote
         class="line-clamp-4 border-l-2 border-primary pl-3 wrap-break-word"
         :class="words.talk.length > 0 && 'text-sm text-muted'"
      >
         {{ words.picked?.text }}
      </blockquote>
      <HelperAnswer
         v-for="exchange in words.talk"
         :key="exchange.id"
         :exchange="exchange"
         bare
         class="scroll-mt-4"
         @repeat="helper.repeat(exchange.id, $event)"
         @stop="helper.stop(exchange.id)"
      />
   </div>
</template>
