<script setup lang="ts">
import type { NuxtError } from '#app'
import { IconCloudOff, IconMapQuestion } from '@tabler/icons-vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import { t } from '~/lib/i18n'

const { error } = defineProps<{ error: NuxtError }>()
const isMissing = computed(() => error.statusCode === 404)
const reload = () => window.location.reload()
</script>

<template>
   <main class="grid min-h-dvh place-items-center px-4">
      <AppEmpty v-if="isMissing" :icon="IconMapQuestion" :title="t('errors.noPage')" :text="t('errors.noPageText')">
         <AppButton @click="clearError({ redirect: '/' })">{{ t('errors.toHome') }}</AppButton>
      </AppEmpty>
      <AppEmpty v-else :icon="IconCloudOff" :title="t('errors.offline')" :text="t('errors.offlineText')">
         <AppButton @click="reload">{{ t('common.retry') }}</AppButton>
      </AppEmpty>
   </main>
</template>
