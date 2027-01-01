<script setup lang="ts">
import type { TextPlace } from '#shared/links'
import type { BookHelper } from '~/composables/useBookHelper'
import type { RecapPoint } from '~/lib/bookRecap'
import type { ReadSection } from '~/lib/bookSearch'
import { IconBolt, IconListDetails } from '@tabler/icons-vue'
import { RECAP_LENGTHS } from '#shared/answers'
import HelperAnswer from '~/components/helper/HelperAnswer.vue'
import QuestionField from '~/components/helper/QuestionField.vue'
import { recapPoint } from '~/lib/bookRecap'
import { t } from '~/lib/i18n'

// The window of the helper: ask anything, or be reminded of what came before this chapter.
const { helper, read, seen } = defineProps<{
   helper: BookHelper
   read: () => Promise<ReadSection[]>
   seen?: TextPlace
}>()

const icons = { short: IconBolt, long: IconListDetails }

// Where the chapter begins is known only from the text, which takes a moment to read. Until then the cards wait.
const sections = shallowRef<ReadSection[]>()
onMounted(async () => {
   sections.value = await read().catch(() => [])
})
const point = computed<RecapPoint | undefined>(() => (sections.value && seen ? recapPoint(sections.value, seen) : undefined))
const isStart = computed(() => sections.value !== undefined && point.value === undefined)
const until = computed(() => {
   if (isStart.value) {
      return t('helper.nothingYet')
   }
   const chapter = point.value?.chapter ?? ''
   return chapter === '' ? t('helper.untilHere') : t('helper.untilThis', { chapter })
})

// The newest stands first, right under the field: nobody has to follow it down while it is written.
const newestFirst = computed(() => helper.exchanges.toReversed())

function ask(question: string): void {
   helper.ask(question, { turns: helper.exchanges })
}
</script>

<template>
   <div>
      <div class="sticky top-0 z-10 bg-panel pb-3">
         <QuestionField :label="t('helper.askAnything')" @ask="ask" />
      </div>

      <section class="pb-1">
         <h3 class="text-sm font-semibold">{{ t('helper.remind') }}</h3>
         <p class="mb-2.5 text-sm text-muted">
            {{ until }}
         </p>
         <div class="grid grid-cols-2 gap-2">
            <button
               v-for="length in RECAP_LENGTHS"
               :key="length"
               type="button"
               :disabled="point === undefined"
               class="flex flex-col items-start rounded-2xl bg-surface p-3 text-left transition hover:bg-current/10 disabled:opacity-45"
               @click="point && helper.retell(length, point)"
            >
               <component :is="icons[length]" class="mb-1.5 size-5 text-primary" />
               <span class="text-sm font-semibold">{{ t(`helper.lengths.${length}`) }}</span>
               <span class="text-xs text-muted">{{ t(`helper.lengthHints.${length}`) }}</span>
            </button>
         </div>
      </section>

      <HelperAnswer
         v-for="exchange in newestFirst"
         :key="exchange.id"
         :exchange="exchange"
         class="mt-4 border-t border-current/10 pt-4"
         @repeat="helper.repeat(exchange.id, $event)"
         @stop="helper.stop(exchange.id)"
      />
      <p class="mt-4 text-xs text-muted">{{ t('helper.note') }}</p>
   </div>
</template>
