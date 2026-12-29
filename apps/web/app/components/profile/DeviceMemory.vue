<script setup lang="ts">
import { IconTrash } from '@tabler/icons-vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppConfirm from '~/components/ui/AppConfirm.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { usePlayer } from '~/composables/usePlayer'
import { useSaved } from '~/composables/useSaved'
import { useUntoldPages } from '~/composables/useUntoldPages'
import { usedSpace } from '~/lib/caches'
import { megabytes } from '~/lib/format'

const saved = useSaved()
const player = usePlayer()
const untoldPages = useUntoldPages()
const used = ref<number>()
const isCleared = ref(false)
const measure = async () => {
   used.value = await usedSpace()
}
void measure()

const { error, run: removeBook } = useAction(async (id: string) => {
   await saved.remove(id)
   await measure()
})
const {
   busy: clears,
   error: clearError,
   run: clear,
} = useAction(async () => {
   await saved.clearCache()
   await measure()
   isCleared.value = true
})
const {
   busy: removes,
   error: removeError,
   run: removeAll,
} = useAction(async () => {
   // The last places go to the server while this device still knows them.
   await Promise.allSettled([player.leave(), untoldPages.sendAll()])
   await saved.removeEverything()
   window.location.assign('/')
})
</script>

<template>
   <section>
      <h2 class="text-xl font-bold">Память устройства</h2>
      <p class="mt-1 text-sm text-muted">
         <template v-if="used !== undefined">Занято {{ megabytes(used) }}. </template>
         {{
            saved.cards.length > 0
               ? 'Эти книги открываются без интернета'
               : 'Сохранить книгу для чтения без интернета можно на её странице'
         }}
      </p>
      <AppRefusal :text="error || clearError || removeError" class="mt-4" />
      <ul v-if="saved.cards.length > 0" class="mt-4 divide-y divide-line rounded-2xl border border-line">
         <li v-for="card in saved.cards" :key="card.id" class="flex items-center gap-3 py-2 pr-2 pl-4">
            <div class="mr-auto min-w-0">
               <NuxtLink :to="{ name: 'books-id', params: { id: card.id } }" class="block truncate font-medium">{{
                  card.title
               }}</NuxtLink>
               <p class="text-sm text-muted">{{ megabytes(saved.sizeOf(card.id)) }}</p>
            </div>
            <AppIconButton :label="`Удалить с устройства «${card.title}»`" class="text-muted" @click="removeBook(card.id)"
               ><IconTrash class="size-5"
            /></AppIconButton>
         </li>
      </ul>
      <div class="mt-4 flex flex-wrap gap-2">
         <AppButton variant="soft" :busy="clears" @click="clear()">{{ isCleared ? 'Кеш очищен' : 'Очистить кеш' }}</AppButton>
         <AppConfirm
            title="Удалить все данные с устройства?"
            text="Удалятся сохранённые книги, кеш и настройки чтения. Аккаунт, оценки и прогресс останутся"
            action="Удалить"
            @confirm="removeAll()"
         >
            <AppButton variant="danger" :busy="removes">Удалить все данные</AppButton>
         </AppConfirm>
      </div>
   </section>
</template>
