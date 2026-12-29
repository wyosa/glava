<script setup lang="ts">
import { IconCheck, IconLoader2 } from '@tabler/icons-vue'
import AppButton from '~/components/ui/AppButton.vue'
import { cn } from '~/lib/cn'
import { t } from '~/lib/i18n'

// Tells on itself that everything is saved, until something changes again.
const props = defineProps<{
   busy: boolean
   saved: boolean
   disabled?: boolean
   variant?: 'primary' | 'soft'
   // Its own words in place of «Save» and «Saved».
   label?: string
   savedLabel?: string
   class?: string
}>()

const isSaved = computed(() => props.saved && !props.busy)
const part = 'col-start-1 row-start-1 flex items-center gap-1.5 transition duration-300 ease-out'
</script>

<!-- All the looks lie in one place, so the button is as wide as the longest of them and nothing around it moves. -->
<template>
   <AppButton
      :variant="variant"
      :disabled="disabled || busy"
      :class="cn(isSaved && 'bg-fill-done text-white hover:bg-fill-done disabled:opacity-100', props.class)"
   >
      <span class="grid place-items-center">
         <span :class="[part, isSaved && '-translate-y-3 opacity-0', busy && 'opacity-0']" :aria-hidden="isSaved">{{
            label ?? t('common.save')
         }}</span>
         <span :class="[part, !busy && 'scale-50 opacity-0']" aria-hidden="true"
            ><IconLoader2 :class="busy && 'animate-spin'"
         /></span>
         <span :class="[part, !isSaved && 'translate-y-3 opacity-0']" :aria-hidden="!isSaved"
            ><IconCheck stroke="2.5" class="saved-mark" :data-drawn="isSaved" />{{ savedLabel ?? t('common.saved') }}</span
         >
      </span>
   </AppButton>
</template>
