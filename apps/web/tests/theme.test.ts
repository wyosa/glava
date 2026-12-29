import { describe, expect, test } from 'bun:test'
import { barColor, defaultLook, inApp, isDefault, readLook } from '../app/lib/readerLook'
import { darkTheme, isDarkChoice, lightTheme, themeScript } from '../app/lib/theme'

const css = await Bun.file('app/assets/main.css').text()

describe('the theme of the app', () => {
   test('is the choice of the person, and until then the one of the system', () => {
      expect(isDarkChoice('dark', false)).toBe(true)
      expect(isDarkChoice('light', true)).toBe(false)
      for (const choice of ['system', null, 'sepia']) {
         expect([isDarkChoice(choice, true), isDarkChoice(choice, false)]).toEqual([true, false])
      }
   })

   test('is the same before the app has loaded', () => {
      for (const choice of ['system', 'light', 'dark', null]) {
         for (const matches of [true, false]) {
            const metas: object[] = []
            const document = {
               documentElement: { dataset: { theme: '' } },
               head: { append: (meta: object) => metas.push(meta) },
               createElement: () => ({}),
            }
            // eslint-disable-next-line no-new-func
            new Function('localStorage', 'matchMedia', 'document', themeScript)(
               { getItem: () => choice },
               () => ({ matches }),
               document,
            )
            const isDark = isDarkChoice(choice, matches)
            const { name, page } = isDark ? darkTheme : lightTheme
            expect(document.documentElement.dataset.theme).toBe(name)
            expect(metas).toEqual([
               { name: 'theme-color', content: page },
               { name: 'color-scheme', content: isDark ? 'dark' : 'light' },
            ])
         }
      }
   })

   test('gives the bar of a phone the colours of the page', () => {
      const light = css.slice(css.indexOf('@theme {'), css.indexOf('@layer base'))
      const night = css.slice(css.indexOf(`[data-theme='${darkTheme.name}']`), css.indexOf(`[data-theme='sepia']`))
      for (const [block, { page, soft }] of [[light, lightTheme] as const, [night, darkTheme] as const]) {
         expect(block).toContain(`--color-page: ${page};`)
         expect(block).toContain(`--color-soft: ${soft};`)
      }
   })
})

describe('the theme of a book', () => {
   test('follows the app until the person chooses one', () => {
      expect([inApp(defaultLook, false).theme, inApp(defaultLook, true).theme]).toEqual(['light', 'dark'])
      expect(inApp({ ...defaultLook, theme: 'light', hasOwnTheme: true }, true).theme).toBe('light')
   })

   test('stays as it was chosen in an older version', () => {
      expect(inApp(readLook('{"theme":"sepia","size":120}'), true)).toMatchObject({ theme: 'sepia', size: 120 })
      // Everybody had this one from the start.
      expect(inApp(readLook('{"theme":"light"}'), true).theme).toBe('dark')
   })

   test('gives the bar of a phone the page as dark as the person has made it', () => {
      expect(barColor({ ...defaultLook, theme: 'sepia' })).toBe('rgb(247, 240, 224)')
      expect(barColor({ ...defaultLook, brightness: 60 })).toBe('rgb(153, 153, 153)')
   })

   test('is no change of the settings while it follows the app', () => {
      expect(isDefault(inApp(defaultLook, true))).toBe(true)
      expect(isDefault({ ...defaultLook, hasOwnTheme: true })).toBe(false)
   })
})
