<script setup lang="ts">
import type { ActiveJob, CardLike } from '~/lib/types'
import {
   IconAlignLeft2,
   IconBookOff,
   IconCheck,
   IconHeadphones,
   IconHeart,
   IconHeartFilled,
   IconStarFilled,
} from '@tabler/icons-vue'
import { NuxtLink } from '#components'
import BookCover from '~/components/books/BookCover.vue'
import BookJob from '~/components/books/BookJob.vue'
import AppProgress from '~/components/ui/AppProgress.vue'
import AppRefusal from '~/components/ui/AppRefusal.vue'
import { useAction } from '~/composables/useAction'
import { useBookMarks } from '~/composables/useBooks'
import { useSession } from '~/composables/useSession'
import { decimal, publishedText } from '~/lib/format'
import { t } from '~/lib/i18n'
import { numberInSeries } from '~/lib/series'
import { showsPlace } from '~/lib/statuses'

// personal: the card stands on the page of a person and shows their rating, not the marks of who looks.
// editing: the card stands in the admin section, leads to the form and tells when there is nothing to read yet.
// numbered: the card stands in its series and tells its place there instead of the author.
// small: the text is smaller too, for a line of books inside another page.
const { book, personal, editing, numbered } = defineProps<{
   book: CardLike
   personal?: boolean
   editing?: boolean
   numbered?: boolean
   small?: boolean
   job?: ActiveJob | undefined
}>()

const { user } = useSession()
const { setStatus, pickedStatus } = useBookMarks()
const { error, run: mark } = useAction(setStatus)
const rating = computed(() => (personal ? book.ownRating : book.rating))
const status = computed(() => (pickedStatus.value === undefined ? book.status : pickedStatus.value))
const isWanted = computed(() => status.value === 'want')
// A guest from the internet has no way to the page of a book.
const link = computed(() =>
   user.value === undefined
      ? {}
      : { to: { name: editing ? ('admin-books-id' as const) : ('books-id' as const), params: { id: book.id } } },
)
const byline = computed(() => (numbered && numberInSeries(book.seriesNumber)) || book.authors || t('book.noAuthor'))
const published = computed(() => publishedText(book))
const hasFiles = computed(() => book.hasText || book.hasAudio)
</script>

<template>
   <article class="group relative row-span-2 grid min-w-0 grid-rows-subgrid gap-y-0">
      <div class="relative self-end">
         <BookCover :book="book" class="shadow-book transition-shadow duration-400 ease-in-out group-hover:shadow-book-raised" />
         <BookJob :job="job" />
         <template v-if="!personal && !editing">
            <span
               v-if="status === 'done'"
               class="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-done text-white"
               :title="t('statuses.done')"
            >
               <IconCheck class="size-4.5" stroke="3" />
            </span>
            <span
               v-else-if="status === 'dropped'"
               class="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-dropped text-white"
               :title="t('statuses.dropped')"
            >
               <IconBookOff class="size-4.5" />
            </span>
            <button
               v-else-if="status !== 'reading'"
               type="button"
               class="absolute top-1 right-1 z-10 size-11 *:absolute *:top-2 *:left-2 *:size-7"
               :aria-label="t(isWanted ? 'book.unwantNamed' : 'book.wantNamed', { title: book.title })"
               :aria-pressed="isWanted"
               @click="mark({ id: book.id, status: isWanted ? null : 'want' })"
            >
               <!-- The white edge is a wider heart below: a blurred glow gets lost on a motley cover. -->
               <IconHeart class="fill-white text-white" :class="!isWanted && 'opacity-85'" stroke="5.5" />
               <IconHeartFilled v-if="isWanted" class="text-want" />
               <IconHeart v-else class="text-shade" stroke="1.75" />
            </button>
         </template>
      </div>
      <div class="min-w-0">
         <div class="relative h-4">
            <!-- It lies in the gap, so the title stays level with the others of the line. -->
            <AppProgress
               v-if="!editing && showsPlace(book.status) && book.percent"
               :value="book.percent"
               :label="t('book.progress')"
               reading
               class="absolute inset-x-0 top-2"
            />
         </div>
         <h3 class="flex items-baseline gap-1 font-semibold" :class="small ? 'text-sm' : 'text-[15px] md:text-base'">
            <!-- The link covers the whole card; the heart lies above it. -->
            <component
               :is="link.to ? NuxtLink : 'span'"
               v-bind="link"
               class="truncate outline-none after:absolute after:inset-0 after:rounded-sm after:outline-offset-4 after:outline-primary focus-visible:after:outline-2"
               >{{ book.title }}</component
            >
            <span v-if="published" class="shrink-0 font-normal text-muted" :class="small ? 'text-[13px]' : 'text-sm'">{{
               published
            }}</span>
         </h3>
         <p class="truncate text-muted" :class="small ? 'text-[13px]' : 'text-sm'">{{ byline }}</p>
         <!-- On a narrow card the word would push the rating out, so the icon stays alone. -->
         <!-- A rating without a badge beside it needs no height of the badge and stands closer to the author. -->
         <p
            v-if="hasFiles || rating || editing"
            class="@container flex items-center gap-2"
            :class="[small ? 'text-xs' : 'text-[13px]', hasFiles || editing ? 'mt-2 h-7' : 'mt-1']"
         >
            <span v-if="hasFiles" class="flex h-7 items-center gap-1.5 rounded-full bg-surface px-2.5 font-medium text-muted">
               <template v-if="book.hasText && book.hasAudio">
                  <IconAlignLeft2 class="size-4.5" :aria-label="t('book.hasText')" />
                  <IconHeadphones class="size-4.5" :aria-label="t('book.hasAudio')" />
               </template>
               <template v-else-if="book.hasText"
                  ><IconAlignLeft2 class="size-4.5" aria-hidden="true" /><span class="@max-[8rem]:sr-only">{{
                     t('words.text')
                  }}</span></template
               >
               <template v-else
                  ><IconHeadphones class="size-4.5" aria-hidden="true" /><span class="@max-[8rem]:sr-only">{{
                     t('words.audio')
                  }}</span></template
               >
            </span>
            <span v-else-if="editing" class="flex h-7 items-center rounded-full bg-accent-soft px-2.5 font-medium text-accent">{{
               t('book.noFiles')
            }}</span>
            <span v-if="rating" class="flex items-center gap-1 font-medium"
               ><IconStarFilled class="size-3.5" />{{ decimal(rating) }}</span
            >
         </p>
         <AppRefusal :text="error" class="mt-2" />
      </div>
   </article>
</template>
