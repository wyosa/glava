<script setup lang="ts" generic="Value extends string">
import { IconCheck, IconChevronDown } from '@tabler/icons-vue'

defineProps<{ label: string; options: { value: Value; label: string }[]; align?: 'start' | 'end' }>()
const value = defineModel<Value>({ required: true })
// A closing list gives the focus back to the button from a script, and browsers then draw the ring even after a mouse.
const isQuiet = ref(false)
</script>

<template>
   <SelectRoot v-model="value">
      <SelectTrigger
         :aria-label="label"
         class="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-surface pr-2.5 pl-3.5 text-sm font-medium"
         :class="isQuiet && 'outline-none'"
         @blur="isQuiet = false"
         @keydown="isQuiet = false"
      >
         <SelectValue />
         <IconChevronDown class="size-4 text-muted" />
      </SelectTrigger>
      <SelectPortal>
         <SelectContent
            position="popper"
            :side-offset="2"
            :arrow-padding="16"
            :align="align ?? 'end'"
            class="popover z-50 min-w-40 rounded-2xl bg-panel p-1.5 text-page-ink"
            @pointerup="isQuiet = true"
            @pointer-down-outside="isQuiet = true"
         >
            <SelectViewport>
               <SelectItem
                  v-for="option in options"
                  :key="option.value"
                  :value="option.value"
                  class="flex h-10 items-center justify-between gap-3 rounded-xl px-3 text-sm outline-none data-highlighted:bg-surface"
               >
                  <SelectItemText
                     ><slot :option="option">{{ option.label }}</slot></SelectItemText
                  >
                  <SelectItemIndicator><IconCheck class="size-4 text-primary" /></SelectItemIndicator>
               </SelectItem>
            </SelectViewport>
            <SelectArrow :width="20" :height="9" rounded class="fill-panel" />
         </SelectContent>
      </SelectPortal>
   </SelectRoot>
</template>
