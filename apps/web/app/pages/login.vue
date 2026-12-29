<script setup lang="ts">
import SignInButtons from '~/components/shell/SignInButtons.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { failureText } from '~/lib/providers'

definePageMeta({ layout: 'entry', open: true })

const route = useRoute()
useHead({ title: 'Вход' })
</script>

<template>
   <div class="mt-8 space-y-5">
      <h1 class="text-2xl font-bold">С возвращением</h1>
      <AppRefusal :text="failureText(route.query.error)" />
      <SignInButtons />
      <p class="text-center text-sm text-muted">Аккаунт можно создать только по приглашению</p>
   </div>
</template>
