<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { Book } from '~/lib/types'
import { t } from '~/lib/i18n'

const { book } = defineProps<{ book: Book }>()

// A book may have no genre or no author: then the path is just shorter.
const links = computed(() => {
   const path: { name: string; to: RouteLocationRaw }[] = [{ name: t('words.books'), to: { name: 'index' } }]
   const [genre] = book.genres
   if (genre !== undefined) {
      path.push({ name: genre.name, to: { name: 'index', query: { genre: genre.id } } })
   }
   const author = book.authors.find(({ role }) => role === 'author')
   if (author !== undefined) {
      path.push({ name: author.name, to: { name: 'authors-id', params: { id: author.id } } })
   }
   return path
})
</script>

<template>
   <nav :aria-label="t('book.path')">
      <ol class="flex text-sm text-muted">
         <li v-for="{ name, to } in links" :key="name" class="flex max-w-60 shrink-0">
            <NuxtLink :to="to" class="truncate text-ink/75 transition hover:text-primary">{{ name }}</NuxtLink>
            <span aria-hidden="true" class="mx-2 text-muted/50">/</span>
         </li>
         <li aria-current="page" class="truncate">{{ book.title }}</li>
      </ol>
   </nav>
</template>
