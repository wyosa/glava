<script setup lang="ts">
import { IconChevronLeft, IconHeart, IconHeartFilled } from '@tabler/icons-vue'
import BookAbout from '~/components/books/BookAbout.vue'
import BookActions from '~/components/books/BookActions.vue'
import BookBackdrop from '~/components/books/BookBackdrop.vue'
import BookCover from '~/components/books/BookCover.vue'
import BookCrumbs from '~/components/books/BookCrumbs.vue'
import BookFacts from '~/components/books/BookFacts.vue'
import BookJob from '~/components/books/BookJob.vue'
import BookLine from '~/components/books/BookLine.vue'
import ChapterList from '~/components/player/ChapterList.vue'
import AppAvatar from '~/components/ui/AppAvatar.vue'
import AppFolderTabs from '~/components/ui/AppFolderTabs.vue'
import AppIconButton from '~/components/ui/AppIconButton.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useBook, useBookMarks } from '~/composables/useBooks'
import { useJobs } from '~/composables/useJobs'
import { t } from '~/lib/i18n'
import { byRole } from '~/lib/people'
import { placeInSeries } from '~/lib/series'
import { bookTitle } from '~/lib/titles'

const route = useRoute('books-id')
const router = useRouter()
const { data: book, error, refetch } = useBook(() => route.params.id)
const { setStatus, pickedStatus } = useBookMarks()
const { jobOf } = useJobs()
const { error: markError, run: mark } = useAction(setStatus)
useHead({ title: () => book.value && bookTitle(book.value) })

const groups = computed(() => byRole(book.value?.authors ?? []))
const authors = computed(() => groups.value.find(({ role }) => role === 'author')?.people ?? [])
const hasAudio = computed(() => book.value?.files.some(({ type }) => type === 'audio'))
const status = computed(() => (pickedStatus.value === undefined ? book.value?.progress?.status : pickedStatus.value))
const isWanted = computed(() => status.value === 'want')

function back(): void {
   if (router.options.history.state.back !== null) {
      router.back()
   } else {
      void navigateTo({ name: 'index' })
   }
}
</script>

