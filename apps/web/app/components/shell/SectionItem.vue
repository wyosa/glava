<script setup lang="ts">
import type { Section } from '~/lib/navigation'
import { t } from '~/lib/i18n'
import { isInSection } from '~/lib/navigation'

// A section in the header or in the tab bar.
// The look comes from outside, data-active marks the section the person is in.
const { section } = defineProps<{ section: Section }>()

const route = useRoute()
const active = computed(() => isInSection(section, route.path))
</script>

<template>
   <NuxtLink :to="section.to" :data-active="active || undefined">
      <component :is="active ? section.activeIcon : section.icon" class="size-6" />
      {{ t(section.label) }}
   </NuxtLink>
</template>
