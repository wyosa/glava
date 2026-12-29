<script setup lang="ts">
import type { NamedKind } from '~/composables/useCatalogAdmin'
import { IconTrash } from '@tabler/icons-vue'
import NameInput from '~/components/admin/NameInput.vue'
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
   rows: { id: string; name: string; books: number }[] | undefined
   loadError: unknown
   search: string
}>()
defineEmits<{ retry: [] }>()
const { shown, rest, showMore } = useGradually(() => matching(rows ?? [], search))
const { rename, remove } = useNamedEditing(kind)
const { error, run: change } = useAction(async (id: string, name: string) => rename({ id, name }))
const { error: removeError, run: drop } = useAction(async (id: string) => remove(id))
</script>

<template>
   <section>
      <h2 class="text-xl font-bold">{{ title }}</h2>
      <AppRefusal :text="error || removeError" class="mt-4" />
      <AppLoading v-if="!rows" :error="loadError" class="py-10" @retry="$emit('retry')" />
      <ul v-else-if="shown.length > 0" class="mt-4 divide-y divide-line rounded-2xl border border-line">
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
      <p v-else-if="rows.length > 0" class="mt-3 text-muted">{{ t('common.nothingFound') }}</p>
      <p v-else class="mt-3 text-muted">{{ t('admin.noNames') }}</p>
      <AppMore v-bind="rest" @more="showMore()" />
   </section>
</template>
