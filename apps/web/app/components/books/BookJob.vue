<script setup lang="ts">
import type { ActiveJob } from '~/lib/types'
import { IconLoader2 } from '@tabler/icons-vue'
import { jobText } from '~/lib/jobs'

// What is being done with the recording of a book, on its cover. It lies at the bottom of the nearest box with a place of
// its own.
defineProps<{ job: ActiveJob | undefined }>()
</script>

<!-- On a narrow cover the words may take two lines, so nothing is cut off. -->
<template>
   <span v-if="job" class="@container pointer-events-none absolute inset-x-1.5 bottom-1.5 flex text-left">
      <span
         class="flex items-center gap-1.5 rounded-xl bg-panel/90 px-2 py-1.5 text-[11px] leading-tight font-semibold text-ink tabular-nums shadow-field backdrop-blur @min-[12rem]:text-[13px]"
      >
         <IconLoader2 class="size-4 shrink-0 animate-spin text-primary" aria-hidden="true" />
         {{ jobText(job) }}
      </span>
   </span>
</template>
