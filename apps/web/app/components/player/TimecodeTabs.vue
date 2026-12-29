<script setup lang="ts">
import { t } from '~/lib/i18n'

// The heading of the window with TimecodeLists. Both need TabsRoot around the window.
const tabs = computed(() => [
   { value: 'chapters', label: t('words.chapters') },
   { value: 'positions', label: t('player.history') },
])
</script>

<template>
   <TabsList class="flex gap-4">
      <TabsTrigger
         v-for="tab in tabs"
         :key="tab.value"
         :value="tab.value"
         class="rounded-md text-muted/80 transition-colors hover:text-muted data-[state=active]:text-ink"
      >
         {{ tab.label }}
      </TabsTrigger>
   </TabsList>
</template>
