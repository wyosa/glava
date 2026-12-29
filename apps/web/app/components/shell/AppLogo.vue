<script setup lang="ts">
import type { Locale } from '#shared/locales'
// Inside the code rather than files of their own: they show at once and without a connection.
import en from '~/assets/logo-en.svg?raw'
import ru from '~/assets/logo-ru.svg?raw'
import { useTheme } from '~/composables/useTheme'
import { locale, t } from '~/lib/i18n'
import { NAVY } from '~/lib/theme'

const logos: Record<Locale, string> = { ru, en }
// A picture does not see the colours of the page, so the word is repainted before it becomes one.
const WHITE = '#ffffff'
const store = useTheme()
const logo = computed(() => {
   const svg = logos[locale.value]
   return `data:image/svg+xml,${encodeURIComponent(store.isDark ? svg.replace(NAVY, WHITE) : svg)}`
})
</script>

<template>
   <!-- The tail of the Latin g hangs below the book. The margin takes that part out of the layout, so the book stands in the
        middle of a row in both languages. -->
   <img :src="logo" :alt="t('common.appName')" class="-mb-3 h-12 w-auto" />
</template>
