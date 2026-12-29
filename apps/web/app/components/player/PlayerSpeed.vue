<script setup lang="ts">
import { IconMinus, IconPlus } from '@tabler/icons-vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppSlider from '~/components/ui/AppSlider.vue'
import { usePlayer } from '~/composables/usePlayer'
import { speedText } from '~/lib/format'
import { t } from '~/lib/i18n'

const player = usePlayer()

const MIN = 0.5
const MAX = 3
const STEP = 0.05
const PRESETS = [1, 1.25, 1.5, 1.75, 2, 3]

// Hundredths keep the sum exact: 1.1 + 0.05 is not 1.15 for a computer.
function change(by: number): void {
   player.setSpeed(Math.min(Math.max(MIN, Math.round((player.speed + by) * 100) / 100), MAX))
}
</script>

<template>
   <div class="w-80 max-w-full">
      <p class="text-center text-lg font-bold tabular-nums">{{ speedText(player.speed, 2) }}</p>
      <div class="mt-2 flex items-center gap-4">
         <AppIconButton :label="t('player.slower')" class="bg-surface" :disabled="player.speed <= MIN" @click="change(-STEP)">
            <IconMinus class="size-5" />
         </AppIconButton>
         <AppSlider
            :value="player.speed"
            :min="MIN"
            :max="MAX"
            :step="STEP"
            :label="t('player.speed')"
            :text="speedText(player.speed)"
            @move="player.setSpeed"
         />
         <AppIconButton :label="t('player.faster')" class="bg-surface" :disabled="player.speed >= MAX" @click="change(STEP)">
            <IconPlus class="size-5" />
         </AppIconButton>
      </div>
      <div class="mt-4 grid grid-cols-6 gap-1.5">
         <button
            v-for="speed in PRESETS"
            :key="speed"
            type="button"
            class="h-9 rounded-full text-sm font-semibold tabular-nums transition"
            :class="player.speed === speed ? 'bg-primary text-white' : 'bg-surface hover:bg-soft'"
            :aria-pressed="player.speed === speed"
            @click="player.setSpeed(speed)"
         >
            {{ speedText(speed) }}
         </button>
      </div>
   </div>
</template>
