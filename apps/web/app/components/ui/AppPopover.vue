<script setup lang="ts">
import { cn } from '~/lib/cn'

// A small window at a button: the default slot is the button, the content slot is what opens.
// The title slot stands in place of the heading of a large one.
const props = defineProps<{
   label: string
   side?: 'top' | 'bottom'
   // A window that covers a good part of the page. It has a heading and a pointer to its button, and a click outside only
   // closes it: over the frame of a book nothing else would notice that click.
   large?: boolean
   class?: string
}>()
const open = defineModel<boolean>('open')
</script>

<template>
   <PopoverRoot v-model:open="open" :modal="large">
      <PopoverTrigger as-child><slot /></PopoverTrigger>
      <PopoverPortal>
         <PopoverContent
            :aria-label="label"
            :side="side ?? 'bottom'"
            :side-offset="large ? 2 : 8"
            :collision-padding="12"
            :arrow-padding="24"
            :class="
               cn(
                  'popover z-60 flex max-h-(--reka-popover-content-available-height) flex-col rounded-3xl bg-panel text-page-ink outline-none',
                  props.class,
               )
            "
         >
            <div v-if="large" class="px-4 pt-4 pb-2 text-lg font-bold">
               <slot name="title"
                  ><h2>{{ label }}</h2></slot
               >
            </div>
            <div class="overflow-y-auto overscroll-contain rounded-[inherit] p-4" :class="large && 'pt-1'">
               <slot name="content" />
            </div>
            <PopoverArrow v-if="large" :width="20" :height="9" rounded class="fill-panel" />
         </PopoverContent>
      </PopoverPortal>
   </PopoverRoot>
</template>
