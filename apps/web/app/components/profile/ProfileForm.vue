<script setup lang="ts">
import type { Person, PictureChange } from '~/lib/types'
import { HANDLE_MAX, handleProblem, toHandle } from '#shared/handles'
import PictureInput from '~/components/profile/PictureInput.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppField from '~/components/ui/AppField.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useProfile } from '~/composables/useProfile'

const { person } = defineProps<{ person: Person }>()
const { save } = useProfile()

const name = ref(person.name)
const image = ref<PictureChange | null>()
const banner = ref<PictureChange | null>()
const handle = ref(person.handle ?? '')
const isSaved = ref(false)

const site = `${window.location.host}/`
const newHandle = computed(() => toHandle(handle.value))
const problem = computed(() => (newHandle.value === '' ? '' : handleProblem(newHandle.value)))
const handleHint = computed(() => {
   if (problem.value !== '') {
      return problem.value
   }
   if (person.handle !== null && person.handle !== newHandle.value) {
      return `Прежняя ссылка ${site}${person.handle} перестанет открываться`
   }
   return 'Короткий адрес публичной страницы. Латинские буквы, цифры и дефис'
})

const { busy, error, run } = useAction(async () => {
   handle.value = newHandle.value
   await save({
      name: name.value,
      image: image.value,
      banner: banner.value,
      handle: newHandle.value || null,
   })
   isSaved.value = true
})
watch([name, image, banner, handle], () => {
   isSaved.value = false
})
</script>

<template>
   <form class="space-y-4" @submit.prevent="run()">
      <PictureInput
         v-model="banner"
         field="banner"
         label="Баннер"
         :saved="person.banner"
         class="aspect-3/1 w-full rounded-2xl md:aspect-5/1"
      />
      <div class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-4 sm:grid-rows-[auto_1fr]">
         <div class="sm:row-span-2">
            <PictureInput v-model="image" field="image" label="Аватар" :saved="person.image" class="size-32 rounded-full" />
         </div>
         <AppField v-model="name" label="Имя" required maxlength="60" autocomplete="nickname" />
         <div class="max-sm:col-span-2">
            <AppField
               v-model="handle"
               label="Ссылка на профиль"
               :prefix="site"
               :hint="handleHint"
               :maxlength="HANDLE_MAX"
               autocomplete="off"
               autocapitalize="none"
               spellcheck="false"
            />
         </div>
      </div>
      <AppRefusal :text="error" />
      <AppButton :busy="busy" :disabled="problem !== ''" class="w-full sm:w-auto">{{
         isSaved ? 'Сохранено' : 'Сохранить'
      }}</AppButton>
   </form>
</template>
