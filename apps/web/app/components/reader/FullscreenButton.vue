<script setup lang="ts">
import { IconMaximize, IconMinimize } from '@tabler/icons-vue'
import { useFullscreen } from '@vueuse/core'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import { t } from '~/lib/i18n'

// The whole document goes full screen: the sheets open outside of the page. An iPhone lets no page do that, and there the
// app on the home screen has no browser around it anyway.
const { isSupported, isFullscreen, toggle } = useFullscreen()
</script>

<template>
   <AppIconButton v-if="isSupported" :label="isFullscreen ? t('reader.exitFullscreen') : t('reader.fullscreen')" @click="toggle">
      <IconMinimize v-if="isFullscreen" /><IconMaximize v-else />
   </AppIconButton>
</template>
