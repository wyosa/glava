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
            :side-offset="2"
            :collision-padding="12"
            :arrow-padding="16"
            class="popover z-60 min-w-44 rounded-2xl bg-panel p-1.5 text-page-ink outline-none"
         >
            <slot name="items" />
            <DropdownMenuArrow :width="20" :height="9" rounded class="fill-panel" />
         </DropdownMenuContent>
      </DropdownMenuPortal>
   </DropdownMenuRoot>
</template>
