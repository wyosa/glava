<script setup lang="ts">
import AppButton from '~/components/ui/AppButton.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useSessions } from '~/composables/useProfile'
import { deviceName } from '~/lib/device'
import { dateText } from '~/lib/format'
import { t } from '~/lib/i18n'

const { sessions, error: loadError, refetch, currentToken, revoke, revokeOthers } = useSessions()
const { error, run: end } = useAction(async (token: string) => revoke(token))
const { busy, error: allError, run: endOthers } = useAction(async () => revokeOthers())

const when = (date: Date | string) => dateText(date, { day: 'numeric', month: 'long', year: 'numeric' })
</script>

<template>
   <section>
      <h2 class="text-xl font-bold">{{ t('profile.sessions') }}</h2>
      <AppRefusal :text="error || allError" class="mt-4" />
      <AppLoading v-if="!sessions" :error="loadError" class="py-10" @retry="refetch()" />
      <ul v-else class="mt-4 divide-y divide-line rounded-2xl border border-line">
         <li v-for="session in sessions" :key="session.token" class="flex items-center gap-3 py-2.5 pr-2.5 pl-4">
            <div class="mr-auto min-w-0">
               <p class="truncate font-medium">{{ deviceName(session.userAgent) }}</p>
               <p class="text-sm text-muted">{{ t('profile.signedInAt', { date: when(session.createdAt) }) }}</p>
            </div>
            <span v-if="session.token === currentToken" class="px-3 text-sm text-muted">{{ t('player.thisDevice') }}</span>
            <AppButton v-else variant="plain" @click="end(session.token)">{{ t('profile.endSession') }}</AppButton>
         </li>
      </ul>
      <AppButton v-if="sessions && sessions.length > 1" variant="soft" class="mt-4" :busy="busy" @click="endOthers()">
         {{ t('profile.endOthers') }}
      </AppButton>
   </section>
</template>
