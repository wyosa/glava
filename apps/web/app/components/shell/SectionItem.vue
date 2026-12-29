<script setup lang="ts">
import type { Section } from '~/lib/navigation'
import ProfileMenu from '~/components/shell/ProfileMenu.vue'
import { t } from '~/lib/i18n'
import { isInSection } from '~/lib/navigation'

// A section in the header or in the tab bar: a link, or a button when the section has a menu.
// The look comes from outside, data-active marks the section the person is in.
defineOptions({ inheritAttrs: false })
const { section } = defineProps<{ section: Section }>()

const route = useRoute()
const active = computed(() => isInSection(section, route.path))
</script>

<template>
   <ProfileMenu v-if="section.menu" :page="section.to">
      <button type="button" v-bind="$attrs" :data-active="active || undefined">
         <component :is="active ? section.activeIcon : section.icon" class="size-6" />
         {{ t(section.label) }}
      </button>
   </ProfileMenu>
   <NuxtLink v-else :to="section.to" v-bind="$attrs" :data-active="active || undefined">
      <component :is="active ? section.activeIcon : section.icon" class="size-6" />
      {{ t(section.label) }}
   </NuxtLink>
</template>
