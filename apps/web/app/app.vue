<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import { usePlayer } from '~/composables/usePlayer'
import { useSession } from '~/composables/useSession'
import { useUntoldPages } from '~/composables/useUntoldPages'
import { playingTitle } from '~/lib/titles'

// Until a page knows its own name.
useHead({ title: 'глава' })

// The line to the other devices is open on every page, the reader too.
const { user } = useSession()
const player = usePlayer()
const untoldPages = useUntoldPages()
watch(
   () => user.value?.id,
   (id) => {
      if (id !== undefined) {
         player.connect()
         void untoldPages.sendAll()
      }
   },
   { immediate: true },
)

useEventListener(window, 'online', () => void untoldPages.sendAll())

// While the player plays, the tab tells what, on whatever page the person is.
useHead(
   { title: () => (player.isPlaying && player.book ? playingTitle(player.segment?.title, player.book.title) : undefined) },
   { tagPriority: 'critical' },
)
</script>

<template>
   <NuxtLayout>
      <NuxtPage />
   </NuxtLayout>
</template>
