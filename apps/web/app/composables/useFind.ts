import { refDebounced } from '@vueuse/core'
import { queryText } from '~/lib/query'

// The words of a search field on a page. They are kept in the address, so a step back returns to what was found.
// There they are «find»: «search» belongs to the box in the header, and it would show them too.
export function useFind() {
   const route = useRoute()
   const words = computed(() => queryText(route.query.find))
   const typed = ref(words.value ?? '')
   const settled = refDebounced(typed, 180)
   watch(settled, (value) => {
      const find = value.trim()
      void navigateTo({ query: { ...route.query, find: find === '' ? undefined : find } }, { replace: true })
   })
   // The address changed by itself, not after the field: a reset or a link.
   watch(words, (value = '') => {
      if (value !== settled.value.trim()) {
         typed.value = value
      }
   })
   return { typed, words }
}
