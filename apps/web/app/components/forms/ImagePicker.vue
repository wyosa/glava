<script setup lang="ts">
import { IconLoader2, IconPhotoPlus, IconTrash } from '@tabler/icons-vue'
import { useAction } from '~/composables/useAction'
import { uploadImage } from '~/composables/useImageUpload'
import { cn } from '~/lib/cn'
import { t } from '~/lib/i18n'

const props = defineProps<{ label: string; maxSide: number; class?: string }>()
const emit = defineEmits<{ upload: [isGoing: boolean] }>()
const image = defineModel<string | null | undefined>({ required: true })

const {
   busy,
   error,
   run: upload,
} = useAction(async (file: File) => {
   image.value = await uploadImage(file, props.maxSide)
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
      <div class="mt-1.5 flex items-center justify-between gap-2 text-sm text-muted">
         <span>{{ label }}</span>
         <button
            v-if="image"
            type="button"
            class="grid size-7 place-items-center"
            :aria-label="t('common.removeNamed', { name: label })"
            @click="image = null"
         >
            <IconTrash class="size-4.5" />
         </button>
      </div>
      <p v-if="error" role="alert" class="text-sm text-accent">{{ error }}</p>
   </div>
</template>
