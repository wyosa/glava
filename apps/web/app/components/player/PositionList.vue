<script setup lang="ts">
import type { Book } from '~/lib/types'
import TimecodeRow from '~/components/player/TimecodeRow.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import { usePlayer } from '~/composables/usePlayer'
import { usePositions } from '~/composables/usePositions'
import { inBook } from '~/lib/timeline'

const { book } = defineProps<{ book: Book }>()
const emit = defineEmits<{ open: [] }>()
const player = usePlayer()
const { data: positions, error, refetch } = usePositions(() => book.id)

const when = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })
const rows = computed(() =>
   positions.value?.map(({ id, fileId, ms, createdAt }) => {
      const time = inBook(player.tracks, fileId, ms) ?? 0
      const title = player.segments.findLast(({ start }) => start <= time)?.title ?? ''
      return { id, time, title, hint: when.format(new Date(createdAt)) }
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
   <p v-else class="py-4 text-muted">Здесь появятся места, где вы останавливались</p>
</template>
