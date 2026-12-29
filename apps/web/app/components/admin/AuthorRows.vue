<script setup lang="ts">
import type { AuthorRole } from '#shared/books'
import type { Author } from '~/lib/types'
import { IconPlus, IconX } from '@tabler/icons-vue'
import { AUTHOR_ROLES } from '#shared/books'
import NamePicker from '~/components/admin/NamePicker.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppSelect from '~/components/ui/AppSelect.vue'
import { authorRoleNames } from '~/lib/people'

defineProps<{ known: Author[] }>()
const rows = defineModel<{ name: string; role: AuthorRole }[]>({ required: true })
const options = AUTHOR_ROLES.map((value) => ({ value, label: authorRoleNames[value] }))
</script>

<template>
   <fieldset class="min-w-0">
      <legend class="mb-1.5 text-sm font-medium text-muted">Люди</legend>
      <div class="space-y-2">
         <div v-for="(row, i) in rows" :key="i" class="flex items-center gap-1.5">
            <!-- Only a row that was just added has no name. -->
            <NamePicker
               v-model="row.name"
               :known="known"
               new-note="Новое имя"
               person
               required
               :autofocus="row.name === ''"
               placeholder="Имя и фамилия"
               aria-label="Имя"
            />
            <AppSelect v-model="row.role" label="Роль" :options="options" />
            <AppIconButton label="Убрать" class="text-muted" @click="rows.splice(i, 1)"><IconX class="size-5" /></AppIconButton>
         </div>
         <AppButton type="button" variant="soft" @click="rows.push({ name: '', role: 'author' })"><IconPlus />Добавить</AppButton>
      </div>
   </fieldset>
</template>
