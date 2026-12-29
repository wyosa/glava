<script setup lang="ts">
import { IconLogout } from '@tabler/icons-vue'
import DeviceMemory from '~/components/profile/DeviceMemory.vue'
import ProfileForm from '~/components/profile/ProfileForm.vue'
import SessionList from '~/components/profile/SessionList.vue'
import SignInMethods from '~/components/profile/SignInMethods.vue'
import LocaleSelect from '~/components/shell/LocaleSelect.vue'
import ThemeSelect from '~/components/shell/ThemeSelect.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useFresh } from '~/composables/useFresh'
import { usePerson } from '~/composables/usePeople'
import { signOut, useSession } from '~/composables/useSession'
import { t } from '~/lib/i18n'
import { failureText } from '~/lib/providers'

const route = useRoute()
const { user } = useSession()
const { data: person, error: loadError, refetch, asyncStatus } = usePerson(() => user.value?.id ?? '')
const { isFresh, take } = useFresh({ refetch, asyncStatus, error: loadError })
const { busy, error, run } = useAction(signOut)
useHead({ title: () => t('words.settings') })
</script>

<template>
   <div>
      <h1 class="text-[28px] font-bold">{{ t('words.settings') }}</h1>
      <AppRefusal :text="failureText(route.query.error, 'failures.link')" class="mt-5" />
      <AppLoading v-if="!person || !isFresh" :error="loadError" @retry="take()" />
      <div v-else class="mt-6 grid grid-cols-1 items-start gap-x-14 gap-y-11 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
         <ProfileForm :person="person" />
         <div class="space-y-11">
            <SignInMethods />
            <SessionList />
            <DeviceMemory />
            <section class="flex items-center justify-between">
               <h2 class="text-xl font-bold">{{ t('common.uiLanguage') }}</h2>
               <LocaleSelect />
            </section>
            <section class="flex items-center justify-between">
               <h2 class="text-xl font-bold">{{ t('theme.title') }}</h2>
               <ThemeSelect />
            </section>
            <div class="space-y-4">
               <AppRefusal :text="error" />
               <AppButton variant="danger" class="w-full sm:w-auto" :busy="busy" @click="run()"
                  ><IconLogout />{{ t('nav.signOut') }}</AppButton
               >
            </div>
         </div>
      </div>
   </div>
</template>
