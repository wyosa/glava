<script setup lang="ts">
import { cn } from '~/lib/cn'

// A round button with nothing but an icon: label tells what it does to those who do not see it.
const props = defineProps<{ label: string; class?: string }>()
</script>

<template>
   <button
      type="button"
      :aria-label="label"
      :title="label"
      :class="
         cn(
            'grid size-10 shrink-0 place-items-center rounded-full transition hover:bg-current/6 disabled:opacity-40',
            props.class,
         )
      "
   >
      <slot />
   </button>
</template>
