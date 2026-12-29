import { useLocale } from '~/composables/useLocale'
import { t } from '~/lib/i18n'

// Before the first page, and before the page of an error, which stands in place of the whole app.
export default defineNuxtPlugin(() => {
   const store = useLocale()
   useHead({
      htmlAttrs: { lang: () => store.locale },
      // Until a page knows its own name.
      title: () => t('common.appName'),
      // The name an iPhone offers for the icon on its screen.
      meta: [{ name: 'apple-mobile-web-app-title', content: () => t('common.appName') }],
   })
})
