<script setup lang="ts">
import PlayerBar from '~/components/player/PlayerBar.vue'
import AppHeader from '~/components/shell/AppHeader.vue'
import AppTabBar from '~/components/shell/AppTabBar.vue'
import GuestHeader from '~/components/shell/GuestHeader.vue'
import { usePlayer } from '~/composables/usePlayer'
import { useSession } from '~/composables/useSession'

const player = usePlayer()
// A guest sees only the public page of a person.
const { user } = useSession()

// The end of a page stays above the player, which is higher on a phone while the sound is on another device.
const space = computed(() => {
   if (!player.book) {
      return 'pb-[calc(env(safe-area-inset-bottom)+7rem)] md:pb-16'
   }
   return player.awayDevice
      ? 'pb-[calc(env(safe-area-inset-bottom)+14rem)] md:pb-32'
      : 'pb-[calc(env(safe-area-inset-bottom)+11rem)] md:pb-32'
})
</script>

<template>
   <!-- The document behind it may have the colour of the bar with the clock. -->
   <div class="min-h-dvh bg-page">
      <AppHeader v-if="user" />
      <GuestHeader v-else />
      <main class="mx-auto max-w-page px-4 pt-[calc(env(safe-area-inset-top)+1rem)] md:px-6 md:pt-3" :class="space">
         <slot />
      </main>
      <PlayerBar />
      <AppTabBar v-if="user" />
   </div>
</template>
