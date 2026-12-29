<script setup lang="ts">
import { useElementSize } from '@vueuse/core'

// The field and its list are one card, as in the search: it grows down over the form, which keeps its height.
const { open } = defineProps<{ open: boolean }>()
const BORDERS = 4
const card = useTemplateRef<HTMLElement>('card')
const { height } = useElementSize(useTemplateRef<HTMLElement>('field'), { width: 0, height: 44 }, { box: 'border-box' })

watch(
   () => open,
   async (isOpen) => {
      if (isOpen) {
         await nextTick()
         card.value?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      }
   },
   { immediate: true },
)
</script>

<template>
   <div class="relative" :style="{ height: `${height + BORDERS}px` }">
      <div
         ref="card"
         class="absolute inset-x-0 top-0 scroll-mt-20 scroll-mb-32 overflow-hidden rounded-xl border-2 border-line bg-white transition-shadow"
         :class="open ? 'z-30 shadow-float' : 'focus-within:shadow-field'"
      >
         <div ref="field"><slot /></div>
         <ComboboxContent hide-when-empty class="max-h-80 gap-0.5 overflow-y-auto overscroll-contain px-1 pb-1">
            <slot name="list" />
         </ComboboxContent>
      </div>
   </div>
</template>
