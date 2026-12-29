<script setup lang="ts">
import type { FilterBy } from '~/composables/useBooks'
import { useFilterOptions } from '~/composables/useBooks'

const { by } = defineProps<{ by: FilterBy }>()
const emit = defineEmits<{ pick: [] }>()
const options = useFilterOptions()
</script>

<template>
   <ul>
      <li v-for="option in options[by].value" :key="option.id" class="break-inside-avoid">
         <NuxtLink
            :to="{ name: 'index', query: { [by]: option.id } }"
            class="flex items-baseline gap-2 py-1.5 transition hover:text-primary"
            @click="emit('pick')"
         >
            {{ option.name }} <span class="text-sm text-muted">{{ option.books }}</span>
         </NuxtLink>
      </li>
   </ul>
</template>
