<script setup lang="ts">
import type { Book } from '~/lib/types'
import { IconPlayerPauseFilled, IconPlayerPlayFilled } from '@tabler/icons-vue'
import { usePlayer } from '~/composables/usePlayer'
import { t } from '~/lib/i18n'

const { book } = defineProps<{ book: Book }>()
// It comes before the sound, which starts from the page.
const emit = defineEmits<{ listen: [] }>()
const player = usePlayer()
const hasAudio = computed(() => book.files.some(({ type }) => type === 'audio'))
const plays = computed(() => player.isPlaying && player.book?.id === book.id)

function toggle(): void {
   if (plays.value) {
      player.pause()
   } else {
      emit('listen')
      player.open(book)
   }
}
</script>

<template>
   <button
      v-if="hasAudio"
      type="button"
      class="flex h-10 items-center justify-center gap-2 rounded-xl bg-current/10 px-5 text-sm font-semibold"
      @click="toggle()"
   >
      <IconPlayerPauseFilled v-if="plays" class="size-5" /><IconPlayerPlayFilled v-else class="size-5" />
      {{ plays ? t('player.pause') : t('player.listen') }}
   </button>
</template>
