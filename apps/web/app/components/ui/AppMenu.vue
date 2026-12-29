<script setup lang="ts">
// A menu under a button: the default slot is the button, the items slot holds AppMenuItem.
defineProps<{ side?: 'top' | 'bottom' }>()
</script>

<template>
   <DropdownMenuRoot :modal="false">
      <DropdownMenuTrigger as-child><slot /></DropdownMenuTrigger>
      <DropdownMenuPortal>
         <DropdownMenuContent
            :side="side ?? 'bottom'"
            :side-offset="8"
            :collision-padding="12"
            class="z-60 min-w-44 rounded-2xl bg-white p-1.5 text-ink shadow-float"
         >
            <slot name="items" />
         </DropdownMenuContent>
      </DropdownMenuPortal>
   </DropdownMenuRoot>
</template>
