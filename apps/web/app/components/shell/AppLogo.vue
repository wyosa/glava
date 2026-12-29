<script setup lang="ts">
import type { Locale } from '#shared/locales'
// Inside the code rather than files of their own: they show at once and without a connection.
import en from '~/assets/logo-en.svg?inline'
import ru from '~/assets/logo-ru.svg?inline'
import { locale, t } from '~/lib/i18n'

const logos: Record<Locale, string> = { ru, en }
</script>

<template>
   <!-- The tail of the Latin g hangs below the book. The margin takes that part out of the layout, so the book stands in the
        middle of a row in both languages. -->
   <img :src="logos[locale]" :alt="t('common.appName')" class="-mb-3 h-12 w-auto" />
</template>
