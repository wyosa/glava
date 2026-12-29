<script setup lang="ts">
import AuthorForm from '~/components/admin/AuthorForm.vue'
import AppLoading from '~/components/ui/AppLoading.vue'
import { useAuthorPage } from '~/composables/useBooks'
import { useFresh } from '~/composables/useFresh'

const route = useRoute('admin-authors-id')
const { first: author, error, refetch, asyncStatus } = useAuthorPage(route.params.id)
const { isFresh, take } = useFresh({ refetch, asyncStatus, error })
useHead({ title: () => author.value?.name })
</script>

<template>
   <AppLoading v-if="!author || !isFresh" :error="error" @retry="take()" />
   <AuthorForm v-else :author="author" />
</template>
