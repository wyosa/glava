<script setup lang="ts">
import { IconLogout } from '@tabler/icons-vue'
import DeviceMemory from '~/components/profile/DeviceMemory.vue'
import ProfileForm from '~/components/profile/ProfileForm.vue'
import SessionList from '~/components/profile/SessionList.vue'
import SignInMethods from '~/components/profile/SignInMethods.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { usePerson } from '~/composables/usePeople'
import { signOut, useSession } from '~/composables/useSession'
import { failureText } from '~/lib/providers'

const route = useRoute()
const { user } = useSession()
const { data: person, error: loadError, refetch } = usePerson(() => user.value?.id ?? '')
const { busy, error, run } = useAction(signOut)
useHead({ title: 'Настройки' })
</script>

<template>
   <div>
      <h1 class="text-[28px] font-bold">Настройки</h1>
      <AppRefusal :text="failureText(route.query.error, 'Не получилось подключить. Попробуйте ещё раз')" class="mt-5" />
      <AppLoading v-if="!person" :error="loadError" @retry="refetch()" />
      <div v-else class="mt-6 grid grid-cols-1 items-start gap-x-14 gap-y-11 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
         <ProfileForm :person="person" />
         <div class="space-y-11">
            <SignInMethods />
            <SessionList />
            <DeviceMemory />
            <div class="space-y-4">
               <AppRefusal :text="error" />
               <AppButton variant="danger" class="w-full sm:w-auto" :busy="busy" @click="run()"><IconLogout />Выйти</AppButton>
            </div>
         </div>
      </div>
   </div>
</template>
