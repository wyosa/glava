import type { Component } from 'vue'
import type { Status } from '#shared/books'
import { IconBook, IconBookFilled, IconCheck, IconHeart, IconHeartFilled } from '@tabler/icons-vue'

interface StatusLook {
   name: string
   // For the buttons under a cover, where the whole name does not fit.
   short: string
   icon: Component
   picked: Component
   color: string
}

export const statuses: Record<Status, StatusLook> = {
   want: { name: 'Хочу прочитать', short: 'Хочу', icon: IconHeart, picked: IconHeartFilled, color: 'text-want' },
   reading: { name: 'Читаю', short: 'Читаю', icon: IconBook, picked: IconBookFilled, color: 'text-reading' },
   done: { name: 'Прочитано', short: 'Прочитано', icon: IconCheck, picked: IconCheck, color: 'text-done' },
}
