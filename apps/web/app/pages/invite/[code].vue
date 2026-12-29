<script setup lang="ts">
import SignInButtons from '~/components/shell/SignInButtons.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { isInviteOpen } from '~/composables/useInvites'
import { failureText } from '~/lib/providers'

definePageMeta({ layout: 'entry', open: true })

const route = useRoute('invite-code')
const isOpen = await isInviteOpen(route.params.code)
useHead({ title: isOpen ? 'Вас пригласили' : 'Приглашение не работает' })
</script>

<template>
   <div class="mt-8 space-y-5">
      <template v-if="isOpen">
         <h1 class="text-2xl font-bold">Вас пригласили</h1>
         <p class="text-muted">Выберите, через что входить. Другие способы можно добавить потом в «Настройках».</p>
         <AppRefusal :text="failureText(route.query.error)" />
         <SignInButtons :invite="route.params.code" />
      </template>
      <template v-else>
         <h1 class="text-2xl font-bold">Приглашение не работает</h1>
         <p class="text-muted">Им уже воспользовались, его отозвали, или прошла неделя. Попросите новое.</p>
         <NuxtLink :to="{ name: 'login' }" class="inline-block font-semibold text-primary">Войти в аккаунт</NuxtLink>
      </template>
   </div>
</template>
