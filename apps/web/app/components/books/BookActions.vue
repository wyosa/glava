<script setup lang="ts">
import type { Book } from '~/lib/types'
import {
   IconArrowRight,
   IconBook,
   IconDownload,
   IconPencil,
   IconPlayerPauseFilled,
   IconPlayerPlayFilled,
} from '@tabler/icons-vue'
import BookSaved from '~/components/books/BookSaved.vue'
import RatingStars from '~/components/books/RatingStars.vue'
import StatusPicker from '~/components/books/StatusPicker.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppProgress from '~/components/ui/AppProgress.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useBookMarks } from '~/composables/useBooks'
import { usePlayer } from '~/composables/usePlayer'
import { useSession } from '~/composables/useSession'
import { downloadUrl } from '~/lib/files'
import { nextInSeries } from '~/lib/series'

const { book } = defineProps<{ book: Book }>()
const player = usePlayer()
const { role } = useSession()
const { setStatus, setRating, pickedRating } = useBookMarks()
const { error: statusError, run: mark } = useAction(setStatus)
const { error: ratingError, run: rate } = useAction(setRating)

const text = computed(() => book.files.find(({ type }) => type === 'epub'))
const hasAudio = computed(() => book.files.some(({ type }) => type === 'audio'))
const plays = computed(() => player.isPlaying && player.book?.id === book.id)
const next = computed(() => (book.progress?.status === 'done' ? nextInSeries(book) : undefined))
const percent = computed(() => Math.round((book.progress?.percent ?? 0) * 100))
</script>

<template>
   <div class="space-y-4">
      <div v-if="text || hasAudio" class="flex gap-2.5 md:flex-col">
         <AppButton v-if="text" as-child size="lg" class="flex-1 md:flex-auto">
            <NuxtLink :to="{ name: 'read-id', params: { id: book.id } }"><IconBook />Читать</NuxtLink>
         </AppButton>
         <AppButton v-if="hasAudio" size="lg" class="flex-1 md:flex-auto" @click="plays ? player.pause() : player.open(book)">
            <IconPlayerPauseFilled v-if="plays" /><IconPlayerPlayFilled v-else />{{ plays ? 'Пауза' : 'Слушать' }}
         </AppButton>
      </div>

      <div v-if="book.progress?.status === 'reading' && percent > 0">
         <AppProgress :value="percent / 100" label="Пройдено" reading />
         <p class="mt-1.5 text-sm text-muted">Пройдено {{ percent }}%</p>
      </div>

      <StatusPicker :status="book.progress?.status ?? null" @pick="mark({ id: book.id, status: $event })" />

      <div class="flex items-center justify-between">
         <span class="text-sm text-muted">Ваша оценка</span>
         <RatingStars
            :value="pickedRating === undefined ? book.ownRating : pickedRating"
            class="-mr-2.5 md:-mr-1.5"
            @rate="rate({ id: book.id, value: $event })"
         />
      </div>
      <AppRefusal :text="statusError || ratingError" />

      <AppButton v-if="next" as-child variant="soft" size="lg" class="w-full">
         <NuxtLink :to="{ name: 'books-id', params: { id: next.id } }">
            <span class="min-w-0 truncate">Дальше: {{ next.title }}</span
            ><IconArrowRight />
         </NuxtLink>
      </AppButton>

      <BookSaved :book="book" />

      <div class="flex flex-wrap gap-2 md:flex-col">
         <AppButton v-if="text" as-child variant="soft" class="flex-1 md:flex-auto">
            <a :href="downloadUrl(text.id)" download><IconDownload />Скачать EPUB</a>
         </AppButton>
         <AppButton v-if="role === 'admin' || role === 'editor'" as-child variant="soft" class="flex-1 md:flex-auto">
            <NuxtLink :to="{ name: 'admin-books-id', params: { id: book.id } }"><IconPencil />Изменить</NuxtLink>
         </AppButton>
      </div>
   </div>
</template>
