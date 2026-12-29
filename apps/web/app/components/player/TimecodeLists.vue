<script setup lang="ts">
import type { Book } from '~/lib/types'
import ChapterList from '~/components/player/ChapterList.vue'
import PositionList from '~/components/player/PositionList.vue'

defineProps<{ book: Book }>()
defineEmits<{ open: [] }>()
</script>

<template>
   <TabsContent value="chapters" class="outline-none"><ChapterList :book="book" @open="$emit('open')" /></TabsContent>
   <TabsContent value="positions" class="outline-none"><PositionList :book="book" @open="$emit('open')" /></TabsContent>
</template>
