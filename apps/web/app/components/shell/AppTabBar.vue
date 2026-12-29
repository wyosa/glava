<script setup lang="ts">
import { useSession } from '~/composables/useSession'
import { isInSection, sectionsFor } from '~/lib/navigation'

const { user } = useSession()
const route = useRoute()
</script>

<template>
   <nav class="glass fixed inset-x-5 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex rounded-full p-1 md:hidden">
      <NuxtLink
         v-for="section in sectionsFor(user)"
         :key="section.label"
         :to="section.to"
         class="flex h-13 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition"
         :class="isInSection(section, route.path) && 'bg-ink/8 text-primary'"
      >
         <component :is="isInSection(section, route.path) ? section.activeIcon : section.icon" class="size-6" />
         {{ section.label }}
      </NuxtLink>
   </nav>
</template>
