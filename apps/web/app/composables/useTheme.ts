import type { ThemeChoice } from '~/lib/theme'
import { useLocalStorage, usePreferredDark } from '@vueuse/core'
import { darkTheme, isDarkChoice, lightTheme, THEME_KEY } from '~/lib/theme'

// How light the app is on this device: as the person has chosen, and until then as the system is.
export const useTheme = defineStore('theme', () => {
   const choice = useLocalStorage<ThemeChoice>(THEME_KEY, 'system')
   const prefersDark = usePreferredDark()
   const isDark = computed(() => isDarkChoice(choice.value, prefersDark.value))
   const theme = computed(() => (isDark.value ? darkTheme : lightTheme))
   return { choice, isDark, theme }
})
