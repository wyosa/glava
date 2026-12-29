<script setup lang="ts">
import { useIntersectionObserver } from '@vueuse/core'
import { useTheme } from '~/composables/useTheme'
import { topTone } from '~/lib/coverTone'
import { NAVY } from '~/lib/theme'

// The blurred cover behind the top of the page on a phone. It goes on above the page, for whoever pulls the page down.
const { cover } = defineProps<{ cover: string | null }>()

// An iPhone paints the bar with the clock in one flat colour and lets no page draw there. So the blur starts from a flat
// colour of its own and the bar takes the same, and turns into the page again once its sheet comes up to it.
const store = useTheme()
const tone = ref(NAVY)
const isUnderBar = ref(false)
const barColor = computed(() => (isUnderBar.value ? tone.value : store.theme.page))
useIntersectionObserver(
   useTemplateRef('backdrop'),
   ([entry]) => {
      isUnderBar.value = entry?.isIntersecting ?? false
   },
   // The sheet covers the last 28 pixels of the blur.
   { rootMargin: '-28px 0px -90% 0px' },
)
useHead({ meta: [{ name: 'theme-color', content: () => barColor.value }] })

async function onLoad({ target }: Event): Promise<void> {
   tone.value = (await topTone(target as HTMLImageElement)) ?? NAVY
}
</script>

<template>
   <!-- Above a pulled page Chrome shows only what is fixed, and Safari only what is not: hence this strip and the mirrored
        copy. Since iOS 26 Safari also takes the colour of the bar from the strip and does not look at theme-color. -->
   <div class="fixed inset-x-0 top-0 h-16 md:hidden" :style="{ backgroundColor: barColor }" />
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
