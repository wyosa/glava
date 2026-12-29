<script setup lang="ts">
import type { PictureField } from '#shared/crop'
import type { Crop } from '#shared/pictures'
import type { OpenPicture } from '~/composables/useImageUpload'
import { IconAngle, IconFlipHorizontal, IconRestore, IconRotate2, IconRotateClockwise2, IconZoomIn } from '@tabler/icons-vue'
import { frameOf, shapes, wholeCrop } from '#shared/crop'
import { MAX_TILT, MAX_ZOOM, MOVING_SECONDS } from '#shared/pictures'
import CropStage from '~/components/profile/CropStage.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import AppSlider from '~/components/ui/AppSlider.vue'
import { fitCrop, mirrorCrop, turnCrop, zoomCrop } from '~/lib/crop'
import { decimal } from '~/lib/format'
import { t } from '~/lib/i18n'
import { cutSize } from '~/lib/image'

const { picture, field } = defineProps<{ picture: OpenPicture; field: PictureField; busy: boolean; error: string }>()
defineEmits<{ done: [Crop] }>()

const shape = computed(() => shapes[field])
const space = computed(() => {
   const { naturalWidth, naturalHeight } = picture.image
   return { width: naturalWidth, height: naturalHeight, aspect: shape.value.aspect }
})
const crop = ref(picture.crop)
const isWhole = computed(() => JSON.stringify(crop.value) === JSON.stringify(wholeCrop))
const isLevelling = ref(false)

// Equal steps of the slider make the picture larger the same number of times.
const zoomStep = computed(() => (Math.log(crop.value.zoom) / Math.log(MAX_ZOOM)) * 100)
function zoomTo(step: number): void {
   const zoom = MAX_ZOOM ** (step / 100)
   crop.value = zoomCrop(crop.value, space.value, frameOf(crop.value, space.value).width, { zoom, at: { x: 0, y: 0 } })
}
function tiltTo(tilt: number): void {
   isLevelling.value = true
   crop.value = fitCrop({ ...crop.value, tilt }, space.value)
}

const maxWidth = computed(() => (picture.moving === undefined ? shape.value.width : shape.value.movingWidth))
const size = computed(() => cutSize(crop.value, space.value, maxWidth.value))
const isSmall = computed(() => size.value.width < shape.value.enough)
const row = 'grid grid-cols-[1.5rem_1fr_3rem] items-center gap-3 text-sm tabular-nums'
</script>

<template>
   <div class="space-y-4">
      <CropStage
         v-model="crop"
         :src="picture.moving ?? picture.image.src"
         :space="space"
         :strip="shape.strip"
         :is-levelling="isLevelling"
         :class="shape.strip === undefined ? 'h-80 md:h-96' : 'h-52 md:h-88'"
      />
      <p v-if="shape.strip !== undefined" class="text-sm text-muted">
         {{ t('picture.bannerHint') }}
      </p>
      <p v-if="picture.moving" class="text-sm text-muted">{{ t('picture.movingHint', { n: MOVING_SECONDS }) }}</p>
      <div class="grid gap-x-8 gap-y-2 md:grid-cols-2">
         <div :class="row">
            <IconZoomIn />
            <AppSlider
               :value="zoomStep"
               :max="100"
               :step="1"
               :label="t('picture.zoom')"
               :text="`×${decimal(crop.zoom)}`"
               @move="zoomTo"
            />
            <span class="text-right">×{{ decimal(crop.zoom) }}</span>
         </div>
         <div :class="row">
            <IconAngle />
            <AppSlider
               :value="crop.tilt"
               :min="-MAX_TILT"
               :max="MAX_TILT"
               :step="0.5"
               :origin="0"
               :label="t('picture.tilt')"
               :text="`${decimal(crop.tilt)}°`"
               @move="tiltTo"
               @commit="isLevelling = false"
               @cancel="isLevelling = false"
            />
            <span class="text-right">{{ decimal(crop.tilt) }}°</span>
         </div>
      </div>
      <AppRefusal :text="error" />
      <div class="flex flex-wrap items-center gap-3">
         <div class="-ml-2 flex gap-1">
            <AppIconButton :label="t('picture.turnLeft')" @click="crop = turnCrop(crop, space, -1)"
               ><IconRotate2
            /></AppIconButton>
            <AppIconButton :label="t('picture.turnRight')" @click="crop = turnCrop(crop, space, 1)"
               ><IconRotateClockwise2
            /></AppIconButton>
            <AppIconButton :label="t('picture.mirror')" @click="crop = mirrorCrop(crop)"><IconFlipHorizontal /></AppIconButton>
            <AppIconButton :label="t('common.reset')" :disabled="isWhole" @click="crop = wholeCrop"
               ><IconRestore
            /></AppIconButton>
         </div>
         <p class="ml-auto text-right text-sm" :class="isSmall ? 'text-accent' : 'text-muted'">
            {{ t('picture.size', size) }}<template v-if="isSmall"><br />{{ t('picture.small') }}</template>
         </p>
         <AppButton type="button" :busy="busy" class="max-md:w-full md:ml-2" @click="$emit('done', crop)">{{
            t('common.done')
         }}</AppButton>
      </div>
   </div>
</template>
