<script setup lang="ts">
import PublicPage from '~/components/profile/PublicPage.vue'

definePageMeta({ open: true })

const route = useRoute('people-id')
</script>

<template>
   <PublicPage :address="route.params.id" />
</template>
