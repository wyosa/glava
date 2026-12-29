<script setup lang="ts">
import type { NamedKind } from '~/composables/useCatalogAdmin'
import { IconPlus, IconTrash } from '@tabler/icons-vue'
import NameInput from '~/components/admin/NameInput.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppConfirm from '~/components/ui/AppConfirm.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppMore from '~/components/ui/AppMore.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useNamedEditing } from '~/composables/useCatalogAdmin'
import { useGradually } from '~/composables/useGradually'
import { count } from '~/lib/format'
import { t } from '~/lib/i18n'
import { matching } from '~/lib/matching'

// Genres and series are one list with different words: a name, how many books it holds, and nothing else.
const { kind, rows, search } = defineProps<{
   kind: NamedKind
   title: string
   // What a new one is called in its field.
   newLabel: string
   rows: { id: string; name: string; books: number }[] | undefined
   loadError: unknown
   search: string
}>()
const emit = defineEmits<{ retry: []; created: [] }>()
const { shown, rest, showMore } = useGradually(() => matching(rows ?? [], search))
const { create, rename, remove } = useNamedEditing(kind)
const newName = ref('')
const field = useTemplateRef<HTMLInputElement>('field')
const {
   busy,
   error: createError,
   run: add,
} = useAction(async () => {
   await create(newName.value)
   newName.value = ''
   emit('created')
   // The button is off again and has lost the focus, and the next name is often typed right away.
   field.value?.focus()
})
const { error, run: change } = useAction(async (id: string, name: string) => rename({ id, name }))
const { error: removeError, run: drop } = useAction(async (id: string) => remove(id))
</script>

<template>
   <section>
      <h2 class="text-xl font-bold">{{ title }}</h2>
      <AppRefusal :text="createError || error || removeError" class="mt-4" />
      <AppLoading v-if="!rows" :error="loadError" class="py-10" @retry="emit('retry')" />
      <ul v-else class="mt-4 divide-y divide-line rounded-2xl border border-line">
         <li>
            <form class="flex items-center gap-2 p-1.5 pl-2" @submit.prevent="add()">
               <input
                  ref="field"
                  v-model="newName"
                  maxlength="200"
                  autocomplete="off"
                  enterkeyhint="done"
                  :placeholder="newLabel"
                  :aria-label="newLabel"
                  class="h-10 min-w-0 flex-1 rounded-lg px-2 font-medium outline-none hover:bg-surface focus:bg-surface"
               />
               <AppButton variant="soft" :busy="busy" :disabled="newName.trim() === ''">
                  <IconPlus v-if="!busy" />{{ t('common.add') }}
               </AppButton>
            </form>
         </li>
         <li v-for="row in shown" :key="row.id" class="flex items-center gap-2 py-1.5 pr-2 pl-2">
            <NameInput
               :name="row.name"
               :label="t('admin.nameOf', { name: row.name })"
               class="min-w-0 flex-1"
               @rename="change(row.id, $event)"
            />
            <span class="shrink-0 text-sm text-muted">{{ count(row.books, 'count.books') }}</span>
            <AppConfirm
               :title="t('admin.deleteNamed', { name: row.name })"
               :text="t('admin.booksStay')"
               :action="t('common.delete')"
               @confirm="drop(row.id)"
            >
               <AppIconButton :label="t('common.deleteNamed', { name: row.name })" class="text-muted"
                  ><IconTrash class="size-5"
               /></AppIconButton>
            </AppConfirm>
         </li>
      </ul>
      <p v-if="rows && shown.length === 0" class="mt-3 text-muted">
         {{ rows.length > 0 ? t('common.nothingFound') : t('admin.noNames') }}
      </p>
      <AppMore v-bind="rest" @more="showMore()" />
   </section>
</template>
