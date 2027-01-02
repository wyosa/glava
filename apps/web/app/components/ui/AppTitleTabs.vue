<script setup lang="ts" generic="Value extends string">
import AppSwipe from '~/components/ui/AppSwipe.vue'
import AppTitleRow from '~/components/ui/AppTitleRow.vue'
import AppTitleWord from '~/components/ui/AppTitleWord.vue'

// Tabs that are the title of their page.
defineProps<{ tabs: { value: Value; label: string; count?: number | undefined }[] }>()
const value = defineModel<Value>({ required: true })
</script>

<template>
   <TabsRoot v-model="value">
      <TabsList as-child>
         <AppTitleRow>
            <TabsTrigger
               v-for="tab in tabs"
               :key="tab.value"
               :value="tab.value"
               class="shrink-0 rounded-md focus-visible:-outline-offset-2"
            >
               <AppTitleWord :label="tab.label" :count="tab.count" :open="tab.value === value" />
            </TabsTrigger>
         </AppTitleRow>
      </TabsList>
      <AppSwipe :values="tabs.map((tab) => tab.value)" :open="value" @turn="value = $event">
         <TabsContent v-for="tab in tabs" :key="tab.value" :value="tab.value" class="outline-none"
            ><slot :name="tab.value"
         /></TabsContent>
      </AppSwipe>
   </TabsRoot>
</template>
