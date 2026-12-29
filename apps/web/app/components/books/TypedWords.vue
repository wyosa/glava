<script setup lang="ts">
import { t } from '~/lib/i18n'

// What is being typed over the grid, for a moment and in the middle of the screen: there is no field to see it in.
defineProps<{ words: string; open: boolean; nothing: boolean }>()
</script>

<template>
   <Transition
      enter-active-class="transition duration-100 ease-out"
      enter-from-class="scale-95 opacity-0"
      leave-active-class="transition duration-300 ease-in"
      leave-to-class="opacity-0"
   >
      <div v-if="open" class="pointer-events-none fixed inset-0 z-50 grid place-items-center p-6">
         <div class="glass max-w-full rounded-3xl px-7 py-5 text-center md:px-10 md:py-6">
            <p class="text-4xl font-bold wrap-anywhere whitespace-pre-wrap md:text-6xl">{{ words }}</p>
            <p v-if="nothing" class="mt-2 text-muted">{{ t('common.nothingFound') }}</p>
         </div>
      </div>
   </Transition>
</template>
