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

const { author } = defineProps<{ author: AuthorPage }>()
const { save, remove } = useAuthorEditing(() => author.id)
const name = ref(author.name)
const photo = ref(author.photo)
const bio = ref(author.bio)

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
      <ImagePicker v-model="photo" label="Фото" :max-side="800" class="mx-auto size-44 rounded-full" />
      <div class="space-y-4">
         <AppField v-model="name" label="Имя" required maxlength="200" />
         <AppTextArea v-model="bio" label="Об авторе" maxlength="5000" />
         <AppRefusal :text="error || removeError" />
         <div class="flex flex-wrap items-center gap-3">
            <AppButton :busy="busy" class="max-sm:flex-1">Сохранить</AppButton>
            <AppConfirm
               title="Удалить автора?"
               text="Книги останутся, но без этого имени"
               action="Удалить"
               @confirm="removeAuthor()"
            >
               <AppButton type="button" variant="danger"><IconTrash />Удалить</AppButton>
            </AppConfirm>
         </div>
      </div>
   </form>
</template>
