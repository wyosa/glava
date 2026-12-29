<script setup lang="ts">
import type { Found, ReadSection } from '~/lib/bookSearch'
import { refDebounced } from '@vueuse/core'
import AppSearch from '~/components/ui/AppSearch.vue'
import { findIn, MOST_FOUND } from '~/lib/bookSearch'
import { count } from '~/lib/format'
import { t } from '~/lib/i18n'

// The words stay after the window is closed: the person comes back for the next place.
const { read } = defineProps<{ read: () => Promise<ReadSection[]> }>()
defineEmits<{ open: [Found] }>()
const query = defineModel<string>({ required: true })

const sections = shallowRef<ReadSection[]>()
const isBroken = ref(false)
onMounted(async () => {
   try {
      sections.value = await read()
   } catch (error) {
      console.error(error)
      isBroken.value = true
   }
})

const settled = refDebounced(query, 200)
const found = computed(() => findIn(sections.value ?? [], settled.value))
const isShort = computed(() => settled.value.trim().length < 2)
const summary = computed(() => {
   if (isBroken.value) {
      return t('reader.searchFailed')
   }
   if (isShort.value) {
      return t('reader.searchHint')
   }
   if (sections.value === undefined) {
      return t('reader.searching')
   }
   if (found.value.length === 0) {
      return t('common.nothingFound')
   }
   return found.value.length === MOST_FOUND ? t('reader.tooMany', { n: MOST_FOUND }) : count(found.value.length, 'count.places')
})
// The name of a chapter stands once, over its first place.
const isFirst = (i: number) => found.value[i]?.chapter !== '' && found.value[i]?.chapter !== found.value[i - 1]?.chapter
</script>

<template>
   <div>
      <div class="sticky top-0 z-10 bg-panel pb-2">
         <!-- The window is a panel itself, so the field stays apart from it in the focus too. -->
         <AppSearch v-model="query" :label="t('reader.search')" autofocus class="focus-within:bg-surface" />
         <p class="mt-2 text-sm opacity-60" role="status">{{ summary }}</p>
      </div>
      <ol v-if="!isShort" class="-mx-3">
         <li v-for="(place, i) in found" :key="`${place.section}:${place.from}`">
            <h3 v-if="isFirst(i)" class="px-3 pt-3 pb-1 text-sm font-semibold opacity-60">{{ place.chapter }}</h3>
            <button
               type="button"
               class="min-h-11 w-full rounded-xl px-3 py-2 text-left text-sm leading-snug hover:bg-current/6"
               @click="$emit('open', place)"
            >
               {{ place.before }}<mark class="rounded-sm bg-primary/20 px-0.5 font-semibold text-inherit">{{ place.match }}</mark
               >{{ place.after }}
            </button>
         </li>
      </ol>
   </div>
</template>
