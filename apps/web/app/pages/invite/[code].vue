<script setup lang="ts">
import SignInButtons from '~/components/shell/SignInButtons.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { isInviteOpen } from '~/composables/useInvites'
import { useRegistration } from '~/composables/useRegistration'
import { t } from '~/lib/i18n'
import { failureText, WAITING } from '~/lib/providers'

definePageMeta({
   layout: 'entry',
   open: true,
   // The account is there and the invite is spent, so this page would only call it dead.
   middleware: async (to) => (to.query.error === WAITING ? navigateTo({ name: 'login', query: to.query }) : undefined),
})

const route = useRoute('invite-code')
const { registration } = useRegistration()
const isOpen = await isInviteOpen(route.params.code)
useHead({ title: () => (isOpen ? t('entry.invited') : t('entry.inviteDead')) })
</script>

<template>
   <div class="mt-8 space-y-5">
      <template v-if="isOpen">
         <h1 class="text-2xl font-bold">{{ t('entry.invited') }}</h1>
         <p class="text-muted">
            {{ t('entry.invitedText') }}
            {{ registration?.needsApproval ? t('entry.approvalNeeded') : '' }}
         </p>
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
