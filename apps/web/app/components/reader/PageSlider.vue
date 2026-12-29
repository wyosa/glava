<script setup lang="ts">
import type { BookPages } from '~/lib/bookPages'
import { useElementSize } from '@vueuse/core'
import AppSlider from '~/components/ui/AppSlider.vue'
import { chapterAt, pageText, placeText, screensOf } from '~/lib/bookPages'
import { t } from '~/lib/i18n'

// The place may be between two screens while the text is being scrolled.
const { pages, screen } = defineProps<{ pages: BookPages; screen: number }>()
defineEmits<{ move: [number]; commit: [number]; cancel: [] }>()

// Closer than this, in pixels, the marks of the chapters would eat the line.
const MARK_SPACE = 8
const { width } = useElementSize(useTemplateRef('line'))

// All the chapters, or only the parts they make up when there is no room for all.
const marks = computed(() => {
   const depths = [...new Set(pages.chapters.map(({ depth }) => depth))].sort((a, b) => b - a)
   const levels = depths.map((deepest) => [
      ...new Set(pages.chapters.filter(({ depth, start }) => depth <= deepest && start > 0).map(({ start }) => start)),
   ])
   return levels.find(({ length }) => length * MARK_SPACE <= width.value) ?? []
})

function hint(at: number): string {
   const title = chapterAt(pages, at)?.title
   const page = pages.isExact ? t('reader.page', { page: pageText(pages, at) }) : ''
   return [title, page].filter(Boolean).join('\n')
}
</script>

<template>
   <div ref="line">
      <AppSlider
         :value="screen"
         :max="screensOf(pages) - 1"
         :step="1"
         :marks="marks"
         :hint="hint"
         :text="placeText(pages, Math.round(screen))"
         :label="t('reader.place')"
         quiet
         @move="$emit('move', $event)"
         @commit="$emit('commit', $event)"
         @cancel="$emit('cancel')"
      />
   </div>
</template>
