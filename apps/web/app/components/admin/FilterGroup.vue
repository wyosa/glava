<script setup lang="ts">
import FilterRow from '~/components/admin/FilterRow.vue'
import { t } from '~/lib/i18n'

const { title, options } = defineProps<{ title: string; options: { id: string; name: string; books: number | undefined }[] }>()
// One option at a time; the picked one pressed again lets go.
const picked = defineModel<string | undefined>({ required: true })

const SHOWN = 7
const isWhole = ref(false)
// The picked one stays in sight, and nothing is hidden for the sake of a single row.
const shown = computed(() =>
   isWhole.value || options.length <= SHOWN + 1 ? options : options.filter(({ id }, i) => i < SHOWN || id === picked.value),
)
</script>

<template>
   <section v-if="options.length > 0">
      <h2 class="mb-1 px-3 font-bold">{{ title }}</h2>
      <ul>
         <li v-for="option in shown" :key="option.id">
            <FilterRow
               :name="option.name"
               :books="option.books"
               :picked="option.id === picked"
               @click="picked = option.id === picked ? undefined : option.id"
            />
         </li>
      </ul>
      <button
         v-if="shown.length < options.length"
         type="button"
         class="h-11 rounded-xl px-3 text-[15px] font-medium text-primary hover:text-primary-strong md:h-9"
         @click="isWhole = true"
      >
         {{ t('common.showAllCount', { n: options.length }) }}
      </button>
   </section>
</template>
