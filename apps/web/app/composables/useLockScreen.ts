import type { Segment } from '~/lib/timeline'
import type { Book } from '~/lib/types'
import { useEventListener } from '@vueuse/core'
import { authorNames } from '~/lib/people'
import { SKIP } from '~/lib/timeline'

interface Sound {
   audio: HTMLAudioElement
   book: Ref<Book | undefined>
   segment: Ref<Segment | undefined>
   position: Ref<number>
   speed: Ref<number>
   isPlaying: () => boolean
   onSilence: (tell: () => void) => void
   play: () => void
   pause: () => void
   skip: (ms: number) => void
   goTo: (ms: number) => void
}

// The player on the lock screen, in the Control Center and under the media keys. Its scale is the chapter.
export function useLockScreen({ audio, book, segment, position, speed, isPlaying, onSilence, ...actions }: Sound): void {
   if (!('mediaSession' in navigator)) {
      return
   }
   const session = navigator.mediaSession
   session.setActionHandler('play', actions.play)
   session.setActionHandler('pause', actions.pause)
   session.setActionHandler('seekbackward', () => actions.skip(-SKIP))
   session.setActionHandler('seekforward', () => actions.skip(SKIP))
   session.setActionHandler('seekto', ({ seekTime = 0 }) => actions.goTo((segment.value?.start ?? 0) + seekTime * 1000))

   watchEffect(() => {
      const { title = '', cover = null, authors = [] } = book.value ?? {}
      session.metadata =
         book.value === undefined
            ? null
            : new MediaMetadata({
                 title: segment.value?.title ?? title,
                 // The iPhone shows only the artist under the name of the chapter, and the name of the book belongs there.
                 artist: title,
                 album: authorNames(authors),
                 artwork: cover === null ? [] : [{ src: cover }],
              })
   })
   const stateNow = () => {
      const state = isPlaying() ? 'playing' : 'paused'
      return book.value === undefined ? 'none' : state
   }
   // The lock screen counts the time by itself and needs a word only when the count breaks.
   const tellPosition = () => {
      const { start = 0, end = 0 } = segment.value ?? {}
      session.playbackState = stateNow()
      if (end > start) {
         session.setPositionState({
            duration: (end - start) / 1000,
            position: Math.min(Math.max(0, position.value - start), end - start) / 1000,
            playbackRate: speed.value,
         })
      }
   }
   watch([segment, isPlaying, speed], tellPosition)
   useEventListener(audio, ['seeked', 'playing'], tellPosition)
   // Safari takes every audio for the book and changes the state by itself, without an event when the silence begins anew:
   // the time of a paused book would run on the lock screen.
   onSilence(() => {
      if (session.playbackState !== stateNow()) {
         tellPosition()
      }
   })
}
