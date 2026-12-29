<script setup lang="ts">
defineProps<{ label: string }>()
const value = defineModel<boolean>({ required: true })
</script>

<template>
   <label class="flex min-h-11 cursor-pointer items-center justify-between gap-4">
      {{ label }}
      <SwitchRoot
         v-model="value"
         class="flex h-7 w-12 shrink-0 items-center rounded-full bg-current/20 p-0.5 transition-colors data-[state=checked]:bg-primary"
      >
         <SwitchThumb class="size-6 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-5" />
      </SwitchRoot>
   </label>
</template>
