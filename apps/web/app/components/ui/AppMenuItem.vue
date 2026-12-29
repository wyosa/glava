<script setup lang="ts">
import { IconCheck } from '@tabler/icons-vue'

defineProps<{ checked?: boolean }>()
defineEmits<{ select: [] }>()
</script>

<template>
   <DropdownMenuItem
      class="flex h-10 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 text-sm outline-none data-highlighted:bg-surface"
      @select="$emit('select')"
   >
      <span class="flex items-center gap-2.5 [&_svg]:size-5"><slot /></span>
      <IconCheck v-if="checked" class="size-4 text-primary" />
   </DropdownMenuItem>
</template>
