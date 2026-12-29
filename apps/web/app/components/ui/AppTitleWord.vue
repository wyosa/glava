<script setup lang="ts">
import { numberText } from '~/lib/format'

// The look of a word in AppTitleRow; what it does tells the tab or the link around it.
defineProps<{ label: string; count?: number | undefined; open: boolean }>()
</script>

<template>
   <span
      class="flex items-start gap-1 py-1.5 text-[26px] leading-tight font-bold tracking-tight whitespace-nowrap transition-colors md:text-[32px]"
      :class="open ? 'text-ink' : 'text-muted/80 hover:text-muted'"
      :data-open="open || undefined"
   >
      {{ label }}
      <span
         v-if="count !== undefined"
         class="text-sm font-semibold tracking-normal transition-colors"
         :class="open ? 'text-primary' : 'text-muted'"
         >{{ numberText(count) }}</span
      >
   </span>
</template>
