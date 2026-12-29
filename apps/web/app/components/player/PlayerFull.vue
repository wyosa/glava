<script setup lang="ts">
import type { Book } from '~/lib/types'
import { IconChevronDown } from '@tabler/icons-vue'
import BookCover from '~/components/books/BookCover.vue'
import PlayerAway from '~/components/player/PlayerAway.vue'
import PlayerControls from '~/components/player/PlayerControls.vue'
import PlayerSlider from '~/components/player/PlayerSlider.vue'
import PlayerTools from '~/components/player/PlayerTools.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { usePlayer } from '~/composables/usePlayer'
import { useTheme } from '~/composables/useTheme'
import { duration } from '~/lib/format'
import { t } from '~/lib/i18n'

// The player over the whole screen of a phone.
defineProps<{ book: Book; authors: string }>()
defineEmits<{ list: [] }>()
const open = defineModel<boolean>('open', { required: true })
const player = usePlayer()
const store = useTheme()
// The bar of a phone goes on in the colour the player starts with, whatever page is under it.
useHead({ meta: () => (open.value ? [{ name: 'theme-color', content: store.theme.soft }] : []) }, { tagPriority: 'high' })
</script>

<template>
   <DialogRoot v-model:open="open">
      <DialogPortal>
         <DialogContent
            :aria-describedby="undefined"
            class="sheet fixed inset-0 z-40 flex flex-col bg-linear-to-b from-soft to-page px-6 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-[max(1.5rem,env(safe-area-inset-bottom))] outline-none md:hidden"
         >
            <div class="bar-strip bg-soft" />
            <DialogClose as-child>
               <AppIconButton :label="t('player.fold')" class="-ml-2"><IconChevronDown class="size-7" /></AppIconButton>
            </DialogClose>
            <!-- On a low screen the width follows the height that is left, so that the book fits whole. -->
            <div class="@container-size my-4 flex min-h-0 flex-1 items-center justify-center">
               <BookCover :book="book" class="w-[min(16rem,60cqh)] shadow-book" />
            </div>
            <div class="text-center">
               <DialogTitle class="line-clamp-2 text-xl font-bold">{{ player.segment?.title }}</DialogTitle>
               <p class="mt-1 truncate font-medium">{{ book.title }}</p>
               <p class="truncate text-sm text-muted">{{ authors }}</p>
            </div>
            <PlayerSlider class="mt-5" />
            <p class="text-center text-xs text-muted">
               {{ t('player.bookLeft', { time: duration(player.duration - player.position) }) }}
            </p>
            <AppRefusal :text="player.error" class="mt-3" />
            <PlayerControls large class="my-5" />
            <PlayerTools @list="$emit('list')" />
            <PlayerAway class="mt-4 rounded-full bg-panel py-1.5 pr-1.5 pl-4 shadow-float" />
         </DialogContent>
      </DialogPortal>
   </DialogRoot>
</template>
