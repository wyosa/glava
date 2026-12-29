<script setup lang="ts">
import type { Book } from '~/lib/types'
import TimecodeRow from '~/components/player/TimecodeRow.vue'
import { usePlayer } from '~/composables/usePlayer'
import { segmentsOf } from '~/lib/timeline'

// folded: a long list shows its beginning first, so that the rest of a page stays near.
// Otherwise it is in a window of its own and opens at the chapter that plays.
const { book, folded } = defineProps<{ book: Book; folded?: boolean }>()
const emit = defineEmits<{ open: [] }>()
const SHORT = 8
const player = usePlayer()

const segments = computed(() =>
   segmentsOf(
      book.files.filter(({ type }) => type === 'audio'),
      book.chapters,
   ),
)
const isUnfolded = ref(false)
const shown = computed(() => (folded && !isUnfolded.value ? segments.value.slice(0, SHORT) : segments.value))
const isCurrent = (start: number) => player.book?.id === book.id && player.segment?.start === start

function pick(start: number): void {
   player.open(book, start)
   emit('open')
}

// The height of the window is known only a moment after it appears.
const list = useTemplateRef<HTMLElement>('list')
onMounted(() => {
   if (!folded) {
      requestAnimationFrame(() => list.value?.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }))
   }
})
</script>

<template>
   <div>
      <ol ref="list" class="-mx-3">
         <TimecodeRow
            v-for="segment in shown"
            :key="segment.start"
            :title="segment.title"
            :time="segment.start"
            :active="isCurrent(segment.start)"
            @open="pick(segment.start)"
         />
      </ol>
      <button
         v-if="shown.length < segments.length"
         type="button"
         class="h-11 font-semibold text-primary"
         @click="isUnfolded = true"
      >
         Все главы, {{ segments.length }}
      </button>
   </div>
</template>
