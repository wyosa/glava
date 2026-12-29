<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{ icon: Component; title: string; text?: string }>()
</script>

<template>
   <div class="grid place-items-center py-20 text-center">
      <span class="grid size-16 place-items-center rounded-full bg-surface text-primary"
         ><component :is="icon" class="size-8"
      /></span>
      <h2 class="mt-5 text-xl font-bold">{{ title }}</h2>
      <p v-if="text" class="mt-2 max-w-sm text-muted">{{ text }}</p>
      <div class="mt-5 empty:hidden"><slot /></div>
   </div>
</template>
