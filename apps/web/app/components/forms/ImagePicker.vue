<script setup lang="ts">
import { IconClipboard, IconLoader2, IconPhotoPlus, IconTrash } from '@tabler/icons-vue'
import { useEventListener } from '@vueuse/core'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import { useAction } from '~/composables/useAction'
import { uploadImage } from '~/composables/useImageUpload'
import { canReadClipboard, copiedPicture, pastedPicture } from '~/lib/clipboard'
import { cn } from '~/lib/cn'
import { t } from '~/lib/i18n'

const props = defineProps<{ label: string; maxSide: number; class?: string }>()
const emit = defineEmits<{ upload: [isGoing: boolean] }>()
const image = defineModel<string | null | undefined>({ required: true })

const {
   busy,
   error,
   run: upload,
} = useAction(async (file: Blob | Promise<Blob>) => {
   image.value = await uploadImage(await file, props.maxSide)
})

watch(busy, (isGoing) => {
   emit('upload', isGoing)
})

async function pick(event: Event): Promise<void> {
   const input = event.target as HTMLInputElement
   const file = input.files?.[0]
   if (file !== undefined) {
      await upload(file)
   }
   // The same file picked again must count as a change.
   input.value = ''
}

// Ctrl+V works wherever the focus is, so a page can have only one picker.
useEventListener(document, 'paste', (event: ClipboardEvent) => {
   const isInField = event.target instanceof Element && event.target.closest('input, textarea') !== null
   const file = event.clipboardData ? pastedPicture(event.clipboardData, isInField) : undefined
   if (file !== undefined && !busy.value) {
      event.preventDefault()
      void upload(file)
   }
})
</script>

<template>
   <div>
      <div :class="cn('group relative overflow-hidden bg-surface', props.class)">
         <img v-if="image" :src="image" alt="" class="size-full object-cover" />
         <label
            class="absolute inset-0 grid cursor-pointer place-items-center text-muted transition focus-within:outline-2 focus-within:outline-primary"
            :class="
               image &&
               'bg-shade/45 text-white opacity-0 group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100'
            "
         >
            <span class="sr-only">{{ label }}</span>
            <input type="file" accept="image/*" class="sr-only" @change="pick" />
            <IconLoader2 v-if="busy" class="size-7 animate-spin" /><IconPhotoPlus v-else class="size-7" />
         </label>
         <slot />
      </div>
      <div class="mt-1 -mr-1.5 flex min-h-8 items-center text-sm text-muted">
         <span class="mr-auto">{{ label }}</span>
         <AppIconButton
            v-if="canReadClipboard()"
            :label="t('picture.paste', { what: label })"
            :disabled="busy"
            class="size-8"
            @click="upload(copiedPicture())"
            ><IconClipboard class="size-4.5"
         /></AppIconButton>
         <AppIconButton v-if="image" :label="t('common.removeNamed', { name: label })" class="size-8" @click="image = null"
            ><IconTrash class="size-4.5"
         /></AppIconButton>
      </div>
      <p v-if="error" role="alert" class="text-sm text-accent">{{ error }}</p>
   </div>
</template>
