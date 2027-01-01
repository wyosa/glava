<script setup lang="ts">
import type { Role } from '#shared/roles'
import { IconTrash } from '@tabler/icons-vue'
import { isRealEmail } from '#shared/providers'
import AppAvatar from '~/components/ui/AppAvatar.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppConfirm from '~/components/ui/AppConfirm.vue'
import AppCount from '~/components/ui/AppCount.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import AppSelect from '~/components/ui/AppSelect.vue'
import { useAction } from '~/composables/useAction'
import { useSession } from '~/composables/useSession'
import { useUsers } from '~/composables/useUsers'
import { t } from '~/lib/i18n'
import { roleOptions } from '~/lib/roles'

const { user: me } = useSession()
const { users, total, error: loadError, refetch, setRole, setBan, approve, remove } = useUsers()
// Those who wait for an answer come first.
const people = computed(() => users.value?.toSorted((one, other) => Number(one.approved) - Number(other.approved)))

const { error: roleError, run: changeRole } = useAction(async (userId: string, role: Role) =>
   setRole.mutateAsync({ userId, role }),
)
const { error: banError, run: changeBan } = useAction(async (userId: string, banned: boolean) =>
   setBan.mutateAsync({ userId, banned }),
)
const { error: approvalError, run: letIn } = useAction(approve.mutateAsync)
const { error: removeError, run: drop } = useAction(remove.mutateAsync)
</script>

<template>
   <section class="space-y-4">
      <h2 class="text-xl leading-10 font-bold">{{ t('words.people') }} <AppCount :n="total" /></h2>
      <AppRefusal :text="roleError || banError || approvalError || removeError" />
      <AppLoading v-if="!people" :error="loadError" class="py-10" @retry="refetch()" />
      <ul v-else class="divide-y divide-line rounded-2xl border border-line">
         <li v-for="user in people" :key="user.id" class="flex flex-wrap items-center gap-3 p-4">
            <AppAvatar :name="user.name" :image="user.image" />
            <div class="min-w-0 flex-1 basis-40">
               <p class="truncate font-semibold">
                  {{ user.name }}
                  <span v-if="user.id === me?.id" class="font-normal text-muted">{{ t('users.you') }}</span>
                  <span v-if="user.banned" class="ml-1 rounded-md bg-accent-soft px-1.5 py-0.5 text-xs text-accent">{{
                     t('users.banned')
                  }}</span>
                  <span v-else-if="!user.approved" class="ml-1 rounded-md bg-soft px-1.5 py-0.5 text-xs text-primary">{{
                     t('users.waiting')
                  }}</span>
               </p>
               <p class="truncate text-sm text-muted">{{ isRealEmail(user.email) ? user.email : t('users.noEmail') }}</p>
            </div>
            <!-- Nobody changes the role of their own account, bans or deletes it: the library would lose its admin. -->
            <template v-if="user.id !== me?.id">
               <AppSelect
                  :label="t('words.role')"
                  :options="roleOptions()"
                  :model-value="user.role as Role"
                  @update:model-value="changeRole(user.id, $event)"
               />
               <AppButton v-if="!user.approved && !user.banned" @click="letIn(user.id)">{{ t('users.approve') }}</AppButton>
               <AppButton variant="soft" @click="changeBan(user.id, !user.banned)">{{
                  user.banned ? t('users.unban') : t('users.ban')
               }}</AppButton>
               <AppConfirm
                  :title="t('admin.deleteNamed', { name: user.name })"
                  :text="t('users.deleteText')"
                  :action="t('common.delete')"
                  @confirm="drop(user.id)"
               >
                  <AppIconButton :label="t('common.deleteNamed', { name: user.name })" class="-mx-2 text-muted"
                     ><IconTrash class="size-5"
                  /></AppIconButton>
               </AppConfirm>
            </template>
         </li>
      </ul>
   </section>
</template>
