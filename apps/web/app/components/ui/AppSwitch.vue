<script setup lang="ts">
defineProps<{ label: string; hint?: string; disabled?: boolean }>()
const value = defineModel<boolean>({ required: true })
</script>

<template>
   <label class="flex min-h-11 cursor-pointer items-center justify-between gap-4">
      <span>
         {{ label }}
         <span v-if="hint" class="mt-1 block text-sm font-normal text-muted">{{ hint }}</span>
      </span>
      <SwitchRoot
         v-model="value"
         :disabled="disabled"
         class="flex h-5 w-9 shrink-0 items-center rounded-full bg-current/20 p-0.5 transition-colors data-[state=checked]:bg-fill"
      >
         <!-- It lies on a colour, not on the page, so it is white in both themes. -->
         <SwitchThumb class="size-4 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-4" />
      </SwitchRoot>
   </label>
</template>
