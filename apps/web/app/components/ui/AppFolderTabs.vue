<script setup lang="ts" generic="Value extends string">
// Tabs of a card index: the open one is a part of the sheet that holds its content.
defineProps<{ tabs: { value: Value; label: string }[] }>()
const value = defineModel<Value>({ required: true })
</script>

<template>
   <TabsRoot v-model="value">
      <TabsList class="flex">
         <TabsTrigger
            v-for="tab in tabs"
            :key="tab.value"
            :value="tab.value"
            class="folder-tab h-12 rounded-t-2xl px-5 font-semibold text-muted transition-colors hover:text-ink focus-visible:-outline-offset-4 data-[state=active]:text-ink"
         >
            {{ tab.label }}
         </TabsTrigger>
      </TabsList>
      <!-- Under the first tab the sheet has no corner: the edge of the tab goes on as its own. -->
      <TabsContent
         v-for="(tab, i) in tabs"
         :key="tab.value"
         :value="tab.value"
         data-folder
         class="rounded-[1.25rem] bg-surface px-5 py-2 outline-none"
         :class="i === 0 && 'rounded-tl-none'"
         ><slot :name="tab.value"
      /></TabsContent>
   </TabsRoot>
</template>
