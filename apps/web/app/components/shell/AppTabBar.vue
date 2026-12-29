<script setup lang="ts">
import SectionItem from '~/components/shell/SectionItem.vue'
import { useSession } from '~/composables/useSession'
import { sectionsFor } from '~/lib/navigation'

const { user } = useSession()
</script>

<template>
   <nav class="glass fixed inset-x-5 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex rounded-full p-1 md:hidden">
      <SectionItem
         v-for="section in sectionsFor(user)"
         :key="section.label"
         :section="section"
         class="flex h-13 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition data-active:bg-ink/8 data-active:text-primary data-[state=open]:text-primary"
      />
   </nav>
</template>
