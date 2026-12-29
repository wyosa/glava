<script setup lang="ts">
import { IconBooks, IconSettings } from '@tabler/icons-vue'
import PersonBooks from '~/components/profile/PersonBooks.vue'
import AppAvatar from '~/components/ui/AppAvatar.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppPicture from '~/components/ui/AppPicture.vue'
import { usePerson } from '~/composables/usePeople'
import { useSession } from '~/composables/useSession'
import { isMissing } from '~/lib/errors'
import { count } from '~/lib/format'

// address is what stands in the link: the id of the person or their handle.
const { address } = defineProps<{ address: string }>()
const { data: person, error, refetch } = usePerson(() => address)
const { user } = useSession()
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
         class="relative aspect-3/1 w-full overflow-hidden rounded-2xl bg-linear-to-r from-navy via-primary to-accent md:aspect-5/1 md:rounded-3xl"
      >
         <AppPicture v-if="person.banner" :src="person.banner" class="size-full object-cover" />
         <AppButton
            v-if="user?.id === person.id"
            as-child
            variant="glass"
            class="absolute top-3 right-3 max-md:size-10 max-md:rounded-full max-md:px-0 md:top-4 md:right-4"
         >
            <NuxtLink :to="{ name: 'settings' }"><IconSettings /><span class="max-md:sr-only">Настройки</span></NuxtLink>
         </AppButton>
      </div>
      <header
         class="relative -mt-12 flex flex-col items-center text-center md:-mt-14 md:flex-row md:items-end md:gap-5 md:px-8 md:text-left"
      >
         <AppAvatar moves :name="person.name" :image="person.image" class="size-24 border-4 border-white text-3xl md:size-32" />
         <div class="mt-2 min-w-0">
            <h1 class="text-2xl font-bold wrap-anywhere md:text-3xl">{{ person.name }}</h1>
            <p class="text-muted">
               {{ count(person.done.length, 'прочитанная книга', 'прочитанные книги', 'прочитанных книг') }}
            </p>
         </div>
      </header>
      <PersonBooks
         v-if="person.done.length > 0"
         :name="`${person.id}:done`"
         title="Прочитано"
         :books="person.done"
         class="mt-9"
      />
      <PersonBooks
         v-if="person.want.length > 0"
         :name="`${person.id}:want`"
         title="Хочет прочитать"
         :books="person.want"
         class="mt-9"
      />
      <AppEmpty v-if="person.done.length + person.want.length === 0" :icon="IconBooks" title="Книг пока нет" />
   </article>
</template>
