<script setup lang="ts">
import type { FilterBy } from '~/composables/useBooks'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppMore from '~/components/ui/AppMore.vue'
import { useFilterOptions } from '~/composables/useBooks'
import { useGradually } from '~/composables/useGradually'
import { numberText } from '~/lib/format'

const { by } = defineProps<{ by: FilterBy }>()
const emit = defineEmits<{ pick: [] }>()
const { options, error, refetch } = useFilterOptions(by)
const { shown, rest, showMore } = useGradually(() => options.value ?? [])

// Columns level themselves with every new row, and the names would jump from one to another. So a long list goes on in
// columns of its own below the ones that stand already.
const BLOCK = 100
const blocks = computed(() =>
   Array.from({ length: Math.ceil(shown.value.length / BLOCK) }, (_, n) => shown.value.slice(n * BLOCK, (n + 1) * BLOCK)),
)
</script>

<template>
   <AppLoading v-if="!options" :error="error" class="py-10" @retry="refetch()" />
   <div v-else>
      <ul v-for="(block, n) in blocks" :key="n" class="gap-8 lg:columns-2">
         <li v-for="option in block" :key="option.id" class="break-inside-avoid">
            <NuxtLink
               :to="{ name: 'index', query: { [by]: option.id } }"
               class="flex items-baseline gap-2 py-1.5 transition hover:text-primary"
               @click="emit('pick')"
            >
               {{ option.name }} <span class="text-sm text-muted">{{ numberText(option.books) }}</span>
            </NuxtLink>
         </li>
      </ul>
      <AppMore v-bind="rest" @more="showMore()" />
   </div>
</template>
