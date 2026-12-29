<script setup lang="ts">
import { clock } from '~/lib/format'

defineProps<{ title: string; time: number; hint?: string; active?: boolean }>()
defineEmits<{ open: [] }>()
</script>

<!-- In the player it looks as a row of the contents in the reader. On the grey sheet of AppFolderTabs the active one is blue:
     white there looks as a hole in the sheet. -->
<template>
   <li class="flex items-center gap-1">
      <button
         type="button"
         class="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-4 rounded-xl px-3 py-2 text-left"
         :class="
            active
               ? 'bg-current/6 font-semibold in-data-folder:bg-primary/10 in-data-folder:text-primary'
               : 'hover:bg-current/6 in-data-folder:hover:bg-primary/5'
         "
         :aria-current="active || undefined"
         @click="$emit('open')"
      >
         <span class="min-w-0">
            <span class="block wrap-anywhere">{{ title }}</span>
            <span v-if="hint" class="block text-sm font-normal text-muted">{{ hint }}</span>
         </span>
         <span class="text-sm font-normal text-muted tabular-nums" :class="active && 'in-data-folder:text-primary'">{{
            clock(time)
         }}</span>
      </button>
   </li>
</template>
