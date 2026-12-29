<script setup lang="ts">
// A thin line filled up to value, from 0 to 1: blue while something is being done, orange for how much of a book is read.
// Spans only: it also stands inside a link.
defineProps<{ value: number; label: string; reading?: boolean }>()
</script>

<template>
   <span
      role="progressbar"
      :aria-label="label"
      :aria-valuenow="Math.round(value * 100)"
      class="block h-1 overflow-hidden rounded-full bg-line"
   >
      <span
         class="block h-full rounded-full"
         :class="reading ? 'bg-accent' : 'bg-primary transition-[width]'"
         :style="{ width: `${value * 100}%` }"
      />
   </span>
</template>
