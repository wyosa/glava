<script setup lang="ts">
import AppButton from '~/components/ui/AppButton.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useSessions } from '~/composables/useProfile'
import { deviceName } from '~/lib/device'

const { sessions, error: loadError, refetch, currentToken, revoke, revokeOthers } = useSessions()
const { error, run: end } = useAction(async (token: string) => revoke(token))
const { busy, error: allError, run: endOthers } = useAction(async () => revokeOthers())

const when = (date: Date | string) => new Date(date).toLocaleDateString('ru', { day: 'numeric', month: 'long', year: 'numeric' })
</script>

<template>
   <section>
      <h2 class="text-xl font-bold">Где выполнен вход</h2>
      <AppRefusal :text="error || allError" class="mt-4" />
      <AppLoading v-if="!sessions" :error="loadError" class="py-10" @retry="refetch()" />
      <ul v-else class="mt-4 divide-y divide-line rounded-2xl border border-line">
         <li v-for="session in sessions" :key="session.token" class="flex items-center gap-3 py-2.5 pr-2.5 pl-4">
            <div class="mr-auto min-w-0">
               <p class="truncate font-medium">{{ deviceName(session.userAgent) }}</p>
               <p class="text-sm text-muted">Вход {{ when(session.createdAt) }}</p>
            </div>
            <span v-if="session.token === currentToken" class="px-3 text-sm text-muted">Это устройство</span>
            <AppButton v-else variant="plain" @click="end(session.token)">Завершить</AppButton>
         </li>
      </ul>
      <AppButton v-if="sessions && sessions.length > 1" variant="soft" class="mt-4" :busy="busy" @click="endOthers()">
         Выйти на всех других устройствах
      </AppButton>
   </section>
</template>
