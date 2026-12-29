<script setup lang="ts">
import AppButton from '~/components/ui/AppButton.vue'
import AppField from '~/components/ui/AppField.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import AppSheet from '~/components/ui/AppSheet.vue'
import { useAction } from '~/composables/useAction'
import { useBookEditing } from '~/composables/useCatalogAdmin'
import { emptyBook } from '~/lib/bookForm'

// A book starts with a title: its files need something to belong to. The rest is filled in on its page.
const open = defineModel<boolean>('open', { required: true })
const { create } = useBookEditing()
const title = ref('')

const { busy, error, run } = useAction(async () => {
   const { id } = await create({ ...emptyBook(), title: title.value })
   await navigateTo({ name: 'admin-books-id', params: { id } })
})
</script>

<template>
   <AppSheet v-model:open="open" title="Новая книга">
      <form class="space-y-4 pb-1" @submit.prevent="run()">
         <AppField v-model="title" label="Название" required maxlength="200" autofocus />
         <AppRefusal :text="error" />
         <AppButton size="lg" :busy="busy" class="w-full">Создать</AppButton>
      </form>
   </AppSheet>
</template>
