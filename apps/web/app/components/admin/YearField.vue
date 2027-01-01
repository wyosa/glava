<script setup lang="ts">
import AppField from '~/components/ui/AppField.vue'
import AppSelect from '~/components/ui/AppSelect.vue'
import { t } from '~/lib/i18n'

// One number that is a year or, for a work nobody can date better, a century. Before our era it is negative. An empty field
// means «unknown», and the form keeps null for both.
defineProps<{ label: string }>()
const year = defineModel<number | null>('year', { required: true })
const century = defineModel<number | null>('century', { required: true })

const UNITS = ['year', 'yearBefore', 'century', 'centuryBefore'] as const
type Unit = (typeof UNITS)[number]
const units = computed(() => UNITS.map((value) => ({ value, label: t(`bookForm.dateUnits.${value}`) })))

const isCentury = (one: Unit) => one === 'century' || one === 'centuryBefore'
const isBefore = (one: Unit) => one === 'yearBefore' || one === 'centuryBefore'
const unitOf = (kind: 'year' | 'century', before: boolean): Unit => (before ? `${kind}Before` : kind)

const number = computed(() => year.value ?? century.value)
// While the field is empty, there is no number to tell the unit by.
const chosen = ref<Unit>('year')
const unit = computed({
   get: () => (number.value === null ? chosen.value : unitOf(year.value === null ? 'century' : 'year', number.value < 0)),
   set: (value) => keep(number.value, value),
})
const text = computed({
   get: () => (number.value === null ? '' : String(Math.abs(number.value))),
   set: (typed) => {
      const before = Number(typed) < 0 || isBefore(unit.value)
      keep(typed === '' ? null : Number(typed), unitOf(isCentury(unit.value) ? 'century' : 'year', before))
   },
})

function keep(n: number | null, as: Unit): void {
   const signed = n === null ? null : Math.abs(n) * (isBefore(as) ? -1 : 1)
   chosen.value = as
   year.value = isCentury(as) ? null : signed
   century.value = isCentury(as) ? signed : null
}
</script>

<template>
   <div class="flex items-end gap-1.5">
      <div class="min-w-0 flex-1">
         <AppField v-model="text" :label="label" type="number" inputmode="numeric" min="1" :max="isCentury(unit) ? 30 : 3000" />
      </div>
      <div class="flex h-12 items-center"><AppSelect v-model="unit" :label="t('bookForm.dateUnit')" :options="units" /></div>
   </div>
</template>
