<script setup lang="ts">
import type { Book } from '~/lib/types'
import TimecodeRow from '~/components/player/TimecodeRow.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import { usePlayer } from '~/composables/usePlayer'
import { usePositions } from '~/composables/usePositions'
import { dateText } from '~/lib/format'
import { t } from '~/lib/i18n'
import { inBook } from '~/lib/timeline'

const { book } = defineProps<{ book: Book }>()
const emit = defineEmits<{ open: [] }>()
const player = usePlayer()
const { data: positions, error, refetch } = usePositions(() => book.id)

const when = { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' } as const
const rows = computed(() =>
   positions.value?.map(({ id, fileId, ms, createdAt }) => {
      const time = inBook(player.tracks, fileId, ms) ?? 0
      const title = player.segments.findLast(({ start }) => start <= time)?.title ?? ''
      return { id, time, title, hint: dateText(createdAt, when) }
   }),
)

function pick(time: number): void {
   player.goTo(time)
   emit('open')
}
</script>

<template>
   <AppLoading v-if="!rows" :error="error" class="py-10" @retry="refetch()" />
   <ul v-else-if="rows.length > 0" class="-mx-3">
      <TimecodeRow
         v-for="row in rows"
         :key="row.id"
         :title="row.title"
         :time="row.time"
         :hint="row.hint"
         @open="pick(row.time)"
      />
   </ul>
   <p v-else class="py-4 text-muted">{{ t('player.noHistory') }}</p>
</template>
