<script setup lang="ts">
import type { AuthorRole } from '#shared/books'
import type { Author } from '~/lib/types'
import { IconPlus, IconX } from '@tabler/icons-vue'
import { AUTHOR_ROLES } from '#shared/books'
import NamePicker from '~/components/admin/NamePicker.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppSelect from '~/components/ui/AppSelect.vue'
import { t } from '~/lib/i18n'

defineProps<{ known: Author[] }>()
const rows = defineModel<{ name: string; role: AuthorRole }[]>({ required: true })
const options = computed(() => AUTHOR_ROLES.map((value) => ({ value, label: t(`authorRoles.${value}`) })))
</script>

<template>
   <fieldset class="min-w-0">
      <legend class="mb-1.5 text-sm font-medium text-muted">{{ t('words.people') }}</legend>
      <div class="space-y-2">
         <div v-for="(row, i) in rows" :key="i" class="flex items-center gap-1.5">
            <!-- Only a row that was just added has no name. -->
            <NamePicker
               v-model="row.name"
               :known="known"
               :new-note="t('bookForm.newName')"
               person
               required
               :autofocus="row.name === ''"
               :placeholder="t('bookForm.fullName')"
               :aria-label="t('words.name')"
            />
            <AppSelect v-model="row.role" :label="t('words.role')" :options="options" />
            <AppIconButton :label="t('common.removeNamed', { name: row.name })" class="text-muted" @click="rows.splice(i, 1)"
               ><IconX class="size-5"
            /></AppIconButton>
         </div>
         <AppButton type="button" variant="soft" @click="rows.push({ name: '', role: 'author' })"
            ><IconPlus />{{ t('common.add') }}</AppButton
         >
      </div>
   </fieldset>
</template>
