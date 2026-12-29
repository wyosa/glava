<script setup lang="ts">
import CardLanguage from '~/components/admin/CardLanguage.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import AppSwitch from '~/components/ui/AppSwitch.vue'
import { useAction } from '~/composables/useAction'
import { useRegistration } from '~/composables/useRegistration'
import { t } from '~/lib/i18n'

definePageMeta({ roles: ['admin'] })

const { registration, error: loadError, refetch, change } = useRegistration()
const { busy, error, run } = useAction(change.mutateAsync)
</script>

<template>
   <div class="max-w-2xl space-y-11">
      <section class="space-y-4">
         <h2 class="text-xl leading-10 font-bold">{{ t('registration.title') }}</h2>
         <AppRefusal :text="error" />
         <AppLoading v-if="!registration" :error="loadError" class="py-10" @retry="refetch()" />
         <template v-else>
            <div class="divide-y divide-line rounded-2xl border border-line px-4 font-semibold">
               <AppSwitch
                  class="py-4"
                  :label="t('registration.inviteOnly')"
                  :hint="t('registration.inviteOnlyHint')"
                  :disabled="busy"
                  :model-value="registration.inviteOnly"
                  @update:model-value="run({ inviteOnly: $event })"
               />
               <AppSwitch
                  class="py-4"
                  :label="t('registration.needsApproval')"
                  :hint="t('registration.needsApprovalHint')"
                  :disabled="busy"
                  :model-value="registration.needsApproval"
                  @update:model-value="run({ needsApproval: $event })"
               />
            </div>
            <p v-if="!registration.inviteOnly && !registration.needsApproval" class="text-sm text-muted">
               {{ t('registration.openToAll') }}
            </p>
         </template>
      </section>
      <CardLanguage />
   </div>
</template>
