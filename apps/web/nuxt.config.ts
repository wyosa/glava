import process from 'node:process'
import tailwindcss from '@tailwindcss/vite'
import { themeScript } from './app/lib/theme'
import { appHead, pwa } from './pwa'

const isLocal = new URL(process.env.APP_URL ?? 'http://localhost').hostname === 'localhost'

export default defineNuxtConfig({
   compatibilityDate: '2026-12-01',
   ssr: false,
   modules: ['@pinia/nuxt', '@pinia/colada-nuxt', 'reka-ui/nuxt', '@vite-pwa/nuxt'],
   pwa,
   // Our own files are imported by name: dependency-cruiser then sees who uses whom and holds the layers.
   components: false,
   imports: { scan: false },
   css: ['~/assets/main.css'],
   vite: {
      plugins: [tailwindcss()],
      // The parts of vue-i18n the app does without stay out of the build.
      define: { __VUE_I18N_FULL_INSTALL__: false, __VUE_I18N_LEGACY_API__: false, __INTLIFY_PROD_DEVTOOLS__: false },
   },
   // The Node server under Bun streams files in both directions; the preset of Bun holds them in memory.
   nitro: {
      preset: 'node-server',
      rollupConfig: { external: ['bun:sqlite'] },
      typescript: { tsConfig: { include: ['../tests/**/*', '../app/types/**/*'], exclude: ['../tests/app/**/*'] } },
   },
   typescript: {
      tsConfig: { include: ['../tests/app/**/*'] },
      nodeTsConfig: { include: ['../drizzle.config.ts', '../pwa.ts'] },
   },
   // A link to a page that does not exist fails the type check.
   experimental: { typedPages: true },
   // The local sign-in lets anybody in by a name, so the network sees development only when APP_URL names its address.
   devServer: { port: 3100, host: isLocal ? 'localhost' : '0.0.0.0' },
   devtools: { enabled: false },
   telemetry: false,
   app: {
      head: {
         // Until app/plugins/locale.ts knows the language of the person.
         htmlAttrs: { lang: 'en' },
         title: 'glava',
         viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
         meta: [{ name: 'robots', content: 'noindex' }, ...appHead.meta],
         link: appHead.link,
         // Unhead puts it before the styles: after them the browser has time to draw a light page first. The content policy
         // lets it in by its hash.
         script: [{ innerHTML: themeScript }],
      },
   },
})
