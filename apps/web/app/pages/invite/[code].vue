<script setup lang="ts">
import { useQuery } from '@pinia/colada'
import SignInButtons from '~/components/shell/SignInButtons.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { isInviteOpen } from '~/composables/useInvites'
import { registrationQuery } from '~/composables/useSession'
import { t } from '~/lib/i18n'
import { failureText } from '~/lib/providers'

definePageMeta({ layout: 'entry', open: true })

const route = useRoute('invite-code')
const { data: registration } = useQuery(registrationQuery)
const isOpen = await isInviteOpen(route.params.code)
useHead({ title: () => (isOpen ? t('entry.invited') : t('entry.inviteDead')) })
</script>

<template>
   <div class="mt-8 space-y-5">
      <template v-if="isOpen">
         <h1 class="text-2xl font-bold">{{ t('entry.invited') }}</h1>
         <p class="text-muted">{{ t('entry.invitedText') }}</p>
         <AppRefusal :text="failureText(route.query.error)" />
         <SignInButtons :invite="route.params.code" />
      </template>
      <template v-else>
         <h1 class="text-2xl font-bold">{{ t('entry.inviteDead') }}</h1>
         <p class="text-muted">
            {{ t('entry.inviteDeadText') }}
            {{ registration?.inviteOnly === false ? t('entry.noInviteNeeded') : t('entry.askForNew') }}
         </p>
         <NuxtLink :to="{ name: 'login' }" class="inline-block font-semibold text-primary">
            {{ registration?.inviteOnly === false ? t('entry.signInOrCreate') : t('entry.signInToAccount') }}
         </NuxtLink>
      </template>
   </div>
</template>
