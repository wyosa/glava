<script setup lang="ts">
import AppTitleRow from '~/components/ui/AppTitleRow.vue'
import AppTitleWord from '~/components/ui/AppTitleWord.vue'
import { useAuthors, useBookList } from '~/composables/useBooks'
import { useSession } from '~/composables/useSession'

// The frame of the whole section; a page inside may ask for a stricter role.
definePageMeta({
   roles: ['admin', 'editor'],
   redirect: (to) => (to.path === '/admin' ? { name: 'admin-books' } : to),
})

const { role } = useSession()
const route = useRoute()
const { data: books } = useBookList({})
const { data: authors } = useAuthors()
const sections = computed(() => [
   { route: 'admin-books' as const, path: '/admin/books', label: 'Книги', count: books.value?.length },
   { route: 'admin-authors' as const, path: '/admin/authors', label: 'Авторы', count: authors.value?.length },
   { route: 'admin-genres' as const, path: '/admin/genres', label: 'Жанры и серии' },
   ...(role.value === 'admin' ? [{ route: 'admin-users' as const, path: '/admin/users', label: 'Люди' }] : []),
])
useHead({ title: () => sections.value.find(({ path }) => route.path.startsWith(path))?.label ?? 'Админка' })
</script>

<template>
   <div>
      <nav aria-label="Разделы админки" class="mb-4 md:mb-5">
         <AppTitleRow>
            <NuxtLink
               v-for="section in sections"
               :key="section.route"
               :to="{ name: section.route }"
               class="shrink-0 rounded-md focus-visible:-outline-offset-2"
            >
               <AppTitleWord :label="section.label" :count="section.count" :open="route.path.startsWith(section.path)" />
            </NuxtLink>
         </AppTitleRow>
      </nav>
      <NuxtPage />
   </div>
</template>