<template>
   <AppLoading v-if="!book" :error="error" @retry="refetch()" />
   <article
      v-else
      class="md:mt-2 md:grid md:grid-cols-[13rem_minmax(0,1fr)] md:grid-rows-[auto_auto_auto_auto_1fr] md:gap-x-9 xl:grid-cols-[20.5rem_minmax(0,1fr)_18rem] xl:grid-rows-[auto_auto_auto_1fr]"
   >
      <!-- A phone has the back button instead. -->
      <BookCrumbs :book="book" class="col-span-full mb-7 max-md:hidden" />
      <!-- On a phone: the cover over its own blur, and the rest on a sheet. On a computer: columns. -->
      <div
         class="relative -mx-4 -mt-[calc(env(safe-area-inset-top)+1rem)] px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-14 text-center text-white md:contents md:text-left md:text-ink"
      >
         <BookBackdrop :cover="book.cover" />
         <div class="relative flex justify-between md:hidden">
            <AppIconButton :label="t('common.back')" class="size-11 bg-page/60 text-ink backdrop-blur" @click="back"
               ><IconChevronLeft
            /></AppIconButton>
            <!-- A book that is begun or finished is not wanted any more, as on its card. -->
            <AppIconButton
               v-if="status !== 'reading' && status !== 'done'"
               :label="isWanted ? t('book.unwant') : t('statuses.want')"
               class="size-11 bg-page/60 text-ink backdrop-blur"
               @click="mark({ id: book.id, status: isWanted ? null : 'want' })"
            >
               <IconHeartFilled v-if="isWanted" class="text-want" /><IconHeart v-else />
            </AppIconButton>
         </div>
         <AppRefusal :text="markError" class="relative mt-3 mb-4 md:hidden" />
         <!-- On a computer only the middle column scrolls: the cover and the buttons stay under the header. -->
         <div class="relative mx-auto w-40 md:sticky md:top-24 md:row-span-4 md:mx-0 md:w-full md:self-start xl:row-span-3">
            <BookCover :book="book" class="shadow-book" />
            <BookJob :job="jobOf(book.id)" />
         </div>
         <header class="relative mt-5 md:col-start-2 md:mt-0">
            <h1 class="text-xl font-bold text-balance wrap-anywhere md:text-3xl">{{ book.title }}</h1>
            <div class="mt-2 space-y-2 md:mt-3 md:text-muted">
               <p v-for="{ role, people } in groups" :key="role">
                  <span :class="role === 'author' && 'max-md:sr-only'">{{
                     people.length > 1 ? t(`manyWithRole.${role}`) : t(`authorRoles.${role}`)
                  }}</span>
                  {{ ' ' }}
                  <template v-for="(person, index) in people" :key="person.id">
                     <template v-if="index > 0">{{ ', ' }}</template>
                     <NuxtLink
                        :to="{ name: 'authors-id', params: { id: person.id } }"
                        class="font-medium md:text-primary md:hover:underline"
                        >{{ person.name }}</NuxtLink
                     >
                  </template>
               </p>
               <p v-if="book.series">
                  {{ book.seriesNumber === null ? t('words.series') : placeInSeries(book.seriesNumber) }}
                  <NuxtLink
                     :to="{ name: 'series-id', params: { id: book.series.id } }"
                     class="font-medium md:text-primary md:hover:underline"
                     >{{ t('common.quoted', { text: book.series.name }) }}</NuxtLink
                  >
               </p>
            </div>
         </header>
      </div>

      <div class="relative -mx-4 -mt-7 rounded-t-[1.75rem] bg-page px-4 pt-6 md:contents">
         <BookFacts :book="book" class="md:col-start-2 md:mt-2" />
         <BookActions
            :book="book"
            class="mt-5 md:col-start-2 md:mt-6 xl:sticky xl:top-24 xl:col-start-3 xl:row-span-3 xl:row-start-2 xl:mt-0 xl:self-start"
         />
         <div class="md:col-start-2">
            <BookAbout :book="book" class="mt-7" />

            <section v-if="book.genres.length > 0" class="mt-7">
               <h2 class="text-lg font-bold">{{ t('words.genres') }}</h2>
               <p class="mt-2 flex flex-wrap gap-2">
                  <NuxtLink
                     v-for="genre in book.genres"
                     :key="genre.id"
                     :to="{ name: 'index', query: { genre: genre.id } }"
                     class="flex h-9 items-center rounded-xl bg-surface px-3.5 text-sm font-medium hover:bg-soft"
                  >
                     {{ genre.name }}
                  </NuxtLink>
               </p>
            </section>

            <section v-if="hasAudio" class="mt-8 max-w-3xl">
               <AppFolderTabs model-value="chapters" :tabs="[{ value: 'chapters', label: t('words.chapters') }]">
                  <template #chapters><ChapterList :book="book" folded /></template>
               </AppFolderTabs>
            </section>

            <section v-if="book.series && book.inSeries.length > 1" class="mt-9">
               <h2 class="mb-4 text-lg font-bold">{{ t('book.seriesNamed', { name: book.series.name }) }}</h2>
               <BookLine :books="book.inSeries" :to="{ name: 'series-id', params: { id: book.series.id } }" numbered />
            </section>

            <section v-if="authors[0]" class="mt-9">
               <h2 class="text-lg font-bold">{{ authors.length > 1 ? t('words.authors') : t('words.author') }}</h2>
               <div class="mt-3 flex flex-wrap gap-x-8 gap-y-3">
                  <NuxtLink
                     v-for="person in authors"
                     :key="person.id"
                     :to="{ name: 'authors-id', params: { id: person.id } }"
                     class="flex items-center gap-3"
                  >
                     <AppAvatar :name="person.name" :image="person.photo" class="size-12" />
                     <span class="font-semibold">{{ person.name }}</span>
                  </NuxtLink>
               </div>
               <template v-if="book.more.length > 0">
                  <h2 class="mt-9 mb-4 text-lg font-bold">{{ t('book.moreByAuthor') }}</h2>
                  <BookLine :books="book.more" :to="{ name: 'index', query: { author: authors[0].id } }" />
               </template>
            </section>
         </div>
      </div>
   </article>
</template>
