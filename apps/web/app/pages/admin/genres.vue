<script setup lang="ts">
import NamedRows from '~/components/admin/NamedRows.vue'
import AppSearch from '~/components/ui/AppSearch.vue'
import { useGenres } from '~/composables/useBooks'
import { useSeries } from '~/composables/useCatalogAdmin'
import { useFind } from '~/composables/useFind'

const { data: genres, error: genresError, refetch: refetchGenres } = useGenres()
const { data: series, error: seriesError, refetch: refetchSeries } = useSeries()
const { typed } = useFind()
</script>

<template>
   <div>
      <h1 class="sr-only">Жанры и серии</h1>
      <!-- The search stands where it does among the books. -->
      <AppSearch v-model="typed" label="Найти жанр или серию" class="md:mt-1 md:w-56 lg:w-64" />
      <div class="mt-6 grid items-start gap-10 lg:grid-cols-2">
         <NamedRows
            kind="genres"
            title="Жанры"
            :rows="genres"
            :load-error="genresError"
            :search="typed"
            @retry="refetchGenres()"
         />
         <NamedRows
            kind="series"
            title="Серии"
            :rows="series"
            :load-error="seriesError"
            :search="typed"
            @retry="refetchSeries()"
         />
      </div>
   </div>
</template>
