<script setup lang="ts">
import NamedRows from '~/components/admin/NamedRows.vue'
import AppSearch from '~/components/ui/AppSearch.vue'
import { useGenres } from '~/composables/useBooks'
import { useSeries } from '~/composables/useCatalogAdmin'
import { useFind } from '~/composables/useFind'
import { t } from '~/lib/i18n'

const { data: genres, error: genresError, refetch: refetchGenres } = useGenres()
const { data: series, error: seriesError, refetch: refetchSeries } = useSeries()
const { typed } = useFind()
</script>

<template>
   <div>
      <h1 class="sr-only">{{ t('admin.genresAndSeries') }}</h1>
      <!-- The search stands where it does among the books. -->
      <AppSearch v-model="typed" :label="t('admin.findGenre')" class="md:mt-1 md:w-56 lg:w-64" />
      <div class="mt-6 grid items-start gap-10 lg:grid-cols-2">
         <NamedRows
            kind="genres"
            :title="t('words.genres')"
            :new-label="t('bookForm.newGenre')"
            :rows="genres"
            :load-error="genresError"
            :search="typed"
            @retry="refetchGenres()"
            @created="typed = ''"
         />
         <NamedRows
            kind="series"
            :title="t('words.allSeries')"
            :new-label="t('bookForm.newSeries')"
            :rows="series"
            :load-error="seriesError"
            :search="typed"
            @retry="refetchSeries()"
            @created="typed = ''"
         />
      </div>
   </div>
</template>
