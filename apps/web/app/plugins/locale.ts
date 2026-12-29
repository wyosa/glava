import { useLocale } from '~/composables/useLocale'

// Before the first page, and before the page of an error, which stands in place of the whole app.
export default defineNuxtPlugin(() => {
   const store = useLocale()
   useHead({ htmlAttrs: { lang: () => store.locale } })
})
