<script setup lang="ts">
import { IconX } from '@tabler/icons-vue'
import { cn } from '~/lib/cn'
import { t } from '~/lib/i18n'

// A sheet from the bottom on a phone and a window in the middle on a computer.
// The title slot is seen in place of the title, which is still read aloud.
// The footer slot stays in sight under a content that scrolls.
// clear: what is under it stays in sight, as the text whose look the person is choosing.
const props = defineProps<{ title: string; clear?: boolean; class?: string }>()
const open = defineModel<boolean>('open', { required: true })

// The cross stands first and would take the focus from the field the sheet is opened for.
function focusField(event: Event): void {
   const field = event.target instanceof Element ? event.target.querySelector<HTMLElement>('[autofocus]') : null
   if (field) {
      event.preventDefault()
      field.focus()
   }
}
</script>

<template>
   <DialogRoot v-model:open="open">
      <DialogPortal>
         <DialogOverlay class="fade fixed inset-0 z-40" :class="!clear && 'bg-veil'" />
         <DialogContent
            :aria-describedby="undefined"
            :class="
               cn(
                  'sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-3xl bg-panel text-page-ink shadow-float outline-none',
                  'md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:w-full md:max-w-lg md:-translate-1/2 md:rounded-3xl',
                  props.class,
               )
            "
            @open-auto-focus="focusField"
         >
            <header class="flex items-center justify-between gap-4 px-5 pt-5 pb-3">
               <div class="text-xl font-bold">
                  <DialogTitle :class="$slots.title && 'sr-only'">{{ title }}</DialogTitle>
                  <slot name="title" />
               </div>
               <DialogClose class="grid size-9 place-items-center rounded-full bg-current/6" :aria-label="t('common.close')">
                  <IconX class="size-5" />
               </DialogClose>
            </header>
            <div
               class="overflow-y-auto overscroll-contain px-5"
               :class="!$slots.footer && 'pb-[max(1.25rem,env(safe-area-inset-bottom))]'"
            >
               <slot />
            </div>
            <footer v-if="$slots.footer" class="px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
               <slot name="footer" />
            </footer>
         </DialogContent>
      </DialogPortal>
   </DialogRoot>
</template>
