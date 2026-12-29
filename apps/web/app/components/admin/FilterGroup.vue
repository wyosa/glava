<script setup lang="ts">
import FilterRow from '~/components/admin/FilterRow.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppMore from '~/components/ui/AppMore.vue'
import { useGradually } from '~/composables/useGradually'
import { numberText } from '~/lib/format'
import { t } from '~/lib/i18n'

// Until the options come there are none.
const { options } = defineProps<{
   title: string
   options: { id: string; name: string; books: number | undefined }[] | undefined
   error?: unknown
}>()
defineEmits<{ retry: [] }>()
// One option at a time; the picked one pressed again lets go.
const picked = defineModel<string | undefined>({ required: true })

const SHOWN = 7
const isWhole = ref(false)
const all = computed(() => options ?? [])
const isShort = computed(() => !isWhole.value && all.value.length > SHOWN + 1)
// The picked one stays in sight, and nothing is hidden for the sake of a single row.
const { shown, rest, showMore } = useGradually(() =>
   isShort.value ? all.value.filter(({ id }, i) => i < SHOWN || id === picked.value) : all.value,
)
</script>

<template>
   <section v-if="options?.length !== 0">
      <h2 class="mb-1 px-3 font-bold">{{ title }}</h2>
      <AppLoading v-if="!options" :error="error" class="py-6" @retry="$emit('retry')" />
      <ul v-else>
         <li v-for="option in shown" :key="option.id">
            <FilterRow
               :name="option.name"
               :books="option.books"
               :picked="option.id === picked"
               @click="picked = option.id === picked ? undefined : option.id"
            />
         </li>
      </ul>
      <AppMore v-bind="rest" @more="showMore()" />
      <button
         v-if="isShort"
         type="button"
         class="h-11 rounded-xl px-3 text-[15px] font-medium text-primary hover:text-primary-strong md:h-9"
         @click="isWhole = true"
      >
         {{ t('common.showAllCount', { n: numberText(all.length) }) }}
      </button>
   </section>
</template>
