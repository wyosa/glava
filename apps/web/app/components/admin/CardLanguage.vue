<script setup lang="ts">
import { LOCALES } from '#shared/locales'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import AppSelect from '~/components/ui/AppSelect.vue'
import { useAction } from '~/composables/useAction'
import { useAssistant } from '~/composables/useAssistant'
import { localeNames, t } from '~/lib/i18n'

// The list cannot hold null.
const SPOKEN = 'spoken' as const

const { assistant, error: loadError, refetch, change } = useAssistant()
const { error, run } = useAction(change.mutateAsync)
const options = computed(() => [
   { value: SPOKEN, label: t('assistant.asInterface') },
   ...LOCALES.map((value) => ({ value, label: localeNames[value] })),
])
</script>

<template>
   <section class="space-y-4">
      <h2 class="text-xl leading-10 font-bold">{{ t('assistant.title') }}</h2>
      <AppRefusal :text="error" />
      <AppLoading v-if="!assistant" :error="loadError" class="py-10" @retry="refetch()" />
      <div
         v-else
         class="flex flex-col items-start justify-between gap-4 rounded-2xl border border-line p-4 font-semibold sm:flex-row sm:items-center"
      >
         <span>
            {{ t('assistant.cardLanguage') }}
            <span class="mt-1 block text-sm font-normal text-muted">{{ t('assistant.cardLanguageHint') }}</span>
         </span>
         <AppSelect
            :label="t('assistant.cardLanguage')"
            :options="options"
            :model-value="assistant.cardLocale ?? SPOKEN"
            @update:model-value="run({ cardLocale: $event === SPOKEN ? null : $event })"
         />
      </div>
   </section>
</template>
