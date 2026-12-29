<script setup lang="ts">
defineOptions({ inheritAttrs: false })
// The field grows together with its text.
defineProps<{ label: string }>()
const value = defineModel<string>({ required: true })
</script>

<template>
   <label class="block">
      <span class="mb-1.5 block text-sm font-medium text-muted">{{ label }}</span>
      <textarea
         v-model="value"
         v-bind="$attrs"
         class="field-sizing-content min-h-40 w-full rounded-xl border-2 border-line px-4 py-3 outline-none focus:border-focus"
      />
   </label>
</template>
