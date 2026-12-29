<script setup lang="ts">
import { IconCheck } from '@tabler/icons-vue'

// checked is there only in a list to choose from, and one of its rows is on.
const { checked = undefined } = defineProps<{
   checked?: boolean
   disabled?: boolean
   // The look goes to the only child, a link.
   asChild?: boolean
}>()
// The menu closes after a choice, unless the event is prevented.
defineEmits<{ select: [event: Event] }>()
</script>

<template>
   <DropdownMenuItem
      :as-child="asChild"
      :disabled="disabled"
      :role="checked === undefined ? 'menuitem' : 'menuitemradio'"
      :aria-checked="checked"
      class="flex h-10 cursor-pointer items-center gap-2.5 rounded-xl px-3 text-sm outline-none data-disabled:opacity-50 data-highlighted:bg-surface [&_svg]:size-5"
      @select="$emit('select', $event)"
   >
      <slot />
      <IconCheck v-if="checked && !asChild" class="ml-auto size-4! text-primary" />
   </DropdownMenuItem>
</template>
