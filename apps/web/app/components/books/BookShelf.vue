<script setup lang="ts">
import type { Status } from '#shared/books'
import { IconBooks } from '@tabler/icons-vue'
import BookGrid from '~/components/books/BookGrid.vue'
import AppButton from '~/components/ui/AppButton.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppMore from '~/components/ui/AppMore.vue'
import { useShelf } from '~/composables/useBooks'
import { t } from '~/lib/i18n'

// The books of the person with one status.
const { status } = defineProps<{ status: Status }>()
const { books, error, refetch, rest, loadMore } = useShelf(() => status)
</script>

<template>
   <AppLoading v-if="!books" :error="error" @retry="refetch()" />
   <div v-else-if="books.length > 0" class="mt-4 md:mt-5">
      <BookGrid :books="books" />
      <AppMore v-bind="rest" @more="loadMore()" />
   </div>
   <AppEmpty v-else :icon="IconBooks" :title="t('common.empty')" :text="t(`library.empty.${status}`)">
      <AppButton as-child variant="soft"
         ><NuxtLink :to="{ name: 'index' }">{{ t('library.pickBook') }}</NuxtLink></AppButton
      >
   </AppEmpty>
</template>
