<script setup lang="ts">
import type { Status } from '#shared/books'
import { STATUSES } from '#shared/books'
import { t } from '~/lib/i18n'
import { statuses } from '~/lib/statuses'

defineProps<{ status: Status | null }>()
defineEmits<{ pick: [Status | null] }>()

const options = STATUSES.map((value) => ({ value, ...statuses[value] }))
</script>

<template>
   <div class="grid grid-cols-3 rounded-2xl bg-surface p-1" role="group" :aria-label="t('book.status')">
      <button
         v-for="option in options"
         :key="option.value"
         type="button"
         class="flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-xs font-semibold transition"
         :class="status === option.value ? ['bg-raised shadow-sm', option.color] : 'text-muted'"
         :aria-pressed="status === option.value"
         @click="$emit('pick', status === option.value ? null : option.value)"
      >
         <component :is="status === option.value ? option.picked : option.icon" class="size-5" />{{ t(option.short) }}
      </button>
   </div>
</template>
