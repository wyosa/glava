<script setup lang="ts">
import { handleProblem, toHandle } from '#shared/handles'
import PublicPage from '~/components/profile/PublicPage.vue'

// The router tries this page last, so no handle can cover a page of the app.
definePageMeta({
   open: true,
   validate: ({ params }) => 'handle' in params && handleProblem(toHandle(params.handle)) === undefined,
})

const route = useRoute('handle')
</script>

<template>
   <PublicPage :address="route.params.handle" />
</template>
