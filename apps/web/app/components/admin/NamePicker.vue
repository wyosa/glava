<script setup lang="ts">
import { IconChevronDown, IconUser, IconX } from '@tabler/icons-vue'
import { plain } from '#shared/books'
import PickerCard from '~/components/admin/PickerCard.vue'
import PickerItem from '~/components/admin/PickerItem.vue'
import AppAvatar from '~/components/ui/AppAvatar.vue'
import AppMore from '~/components/ui/AppMore.vue'
import { useGradually } from '~/composables/useGradually'
import { count } from '~/lib/format'
import { t } from '~/lib/i18n'
import { matching } from '~/lib/matching'

// One name of a book: picked from the known ones, or a new one typed into the same field.
defineOptions({ inheritAttrs: false })
const { known, person, autofocus } = defineProps<{
   known: { id: string; name: string; books: number; photo?: string | null }[]
   // What a name nobody has yet is called in the list.
   newNote: string
   person?: boolean
   required?: boolean
   // The list is open at once.
   autofocus?: boolean
}>()
const name = defineModel<string>({ required: true })

const startsOpen = autofocus
const open = ref(startsOpen)
// The list opens whole, as a select does, and narrows only after something is typed.
const isTyped = ref(false)
// Typing opens a closed list too, so the mark is taken off when the list closes, not when it opens.
watch(open, (isOpen) => {
   if (!isOpen) {
      isTyped.value = false
   }
})

const picked = computed(() => known.find((row) => plain(row.name) === plain(name.value)))
// The whole list opens at the picked one, so that one has to be in it.
const { shown, rest, showMore } = useGradually(() => (isTyped.value ? matching(known, name.value) : known), {
   least: () => (isTyped.value || picked.value === undefined ? 0 : known.indexOf(picked.value) + 1),
})
// The list takes for picked only the very same text, and the book may have the name in another case.
const valueOf = (listed: string) => (!isTyped.value && plain(listed) === plain(name.value) ? name.value : listed)
const newName = computed(() => (picked.value === undefined ? name.value.trim() : ''))

// A pointer that leaves the list takes the highlight with it, and Enter would then save the whole book.
function enter(event: KeyboardEvent): void {
   if (!open.value || event.defaultPrevented) {
      return
   }
   event.preventDefault()
   const [first] = shown.value
   if (isTyped.value && first !== undefined) {
      name.value = first.name
   }
   open.value = false
}
</script>

<template>
   <AutocompleteRoot v-model="name" v-model:open="open" ignore-filter open-on-click class="min-w-0 flex-1">
      <PickerCard :open="open">
         <div class="flex h-11 items-center pr-1.5" :class="person ? 'gap-3 pl-3' : 'pl-4'">
            <template v-if="person">
               <AppAvatar v-if="name" :name="name" :image="picked?.photo ?? null" class="size-8 text-sm" />
               <span v-else class="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-muted">
                  <IconUser class="size-5" />
               </span>
            </template>
            <AutocompleteInput
               v-bind="$attrs"
               :required="required"
               maxlength="200"
               :auto-focus="startsOpen"
               class="h-full min-w-0 flex-1 bg-transparent text-ellipsis outline-none"
               @input="isTyped = true"
               @keydown.enter="enter"
            />
            <AutocompleteCancel
               v-if="name && !required"
               class="grid size-9 shrink-0 place-items-center text-muted"
               :aria-label="t('common.clear')"
            >
               <IconX class="size-5" />
            </AutocompleteCancel>
            <AutocompleteTrigger
               class="grid size-9 shrink-0 place-items-center text-muted"
               :class="person && 'max-sm:hidden'"
               :aria-label="person ? t('bookForm.showEverybody') : t('common.showAll')"
            >
               <IconChevronDown class="size-5 transition-transform" :class="open && 'rotate-180'" />
            </AutocompleteTrigger>
         </div>
         <template #list>
            <PickerItem
               v-for="row in shown"
               :key="row.id"
               :value="valueOf(row.name)"
               :name="row.name"
               :note="count(row.books, 'count.books')"
               :person="person"
               :photo="row.photo"
            />
            <AppMore v-bind="rest" @more="showMore()" />
            <!-- The name is in the field already, so this row is the picked one. While it is typed the value differs from it, or Enter
                 would take this row before the found ones. -->
            <PickerItem
               v-if="newName"
               :value="isTyped ? `+${newName}` : name"
               :name="newName"
               :note="newNote"
               :person="person"
               is-new
               @select.prevent="open = false"
            />
         </template>
      </PickerCard>
   </AutocompleteRoot>
</template>
