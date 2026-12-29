<script setup lang="ts">
import type { Role } from '#shared/roles'
import { IconCheck, IconCopy, IconPlus, IconTrash } from '@tabler/icons-vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import AppSelect from '~/components/ui/AppSelect.vue'
import { useAction } from '~/composables/useAction'
import { useInvites } from '~/composables/useInvites'
import { dateText } from '~/lib/format'
import { t } from '~/lib/i18n'
import { roleOptions } from '~/lib/roles'

const { invites, error: loadError, refetch, create, remove } = useInvites()
const role = ref<Role>('user')
const copied = ref('')

const { busy, error, run: invite } = useAction(async () => create.mutateAsync(role.value))
const { error: rowError, run: withdraw } = useAction(async (code: string) => remove.mutateAsync(code))

// A browser may keep its clipboard to itself, and then the link is there to be copied by hand.
const copyRefusal = ref('')
async function copy(code: string): Promise<void> {
   const link = `${window.location.origin}/invite/${code}`
   try {
      await navigator.clipboard.writeText(link)
      copied.value = code
      copyRefusal.value = ''
   } catch {
      copyRefusal.value = t('invites.copyFailed', { link })
   }
}

const until = (date: string) => dateText(date, { day: 'numeric', month: 'long' })
</script>

<template>
   <section class="space-y-4">
      <div class="flex flex-wrap items-center gap-3">
         <h2 class="mr-auto w-full text-xl font-bold sm:w-auto">{{ t('invites.title') }}</h2>
         <AppSelect v-model="role" :label="t('invites.roleOfNew')" :options="roleOptions()" />
         <AppButton :busy="busy" @click="invite()"><IconPlus />{{ t('invites.create') }}</AppButton>
      </div>
      <AppRefusal :text="error || rowError || copyRefusal" class="wrap-anywhere" />
      <AppLoading v-if="!invites" :error="loadError" class="py-10" @retry="refetch()" />
      <ul v-else-if="invites.length > 0" class="divide-y divide-line rounded-2xl border border-line">
         <li v-for="item in invites" :key="item.code" class="flex items-center gap-2 py-2 pr-2 pl-4">
            <div class="mr-auto">
               <p class="font-semibold">{{ t(`roles.${item.role}`) }}</p>
               <p class="text-sm text-muted">{{ t('invites.until', { date: until(item.expiresAt) }) }}</p>
            </div>
            <AppButton variant="soft" @click="copy(item.code)">
               <component :is="copied === item.code ? IconCheck : IconCopy" />
               {{ copied === item.code ? t('invites.copied') : t('invites.copy') }}
            </AppButton>
            <AppButton variant="plain" class="px-2" :aria-label="t('invites.withdraw')" @click="withdraw(item.code)">
               <IconTrash />
            </AppButton>
         </li>
      </ul>
      <p v-else class="text-muted">{{ t('invites.empty') }}</p>
   </section>
</template>
