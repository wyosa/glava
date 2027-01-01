<script setup lang="ts">
import type { Box } from '~/lib/bookSelection'
import { cn } from '~/lib/cn'

// A small window at a place on the screen where there is no button: at the words of a book somebody has selected.
// taken is how much of the screen from above belongs to something else.
const props = defineProps<{
   label: string
   box?: Box
   side?: 'top' | 'bottom'
   offset?: number
   taken?: number
   class?: string
}>()
// Something outside of the window is pressed. Who shows it decides whether that closes it.
const emit = defineEmits<{ outside: [target: EventTarget | null] }>()
const open = defineModel<boolean>('open', { required: true })

const EDGE = 12

// While the window closes, the place may be gone already.
const last = shallowRef<Box>({ left: 0, top: 0, right: 0, bottom: 0 })
watch(
   () => props.box,
   (box) => {
      last.value = box ?? last.value
   },
   { immediate: true },
)
const anchor = computed(() => {
   const { left, top, right, bottom } = last.value
   return { getBoundingClientRect: () => new DOMRect(left, top, right - left, bottom - top) }
})

function onOutside(event: CustomEvent<{ originalEvent: Event }>): void {
   event.preventDefault()
   emit('outside', event.detail.originalEvent.target)
}
</script>

<template>
   <PopoverRoot v-model:open="open">
      <PopoverAnchor :reference="anchor" class="hidden" />
      <PopoverPortal>
         <!-- It opens by itself and leaves the focus in the text. -->
         <PopoverContent
            :aria-label="label"
            :side="side ?? 'top'"
            :side-offset="offset ?? 2"
            :collision-padding="{ top: EDGE + (taken ?? 0), right: EDGE, bottom: EDGE, left: EDGE }"
            :arrow-padding="20"
            :class="
               cn(
                  'popover z-60 flex max-h-(--reka-popover-content-available-height) flex-col rounded-2xl bg-panel text-page-ink outline-none',
                  props.class,
               )
            "
            @open-auto-focus.prevent
            @close-auto-focus.prevent
            @focus-outside.prevent
            @pointer-down-outside="onOutside"
         >
            <slot />
            <PopoverArrow :width="20" :height="9" rounded class="fill-panel" />
         </PopoverContent>
      </PopoverPortal>
   </PopoverRoot>
</template>
