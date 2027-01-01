<script setup lang="ts">
import type { Status } from '#shared/books'
import { STATUSES } from '#shared/books'
import { t } from '~/lib/i18n'
import { statuses } from '~/lib/statuses'

const { status } = defineProps<{ status: Status | null }>()
defineEmits<{ pick: [Status | null] }>()

const options = STATUSES.map((value) => ({ value, ...statuses[value] }))
const picked = computed(() => options.findIndex(({ value }) => value === status))

// A line next to the picked button would stick to its edge.
const isApart = (index: number, other: number): boolean => other >= 0 && picked.value !== index && picked.value !== other
</script>

<template>
   <!-- Four equal buttons in a row are too tight for the words in the narrow column of a wide screen: there they stand two by two. -->
   <div class="@container">
      <div class="grid grid-cols-2 gap-1 rounded-2xl bg-surface p-1 @xs:grid-cols-4" role="group" :aria-label="t('book.status')">
         <button
            v-for="(option, index) in options"
            :key="option.value"
            type="button"
            class="relative flex h-10 items-center justify-center gap-1.5 rounded-xl px-1 text-sm font-semibold transition @xs:h-12 @xs:flex-col @xs:gap-0.5 @xs:text-xs"
            :class="status === option.value ? ['bg-raised shadow-sm', option.color] : 'text-muted'"
            :aria-pressed="status === option.value"
            @click="$emit('pick', status === option.value ? null : option.value)"
         >
            <component :is="status === option.value ? option.picked : option.icon" class="size-5" />{{ t(option.short) }}
            <span
               v-if="isApart(index, index - 1)"
               class="absolute inset-y-2.5 -left-[2.5px] w-px bg-muted/30"
               :class="index % 2 === 0 && 'hidden @xs:block'"
            />
            <span v-if="isApart(index, index - 2)" class="absolute inset-x-3 -top-[2.5px] h-px bg-muted/30 @xs:hidden" />
         </button>
      </div>
   </div>
</template>
