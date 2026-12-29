<script setup lang="ts">
import { usePreferredReducedMotion } from '@vueuse/core'
import { isMoving, stillOf } from '#shared/pictures'

// A picture that may move. A phone starts a video by itself only when it has no sound and stays in its place.
// Whoever has asked the system for less movement sees the first frame.
defineProps<{ src: string; alt?: string }>()
const motion = usePreferredReducedMotion()
</script>

<template>
   <video
      v-if="isMoving(src) && motion !== 'reduce'"
      :key="src"
      :src="src"
      :poster="stillOf(src)"
      :aria-label="alt"
      :aria-hidden="!alt"
      autoplay
      loop
      muted
      playsinline
      disablepictureinpicture
      class="moving"
   />
   <img v-else :src="stillOf(src)" :alt="alt ?? ''" draggable="false" />
</template>
