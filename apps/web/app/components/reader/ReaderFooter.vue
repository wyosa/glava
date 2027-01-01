<script setup lang="ts">
import type { BookPages } from '~/lib/bookPages'
import type { Book } from '~/lib/types'
import { IconList, IconSettings, IconSparkles } from '@tabler/icons-vue'
import FullscreenButton from '~/components/reader/FullscreenButton.vue'
import ListenButton from '~/components/reader/ListenButton.vue'
import PageCount from '~/components/reader/PageCount.vue'
import PageSlider from '~/components/reader/PageSlider.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import { chapterAt, restText } from '~/lib/bookPages'
import { t } from '~/lib/i18n'

const { pages, screen, passed, jump } = defineProps<{
   book: Book
   canAsk: boolean
   pages: BookPages
   screen: number
   passed: number
   jump: (screen: number) => Promise<void>
}>()
defineEmits<{ toc: []; look: []; helper: []; listen: [] }>()

const dragged = ref<number>()
const shown = computed(() => dragged.value ?? screen)

// The line waits at the new place until the page is there: otherwise it would jump back for a moment.
async function commit(to: number): Promise<void> {
   dragged.value = to
   await jump(to)
   dragged.value = undefined
}
</script>

<template>
   <!-- On a phone it hangs over the text, as the header does. -->
   <footer
      class="max-md:glass max-md:mx-5 max-md:mb-[max(0.5rem,env(safe-area-inset-bottom))] max-md:rounded-[1.25rem] max-md:px-4 max-md:pt-2 max-md:pb-3 md:rounded-t-2xl md:bg-panel md:px-[max(1.5rem,env(safe-area-inset-left))] md:pt-1.5 md:pb-[max(0.75rem,env(safe-area-inset-bottom))] md:shadow-float"
   >
      <button type="button" class="flex h-10 w-full items-center gap-3 text-sm md:hidden" @click="$emit('toc')">
         <IconList class="shrink-0" />
         <span class="flex-1 truncate text-left">{{ chapterAt(pages, shown)?.title ?? t('reader.contents') }}</span>
         <span v-if="pages.isExact" class="shrink-0 text-xs tabular-nums opacity-60">{{ restText(pages, shown) }}</span>
      </button>
      <PageSlider
         :pages="pages"
         :screen="dragged ?? passed"
         @move="dragged = $event"
         @commit="commit"
         @cancel="dragged = undefined"
      />
      <PageCount :pages="pages" :screen="shown" class="h-5" />
      <div class="mt-2 grid grid-cols-[1fr_auto_1fr] items-center md:hidden">
         <AppIconButton :label="t('reader.look')" class="-ml-2" @click="$emit('look')"><IconSettings /></AppIconButton>
         <ListenButton :book="book" class="col-start-2" @listen="$emit('listen')" />
         <div class="col-start-3 -mr-2 flex justify-self-end">
            <AppIconButton v-if="canAsk" :label="t('helper.title')" @click="$emit('helper')"><IconSparkles /></AppIconButton>
            <FullscreenButton />
         </div>
      </div>
   </footer>
</template>
