<script setup lang="ts">
import { IconBook2, IconChevronRight, IconX } from '@tabler/icons-vue'
import FilterList from '~/components/books/FilterList.vue'

const open = ref(false)
</script>

<template>
   <!-- Not modal: the header stays in use, so a click on the search closes the menu and lands in the field at once. -->
   <DialogRoot v-model:open="open" :modal="false">
      <DialogTrigger
         class="flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition hover:bg-primary-strong"
         :class="open ? 'bg-primary-strong' : 'bg-primary'"
      >
         <IconBook2 class="size-5" />Каталог
      </DialogTrigger>
      <DialogContent
         :aria-describedby="undefined"
         class="fade fixed inset-x-0 top-18 bottom-0 bg-ink/40 outline-none"
         @click.self="open = false"
         @wheel.self.prevent
      >
         <div class="flex max-h-full flex-col bg-white shadow-float">
            <div class="overflow-y-auto overscroll-contain">
               <div class="mx-auto flex max-w-page items-start gap-6 px-6 pt-6 pb-8">
                  <DialogTitle class="sr-only">Каталог</DialogTitle>
                  <section class="flex-1">
                     <h2 class="mb-2 text-lg font-bold">Жанры</h2>
                     <FilterList by="genre" class="gap-8 lg:columns-2" @pick="open = false" />
                  </section>
                  <section class="flex-1">
                     <h2 class="mb-2 text-lg font-bold">Авторы</h2>
                     <FilterList by="author" class="gap-8 lg:columns-2" @pick="open = false" />
                  </section>
                  <DialogClose
                     class="-mt-1.5 -mr-2 grid size-10 place-items-center rounded-full text-primary transition hover:bg-surface"
                     aria-label="Закрыть"
                  >
                     <IconX />
                  </DialogClose>
               </div>
            </div>
            <NuxtLink
               :to="{ name: 'index' }"
               class="flex h-13 shrink-0 items-center justify-center gap-2 bg-surface font-medium text-primary transition hover:bg-soft"
               @click="open = false"
            >
               Все книги<IconChevronRight class="size-5" />
            </NuxtLink>
         </div>
      </DialogContent>
   </DialogRoot>
</template>
