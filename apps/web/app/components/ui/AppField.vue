<script setup lang="ts">
defineOptions({ inheritAttrs: false })
// prefix stands in the field before the text and cannot be changed.
defineProps<{ label: string; hint?: string; prefix?: string }>()
const value = defineModel<string>({ required: true })
</script>

<template>
   <label class="block">
      <span class="mb-1.5 block text-sm font-medium text-muted">{{ label }}</span>
      <span class="flex h-12 items-center rounded-xl border-2 border-line px-4 transition focus-within:border-focus">
         <span v-if="prefix" class="max-w-1/2 truncate text-muted">{{ prefix }}</span>
         <input v-model="value" v-bind="$attrs" class="h-full w-full min-w-0 flex-1 bg-transparent text-base outline-none" />
      </span>
      <span v-if="hint" class="mt-1.5 block text-sm text-muted">{{ hint }}</span>
   </label>
</template>
