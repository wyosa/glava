import type { MaybeComputedElementRef } from '@vueuse/core'
import { unrefElement, useResizeObserver } from '@vueuse/core'

// useColumns tells how many columns of a grid fit now. The styles decide that, so it is 0 until the grid is on the screen.
export function useColumns(grid: MaybeComputedElementRef) {
   const columns = ref(0)
   const measure = () => {
      const element = unrefElement(grid)
      if (element) {
         columns.value = getComputedStyle(element).gridTemplateColumns.split(' ').length
      }
   }
   // The observer answers too late for a step back: the page is still short then and cannot return to its place.
   onMounted(measure)
   useResizeObserver(grid, measure)
   return columns
}
