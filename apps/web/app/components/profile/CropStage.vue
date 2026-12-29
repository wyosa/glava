<script setup lang="ts">
import type { CropSpace } from '#shared/crop'
import type { Crop } from '#shared/pictures'
import { useElementSize } from '@vueuse/core'
import { matrixOf } from '#shared/crop'
import AppPicture from '~/components/ui/AppPicture.vue'
import { moveCrop, zoomCrop } from '~/lib/crop'

// The picture under a frame that stands still: a finger or a mouse drags the picture, two fingers or a wheel zoom it.
const { src, space, strip, isLevelling } = defineProps<{
   src: string
   space: CropSpace
   strip?: number
   // Lines to compare a horizon with.
   isLevelling: boolean
}>()
const crop = defineModel<Crop>({ required: true })

const ROOM = 20
const stage = useTemplateRef<HTMLElement>('stage')
const { width, height } = useElementSize(stage)
const frame = computed(() => {
   const widest = Math.min(width.value - 2 * ROOM, (height.value - 2 * ROOM) * space.aspect)
   return Math.max(1, widest)
})
const outside = computed(() => (strip === undefined ? 0 : ((1 - space.aspect / strip) / 2) * 100))

const move = (x: number, y: number) => {
   crop.value = moveCrop(crop.value, space, frame.value, { x, y })
}
const zoom = (times: number, at = { x: 0, y: 0 }) => {
   crop.value = zoomCrop(crop.value, space, frame.value, { zoom: crop.value.zoom * times, at })
}

// Where a point of the window is, counted from the middle of the frame.
function placeOf({ clientX, clientY }: MouseEvent): { x: number; y: number } {
   const { left, top } = stage.value?.getBoundingClientRect() ?? { left: 0, top: 0 }
   return { x: clientX - left - width.value / 2, y: clientY - top - height.value / 2 }
}

const pointers = new Map<number, { x: number; y: number }>()

function gesture() {
   const [first = { x: 0, y: 0 }, second = first] = pointers.values()
   return {
      x: (first.x + second.x) / 2,
      y: (first.y + second.y) / 2,
      spread: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)),
   }
}

function press(event: PointerEvent): void {
   if (event.button === 0 && pointers.size < 2) {
      stage.value?.setPointerCapture(event.pointerId)
      pointers.set(event.pointerId, placeOf(event))
   }
}

function drag(event: PointerEvent): void {
   if (!pointers.has(event.pointerId)) {
      return
   }
   const before = gesture()
   pointers.set(event.pointerId, placeOf(event))
   const now = gesture()
   move(now.x - before.x, now.y - before.y)
   if (pointers.size === 2) {
      zoom(now.spread / before.spread, now)
   }
}

// A pinch on a trackpad comes as a wheel with Ctrl and in much smaller steps.
const roll = (event: WheelEvent) => zoom(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.002)), placeOf(event))

const STEP = 12
const keys: Record<string, () => void> = {
   ArrowLeft: () => move(STEP, 0),
   ArrowRight: () => move(-STEP, 0),
   ArrowUp: () => move(0, STEP),
   ArrowDown: () => move(0, -STEP),
   '+': () => zoom(1.1),
   '=': () => zoom(1.1),
   '-': () => zoom(1 / 1.1),
}

function pressKey(event: KeyboardEvent): void {
   const act = event.metaKey || event.ctrlKey ? undefined : keys[event.key]
   if (act) {
      event.preventDefault()
      act()
   }
}
</script>

<template>
   <div
      ref="stage"
      role="group"
      tabindex="0"
      aria-label="Область картинки. Стрелки двигают её, плюс и минус меняют масштаб"
      class="relative cursor-grab touch-none overflow-hidden rounded-2xl bg-ink select-none focus-visible:-outline-offset-2 active:cursor-grabbing"
      @pointerdown="press"
      @pointermove="drag"
      @pointerup="pointers.delete($event.pointerId)"
      @pointercancel="pointers.delete($event.pointerId)"
      @wheel.prevent="roll"
      @keydown="pressKey"
   >
      <AppPicture
         :src="src"
         class="pointer-events-none absolute top-1/2 left-1/2 max-w-none origin-top-left"
         :style="{
            width: `${space.width}px`,
            height: `${space.height}px`,
            transform: `matrix(${matrixOf(crop, space, frame).join()})`,
         }"
      />
      <div
         class="pointer-events-none absolute top-1/2 left-1/2 -translate-1/2 overflow-clip ring-[100vmax] ring-ink/65 outline-2 outline-white"
         :class="strip === undefined ? 'rounded-full' : 'rounded-lg'"
         :style="{ width: `${frame}px`, height: `${frame / space.aspect}px` }"
      >
         <template v-if="strip !== undefined">
            <span
               class="absolute inset-x-0 top-0 border-b border-dashed border-white bg-ink/30"
               :style="{ height: `${outside}%` }"
            />
            <span
               class="absolute inset-x-0 bottom-0 border-t border-dashed border-white bg-ink/30"
               :style="{ height: `${outside}%` }"
            />
         </template>
         <span class="absolute inset-0 grid grid-cols-6 grid-rows-6 transition-opacity" :class="!isLevelling && 'opacity-0'">
            <span v-for="cell in 36" :key="cell" class="border-r border-b border-white/50" />
         </span>
      </div>
   </div>
</template>
