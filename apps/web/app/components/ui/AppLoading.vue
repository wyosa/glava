<script setup lang="ts">
import { IconLoader2 } from '@tabler/icons-vue'
import AppButton from '~/components/ui/AppButton.vue'
import { cn } from '~/lib/cn'
import { errorText } from '~/lib/errors'

// Stands in the place of a page or a list until its data come, and tells why they did not.
const props = defineProps<{ error?: unknown; class?: string }>()
defineEmits<{ retry: [] }>()
</script>

<template>
   <div :class="cn('grid place-items-center gap-4 py-24 text-center text-muted', props.class)">
      <template v-if="error">
         <p role="alert">{{ errorText(error) }}</p>
         <AppButton variant="soft" @click="$emit('retry')">Повторить</AppButton>
      </template>
      <IconLoader2 v-else class="size-8 animate-spin" aria-label="Загрузка" />
   </div>
</template>
