<script setup lang="ts">
import { useQuery } from '@pinia/colada'
import AppButton from '~/components/ui/AppButton.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { providersQuery, signIn } from '~/composables/useSession'
import { t } from '~/lib/i18n'
import { providerIcons, providerNames } from '~/lib/providers'

const { invite } = defineProps<{ invite?: string }>()

const { data: providers, error: loadError, refetch } = useQuery(providersQuery)
const { busy, error, run } = useAction(signIn)
</script>

<template>
   <AppLoading v-if="!providers" :error="loadError" class="py-10" @retry="refetch()" />
   <div v-else class="space-y-3">
      <AppButton
         v-for="provider in providers"
         :key="provider"
         variant="soft"
         size="lg"
         class="w-full"
         :disabled="busy"
         @click="run(provider, invite)"
      >
         <component :is="providerIcons[provider]" />
         {{ providerNames[provider] }}
      </AppButton>
      <AppRefusal :text="providers.length === 0 ? t('entry.noProviders') : error" />
   </div>
</template>
