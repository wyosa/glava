<script setup lang="ts">
import { IconSearch, IconX } from '@tabler/icons-vue'
import { cn } from '~/lib/cn'
import { t } from '~/lib/i18n'

// A field that narrows what stands beside it while the person types.
const props = defineProps<{ label: string; autofocus?: boolean; class?: string }>()
const value = defineModel<string>({ required: true })
</script>

<template>
   <div
      role="search"
      :class="
         cn(
            'group flex h-11 items-center gap-2 rounded-3xl bg-surface pr-1 pl-3 transition focus-within:bg-panel focus-within:shadow-field md:h-10 md:rounded-xl',
            props.class,
         )
      "
   >
      <IconSearch class="size-5 shrink-0 text-muted transition-colors group-focus-within:text-primary" />
      <input
         v-model="value"
         type="search"
         enterkeyhint="search"
         autocomplete="off"
         :autofocus="autofocus"
         :placeholder="label"
         :aria-label="label"
         class="h-full min-w-0 flex-1 bg-transparent outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      <button
         v-if="value"
         type="button"
         class="grid size-9 shrink-0 place-items-center text-muted"
         :aria-label="t('common.clear')"
         @click="value = ''"
      >
         <IconX class="size-5" />
      </button>
   </div>
</template>
