<script setup lang="ts">
import { IconBooks, IconSettings } from '@tabler/icons-vue'
import PersonNow from '~/components/profile/PersonNow.vue'
import PersonShelves from '~/components/profile/PersonShelves.vue'
import AppAvatar from '~/components/ui/AppAvatar.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppPicture from '~/components/ui/AppPicture.vue'
import { usePerson, usePersonNow } from '~/composables/usePeople'
import { useSession } from '~/composables/useSession'
import { isMissing } from '~/lib/errors'
import { count } from '~/lib/format'
import { t } from '~/lib/i18n'

// address is what stands in the link: the id of the person or their handle.
const { address } = defineProps<{ address: string }>()
const { data: person, error, refetch } = usePerson(() => address)
const now = usePersonNow(() => address)
const { user } = useSession()
const hasBooks = computed(() => Object.values(person.value?.totals ?? {}).some((total) => total > 0))
const booksRead = computed(() => count(person.value?.totals.done ?? 0, 'count.booksRead'))
useHead({ title: () => person.value?.name })

// Any unknown word after the name of the site leads here, so it gets the same answer as any other wrong address.
watch(
   error,
   (reason) => {
      if (isMissing(reason)) {
         showError({ statusCode: 404 })
      }
   },
   { immediate: true },
)
</script>

<template>
   <AppLoading v-if="!person" :error="error" @retry="refetch()" />
   <article v-else>
      <div
         class="aspect-3/1 w-full overflow-hidden rounded-2xl bg-linear-to-r from-navy via-fill to-accent md:aspect-5/1 md:rounded-3xl"
      >
         <AppPicture v-if="person.banner" :src="person.banner" class="size-full object-cover" />
      </div>
      <header
         class="relative -mt-12 flex flex-col items-center text-center md:-mt-14 md:flex-row md:items-end md:gap-5 md:px-8 md:text-left"
      >
         <AppAvatar moves :name="person.name" :image="person.image" class="size-24 border-4 border-page text-3xl md:size-32" />
         <div class="mt-2 max-w-full min-w-0">
            <div class="flex items-center justify-center gap-1 md:justify-start">
               <h1 class="text-2xl font-bold wrap-anywhere md:text-3xl">{{ person.name }}</h1>
               <!-- What the person is at now takes the line under the name. A phone has no room beside the name, so there both stay below.
                    As high as one line of the name and at its end: in the middle of the last line, off the banner. -->
               <p v-if="now" class="ml-2 shrink-0 self-end leading-9 text-muted max-md:hidden">{{ booksRead }}</p>
               <!-- Larger than the line for the sake of a finger, and the line keeps its height. -->
               <NuxtLink
                  v-if="user?.id === person.id"
                  :to="{ name: 'settings' }"
                  class="-my-2 grid size-10 shrink-0 place-items-center rounded-full text-muted transition hover:bg-surface hover:text-ink"
                  :aria-label="t('words.settings')"
                  :title="t('words.settings')"
               >
                  <IconSettings />
               </NuxtLink>
            </div>
            <div class="flex flex-col items-center text-muted md:items-start">
               <p :class="{ 'md:hidden': now }">{{ booksRead }}</p>
               <PersonNow v-if="now" :now="now" class="max-w-full" />
            </div>
         </div>
      </header>
      <PersonShelves v-if="hasBooks" :person="person" />
      <AppEmpty v-else :icon="IconBooks" :title="t('common.noBooks')" />
   </article>
</template>
