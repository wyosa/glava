<script setup lang="ts">
import { IconLoader2 } from '@tabler/icons-vue'
import { cn } from '~/lib/cn'

const props = defineProps<{
   variant?: 'primary' | 'soft' | 'plain' | 'danger' | 'glass'
   size?: 'lg' | 'md'
   busy?: boolean
   disabled?: boolean
   // The look goes to the only child, a link.
   asChild?: boolean
   class?: string
}>()

const variants = {
   primary: 'bg-primary text-white hover:bg-primary-strong',
   soft: 'bg-soft text-primary hover:bg-soft/70',
   plain: 'text-muted hover:text-ink',
   danger: 'bg-danger/8 text-danger hover:bg-danger/14',
   // Over a picture.
   glass: 'glass bg-white/85 text-ink hover:bg-white',
}
const sizes = {
   lg: 'h-14 rounded-2xl px-6 text-base',
   md: 'h-10 rounded-xl px-4 text-sm',
}
</script>

<template>
   <Primitive
      as="button"
      :as-child="asChild"
      :disabled="disabled || busy"
      :class="
         cn(
            'inline-flex shrink-0 items-center justify-center gap-2 font-semibold transition disabled:opacity-50 [&_svg]:size-5',
            variants[variant ?? 'primary'],
            sizes[size ?? 'md'],
            props.class,
         )
      "
   >
      <IconLoader2 v-if="busy && !asChild" class="animate-spin" />
      <slot />
   </Primitive>
</template>
