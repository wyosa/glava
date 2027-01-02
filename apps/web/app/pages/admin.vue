<script setup lang="ts">
import AppSwipe from '~/components/ui/AppSwipe.vue'
import AppTitleRow from '~/components/ui/AppTitleRow.vue'
import AppTitleWord from '~/components/ui/AppTitleWord.vue'
import { useAuthors, useBookList } from '~/composables/useBooks'
import { useSession } from '~/composables/useSession'
import { t } from '~/lib/i18n'

// The frame of the whole section; a page inside may ask for a stricter role.
definePageMeta({
   roles: ['admin', 'editor'],
   redirect: (to) => (to.path === '/admin' ? { name: 'admin-books' } : to),
})

const { role } = useSession()
const route = useRoute()
const { total: books } = useBookList({})
const { data: authors } = useAuthors()
const sections = computed(() => [
   { route: 'admin-books' as const, path: '/admin/books', label: t('words.books'), count: books.value },
   { route: 'admin-authors' as const, path: '/admin/authors', label: t('words.authors'), count: authors.value?.length },
   { route: 'admin-genres' as const, path: '/admin/genres', label: t('admin.genresAndSeries') },
   ...(role.value === 'admin'
      ? [
           { route: 'admin-users' as const, path: '/admin/users', label: t('words.people') },
           { route: 'admin-settings' as const, path: '/admin/settings', label: t('words.settings') },
        ]
      : []),
])
const names = computed(() => sections.value.map((section) => section.route))
// A swipe must not take the person away from the form of a book or an author with everything typed there.
const open = computed(() => names.value.find((name) => name === route.name))
useHead({ title: () => sections.value.find(({ path }) => route.path.startsWith(path))?.label ?? t('nav.admin') })
</script>

<template>
   <div>
      <nav :aria-label="t('admin.sections')" class="mb-4 md:mb-5">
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
      <AppSwipe :values="names" :open="open" @turn="navigateTo({ name: $event })">
         <NuxtPage />
      </AppSwipe>
   </div>
</template>
