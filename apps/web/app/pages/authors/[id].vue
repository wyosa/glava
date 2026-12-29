<script setup lang="ts">
import { IconBooks } from '@tabler/icons-vue'
import BookGrid from '~/components/books/BookGrid.vue'
import AppAvatar from '~/components/ui/AppAvatar.vue'
import AppEmpty from '~/components/ui/AppEmpty.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import { useAuthorPage } from '~/composables/useBooks'
import { t } from '~/lib/i18n'

const route = useRoute('authors-id')
const { data: author, error, refetch } = useAuthorPage(() => route.params.id)
useHead({ title: () => author.value?.name })
</script>

<template>
   <AppLoading v-if="!author" :error="error" @retry="refetch()" />
   <article v-else>
      <header class="flex flex-col items-center gap-5 text-center md:flex-row md:items-start md:gap-8 md:text-left">
         <AppAvatar :name="author.name" :image="author.photo" class="size-32 text-4xl md:size-44" />
         <div class="max-w-3xl">
            <h1 class="text-[28px] font-bold md:text-3xl">{{ author.name }}</h1>
            <p v-if="author.bio" class="mt-4 leading-relaxed whitespace-pre-line">{{ author.bio }}</p>
         </div>
      </header>
      <section v-if="author.books.length > 0" class="mt-9">
         <h2 class="mb-5 text-[22px] font-bold md:text-2xl">
            {{ t('words.books') }} <span class="font-medium text-muted">{{ author.books.length }}</span>
         </h2>
         <BookGrid :books="author.books" />
      </section>
      <AppEmpty v-else :icon="IconBooks" :title="t('common.noBooks')" />
   </article>
</template>
