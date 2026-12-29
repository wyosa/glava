<script setup lang="ts">
import { useLocalStorage } from '@vueuse/core'
import AppSlider from '~/components/ui/AppSlider.vue'
import { usePlayer } from '~/composables/usePlayer'
import { clock } from '~/lib/format'
import { t } from '~/lib/i18n'

// The scale is the chapter: on the scale of a book of twenty hours a finger cannot hit the right minute.
const player = usePlayer()
const showsLeft = useLocalStorage('player-shows-left', true)
const dragged = ref<number>()

const start = computed(() => player.segment?.start ?? 0)
const length = computed(() => (player.segment?.end ?? 0) - start.value)
const passed = computed(() => dragged.value ?? player.position - start.value)

function commit(ms: number): void {
   dragged.value = undefined
   player.goTo(start.value + ms)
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
         @move="dragged = $event"
         @commit="commit"
         @cancel="dragged = undefined"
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
