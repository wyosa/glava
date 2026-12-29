<script setup lang="ts">
// The heading of the window with TimecodeLists. Both need TabsRoot around the window.
const tabs = [
   { value: 'chapters', label: 'Главы' },
   { value: 'positions', label: 'История' },
]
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
