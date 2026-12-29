import type { MaybeRefOrGetter } from 'vue'

const STEP = 100

// useGradually draws a long list that is here already a step at a time: thousands of rows at once would freeze the page.
// With a name the list is as long after a step back as it was. least is how many rows must be there at once.
export function useGradually<Row>(
   rows: MaybeRefOrGetter<Row[]>,
   { name, least = 0 }: { name?: string; least?: MaybeRefOrGetter<number> } = {},
) {
   const limit = name === undefined ? ref(STEP) : useState(`shown:${name}`, () => STEP)
   const shown = computed(() => toValue(rows).slice(0, Math.max(limit.value, toValue(least))))
   return {
      shown,
      // For AppMore.
      rest: computed(() => ({ shown: shown.value.length, hasMore: toValue(rows).length > shown.value.length })),
      showMore: () => {
         limit.value = shown.value.length + STEP
      },
   }
}
