<script setup lang="ts">
import AppLogo from '~/components/shell/AppLogo.vue'
import AppButton from '~/components/ui/AppButton.vue'
</script>

<template>
   <header class="border-b border-line pt-[env(safe-area-inset-top)]">
      <div class="mx-auto flex h-16 max-w-page items-center justify-between px-4 md:px-6">
         <AppLogo />
         <AppButton as-child><NuxtLink :to="{ name: 'login' }">Войти</NuxtLink></AppButton>
      </div>
   </header>
</template>
