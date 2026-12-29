<script setup lang="ts">
import AppLogo from '~/components/shell/AppLogo.vue'
import LocaleSelect from '~/components/shell/LocaleSelect.vue'
import { useTheme } from '~/composables/useTheme'

// The page begins with this colour, and the bar with the clock goes on in it.
const store = useTheme()
useHead({ meta: [{ name: 'theme-color', content: () => store.theme.soft }] })
</script>

<template>
   <!-- Since iOS 26 the bar takes its colour from what is fixed under it, not from theme-color. The page covers the strip. -->
   <div class="fixed inset-x-0 top-0 h-16 bg-soft md:hidden" />
   <main class="relative grid min-h-dvh place-items-center bg-linear-to-b from-soft to-page px-4 py-10">
      <div class="w-full max-w-md rounded-3xl bg-panel p-6 shadow-float sm:p-8">
         <div class="flex items-center justify-between"><AppLogo /><LocaleSelect /></div>
         <slot />
      </div>
   </main>
</template>
