<script setup lang="ts">
import AppButton from '~/components/ui/AppButton.vue'
import { t } from '~/lib/i18n'

// Asks once more before something that cannot be taken back.
defineProps<{ title: string; text: string; action: string }>()
defineEmits<{ confirm: [] }>()
</script>

<template>
   <AlertDialogRoot>
      <AlertDialogTrigger as-child><slot /></AlertDialogTrigger>
      <AlertDialogPortal>
         <AlertDialogOverlay class="fade fixed inset-0 z-50 bg-veil" />
         <AlertDialogContent
            class="fade fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-1/2 rounded-3xl bg-panel p-6 shadow-float outline-none"
         >
            <AlertDialogTitle class="text-lg font-bold">{{ title }}</AlertDialogTitle>
            <AlertDialogDescription class="mt-2 text-muted">{{ text }}</AlertDialogDescription>
            <div class="mt-6 flex gap-2">
               <AlertDialogCancel as-child
                  ><AppButton variant="soft" class="flex-1">{{ t('common.cancel') }}</AppButton></AlertDialogCancel
               >
               <AlertDialogAction as-child>
                  <AppButton class="flex-1 bg-fill-danger hover:bg-fill-danger/90" @click="$emit('confirm')">{{
                     action
                  }}</AppButton>
               </AlertDialogAction>
            </div>
         </AlertDialogContent>
      </AlertDialogPortal>
   </AlertDialogRoot>
</template>
