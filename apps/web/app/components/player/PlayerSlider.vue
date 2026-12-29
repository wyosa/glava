<script setup lang="ts">
import { useLocalStorage } from '@vueuse/core'
import AppSlider from '~/components/ui/AppSlider.vue'
import { usePlayer } from '~/composables/usePlayer'
import { clock } from '~/lib/format'
import { t } from '~/lib/i18n'

// The scale is the chapter: on the scale of a book of twenty hours a finger cannot hit the right minute.
const player = usePlayer()
const showsLeft = useLocalStorage('player-shows-left', true)
// The sound goes on under the finger and may come to the next chapter; the scale stays until the finger lets go.
const drag = ref<{ start: number; end: number; ms: number }>()

const start = computed(() => drag.value?.start ?? player.segment?.start ?? 0)
const length = computed(() => (drag.value?.end ?? player.segment?.end ?? 0) - start.value)
const passed = computed(() => drag.value?.ms ?? player.position - start.value)

function move(ms: number): void {
   drag.value = { start: start.value, end: start.value + length.value, ms }
}
function commit(ms: number): void {
   const place = start.value + ms
   drag.value = undefined
   player.goTo(place)
}
</script>

<template>
   <!-- On a wide screen the times stand over the ends of the line, beside the buttons, and leave it the whole width. -->
   <div class="flex flex-wrap items-center gap-x-3 text-xs text-muted tabular-nums md:flex-nowrap lg:relative">
      <span class="order-1 md:order-0 md:min-w-13 md:text-right lg:absolute lg:bottom-full lg:left-0 lg:text-left">{{
         clock(passed)
      }}</span>
      <AppSlider
         :value="passed"
         :max="length"
         :step="1000"
         :label="t('player.placeInChapter')"
         :text="clock(passed)"
         :hint="clock"
         quiet
         class="w-full text-ink md:w-auto md:flex-1"
         @move="move"
         @commit="commit"
         @cancel="drag = undefined"
      />
      <button
         type="button"
         class="order-1 ml-auto rounded transition hover:text-ink md:order-0 md:ml-0 md:min-w-13 md:text-left lg:absolute lg:right-0 lg:bottom-full lg:text-right"
         :title="showsLeft ? t('player.showTotal') : t('player.showLeft')"
         @click="showsLeft = !showsLeft"
      >
         <span class="sr-only">{{ showsLeft ? t('player.left') : t('player.total') }}</span>
         {{ showsLeft ? `−${clock(length - passed)}` : clock(length) }}
      </button>
   </div>
</template>
