<script setup lang="ts">
defineProps<{ text: string }>()
</script>

<template>
   <p v-if="text" role="alert" class="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">{{ text }}</p>
</template>
