import type { MaybeRefOrGetter } from 'vue'
import type { LetterSpan } from '#shared/links'
import type { Book } from '~/lib/types'
import { useQuery } from '@pinia/colada'
import { linkAt } from '#shared/links'
import { linksQuery } from '~/composables/useBooks'
import { useDevices } from '~/composables/useDevices'
import { usePlayer } from '~/composables/usePlayer'
import { deviceId } from '~/lib/ownDevice'
import { trackAt } from '~/lib/timeline'

export function useLinks(book: MaybeRefOrGetter<Book | undefined>, textId: MaybeRefOrGetter<string | undefined>) {
   return useQuery(() => {
      const { id = '', files = [] } = toValue(book) ?? {}
      const text = toValue(textId) ?? ''
      const isPair = text !== '' && files.some(({ type }) => type === 'audio')
      return { ...linksQuery(id, text), enabled: isPair }
   })
}

// useVoice tells which phrase of the text sounds, on this device or on another one of the person.
export function useVoice(book: MaybeRefOrGetter<Book | undefined>, textId: MaybeRefOrGetter<string | undefined>) {
   const player = usePlayer()
   const devices = useDevices()
   const { data: links } = useLinks(book, textId)

   const phrase = computed((): LetterSpan | undefined => {
      const track = trackAt(player.tracks, player.position)
      if (player.isWork || track === undefined || player.book?.id !== toValue(book)?.id) {
         return undefined
      }
      const all = links.value ?? []
      const link = linkAt(all, { fileId: track.id, ms: player.position - track.start })
      const next = link && all[all.indexOf(link) + 1]
      return link && { section: link.section, from: link.at, to: next?.section === link.section ? next.at : 1 }
   })
   // A sound that has stopped on another device is still the last place. On this one the person sees where it has stopped.
   const isLast = computed(() => {
      const { device = null } = devices.playback ?? {}
      return player.isPlaying || (device !== null && device.id !== deviceId)
   })
   return { phrase, isLast }
}
