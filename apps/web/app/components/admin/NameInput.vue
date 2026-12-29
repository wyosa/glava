<script setup lang="ts">
// A name that is changed in the place where it stands. It is a component of its own, so that whatever moves around it, as
// the percents of an upload, does not put the old name back while the person types.
const { name, optional } = defineProps<{ name: string; label: string; optional?: boolean }>()
const emit = defineEmits<{ rename: [string] }>()

// An empty name gives way to the old one, or to nothing where a name is optional.
function change({ target }: Event): void {
   const input = target as HTMLInputElement
   const typed = input.value.trim()
   if (typed === '') {
      input.value = name
   }
   if (typed !== '' || optional) {
      emit('rename', typed)
   }
}
</script>

<template>
   <input
      :value="name"
      :required="!optional"
      maxlength="200"
      :aria-label="label"
      class="h-10 rounded-lg px-2 font-medium outline-none hover:bg-surface focus:bg-surface"
      @change="change"
   />
</template>
