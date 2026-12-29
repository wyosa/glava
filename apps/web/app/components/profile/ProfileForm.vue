<script setup lang="ts">
import type { Person, PictureChange } from '~/lib/types'
import { HANDLE_MAX, handleProblem, toHandle } from '#shared/handles'
import PictureInput from '~/components/profile/PictureInput.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppField from '~/components/ui/AppField.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useProfile } from '~/composables/useProfile'
import { reasonText } from '~/lib/errors'
import { t } from '~/lib/i18n'

const { person } = defineProps<{ person: Person }>()
const { save } = useProfile()

const name = ref(person.name)
const image = ref<PictureChange | null>()
const banner = ref<PictureChange | null>()
const handle = ref(person.handle ?? '')
const isSaved = ref(false)

const site = `${window.location.host}/`
const newHandle = computed(() => toHandle(handle.value))
const problem = computed(() => (newHandle.value === '' ? undefined : handleProblem(newHandle.value)))
const handleHint = computed(() => {
   if (problem.value !== undefined) {
      return reasonText(problem.value)
   }
   if (person.handle !== null && person.handle !== newHandle.value) {
      return t('profile.oldHandle', { link: site + person.handle })
   }
   return t('profile.handleHint')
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
         :label="t('profile.banner')"
         :saved="person.banner"
         class="aspect-3/1 w-full rounded-2xl md:aspect-5/1"
      />
      <div class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-4 sm:grid-rows-[auto_1fr]">
         <div class="sm:row-span-2">
            <PictureInput
               v-model="image"
               field="image"
               :label="t('profile.avatar')"
               :saved="person.image"
               class="size-32 rounded-full"
            />
         </div>
         <AppField v-model="name" :label="t('words.name')" required maxlength="60" autocomplete="nickname" />
         <div class="max-sm:col-span-2">
            <AppField
               v-model="handle"
               :label="t('profile.handle')"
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
      <AppButton :busy="busy" :disabled="problem !== undefined" class="w-full sm:w-auto">{{
         isSaved ? t('common.saved') : t('common.save')
      }}</AppButton>
   </form>
</template>
