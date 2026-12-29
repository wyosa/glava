<script setup lang="ts">
import { IconPlayerPauseFilled, IconPlayerPlayFilled, IconX } from '@tabler/icons-vue'
import BookCover from '~/components/books/BookCover.vue'
import PlayerAway from '~/components/player/PlayerAway.vue'
import PlayerControls from '~/components/player/PlayerControls.vue'
import PlayerFull from '~/components/player/PlayerFull.vue'
import PlayerSlider from '~/components/player/PlayerSlider.vue'
import PlayerTools from '~/components/player/PlayerTools.vue'
import TimecodeSheet from '~/components/player/TimecodeSheet.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import { usePlayer } from '~/composables/usePlayer'
import { t } from '~/lib/i18n'
import { authorNames } from '~/lib/people'

const player = usePlayer()
const fullOpen = ref(false)
const listOpen = ref(false)

const line = computed(
   () => player.error || (player.nextDevice && t('player.switching', { device: player.nextDevice })) || player.segment?.title,
)

const authors = computed(() => authorNames(player.book?.authors ?? []))

// Closed together with the book, or the next one would open them again.
watch(
   () => player.book === undefined,
   (isClosed) => {
      if (isClosed) {
         fullOpen.value = false
         listOpen.value = false
      }
   },
)
</script>

<template>
   <section v-if="player.book" :aria-label="t('player.title')">
      <!-- A phone: a pill over the tabs, a tap opens the whole player. -->
      <div
         class="glass fixed inset-x-5 bottom-[calc(max(1rem,env(safe-area-inset-bottom))+4.5rem)] z-30 rounded-[1.75rem] pr-1.5 pl-4 md:hidden"
      >
         <div class="flex h-14 items-center gap-3">
            <button
               type="button"
               class="flex min-w-0 flex-1 items-center gap-3 text-left"
               :aria-label="t('player.open')"
               @click="fullOpen = true"
            >
               <BookCover :book="player.book" class="w-6 shrink-0" />
               <span class="min-w-0">
                  <span class="block truncate text-sm font-semibold">{{ player.book.title }}</span>
                  <span class="block truncate text-xs" :class="player.error ? 'text-accent' : 'text-muted'">
                     {{ line }}
                  </span>
               </span>
            </button>
            <AppIconButton :label="player.isPlaying ? t('player.pause') : t('player.listen')" @click="player.toggle()">
               <IconPlayerPauseFilled v-if="player.isPlaying" class="size-6" /><IconPlayerPlayFilled v-else class="size-6" />
            </AppIconButton>
            <!-- What plays on another device is closed there. -->
            <AppIconButton v-if="!player.awayDevice" :label="t('player.close')" class="-ml-3 text-muted" @click="player.close()"
               ><IconX class="size-5"
            /></AppIconButton>
         </div>
         <PlayerAway class="border-t border-line py-1.5" />
      </div>

      <!-- A computer: a pill as wide as the page over it. What is beside the pill stays clickable. -->
      <div
         class="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 mx-auto hidden max-w-page px-6 md:block"
      >
         <div
            class="glass pointer-events-auto relative grid h-21 grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(max-content,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,3fr)_minmax(max-content,1fr)] items-center gap-4 rounded-full bg-panel/90 pr-8 pl-7 lg:gap-6"
         >
            <NuxtLink :to="{ name: 'books-id', params: { id: player.book.id } }" class="flex min-w-0 items-center gap-3">
               <BookCover :book="player.book" class="w-8 shrink-0" />
               <span class="min-w-0">
                  <span class="block truncate font-semibold">{{ player.book.title }}</span>
                  <span class="block truncate text-sm" :class="player.error ? 'text-accent' : 'text-muted'">
                     <span v-if="player.awayDevice && !player.error" class="font-medium text-primary"
                        >{{ player.awayText }} · </span
                     >{{ line }}
                  </span>
               </span>
            </NuxtLink>
            <!-- The line has air below it already: without the padding the buttons stick to the top. -->
            <div class="pt-1.5">
               <PlayerControls />
               <PlayerSlider />
            </div>
            <PlayerTools @list="listOpen = true" />
            <!-- Its middle lies on the border, where the top side starts to bend. -->
            <AppIconButton
               v-if="!player.awayDevice"
               :label="t('player.close')"
               class="absolute -top-2.5 right-1.5 size-7 border border-line bg-panel text-muted hover:bg-surface hover:text-ink"
               @click="player.close()"
            >
               <IconX class="size-4" />
            </AppIconButton>
         </div>
      </div>

      <PlayerFull v-model:open="fullOpen" :book="player.book" :authors="authors" @list="listOpen = true" />
      <TimecodeSheet v-model:open="listOpen" :book="player.book" />
   </section>
</template>
