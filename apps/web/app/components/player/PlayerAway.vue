<script setup lang="ts">
import { IconDevices } from '@tabler/icons-vue'
import AppButton from '~/components/ui/AppButton.vue'
import { usePlayer } from '~/composables/usePlayer'
import { t } from '~/lib/i18n'

// The sound is on another device: which one, and a button that brings it here.
const player = usePlayer()
</script>

<template>
   <div v-if="player.awayDevice" class="flex items-center gap-2 text-sm">
      <IconDevices class="size-5 shrink-0 text-primary" aria-hidden="true" />
      <span class="mr-auto min-w-0 truncate font-medium text-primary">{{ player.awayText }}</span>
      <AppButton variant="soft" class="h-9 rounded-full" @click="player.playHere()">{{ t('player.playHere') }}</AppButton>
   </div>
</template>
