<script setup lang="ts">
import { IconCheck, IconPlus } from '@tabler/icons-vue'
import AppAvatar from '~/components/ui/AppAvatar.vue'

// A row in the list of a picker. A person has a photo and a line under the name, anything else fits in one line.
// What is picked is blue, and the row under the pointer is grey, or a darker blue if it is picked too.
defineProps<{ value: string; name: string; note: string; person?: boolean; photo?: string | null | undefined; isNew?: boolean }>()
</script>

<template>
   <ComboboxItem
      :value="value"
      class="flex scroll-m-1 items-center gap-2 rounded-lg outline-none data-highlighted:bg-surface data-[state=checked]:bg-soft data-highlighted:data-[state=checked]:bg-primary/15"
      :class="person ? 'px-1 py-1.5' : 'min-h-11 px-2.5'"
   >
      <span v-if="isNew" class="grid shrink-0 place-items-center text-primary" :class="person && 'size-10 rounded-full bg-soft'">
         <IconPlus class="size-5" />
      </span>
      <AppAvatar v-else-if="person" :name="name" :image="photo ?? null" />
      <span class="min-w-0 flex-1" :class="!person && 'flex items-center gap-3'">
         <span class="block flex-1 truncate text-[15px] leading-5 font-medium">{{ name }}</span>
         <span class="block shrink-0 text-sm text-muted">{{ note }}</span>
      </span>
      <ComboboxItemIndicator class="text-primary" :class="person && 'pr-1.5'"><IconCheck class="size-5" /></ComboboxItemIndicator>
   </ComboboxItem>
</template>
