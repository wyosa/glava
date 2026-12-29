<script setup lang="ts">
import type { Component } from 'vue'
import type { ThemeChoice } from '~/lib/theme'
import { IconDeviceDesktop, IconMoon, IconSun } from '@tabler/icons-vue'
import AppMenu from '~/components/ui/AppMenu.vue'
import AppMenuItem from '~/components/ui/AppMenuItem.vue'
import { useTheme } from '~/composables/useTheme'
import { t } from '~/lib/i18n'
import { THEME_CHOICES } from '~/lib/theme'

// The look of the button comes from outside, as for the sections beside it.
defineOptions({ inheritAttrs: false })

const store = useTheme()
const icons: Record<ThemeChoice, Component> = { system: IconDeviceDesktop, light: IconSun, dark: IconMoon }
</script>

<template>
   <AppMenu>
      <button type="button" v-bind="$attrs">
         <component :is="store.isDark ? IconMoon : IconSun" class="size-6" />
         {{ t('theme.title') }}
      </button>
      <template #items>
         <AppMenuItem
            v-for="choice in THEME_CHOICES"
            :key="choice"
            :checked="store.choice === choice"
            @select="store.choice = choice"
         >
            <component :is="icons[choice]" />{{ t(`theme.${choice}`) }}
         </AppMenuItem>
      </template>
   </AppMenu>
</template>
