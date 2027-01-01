<script setup lang="ts">
import InviteList from '~/components/admin/InviteList.vue'
import UserList from '~/components/admin/UserList.vue'

definePageMeta({ roles: ['admin'] })
</script>

<template>
   <div class="grid grid-cols-1 items-start gap-10 lg:grid-cols-2">
      <InviteList />
      <UserList />
   </div>
</template>
