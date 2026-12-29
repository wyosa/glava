<script setup lang="ts">
import { useMutationObserver, useResizeObserver, useScroll } from '@vueuse/core'

// A row of AppTitleWord: large words that are the title of a page and switch it.
// On a phone they do not fit, so the row scrolls and keeps the open one in the middle.
const row = useTemplateRef<HTMLElement>('row')
const { arrivedState, measure } = useScroll(row)

function center(behavior: ScrollBehavior): void {
   const open = row.value?.querySelector<HTMLElement>('[data-open]')
   if (row.value && open) {
      row.value.scrollTo({ left: open.offsetLeft - (row.value.clientWidth - open.offsetWidth) / 2, behavior })
      measure()
   }
}

useResizeObserver(row, () => center('instant'))
// Another word opens, or the counts come after the words and make the row wider.
useMutationObserver(row, () => center('auto'), {
   subtree: true,
   childList: true,
   characterData: true,
   attributeFilter: ['data-open'],
})
</script>

<template>
   <div
      ref="row"
      class="shelf relative -mx-4 gap-5 px-4 motion-reduce:scroll-auto md:mx-0 md:gap-8 md:px-0"
      :class="[!arrivedState.left && 'mask-l-from-[calc(100%-3rem)]', !arrivedState.right && 'mask-r-from-[calc(100%-3rem)]']"
   >
      <slot />
   </div>
</template>
