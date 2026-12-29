<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { IconLogout, IconSettings, IconUser } from '@tabler/icons-vue'
import AppMenu from '~/components/ui/AppMenu.vue'
import AppMenuItem from '~/components/ui/AppMenuItem.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { signOut } from '~/composables/useSession'
import { t } from '~/lib/i18n'

// The slot is the button that opens the menu, page is the person's own page.
defineProps<{ page: RouteLocationRaw }>()

const { busy, error, run } = useAction(signOut)
</script>

<template>
   <AppMenu>
      <slot />
      <template #items>
         <AppMenuItem as-child>
            <NuxtLink :to="page"><IconUser />{{ t('nav.myProfile') }}</NuxtLink>
         </AppMenuItem>
         <AppMenuItem as-child>
            <NuxtLink :to="{ name: 'settings' }"><IconSettings />{{ t('words.settings') }}</NuxtLink>
         </AppMenuItem>
         <!-- The menu stays: signing out takes a moment and may fail, and then the reason is shown here. -->
         <AppMenuItem :disabled="busy" class="text-danger" @select="($event.preventDefault(), run())">
            <IconLogout />{{ t('nav.signOut') }}
         </AppMenuItem>
         <AppRefusal :text="error" class="mt-1.5 max-w-64" />
      </template>
   </AppMenu>
</template>
