<script setup lang="ts">
import type { PersonNow } from '~/lib/types'
import { IconBook, IconHeadphones } from '@tabler/icons-vue'
import { NuxtLink } from '#components'
import { useSession } from '~/composables/useSession'
import { t } from '~/lib/i18n'

// What the person is at this very moment, as a status under their name.
const { now } = defineProps<{ now: PersonNow }>()

const { user } = useSession()
const isListening = computed(() => now.doing === 'listening')
// A guest from the internet has no way to the page of a book. The link is larger than its line for the sake of a finger.
const link = computed(() =>
   user.value === undefined ? {} : { to: { name: 'books-id' as const, params: { id: now.book.id } }, class: 'group -my-2 py-2' },
)
</script>

<template>
   <component :is="link.to ? NuxtLink : 'p'" v-bind="link" class="flex min-w-0 items-center gap-1.5">
      <component :is="isListening ? IconHeadphones : IconBook" class="size-4.5 shrink-0 text-primary" aria-hidden="true" />
      <span class="truncate">
         {{ t(isListening ? 'person.listening' : 'person.reading') }}
         <span class="font-medium text-ink transition group-hover:text-primary">{{
            t('common.quoted', { text: now.book.title })
         }}</span>
      </span>
   </component>
</template>
