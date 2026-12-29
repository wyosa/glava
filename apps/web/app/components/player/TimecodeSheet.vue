<script setup lang="ts">
import type { Book } from '~/lib/types'
import TimecodeLists from '~/components/player/TimecodeLists.vue'
import TimecodeTabs from '~/components/player/TimecodeTabs.vue'
import AppSheet from '~/components/ui/AppSheet.vue'
import { t } from '~/lib/i18n'

// The chapters on a phone.
defineProps<{ book: Book }>()
const open = defineModel<boolean>('open', { required: true })
</script>

<template>
   <TabsRoot default-value="chapters">
      <AppSheet v-model:open="open" :title="t('words.chapters')" class="h-[80dvh]">
         <template #title><TimecodeTabs /></template>
         <TimecodeLists :book="book" @open="open = false" />
      </AppSheet>
   </TabsRoot>
</template>
