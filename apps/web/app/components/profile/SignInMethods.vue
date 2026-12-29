<script setup lang="ts">
import type { Provider } from '#shared/providers'
import { useQuery } from '@pinia/colada'
import AppButton from '~/components/ui/AppButton.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useAccounts } from '~/composables/useProfile'
import { providersQuery } from '~/composables/useSession'
import { t } from '~/lib/i18n'
import { providerIcons, providerNames } from '~/lib/providers'

const { data: providers, error: providersError, refetch: refetchProviders } = useQuery(providersQuery)
const { accounts, error: accountsError, refetch: refetchAccounts, link, unlink } = useAccounts()
const accountOf = (provider: Provider) => accounts.value?.find(({ providerId }) => providerId === provider)

const { error, run: change } = useAction(async (provider: Provider) => {
   const account = accountOf(provider)
   return account === undefined ? link(provider) : unlink(account.id)
})
const reload = async () => Promise.all([refetchProviders(), refetchAccounts()])
</script>

<template>
   <section>
      <h2 class="text-xl font-bold">{{ t('profile.methods') }}</h2>
      <p class="mt-1 text-muted">{{ t('profile.methodsHint') }}</p>
      <AppRefusal :text="error" class="mt-4" />
      <AppLoading v-if="!accounts || !providers" :error="accountsError ?? providersError" class="py-10" @retry="reload" />
      <ul v-else class="mt-4 divide-y divide-line rounded-2xl border border-line">
         <li v-for="provider in providers" :key="provider" class="flex items-center gap-3 py-2.5 pr-2.5 pl-4">
            <component :is="providerIcons[provider]" class="size-6" />
            <span class="mr-auto font-medium">{{ providerNames[provider] }}</span>
            <!-- The last way in stays: without it nobody could sign in again. -->
            <span v-if="accountOf(provider) && accounts.length === 1" class="px-3 text-sm text-muted">{{
               t('profile.connected')
            }}</span>
            <AppButton v-else :variant="accountOf(provider) ? 'plain' : 'soft'" @click="change(provider)">
               {{ accountOf(provider) ? t('profile.disconnect') : t('profile.connect') }}
            </AppButton>
         </li>
      </ul>
   </section>
</template>
