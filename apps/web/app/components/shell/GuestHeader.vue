<script setup lang="ts">
import AppLogo from '~/components/shell/AppLogo.vue'

import LocaleSelect from '~/components/shell/LocaleSelect.vue'
import AppButton from '~/components/ui/AppButton.vue'
import { t } from '~/lib/i18n'
</script>

<template>
   <header class="border-b border-line pt-[env(safe-area-inset-top)]">
      <div class="mx-auto flex h-16 max-w-page items-center gap-3 px-4 md:px-6">
         <AppLogo class="mr-auto" />
         <LocaleSelect />
         <AppButton as-child
            ><NuxtLink :to="{ name: 'login' }">{{ t('nav.signIn') }}</NuxtLink></AppButton
         >
      </div>
   </header>
</template>
