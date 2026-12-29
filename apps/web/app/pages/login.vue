<script setup lang="ts">
import { useQuery } from '@pinia/colada'
import SignInButtons from '~/components/shell/SignInButtons.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { registrationQuery } from '~/composables/useSession'
import { t } from '~/lib/i18n'
import { failureText } from '~/lib/providers'

definePageMeta({ layout: 'entry', open: true })

const route = useRoute()
const { data: registration } = useQuery(registrationQuery)
useHead({ title: () => t('entry.title') })
</script>

<template>
   <div class="mt-8 space-y-5">
      <h1 class="text-2xl font-bold">
         {{ registration?.inviteOnly === false ? t('entry.signInOrUp') : t('entry.welcomeBack') }}
      </h1>
      <AppRefusal :text="failureText(route.query.error)" />
      <SignInButtons />
      <p v-if="registration" class="text-center text-sm text-muted">
         {{ registration.inviteOnly ? t('entry.inviteOnly') : t('entry.openToAll') }}
      </p>
   </div>
</template>
