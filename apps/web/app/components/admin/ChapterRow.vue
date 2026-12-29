<script setup lang="ts">
import type { EditedChapter } from '~/composables/useChapterEditor'
import { IconMinus, IconPlayerPlay, IconPlus, IconTrash } from '@tabler/icons-vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import { clock, parseClock } from '~/lib/format'

const { chapter } = defineProps<{ chapter: EditedChapter; selected: boolean }>()
const emit = defineEmits<{ change: [Partial<EditedChapter>]; remove: []; play: [] }>()
const NUDGE = 1000

// What cannot be a time or a title gives way to the old one.
function setTime(event: Event): void {
   const input = event.target as HTMLInputElement
   const time = parseClock(input.value)
   if (time === undefined) {
      input.value = clock(chapter.time)
   } else {
      emit('change', { time })
   }
}
function setTitle(event: Event): void {
   const input = event.target as HTMLInputElement
   const title = input.value.trim()
   if (title === '') {
      input.value = chapter.title
   } else {
      emit('change', { title })
   }
}
</script>

<template>
   <li class="flex flex-wrap items-center gap-x-1 gap-y-1 p-2" :class="selected && 'bg-accent-soft/50'">
      <AppIconButton label="Слушать с этого места" class="text-primary" @click="$emit('play')"
         ><IconPlayerPlay class="size-5"
      /></AppIconButton>
      <AppIconButton label="На секунду раньше" class="size-8" @click="$emit('change', { time: chapter.time - NUDGE })"
         ><IconMinus class="size-4"
      /></AppIconButton>
      <input
         :value="clock(chapter.time)"
         aria-label="Начало главы"
         class="h-10 w-20 rounded-lg bg-surface text-center tabular-nums outline-none"
         @change="setTime"
      />
      <AppIconButton label="На секунду позже" class="size-8" @click="$emit('change', { time: chapter.time + NUDGE })"
         ><IconPlus class="size-4"
      /></AppIconButton>
      <input
         :value="chapter.title"
         required
         maxlength="200"
         aria-label="Название главы"
         class="order-1 h-10 min-w-40 flex-1 rounded-lg px-2.5 font-medium outline-none hover:bg-surface focus:bg-surface max-sm:basis-full sm:order-0"
         @change="setTitle"
      />
      <AppIconButton label="Удалить главу" class="ml-auto text-muted" @click="$emit('remove')"
         ><IconTrash class="size-5"
      /></AppIconButton>
   </li>
</template>
