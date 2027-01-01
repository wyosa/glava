import type { Component } from 'vue'
import type { Status } from '#shared/books'
import type { MessageKey } from '~/lib/i18n'
import { IconBook, IconBookFilled, IconBookOff, IconCheck, IconHeart, IconHeartFilled } from '@tabler/icons-vue'

interface StatusLook {
   name: MessageKey
   // For the buttons under a cover, where the whole name does not fit.
   short: MessageKey
   icon: Component
   picked: Component
   color: string
}

export const statuses: Record<Status, StatusLook> = {
   want: { name: 'statuses.want', short: 'statuses.wantShort', icon: IconHeart, picked: IconHeartFilled, color: 'text-want' },
   reading: {
      name: 'statuses.reading',
      short: 'statuses.reading',
      icon: IconBook,
      picked: IconBookFilled,
      color: 'text-reading',
   },
   done: { name: 'statuses.done', short: 'statuses.done', icon: IconCheck, picked: IconCheck, color: 'text-done' },
   dropped: {
      name: 'statuses.dropped',
      short: 'statuses.dropped',
      icon: IconBookOff,
      picked: IconBookOff,
      color: 'text-dropped',
   },
}

// The place counts in a book that is being read and in one left in the middle.
export const showsPlace = (status: Status | null | undefined): boolean => status === 'reading' || status === 'dropped'
