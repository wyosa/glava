<script setup lang="ts">
import AuthorForm from '~/components/admin/AuthorForm.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import { useAuthorPage } from '~/composables/useBooks'

const route = useRoute('admin-authors-id')
const { data: author, error, refetch } = useAuthorPage(route.params.id)
useHead({ title: () => author.value?.name })
</script>

<template>
   <AppLoading v-if="!author" :error="error" @retry="refetch()" />
   <AuthorForm v-else :author="author" />
</template>
