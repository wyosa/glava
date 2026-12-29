import type { Locale } from '#shared/locales'
import { useLocalStorage, usePreferredLanguages } from '@vueuse/core'
import { locale as current, pickLocale } from '~/lib/i18n'

// The language the person has chosen on this device; until then the app speaks the one the browser asks for.
export const useLocale = defineStore('locale', () => {
   const chosen = useLocalStorage('locale', '')
   const languages = usePreferredLanguages()
   const locale = computed<Locale>({
      get: () => pickLocale([chosen.value, ...languages.value]),
      set: (value) => {
         chosen.value = value
      },
   })
   watch(
      locale,
      (value) => {
         current.value = value
      },
      { immediate: true, flush: 'sync' },
   )
   return { locale }
})
