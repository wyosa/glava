<script setup lang="ts">
import AppSelect from '~/components/ui/AppSelect.vue'
import { useTheme } from '~/composables/useTheme'
import { t } from '~/lib/i18n'
import { THEME_CHOICES } from '~/lib/theme'

const store = useTheme()
const options = computed(() => THEME_CHOICES.map((value) => ({ value, label: t(`theme.${value}`) })))
</script>

<template>
   <AppSelect v-model="store.choice" :label="t('theme.title')" :options="options" />
</template>
