export const THEME_CHOICES = ['system', 'light', 'dark'] as const
export type ThemeChoice = (typeof THEME_CHOICES)[number]

// Where the choice of the person lies on this device.
export const THEME_KEY = 'theme'

interface AppTheme {
   // data-theme on the document. The dark reader has a theme of its own, hence another word.
   name: string
   // The same colours as in main.css, where they are page and soft: the bar of a phone takes no variables.
   page: string
   soft: string
}

export const lightTheme: AppTheme = { name: 'light', page: '#ffffff', soft: '#e6eef9' }
export const darkTheme: AppTheme = { name: 'night', page: '#0f1117', soft: '#1f2d49' }

// The word of the logo, navy in main.css: neither a picture nor the bar of a phone takes a variable.
export const NAVY = '#0a1e78'

// Anything else than a choice, as an empty storage, leaves it to the system.
export const isDarkChoice = (choice: string | null, prefersDark: boolean) =>
   choice === 'dark' || (choice !== 'light' && prefersDark)

// themeScript stands in the page itself and does the same before the app has loaded: otherwise the dark would begin with a
// white flash. The colour of the bar goes on in app/plugins/theme.ts, color-scheme is the window until the styles have come.
export const themeScript = `{
   const choice = localStorage.getItem('${THEME_KEY}')
   const isDark = choice === 'dark' || (choice !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
   document.documentElement.dataset.theme = isDark ? '${darkTheme.name}' : '${lightTheme.name}'
   const add = (name, content) => document.head.append(Object.assign(document.createElement('meta'), { name, content }))
   add('theme-color', isDark ? '${darkTheme.page}' : '${lightTheme.page}')
   add('color-scheme', isDark ? 'dark' : 'light')
}`
