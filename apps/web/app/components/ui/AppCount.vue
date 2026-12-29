<script setup lang="ts">
import { numberText } from '~/lib/format'

// How many there are of what the heading names.
defineProps<{ n: number | undefined }>()
</script>

<template>
   <span v-if="n !== undefined" class="font-medium text-muted">{{ numberText(n) }}</span>
</template>
