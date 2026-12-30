<script setup lang="ts">
import { useWindowScroll } from '@vueuse/core'
import SearchBox from '~/components/books/SearchBox.vue'
import AppLogo from '~/components/shell/AppLogo.vue'
import CatalogMenu from '~/components/shell/CatalogMenu.vue'
import SectionItem from '~/components/shell/SectionItem.vue'
import ThemeMenu from '~/components/shell/ThemeMenu.vue'
import { useSession } from '~/composables/useSession'
import { sectionsFor } from '~/lib/navigation'

const { user } = useSession()
const { y } = useWindowScroll()
// The logo leads home already.
const sections = computed(() => sectionsFor(user.value).filter(({ paths }) => !paths.includes('/')))
const item =
   'flex flex-col items-center gap-0.5 text-xs font-semibold transition hover:text-primary data-active:text-primary data-[state=open]:text-primary'
</script>

<template>
   <!-- Above the player: the menu and the search open over it. -->
   <header
      class="sticky top-0 z-40 hidden border-b bg-page transition-colors md:block"
      :class="y > 0 ? 'border-line' : 'border-transparent'"
   >
      <div class="mx-auto flex h-18 max-w-page items-center gap-4 px-6 lg:gap-6">
         <!-- Raised by eye: exactly in the middle the logo looks low beside the button. -->
         <NuxtLink :to="{ name: 'index' }" class="mr-2 -translate-y-px lg:mr-4"><AppLogo /></NuxtLink>
         <CatalogMenu />
         <SearchBox class="flex-1" />
         <nav class="flex gap-5">
            <template v-for="section in sections" :key="section.label">
               <SectionItem :section="section" :class="item" />
               <!-- Right after the profile. A phone has it in the settings: there is no room for one more tab. -->
               <ThemeMenu v-if="section.label === 'nav.profile'" :class="item" />
            </template>
         </nav>
      </div>
   </header>
</template>
