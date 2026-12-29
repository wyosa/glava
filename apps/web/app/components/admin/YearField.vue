<script setup lang="ts">
import AppField from '~/components/ui/AppField.vue'
import AppSelect from '~/components/ui/AppSelect.vue'
import { t } from '~/lib/i18n'

// A year before our era is negative. An empty field means «unknown», and the form keeps null for it.
defineProps<{ label: string }>()
const year = defineModel<number | null>({ required: true })

const ERAS = ['after', 'before'] as const
type Era = (typeof ERAS)[number]
const eras = computed(() => ERAS.map((value) => ({ value, label: t(`bookForm.eras.${value}`) })))

const withEra = (n: number, era: Era) => (era === 'before' ? -Math.abs(n) : Math.abs(n))
// While the field is empty, there is no year to tell the era by.
const chosen = ref<Era>('after')
const era = computed({
   get: () => {
      if (year.value === null) {
         return chosen.value
      }
      return year.value < 0 ? 'before' : 'after'
   },
   set: (value) => {
      chosen.value = value
      year.value = year.value === null ? null : withEra(year.value, value)
   },
})
const text = computed({
   get: () => (year.value === null ? '' : String(Math.abs(year.value))),
   set: (typed) => {
      chosen.value = Number(typed) < 0 ? 'before' : era.value
      year.value = typed === '' ? null : withEra(Number(typed), chosen.value)
   },
})
</script>

<template>
   <div class="flex items-end gap-1.5">
      <div class="min-w-0 flex-1">
         <AppField v-model="text" :label="label" type="number" inputmode="numeric" min="1" max="3000" />
      </div>
      <div class="flex h-12 items-center"><AppSelect v-model="era" :label="t('bookForm.era')" :options="eras" /></div>
   </div>
</template>
