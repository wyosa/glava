import { useTheme } from '~/composables/useTheme'

// Before the first page: the reader and the page of a book put their own colours over these.
export default defineNuxtPlugin(() => {
   const store = useTheme()
   useHead({
      htmlAttrs: { 'data-theme': () => store.theme.name },
      meta: [{ name: 'theme-color', content: () => store.theme.page }],
   })
})
