<script setup lang="ts">
import { IconDeviceLaptop, IconDeviceMobile, IconDeviceTablet } from '@tabler/icons-vue'
import AppMenu from '~/components/ui/AppMenu.vue'
import AppMenuItem from '~/components/ui/AppMenuItem.vue'
import { useDevices } from '~/composables/useDevices'
import { usePlayer } from '~/composables/usePlayer'
import { deviceKind } from '~/lib/device'
import { t } from '~/lib/i18n'
import { ownDeviceName } from '~/lib/ownDevice'

// A menu of the devices the sound can go to; the slot is the button that opens it.
const player = usePlayer()
const devices = useDevices()

const ICONS = { phone: IconDeviceMobile, tablet: IconDeviceTablet, computer: IconDeviceLaptop }
const OWN = ICONS[deviceKind(ownDeviceName())]
</script>

<template>
   <AppMenu side="top">
      <slot />
      <template #items>
         <p class="px-3 pt-1.5 pb-1 text-sm text-muted">{{ t('player.where') }}</p>
         <AppMenuItem :checked="!player.awayDevice" @select="player.awayDevice && player.playHere()">
            <component :is="OWN" />{{ t('player.thisDevice') }}
         </AppMenuItem>
         <AppMenuItem
            v-for="device in devices.others"
            :key="device.id"
            :checked="player.awayDevice?.id === device.id"
            @select="player.awayDevice?.id !== device.id && player.moveTo(device)"
         >
            <component :is="ICONS[deviceKind(device.name)]" />{{ device.name }}
         </AppMenuItem>
         <p v-if="devices.others.length === 0" class="max-w-64 px-3 pt-1 pb-2 text-sm text-muted">
            {{ t('player.noDevices') }}
         </p>
      </template>
   </AppMenu>
</template>
