<script setup lang="ts">
// A button that lies over the text for a while.
</script>

<template>
   <button
      type="button"
      class="flex h-10 max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full bg-panel px-5 text-sm font-semibold shadow-float [&_svg]:size-5 [&_svg]:shrink-0"
   >
      <slot />
   </button>
</template>
