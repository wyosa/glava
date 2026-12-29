<script setup lang="ts">
import type { TocItem } from 'foliate-js/view.js'
import { t } from '~/lib/i18n'

const { items, current } = defineProps<{ items: TocItem[]; current?: string }>()
defineEmits<{ open: [string] }>()

const flatten = (list: TocItem[], depth = 0): { label: string; href: string | null; depth: number }[] =>
   list.flatMap(({ label, href, subitems }) => [{ label, href, depth }, ...flatten(subitems ?? [], depth + 1)])
const rows = computed(() => flatten(items))

// The list opens at the chapter the person reads. The height of the window is known only a moment after it appears.
const list = useTemplateRef<HTMLElement>('list')
onMounted(() => {
   requestAnimationFrame(() => list.value?.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }))
})
</script>

<template>
   <ol v-if="rows.length > 0" ref="list" class="-mx-3">
      <li v-for="(row, index) in rows" :key="index">
         <p v-if="row.href === null" class="px-3 py-2 opacity-60" :style="{ paddingInlineStart: `${0.75 + row.depth}rem` }">
            {{ row.label }}
         </p>
         <button
            v-else
            type="button"
            class="min-h-11 w-full rounded-xl px-3 py-2 text-left hover:bg-current/6"
            :class="row.href === current && 'bg-current/6 font-semibold'"
            :style="{ paddingInlineStart: `${0.75 + row.depth}rem` }"
            :aria-current="row.href === current || undefined"
            @click="$emit('open', row.href)"
         >
            {{ row.label }}
         </button>
      </li>
   </ol>
   <p v-else class="opacity-60">{{ t('reader.noContents') }}</p>
</template>
