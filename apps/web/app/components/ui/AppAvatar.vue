<script setup lang="ts">
import { isMoving, stillOf } from '#shared/pictures'
import AppPicture from '~/components/ui/AppPicture.vue'
import { cn } from '~/lib/cn'

// moves: in a list the avatars stand still, or the eye jumps from one to another.
const props = defineProps<{ name: string; image?: string | null; moves?: boolean; class?: string }>()
// By letters, not by halves of them: a name may begin with an emoji.
const first = computed(() => ([...props.name][0] ?? '').toUpperCase())
const moving = computed(() => (props.moves && isMoving(props.image ?? '') ? props.image : undefined))
</script>

<template>
   <AvatarRoot
      :class="
         cn(
            'flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-soft font-semibold text-primary',
            props.class,
         )
      "
   >
      <AppPicture v-if="moving" :src="moving" :alt="name" class="size-full object-cover" />
      <template v-else>
         <AvatarImage v-if="image" :src="stillOf(image)" :alt="name" class="size-full object-cover" />
         <AvatarFallback>{{ first }}</AvatarFallback>
      </template>
   </AvatarRoot>
</template>
