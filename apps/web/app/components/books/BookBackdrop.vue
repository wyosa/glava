<script setup lang="ts">
import { useIntersectionObserver } from '@vueuse/core'
import { useBarColor } from '~/composables/useBarColor'
import { useTheme } from '~/composables/useTheme'
import { topTone } from '~/lib/coverTone'
import { NAVY } from '~/lib/theme'

// The blurred cover behind the top of the page on a phone. It goes on above the page, for whoever pulls the page down.
const { cover } = defineProps<{ cover: string | null }>()

// An iPhone lays a veil of one flat colour over what is under its clock. So the blur starts from a flat colour of its own and
// the veil takes the same, and turns into the page again once its sheet comes up to it.
const store = useTheme()
const tone = ref(NAVY)
const isUnderBar = ref(false)
useIntersectionObserver(
   useTemplateRef('backdrop'),
   ([entry]) => {
      isUnderBar.value = entry?.isIntersecting ?? false
   },
   // The sheet covers the last 28 pixels of the blur, and by then it has come to the middle of the bar.
   { rootMargin: '-58px 0px -90% 0px' },
)
useBarColor(() => (isUnderBar.value ? tone.value : store.theme.page))

async function onLoad({ target }: Event): Promise<void> {
   tone.value = (await topTone(target as HTMLImageElement)) ?? NAVY
}
</script>

<template>
   <!-- Above a pulled page Safari shows what stands there, hence the mirrored copy, and Chrome only the colour of the bar. -->
   <div ref="backdrop" class="absolute inset-x-0 -top-full bottom-0 md:hidden">
      <!-- The mirrored half goes a pixel under the other, or a line shows between them where the height is not whole. -->
      <div
         v-for="half in ['top-0 h-[calc(50%+1px)] -scale-y-100', 'bottom-0 h-1/2']"
         :key="half"
         class="absolute inset-x-0 overflow-hidden bg-navy"
         :class="half"
      >
         <!-- A layer of its own: otherwise Safari counts the blur again on every repaint, and the frames around it drop. -->
         <img
            v-if="cover"
            :src="cover"
            alt=""
            class="absolute inset-0 size-full scale-125 object-cover brightness-50 blur-2xl will-change-transform"
            @load="onLoad"
         />
         <div
            class="absolute inset-x-0 top-0 h-24 will-change-transform"
            :style="{ backgroundImage: `linear-gradient(${tone}, transparent)` }"
         />
      </div>
   </div>
</template>
