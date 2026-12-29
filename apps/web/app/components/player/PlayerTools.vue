<script setup lang="ts">
import { IconDevices, IconList, IconMoon, IconMoonFilled, IconVolume, IconVolumeOff } from '@tabler/icons-vue'
import PlayerDevices from '~/components/player/PlayerDevices.vue'
import PlayerSpeed from '~/components/player/PlayerSpeed.vue'
import TimecodePopover from '~/components/player/TimecodePopover.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppMenu from '~/components/ui/AppMenu.vue'
import AppMenuItem from '~/components/ui/AppMenuItem.vue'
import AppPopover from '~/components/ui/AppPopover.vue'
import AppSlider from '~/components/ui/AppSlider.vue'
import { usePlayer } from '~/composables/usePlayer'
import { count, speedText } from '~/lib/format'
import { t } from '~/lib/i18n'

defineEmits<{ list: [] }>()
const player = usePlayer()

const MINUTES = [15, 30, 45, 60]
const tool =
   'flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold transition hover:bg-current/6 md:h-8 md:min-w-8 md:px-1.5 [&_svg]:size-6 md:[&_svg]:size-5'

const sleepText = computed(() => {
   if (player.sleep === undefined) {
      return ''
   }
   return player.sleep.until === 'chapter'
      ? t('player.sleepChapter')
      : t('format.minutes', { n: Math.max(1, Math.ceil(player.sleepLeft / 60_000)) })
})
</script>

<template>
   <div class="flex items-center justify-around gap-1 md:justify-end">
      <AppPopover side="top" :label="t('player.speed')">
         <!-- The width of the longest speed: the bar must not shift while the slider moves. -->
         <button type="button" class="w-14 tabular-nums" :class="tool" :aria-label="t('player.speed')">
            {{ speedText(player.speed) }}
         </button>
         <template #content><PlayerSpeed /></template>
      </AppPopover>
      <AppMenu side="top">
         <button type="button" :class="tool" :aria-label="t('player.sleepTimer')">
            <IconMoonFilled v-if="player.sleep" class="text-accent" /><IconMoon v-else />{{ sleepText }}
         </button>
         <template #items>
            <AppMenuItem v-for="minutes in MINUTES" :key="minutes" @select="player.sleepIn(minutes)">{{
               count(minutes, 'count.minutes')
            }}</AppMenuItem>
            <AppMenuItem :checked="player.sleep?.until === 'chapter'" @select="player.sleepAfterChapter()">{{
               t('player.sleepAfterChapter')
            }}</AppMenuItem>
            <AppMenuItem v-if="player.sleep" @select="player.setSleep(undefined)">{{ t('player.sleepOff') }}</AppMenuItem>
         </template>
      </AppMenu>
      <TimecodePopover v-if="player.book" :book="player.book" class="max-md:hidden">
         <button type="button" class="data-[state=open]:bg-current/10" :class="tool" :aria-label="t('words.chapters')">
            <IconList />
         </button>
      </TimecodePopover>
      <!-- A phone opens them from the bottom. -->
      <button type="button" class="md:hidden" :class="tool" :aria-label="t('words.chapters')" @click="$emit('list')">
         <IconList />
      </button>
      <PlayerDevices>
         <button type="button" :class="[tool, player.awayDevice && 'text-primary']" :aria-label="t('player.where')">
            <IconDevices />
         </button>
      </PlayerDevices>
      <AppButton v-if="player.awayDevice" variant="soft" class="ml-1.5 hidden rounded-full lg:flex" @click="player.playHere()">
         {{ t('player.playHere') }}
      </AppButton>
      <!-- The volume is of this device, so it says nothing about the sound of another one. -->
      <div v-else-if="player.canSetVolume" class="hidden w-32 items-center md:flex">
         <button
            type="button"
            :class="tool"
            :aria-label="player.volume > 0 ? t('player.mute') : t('player.unmute')"
            @click="player.toggleMute()"
         >
            <IconVolume v-if="player.volume > 0" /><IconVolumeOff v-else />
         </button>
         <AppSlider
            :value="player.volume"
            :max="1"
            :step="0.01"
            :label="t('player.volume')"
            :text="`${Math.round(player.volume * 100)}%`"
            quiet
            @move="player.volume = $event"
            @commit="player.keepVolume"
         />
      </div>
   </div>
</template>
