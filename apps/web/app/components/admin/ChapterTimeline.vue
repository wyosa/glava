<script setup lang="ts">
import type { EditedChapter } from '~/composables/useChapterEditor'
import { IconZoomIn, IconZoomOut } from '@tabler/icons-vue'
import { useElementSize, useEventListener } from '@vueuse/core'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import { clock } from '~/lib/format'
import { t } from '~/lib/i18n'

// A window onto the recording: span is how much of it is seen, from is where it starts.
// A strip as long as the book at this scale would be millions of pixels wide, so only the seen part is drawn.
const { chapters, position, duration, selected } = defineProps<{
   chapters: EditedChapter[]
   position: number
   duration: number
   selected: number | undefined
}>()
const emit = defineEmits<{ seek: [time: number, key?: number]; shift: [key: number, time: number]; select: [number] }>()

const SMALLEST_SPAN = 20_000
const ZOOM = 2
const HOUR = 3600
const STEPS = [1, 2, 5, 10, 30, 60, 120, 300, 600, 1800, HOUR, 2 * HOUR, 6 * HOUR, 12 * HOUR, 24 * HOUR].map(
   (seconds) => seconds * 1000,
)
const LONGEST_STEP = 24 * HOUR * 1000
const TICK_WIDTH = 90
// A finger that moved less than this has tapped.
const TAP = 4

const strip = useTemplateRef<HTMLElement>('strip')
const { width } = useElementSize(strip)
const span = ref(duration)
const from = ref(0)

const place = (time: number) => `${((time - from.value) / span.value) * 100}%`
const isSeen = (time: number) => time >= from.value && time <= from.value + span.value
const ticks = computed(() => {
   const wanted = (span.value * TICK_WIDTH) / Math.max(1, width.value)
   const step = STEPS.find((candidate) => candidate >= wanted) ?? LONGEST_STEP
   const first = Math.ceil(from.value / step) * step
   return Array.from(
      { length: Math.max(0, Math.floor((from.value + span.value - first) / step) + 1) },
      (_, i) => first + i * step,
   )
})

// A title is written where it does not cover the next one.
const TITLE_WIDTH = 64
const titled = computed(() => {
   const room = (TITLE_WIDTH / Math.max(1, width.value)) * span.value
   return new Set(chapters.filter(({ time }, i) => (chapters[i + 1]?.time ?? Infinity) - time > room).map(({ key }) => key))
})

function look(time: number): void {
   from.value = Math.min(Math.max(0, time), Math.max(0, duration - span.value))
}

function zoom(factor: number, around = position): void {
   const center = isSeen(around) ? around : from.value + span.value / 2
   const part = (center - from.value) / span.value
   span.value = Math.min(duration, Math.max(SMALLEST_SPAN, span.value * factor))
   look(center - part * span.value)
}

function timeAt(x: number): number {
   const box = strip.value?.getBoundingClientRect()
   return box === undefined ? 0 : from.value + ((x - box.left) / box.width) * span.value
}

// One gesture at a time: a chapter follows the finger, an empty place moves the window or, on a tap, the playhead.
let gesture: { x: number; from: number; key?: number; moved: boolean } | undefined

function start(event: PointerEvent, key?: number): void {
   gesture = { x: event.clientX, from: from.value, key, moved: false }
   if (key !== undefined) {
      emit('select', key)
   }
}
useEventListener(window, 'pointermove', ({ clientX }: PointerEvent) => {
   if (gesture === undefined) {
      return
   }
   gesture.moved ||= Math.abs(clientX - gesture.x) > TAP
   if (gesture.moved && gesture.key !== undefined) {
      emit('shift', gesture.key, timeAt(clientX))
   } else if (gesture.moved) {
      look(gesture.from - ((clientX - gesture.x) / width.value) * span.value)
   }
})
useEventListener(window, 'pointerup', ({ clientX }: PointerEvent) => {
   if (gesture !== undefined && !gesture.moved) {
      const chapter = chapters.find(({ key }) => key === gesture?.key)
      emit('seek', chapter?.time ?? timeAt(clientX), chapter?.key)
   }
   gesture = undefined
})
useEventListener(window, 'pointercancel', () => {
   gesture = undefined
})
useEventListener(
   strip,
   'wheel',
   (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) {
         event.preventDefault()
         zoom(event.deltaY > 0 ? 1.15 : 1 / 1.15, timeAt(event.clientX))
      } else if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
         // Up and down belong to the page: the strip stands in its middle and must not catch who scrolls past.
         event.preventDefault()
         look(from.value + (event.deltaX / Math.max(1, width.value)) * span.value)
      }
   },
   { passive: false },
)

// The window follows the sound and the chapter picked in the list.
watch(
   () => position,
   (now, before) => {
      if (gesture === undefined && !isSeen(now) && (isSeen(before) || Math.abs(now - before) > 1000)) {
         look(now - span.value * 0.1)
      }
   },
)
</script>

<template>
   <div class="rounded-2xl border border-line p-3">
      <div class="flex items-center justify-between">
         <span class="px-1 text-sm text-muted tabular-nums">{{
            t('chapterEditor.timeOf', { time: clock(position), total: clock(duration) })
         }}</span>
         <div class="flex">
            <AppIconButton :label="t('chapterEditor.zoomOut')" :disabled="span >= duration" @click="zoom(ZOOM)"
               ><IconZoomOut class="size-5"
            /></AppIconButton>
            <AppIconButton :label="t('chapterEditor.zoomIn')" :disabled="span <= SMALLEST_SPAN" @click="zoom(1 / ZOOM)"
               ><IconZoomIn class="size-5"
            /></AppIconButton>
         </div>
      </div>
      <div
         ref="strip"
         class="relative mt-1 h-28 cursor-crosshair touch-pan-y overflow-hidden rounded-xl bg-surface select-none"
         @pointerdown="start($event)"
      >
         <span
            v-for="tick in ticks"
            :key="tick"
            class="absolute top-0 h-full border-l border-ink/10 pt-1 pl-1 text-[11px] text-muted tabular-nums"
            :style="{ left: place(tick) }"
         >
            {{ clock(tick) }}
         </span>
         <template v-for="chapter in chapters" :key="chapter.key">
            <button
               v-if="isSeen(chapter.time)"
               type="button"
               tabindex="-1"
               class="absolute bottom-0 h-20 w-6 -translate-x-1/2 cursor-ew-resize touch-none"
               :class="chapter.key === selected ? 'z-10 text-accent' : 'text-primary'"
               :style="{ left: place(chapter.time) }"
               :aria-label="chapter.title"
               @pointerdown.stop="start($event, chapter.key)"
            >
               <span class="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-current" />
               <span
                  v-if="titled.has(chapter.key) || chapter.key === selected"
                  class="absolute top-0 left-1/2 max-w-28 truncate rounded-r-md bg-current px-1.5 py-0.5 text-[11px] font-semibold"
               >
                  <span class="text-page">{{ chapter.title }}</span>
               </span>
            </button>
         </template>
         <span
            v-if="isSeen(position)"
            class="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-ink"
            :style="{ left: place(position) }"
         />
      </div>
      <p class="mt-2 px-1 text-xs text-muted">{{ t('chapterEditor.timelineHint') }}</p>
   </div>
</template>
