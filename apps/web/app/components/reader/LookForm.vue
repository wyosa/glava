<script setup lang="ts">
import type { ReaderLook } from '~/lib/readerLook'
import {
   IconArrowAutofitWidth,
   IconBoxMargin,
   IconLineHeight,
   IconMinus,
   IconPlus,
   IconRestore,
   IconSun,
} from '@tabler/icons-vue'
import { useStyleTag, useWindowSize } from '@vueuse/core'
import AppSelect from '~/components/ui/AppSelect.vue'
import AppSlider from '~/components/ui/AppSlider.vue'
import AppSwitch from '~/components/ui/AppSwitch.vue'
import { allFaces, fonts } from '~/lib/epubStyle'
import { decimal } from '~/lib/format'
import { t } from '~/lib/i18n'
import { defaultLook, FONTS, isDefault, isPhone, narrowestShare, shareOf, themeColors, THEMES } from '~/lib/readerLook'

const STEP = 10
const SMALLEST = 70
const LARGEST = 200

const look = defineModel<ReaderLook>({ required: true })

const { width, height } = useWindowSize()
const size = computed(() => ({ width: width.value, height: height.value }))

// Every font is named in its own letters. The browser fetches only the files it draws with.
useStyleTag(allFaces())

const fontOptions = FONTS.map((value) => ({ value, label: fonts[value].name }))
const FLOWS = ['paginated', 'scrolled'] as const
const choice = 'h-11 flex-1 rounded-xl border-2 text-sm font-medium transition'
const row = 'grid grid-cols-[1.5rem_1fr_2.5rem] items-center gap-3 text-sm tabular-nums'
const stepButton = 'grid h-11 w-12 touch-manipulation place-items-center disabled:opacity-40'

function change(part: Partial<ReaderLook>): void {
   look.value = { ...look.value, ...part }
}
const resize = (step: number) => change({ size: Math.min(LARGEST, Math.max(SMALLEST, look.value.size + step)) })
const setShare = (share: number) => change({ width: { ...look.value.width, [look.value.flow]: share } })
</script>

<template>
   <div class="space-y-3.5">
      <div :class="row">
         <IconSun />
         <AppSlider
            :value="look.brightness"
            :min="30"
            :max="100"
            :step="5"
            :label="t('look.brightness')"
            :text="`${look.brightness}%`"
            @move="change({ brightness: $event })"
         />
         <span class="text-right">{{ look.brightness }}%</span>
      </div>

      <div class="flex gap-2">
         <button
            v-for="theme in THEMES"
            :key="theme"
            type="button"
            :class="[choice, look.theme === theme ? 'border-primary' : 'border-current/15']"
            :style="{ background: themeColors[theme].page, color: themeColors[theme].ink }"
            :aria-pressed="look.theme === theme"
            @click="change({ theme, hasOwnTheme: true })"
         >
            {{ t(`look.themes.${theme}`) }}
         </button>
      </div>

      <div class="flex items-center justify-between gap-3">
         <div class="text-lg" :style="{ fontFamily: fonts[look.font].family }">
            <AppSelect
               :model-value="look.font"
               :label="t('look.font')"
               align="start"
               :options="fontOptions"
               @update:model-value="change({ font: $event })"
            >
               <template #default="{ option }">
                  <span class="text-base" :style="{ fontFamily: fonts[option.value].family }">{{ option.label }}</span>
               </template>
            </AppSelect>
         </div>
         <div class="flex items-center rounded-xl bg-surface">
            <button
               type="button"
               :class="stepButton"
               :aria-label="t('look.smaller')"
               :disabled="look.size <= SMALLEST"
               @click="resize(-STEP)"
            >
               <IconMinus class="size-5" />
            </button>
            <span class="w-12 text-center text-sm tabular-nums">{{ look.size }}%</span>
            <button
               type="button"
               :class="stepButton"
               :aria-label="t('look.larger')"
               :disabled="look.size >= LARGEST"
               @click="resize(STEP)"
            >
               <IconPlus class="size-5" />
            </button>
         </div>
      </div>

      <div class="space-y-1 rounded-2xl bg-surface px-4 py-3">
         <p class="text-xs text-muted">{{ t('look.lineHeight') }}</p>
         <div :class="row">
            <IconLineHeight />
            <AppSlider
               :value="look.lineHeight"
               :min="1.1"
               :max="2.2"
               :step="0.1"
               :label="t('look.lineHeight')"
               :text="decimal(look.lineHeight)"
               @move="change({ lineHeight: $event })"
            />
            <span class="text-right">{{ decimal(look.lineHeight) }}</span>
         </div>
         <template v-if="isPhone(size)">
            <p class="pt-1 text-xs text-muted">{{ t('look.margins') }}</p>
            <div :class="row">
               <IconBoxMargin />
               <AppSlider
                  :value="look.margin"
                  :max="80"
                  :step="4"
                  :label="t('look.margins')"
                  @move="change({ margin: $event })"
               />
               <span class="text-right">{{ look.margin }}</span>
            </div>
         </template>
         <template v-else>
            <p class="pt-1 text-xs text-muted">{{ t('look.width') }}</p>
            <div :class="row">
               <IconArrowAutofitWidth />
               <AppSlider
                  :value="shareOf(look, size)"
                  :min="narrowestShare(size.width)"
                  :max="100"
                  :step="1"
                  :label="t('look.width')"
                  :text="`${shareOf(look, size)}%`"
                  @move="setShare"
               />
               <span class="text-right">{{ shareOf(look, size) }}%</span>
            </div>
         </template>
      </div>

      <div class="flex gap-2">
         <button
            v-for="flow in FLOWS"
            :key="flow"
            type="button"
            :class="[choice, look.flow === flow ? 'border-primary' : 'border-current/15']"
            :aria-pressed="look.flow === flow"
            @click="change({ flow })"
         >
            {{ t(`look.flows.${flow}`) }}
         </button>
      </div>

      <div>
         <AppSwitch
            :model-value="look.isJustified"
            :label="t('look.justify')"
            @update:model-value="change({ isJustified: $event })"
         />
         <AppSwitch
            :model-value="look.isHyphenated"
            :label="t('look.hyphenate')"
            @update:model-value="change({ isHyphenated: $event })"
         />
      </div>

      <button
         type="button"
         class="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-surface text-sm font-medium transition disabled:opacity-40"
         :disabled="isDefault(look)"
         @click="look = { ...defaultLook }"
      >
         <IconRestore class="size-5" />{{ t('look.reset') }}
      </button>
   </div>
</template>
