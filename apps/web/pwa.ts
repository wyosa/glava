import type { ModuleOptions } from '@vite-pwa/nuxt'

// The iPhones that open the app with their own start picture: points across, points down, pixels in a point.
const iphones = [
   [375, 667, 2],
   [414, 896, 2],
   [375, 812, 3],
   [390, 844, 3],
   [393, 852, 3],
   [402, 874, 3],
   [414, 896, 3],
   [420, 912, 3],
   [428, 926, 3],
   [430, 932, 3],
   [440, 956, 3],
] as const

export const appHead = {
   meta: [
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
   ],
   link: [
      { rel: 'manifest' as const, href: '/manifest.webmanifest' },
      { rel: 'icon' as const, href: '/favicon.ico', sizes: '32x32' as const },
      { rel: 'icon' as const, href: '/favicon.svg', type: 'image/svg+xml' as const },
      { rel: 'apple-touch-icon' as const, href: '/apple-touch-icon.png' },
      ...iphones.map(([width, height, ratio]) => ({
         rel: 'apple-touch-startup-image' as const,
         media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
         href: `/splash/${width * ratio}x${height * ratio}.png`,
      })),
   ],
}

// The types of the module do not know these fields yet. Browsers without them take the Russian name.
const names = { ru: 'глава', en: 'glava' }
const localizedNames = { name_localized: names, short_name_localized: names }

export const pwa: Partial<ModuleOptions> = {
   // A new version waits until the app is closed: a reload would cut off a book somebody listens to.
   registerType: 'prompt',
   manifest: {
      name: 'глава',
      short_name: 'глава',
      ...localizedNames,
      description: 'A library for your circle: read, listen and remember what you have read',
      lang: 'en',
      start_url: '/',
      display: 'standalone',
      background_color: '#ffffff',
      theme_color: '#ffffff',
      icons: [
         { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
         { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
         { src: '/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
         { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
   },
   workbox: {
      // The first visit is under its care too: a book may be kept on the device right away.
      clientsClaim: true,
      // The text and the sound of the books kept on the device lie elsewhere, see app/lib/savedFiles.ts.
      // The other fonts of the reader come when somebody chooses them.
      globPatterns: [
         '_nuxt/**/*.{js,css}',
         '_nuxt/**/{wix-madefor-text,literata}-{cyrillic,latin,extra}-wght-*.woff2',
         'favicon.svg',
      ],
      navigateFallback: null,
      runtimeCaching: [
         {
            // The server writes the page, with its content policy, so the last answer is what stays for offline.
            urlPattern: ({ request, url }) => request.mode === 'navigate' && !url.pathname.startsWith('/api/'),
            handler: 'NetworkFirst',
            options: {
               cacheName: 'shell',
               networkTimeoutSeconds: 5,
               // Every address opens the same page.
               plugins: [{ cacheKeyWillBeUsed: async () => '/' }],
            },
         },
         {
            // What the shell needs to open a book: who the person is, the lists as far as they have come and the books they
            // have seen. The server always has the first word. app/lib/caches.ts knows these names too.
            urlPattern: ({ url }) =>
               /^(?:\?from=\d+)?$/.test(url.search) &&
               /^\/api\/(?:auth\/get-session|genres|authors|catalog|books\/[\w-]+|my\/(?:books(?:\/[\w-]+\/links\/[\w-]+)?|shelves(?:\/\w+)?))$/.test(
                  url.pathname,
               ),
            handler: 'NetworkFirst',
            options: { cacheName: 'answers', networkTimeoutSeconds: 5, cacheableResponse: { statuses: [200] } },
         },
         {
            urlPattern: ({ url }) => /^\/api\/images\/[\w-]+\.(?:jpg|png|webp)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
               cacheName: 'covers',
               cacheableResponse: { statuses: [200] },
               expiration: { maxEntries: 500, purgeOnQuotaError: true },
            },
         },
         {
            urlPattern: ({ url }) => /^\/_nuxt\/.*\.woff2$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 60 } },
         },
      ],
   },
}
