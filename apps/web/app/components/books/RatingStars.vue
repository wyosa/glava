<script setup lang="ts">
import { IconStar, IconStarFilled } from '@tabler/icons-vue'
import { RATING } from '#shared/books'
import { decimal } from '~/lib/format'
import { t } from '~/lib/i18n'

defineProps<{ value: number | null }>()
// The same rating again takes it off.
defineEmits<{ rate: [number | null] }>()
</script>

<template>
   <RatingRoot
      v-slot="{ items }"
      :model-value="value ?? 0"
      :length="RATING.max"
      :step="RATING.step"
      clearable
      hoverable
      :aria-label="t('book.yourRating')"
      class="flex"
      @update:model-value="$emit('rate', $event === 0 ? null : $event)"
   >
      <RatingItem
         v-for="star in items"
         :key="star"
         v-slot="{ steps }"
         as="div"
         :item="star"
         class="relative grid h-10 w-12 place-items-center rounded-lg outline-offset-0 outline-primary transition-transform duration-200 ease-out active:scale-95 has-focus-visible:outline-2 md:w-10"
      >
         <IconStar class="size-7 text-muted/60" />
         <!-- Two whole stars lie on top of each other: the upper is cut in half, so the halves meet without a seam. -->
         <RatingItemIndicator
            v-for="step in steps"
            :key="step"
            :step="step"
            :aria-label="t('book.rate', { value: decimal(step) })"
            class="group absolute inset-0 grid place-items-center text-accent outline-none"
            :class="step < star && 'z-1 [clip-path:inset(0_50%_0_0)]'"
         >
            <IconStarFilled
               class="size-7 transition-[clip-path] duration-200 ease-out [clip-path:inset(0_100%_0_0)] group-data-[state=active]:[clip-path:inset(0)]"
            />
         </RatingItemIndicator>
      </RatingItem>
   </RatingRoot>
</template>
