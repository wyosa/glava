<script setup lang="ts">
import { useIntersectionObserver } from '@vueuse/core'
import AppLoading from '~/components/ui/AppLoading.vue'

// The end of a list that comes in parts. It asks for the next one a little before the person gets here, and after a failure
// it waits for their word. shown is how many are in the list now.
const { shown, hasMore, busy, error } = defineProps<{ shown: number; hasMore: boolean; busy?: boolean; error?: unknown }>()
const emit = defineEmits<{ more: [] }>()

const end = useTemplateRef<HTMLElement>('end')
const isNear = ref(false)
useIntersectionObserver(
   end,
   (entries) => {
      isNear.value = entries.at(-1)?.isIntersecting ?? false
   },
   { rootMargin: '0px 0px 1200px 0px' },
)
// The list has grown and its end has moved: until the browser says where to, one part would pull all the others.
watch(
   () => shown,
   () => {
      isNear.value = false
   },
   { flush: 'sync' },
)
watch(
   () => isNear.value && !busy && (error ?? null) === null,
   (isDue) => {
      if (isDue) {
         emit('more')
      }
   },
)
</script>

<!-- The key makes the browser look at the end anew, also when it is still near. -->
<template>
   <div v-if="hasMore" :key="shown" ref="end">
      <AppLoading :error="busy ? undefined : error" class="py-10" @retry="emit('more')" />
   </div>
</template>
