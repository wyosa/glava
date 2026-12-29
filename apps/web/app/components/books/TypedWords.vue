<script setup lang="ts">
// What is being typed over the grid, for a moment and in the middle of the screen: there is no field to see it in.
defineProps<{ words: string; open: boolean }>()
</script>

<template>
   <Transition
      enter-active-class="transition-opacity duration-100 ease-out"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-200 ease-in"
      leave-to-class="opacity-0"
   >
      <div v-if="open" class="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-dim p-6 text-white">
         <p class="max-w-full text-center text-5xl font-bold text-shadow-lg wrap-anywhere whitespace-pre-wrap md:text-7xl">
            {{ words }}
         </p>
      </div>
   </Transition>
</template>
