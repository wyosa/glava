<script setup lang="ts">
import { LOCALES } from '#shared/locales'
import AppSelect from '~/components/ui/AppSelect.vue'
import { useLocale } from '~/composables/useLocale'
import { localeNames, t } from '~/lib/i18n'

const store = useLocale()
// Each language is named in itself: who has got the wrong one must still find theirs.
const options = LOCALES.map((value) => ({ value, label: localeNames[value] }))
</script>

<template>
   <AppSelect v-model="store.locale" :label="t('common.uiLanguage')" :options="options" />
</template>
