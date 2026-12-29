<script setup lang="ts">
import { IconMoodEmpty, IconUsers } from '@tabler/icons-vue'
import AppAvatar from '~/components/ui/AppAvatar.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppMore from '~/components/ui/AppMore.vue'
import AppSearch from '~/components/ui/AppSearch.vue'
import { useAuthors } from '~/composables/useBooks'
import { useFind } from '~/composables/useFind'
import { useGradually } from '~/composables/useGradually'
import { count } from '~/lib/format'
import { t } from '~/lib/i18n'
import { matching } from '~/lib/matching'

const { data: authors, error, refetch } = useAuthors()
const { typed } = useFind()
const fitting = computed(() => matching(authors.value ?? [], typed.value))
const { shown, rest, showMore } = useGradually(fitting, { name: 'authors' })
</script>

<template>
   <div>
      <h1 class="sr-only">{{ t('words.authors') }}</h1>
      <AppLoading v-if="!authors" :error="error" @retry="refetch()" />
      <AppEmpty
         v-else-if="authors.length === 0"
         :icon="IconUsers"
         :title="t('admin.noAuthors')"
         :text="t('admin.noAuthorsText')"
      />
      <template v-else>
         <!-- The search stands where it does among the books. -->
         <AppSearch v-model="typed" :label="t('admin.findAuthor')" class="md:mt-1 md:w-56 lg:w-64" />
         <ul v-if="shown.length > 0" class="mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(20rem,100%),1fr))] gap-3">
            <li v-for="author in shown" :key="author.id">
               <NuxtLink
                  :to="{ name: 'admin-authors-id', params: { id: author.id } }"
                  class="flex items-center gap-3 rounded-2xl border border-line p-3 transition-colors hover:bg-surface"
               >
                  <AppAvatar :name="author.name" :image="author.photo" />
                  <span class="min-w-0 flex-1 truncate font-semibold">{{ author.name }}</span>
                  <span class="text-sm text-muted">{{ count(author.books, 'count.books') }}</span>
               </NuxtLink>
            </li>
         </ul>
         <AppEmpty v-else :icon="IconMoodEmpty" :title="t('admin.nobodyFound')" :text="t('admin.checkName')">
            <AppButton variant="soft" @click="typed = ''">{{ t('common.clearSearch') }}</AppButton>
         </AppEmpty>
         <AppMore v-bind="rest" @more="showMore()" />
      </template>
   </div>
</template>
