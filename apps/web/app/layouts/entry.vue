<script setup lang="ts">
import AppLogo from '~/components/shell/AppLogo.vue'
import LocaleSelect from '~/components/shell/LocaleSelect.vue'
import { useBarColor } from '~/composables/useBarColor'
import { useTheme } from '~/composables/useTheme'

// The page begins with this colour, and the bar with the clock goes on in it.
const store = useTheme()
useBarColor(() => store.theme.soft)
</script>

<template>
   <main class="relative grid min-h-dvh place-items-center bg-linear-to-b from-soft to-page px-4 py-10">
      <div class="w-full max-w-md rounded-3xl bg-panel p-6 shadow-float sm:p-8">
         <div class="flex items-center justify-between"><AppLogo /><LocaleSelect /></div>
         <slot />
      </div>
   </main>
</template>
