<script setup lang="ts">
import type { AuthorPage } from '~/lib/types'
import { IconTrash } from '@tabler/icons-vue'
import ImagePicker from '~/components/forms/ImagePicker.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppConfirm from '~/components/ui/AppConfirm.vue'
import AppField from '~/components/ui/AppField.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import AppTextArea from '~/components/ui/AppTextArea.vue'
import { useAction } from '~/composables/useAction'
import { useAuthorEditing } from '~/composables/useCatalogAdmin'
import { t } from '~/lib/i18n'

const { author } = defineProps<{ author: AuthorPage }>()
const { save, remove } = useAuthorEditing(() => author.id)
const name = ref(author.name)
const photo = ref(author.photo)
const bio = ref(author.bio)
const isUploading = ref(false)

const back = async () => navigateTo({ name: 'admin-authors' })
const {
   busy,
   error,
   run: submit,
} = useAction(async () => {
   await save({ name: name.value, photo: photo.value, bio: bio.value })
   await back()
})
const { error: removeError, run: removeAuthor } = useAction(async () => {
   await remove()
   await back()
})
</script>

<template>
   <form class="grid gap-6 sm:grid-cols-[11rem_minmax(0,1fr)]" @submit.prevent="submit()">
      <ImagePicker
         v-model="photo"
         :label="t('authorForm.photo')"
         :max-side="800"
         class="mx-auto size-44 rounded-full"
         @upload="isUploading = $event"
      />
      <div class="space-y-4">
         <AppField v-model="name" :label="t('words.name')" required maxlength="200" />
         <AppTextArea v-model="bio" :label="t('authorForm.bio')" maxlength="5000" />
         <AppRefusal :text="error || removeError" />
         <div class="flex flex-wrap items-center justify-end gap-3">
            <AppConfirm
               :title="t('authorForm.deleteTitle')"
               :text="t('authorForm.deleteText')"
               :action="t('common.delete')"
               @confirm="removeAuthor()"
            >
               <AppButton type="button" variant="danger" class="max-sm:flex-1"><IconTrash />{{ t('common.delete') }}</AppButton>
            </AppConfirm>
            <AppButton :busy="busy" :disabled="isUploading" class="max-sm:flex-1">{{ t('common.save') }}</AppButton>
         </div>
      </div>
   </form>
</template>
