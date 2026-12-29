<script setup lang="ts">
import SignInButtons from '~/components/shell/SignInButtons.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useRegistration } from '~/composables/useRegistration'
import { t } from '~/lib/i18n'
import { failureText, WAITING } from '~/lib/providers'

definePageMeta({ layout: 'entry', open: true })

const route = useRoute()
const { registration } = useRegistration()
const isWaiting = computed(() => route.query.error === WAITING)
useHead({ title: () => t('entry.title') })
</script>

<template>
   <div class="mt-8 space-y-5">
      <template v-if="isWaiting">
         <h1 class="text-2xl font-bold">{{ t('entry.waiting') }}</h1>
         <p class="text-muted">{{ t('entry.waitingText') }}</p>
      </template>
      <template v-else>
         <h1 class="text-2xl font-bold">
            {{ registration?.inviteOnly === false ? t('entry.signInOrUp') : t('entry.welcomeBack') }}
         </h1>
         <AppRefusal :text="failureText(route.query.error)" />
      </template>
      <SignInButtons />
      <p v-if="registration && !isWaiting" class="text-center text-sm text-muted">
         {{ registration.inviteOnly ? t('entry.inviteOnly') : t('entry.openToAll') }}
         {{ !registration.inviteOnly && registration.needsApproval ? t('entry.approvalNeeded') : '' }}
      </p>
   </div>
</template>
