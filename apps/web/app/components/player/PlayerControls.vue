<script setup lang="ts">
import {
   IconPlayerPauseFilled,
   IconPlayerPlayFilled,
   IconPlayerSkipBackFilled,
   IconPlayerSkipForwardFilled,
   IconRewindBackward15,
   IconRewindForward15,
} from '@tabler/icons-vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import { usePlayer } from '~/composables/usePlayer'
import { SKIP } from '~/lib/timeline'

defineProps<{ large?: boolean }>()
const player = usePlayer()
</script>

<template>
   <div class="flex items-center justify-center" :class="large ? 'gap-3 [&_svg]:size-8' : 'gap-1.5 [&_svg]:size-5'">
      <AppIconButton label="Предыдущая глава" :class="large ? 'size-12' : 'size-8'" @click="player.previousChapter()">
         <IconPlayerSkipBackFilled />
      </AppIconButton>
      <AppIconButton label="Назад на 15 секунд" :class="large ? 'size-14' : 'size-8'" @click="player.skip(-SKIP)">
         <IconRewindBackward15 />
      </AppIconButton>
      <AppIconButton
         :label="player.isPlaying ? 'Пауза' : 'Слушать'"
         class="bg-primary text-white hover:bg-primary-strong"
         :class="large ? 'size-18' : 'size-9'"
         @click="player.toggle()"
      >
         <IconPlayerPauseFilled v-if="player.isPlaying" />
         <IconPlayerPlayFilled v-else />
      </AppIconButton>
      <AppIconButton label="Вперёд на 15 секунд" :class="large ? 'size-14' : 'size-8'" @click="player.skip(SKIP)">
         <IconRewindForward15 />
      </AppIconButton>
      <AppIconButton label="Следующая глава" :class="large ? 'size-12' : 'size-8'" @click="player.nextChapter()">
         <IconPlayerSkipForwardFilled />
      </AppIconButton>
   </div>
</template>
