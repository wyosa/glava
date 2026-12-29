<script setup lang="ts">
import { cn } from '~/lib/cn'

const props = defineProps<{ book: { title: string; cover: string | null }; class?: string }>()
</script>

<!-- Who uses it sets the width; the height comes from the picture, so nothing is cut off. -->
<template>
   <div :class="cn('book @container bg-soft', props.class)">
      <!-- Until the picture loads, the usual 2 to 3 holds its place. -->
      <img v-if="book.cover" :src="book.cover" alt="" loading="lazy" decoding="async" class="aspect-[auto_2/3] w-full" />
      <div
         v-else
         class="flex aspect-2/3 items-center justify-center bg-linear-to-b from-primary to-navy px-[10%] py-[8%] text-center"
      >
         <span
            class="line-clamp-5 text-[clamp(0.7rem,11cqw,1.75rem)] leading-tight font-bold text-balance text-white hyphens-auto"
         >
            {{ book.title }}
         </span>
      </div>
   </div>
</template>
