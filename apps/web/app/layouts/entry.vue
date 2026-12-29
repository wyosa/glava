<script setup lang="ts">
import AppLogo from '~/components/shell/AppLogo.vue'
</script>

<template>
   <main class="grid min-h-dvh place-items-center bg-linear-to-b from-soft to-white px-4 py-10">
      <div class="w-full max-w-md rounded-3xl bg-white p-6 shadow-float sm:p-8">
         <AppLogo />
         <slot />
      </div>
   </main>
</template>
