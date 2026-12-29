import process from 'node:process'
import tailwindcss from '@tailwindcss/vite'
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
   vite: { plugins: [tailwindcss()] },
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
         htmlAttrs: { lang: 'ru' },
         title: 'глава',
         viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
         meta: [{ name: 'robots', content: 'noindex' }, ...appHead.meta],
         link: appHead.link,
      },
   },
})
