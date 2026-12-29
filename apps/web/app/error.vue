<script setup lang="ts">
import type { NuxtError } from '#app'
import { IconCloudOff, IconMapQuestion } from '@tabler/icons-vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'

const { error } = defineProps<{ error: NuxtError }>()
const isMissing = computed(() => error.statusCode === 404)
const reload = () => window.location.reload()
</script>

<template>
   <main class="grid min-h-dvh place-items-center px-4">
      <AppEmpty
         v-if="isMissing"
         :icon="IconMapQuestion"
         title="Такой страницы нет"
         text="Возможно, её удалили или в ссылке ошибка"
      >
         <AppButton @click="clearError({ redirect: '/' })">На главную</AppButton>
      </AppEmpty>
      <AppEmpty v-else :icon="IconCloudOff" title="Нет связи с библиотекой" text="Проверьте интернет и попробуйте ещё раз">
         <AppButton @click="reload">Повторить</AppButton>
      </AppEmpty>
   </main>
</template>
