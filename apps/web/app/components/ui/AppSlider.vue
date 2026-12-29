<script setup lang="ts">
import { useElementSize } from '@vueuse/core'

// move comes while the thumb is dragged, commit when the person lets it go, cancel when it is let go where it was.
const {
   value,
   min = 0,
   max,
   step,
   label,
   text,
   hint,
   marks = [],
   origin,
   quiet,
} = defineProps<{
   value: number
   min?: number
   max: number
   step: number
   label: string
   text?: string
   // What a click under the pointer would choose, in words, a line under a line: they float over that place.
   hint?: (value: number) => string
   // The values where the line is cut, as where chapters begin.
   marks?: number[]
   // Where the coloured part begins, as in the middle of a line that goes both ways.
   origin?: number
   // A plain line until the mouse comes. A finger does not hover, so on a touch screen the thumb stays.
   quiet?: boolean
}>()
const emit = defineEmits<{ move: [number]; commit: [number]; cancel: [] }>()

const model = computed(() => [Math.min(value, max)])
const first = (values: number[] | undefined) => values?.[0] ?? 0
// The ends of the coloured part.
const from = computed(() => Math.min(origin ?? min, first(model.value)))
const to = computed(() => Math.max(origin ?? min, first(model.value)))
const percent = (at: number) => `${((at - min) / Math.max(max - min, step)) * 100}%`

// Where the pointer is, from 0 at the left end to 1 at the right one.
const pointed = ref<number>()
const pointedText = computed(() => {
   if (hint === undefined || pointed.value === undefined) {
      return undefined
   }
   return hint(min + Math.round((pointed.value * (max - min)) / step) * step)
})

// The words stay whole at the ends of the line, where the edge of the screen may be.
const { width: hintWidth } = useElementSize(useTemplateRef('words'), undefined, { box: 'border-box' })
const hintPlace = computed(() => {
   const half = `${hintWidth.value / 2}px`
   return `clamp(${half}, ${(pointed.value ?? 0) * 100}%, calc(100% - ${half}))`
})

function point({ currentTarget, clientX }: PointerEvent): void {
   if (currentTarget instanceof HTMLElement) {
      const { left, width } = currentTarget.getBoundingClientRect()
      pointed.value = Math.min(Math.max(0, (clientX - left) / width), 1)
   }
}

let isDragged = false
function move(values: number[] | undefined): void {
   isDragged = true
   emit('move', first(values))
}

// A key commits before it moves, and a move that comes last looks like a drag that never ends.
async function commit(values: number[]): Promise<void> {
   await nextTick()
   isDragged = false
   emit('commit', first(values))
}

// Reka commits only what has changed, so a thumb dragged away and back again would never be let go.
function release(): void {
   if (isDragged) {
      isDragged = false
      emit('cancel')
   }
}
</script>

<template>
   <SliderRoot
      :model-value="model"
      :min="min"
      :max="Math.max(max, min + step)"
      :step="step"
      thumb-alignment="overflow"
      class="group relative flex h-6 w-full touch-none items-center select-none"
      @update:model-value="move"
      @value-commit="commit"
      @pointercancel="release"
      @lostpointercapture="release"
      @pointermove="point"
      @pointerleave="pointed = undefined"
   >
      <SliderTrack class="relative h-1 grow rounded-full bg-current/15">
         <span
            class="absolute h-full rounded-full bg-knob"
            :style="{ left: percent(from), right: `calc(100% - ${percent(to)})` }"
         />
         <span
            v-for="mark in marks"
            :key="mark"
            class="absolute -inset-y-px w-0.5 -translate-x-1/2 bg-panel"
            :style="{ left: percent(mark) }"
         />
      </SliderTrack>
      <SliderThumb
         :aria-label="label"
         :aria-valuetext="text"
         class="block size-3.5 rounded-full bg-knob shadow transition"
         :class="
            quiet
               ? 'group-hover:opacity-100 group-active:opacity-100 focus-visible:opacity-100 [@media(hover:hover)]:opacity-0'
               : 'group-hover:scale-125'
         "
      />
      <span
         v-if="pointedText !== undefined"
         ref="words"
         aria-hidden="true"
         class="pointer-events-none absolute bottom-full z-10 w-max max-w-64 -translate-x-1/2 rounded-lg bg-page-ink px-2 py-1 text-center text-xs font-semibold whitespace-pre-line text-page tabular-nums"
         :style="{ left: hintPlace }"
         >{{ pointedText }}</span
      >
   </SliderRoot>
</template>
