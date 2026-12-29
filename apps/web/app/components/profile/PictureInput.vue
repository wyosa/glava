<script setup lang="ts">
import type { PictureField } from '#shared/crop'
import type { Crop } from '#shared/pictures'
import type { OpenPicture } from '~/composables/useImageUpload'
import type { PictureChange } from '~/lib/types'
import { IconCrop, IconLoader2, IconPhotoPlus, IconTrash } from '@tabler/icons-vue'
import CropEditor from '~/components/profile/CropEditor.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppPicture from '~/components/ui/AppPicture.vue'
import AppSheet from '~/components/ui/AppSheet.vue'
import { useAction } from '~/composables/useAction'
import { isMovingFile, openFile, openMoving, openSaved, openSource, uploadCut } from '~/composables/useImageUpload'
import { cn } from '~/lib/cn'
import { t } from '~/lib/i18n'

const props = defineProps<{ field: PictureField; label: string; saved: string | null; class?: string }>()
// undefined: the saved picture stays. null: the person has taken it off.
const change = defineModel<PictureChange | null>()
const shown = computed(() => (change.value === undefined ? props.saved : change.value?.path))

const chooser = useTemplateRef('chooser')
const picture = shallowRef<OpenPicture>()
const isOpen = ref(false)
const isMovingPicked = ref(false)

const {
   busy: isOpening,
   error: openError,
   run: open,
} = useAction(async (file?: File) => {
   let next: OpenPicture
   isMovingPicked.value = file !== undefined && (await isMovingFile(file))
   if (file !== undefined) {
      next = await (isMovingPicked.value ? openMoving(file) : openFile(file))
   } else {
      next = change.value ? await openSource(change.value) : await openSaved(props.field, props.saved ?? '')
   }
   picture.value = next
   isOpen.value = true
})
// The server works on a video for some seconds: the person must see that it does.
const isPreparing = computed(() => isOpening.value && isMovingPicked.value)
const {
   busy: isCutting,
   error: cutError,
   run: finish,
} = useAction(async (crop: Crop) => {
   if (picture.value !== undefined) {
      change.value = await uploadCut(picture.value, crop, props.field)
      isOpen.value = false
   }
})
// A picture from the disk stays in memory until its address is given back; the saved ones do not mind.
watch(picture, (_, old) => {
   giveBack(old)
})
onBeforeUnmount(() => {
   giveBack(picture.value)
})
function giveBack(old: OpenPicture | undefined): void {
   URL.revokeObjectURL(old?.image.src ?? '')
}

async function pick(event: Event): Promise<void> {
   const input = event.target as HTMLInputElement
   const file = input.files?.[0]
   // The same file picked again must count as a change.
   input.value = ''
   if (file !== undefined) {
      cutError.value = ''
      await open(file)
   }
}
</script>

<template>
   <div>
      <button
         type="button"
         :aria-label="t(shown ? 'picture.crop' : 'picture.upload', { what: label })"
         :disabled="isOpening"
         :class="cn('group relative grid place-items-center overflow-hidden bg-surface text-muted', props.class)"
         @click="shown ? open() : chooser?.click()"
      >
         <AppPicture v-if="shown" :src="shown" class="absolute inset-0 size-full object-cover" />
         <span
            class="relative grid size-11 place-items-center rounded-full"
            :class="
               shown && [
                  'bg-shade/55 text-white transition',
                  !isOpening && 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100',
               ]
            "
         >
            <IconLoader2 v-if="isOpening" class="size-6 animate-spin" />
            <IconCrop v-else-if="shown" class="size-6" />
            <IconPhotoPlus v-else class="size-7" />
         </span>
      </button>
      <input ref="chooser" type="file" accept="image/*,video/*" class="hidden" :aria-label="label" @change="pick" />
      <div class="mt-1 -mr-1.5 flex min-h-8 items-center text-sm text-muted">
         <span class="mr-auto" aria-live="polite">{{ isPreparing ? t('picture.preparing') : label }}</span>
         <template v-if="shown && !isPreparing">
            <AppIconButton :label="t('picture.replace', { what: label })" class="size-8" @click="chooser?.click()"
               ><IconPhotoPlus class="size-4.5"
            /></AppIconButton>
            <AppIconButton :label="t('common.removeNamed', { name: label })" class="size-8" @click="change = null"
               ><IconTrash class="size-4.5"
            /></AppIconButton>
         </template>
      </div>
      <p v-if="openError" role="alert" class="text-sm text-accent">{{ openError }}</p>
      <AppSheet v-model:open="isOpen" :title="label" :class="field === 'banner' ? 'md:max-w-3xl' : undefined">
         <CropEditor
            v-if="picture"
            :key="picture.image.src"
            :picture="picture"
            :field="field"
            :busy="isCutting"
            :error="cutError"
            @done="finish"
         />
      </AppSheet>
   </div>
</template>
