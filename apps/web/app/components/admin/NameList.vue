<script setup lang="ts">
import { IconChevronDown, IconX } from '@tabler/icons-vue'
import { plain } from '#shared/books'
import PickerCard from '~/components/admin/PickerCard.vue'
import PickerItem from '~/components/admin/PickerItem.vue'
import AppMore from '~/components/ui/AppMore.vue'
import { useGradually } from '~/composables/useGradually'
import { count } from '~/lib/format'
import { t } from '~/lib/i18n'
import { matching } from '~/lib/matching'

// Several names of a book: picked from the known ones, or new ones typed into the same field.
const { known } = defineProps<{
   label: string
   known: { id: string; name: string; books: number }[]
   // What a name nobody has yet is called in the list.
   newNote: string
}>()
const names = defineModel<string[]>({ required: true })
const open = ref(false)
const typed = ref('')
const id = useId()

const isSame = (one: string, other: string) => plain(one) === plain(other)
// A new name is nowhere but in the field until the book is saved, and the list shows it too.
const rows = computed(() => [
   ...known,
   ...names.value
      .filter((name) => !known.some((row) => isSame(row.name, name)))
      .map((name) => ({ id: name, name, books: undefined })),
])
const { shown, rest, showMore } = useGradually(() => matching(rows.value, typed.value))
// The list takes for picked only the very same text, and the book may have the name in another case.
const valueOf = (listed: string) => names.value.find((name) => isSame(name, listed)) ?? listed
const newName = computed(() => {
   const name = typed.value.trim()
   return rows.value.some((row) => isSame(row.name, name)) ? '' : name
})
watch(names, () => {
   typed.value = ''
})

// The name in the field is meant too, though nobody has pressed Enter: the field forgets it a moment after the list closes.
watch(open, (isOpen) => {
   const name = known.find((row) => isSame(row.name, typed.value))?.name ?? typed.value.trim()
   if (!isOpen) {
      add(name)
   }
})

function add(name: string): void {
   if (name !== '' && !names.value.some((other) => isSame(other, name))) {
      names.value = [...names.value, name]
   }
}

// A pointer that leaves the list takes the highlight with it, and Enter would then save the whole book.
function enter(event: KeyboardEvent): void {
   if (!open.value || event.defaultPrevented) {
      return
   }
   event.preventDefault()
   if (typed.value.trim() !== '') {
      add(shown.value[0]?.name ?? newName.value)
   }
}

function removeLast(): void {
   if (typed.value === '') {
      names.value = names.value.slice(0, -1)
   }
}
</script>

<template>
   <div>
      <label :for="id" class="mb-1.5 block text-sm font-medium text-muted">{{ label }}</label>
      <ComboboxRoot v-model="names" v-model:open="open" multiple ignore-filter open-on-click>
         <PickerCard :open="open">
            <div class="flex min-h-11 items-center p-1.5">
               <div class="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                  <span
                     v-for="name in names"
                     :key="name"
                     class="flex h-8 max-w-full items-center gap-1 rounded-lg bg-soft pr-1 pl-2.5 text-sm font-medium"
                  >
                     <span class="truncate">{{ name }}</span>
                     <button
                        type="button"
                        class="grid size-6 shrink-0 place-items-center"
                        :aria-label="t('common.removeNamed', { name })"
                        @click="names = names.filter((other) => other !== name)"
                     >
                        <IconX class="size-4" />
                     </button>
                  </span>
                  <ComboboxInput
                     :id="id"
                     v-model="typed"
                     maxlength="200"
                     :placeholder="names.length === 0 ? t('bookForm.findOrAdd') : ''"
                     class="h-8 min-w-24 flex-1 bg-transparent px-2.5 outline-none"
                     @keydown.enter="enter"
                     @keydown.esc="typed = ''"
                     @keydown.backspace="removeLast"
                  />
               </div>
               <ComboboxTrigger
                  class="grid h-8 w-9 shrink-0 place-items-center self-end text-muted"
                  :aria-label="t('common.showAll')"
               >
                  <IconChevronDown class="size-5 transition-transform" :class="open && 'rotate-180'" />
               </ComboboxTrigger>
            </div>
            <template #list>
               <PickerItem
                  v-for="row in shown"
                  :key="row.id"
                  :value="valueOf(row.name)"
                  :name="row.name"
                  :note="row.books === undefined ? newNote : count(row.books, 'count.books')"
                  :is-new="row.books === undefined"
               />
               <AppMore v-bind="rest" @more="showMore()" />
               <PickerItem v-if="newName" :key="newName" :value="newName" :name="newName" :note="newNote" is-new />
            </template>
         </PickerCard>
      </ComboboxRoot>
   </div>
</template>
