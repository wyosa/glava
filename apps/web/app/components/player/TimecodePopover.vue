<script setup lang="ts">
import type { Book } from '~/lib/types'
import TimecodeLists from '~/components/player/TimecodeLists.vue'
import TimecodeTabs from '~/components/player/TimecodeTabs.vue'
import AppPopover from '~/components/ui/AppPopover.vue'
import { t } from '~/lib/i18n'

// The chapters on a computer, as the contents in the reader; the slot is the button that opens them.
defineProps<{ book: Book }>()
const open = ref(false)
</script>

<template>
   <TabsRoot default-value="chapters">
      <AppPopover
         v-model:open="open"
         side="top"
         :label="t('words.chapters')"
         large
         class="max-h-[min(36rem,var(--reka-popover-content-available-height))] w-80"
      >
         <slot />
         <template #title><TimecodeTabs /></template>
         <template #content><TimecodeLists :book="book" @open="open = false" /></template>
      </AppPopover>
   </TabsRoot>
</template>
