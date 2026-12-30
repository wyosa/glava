import type { Link } from '#shared/links'
import type { Command, Sleep } from '#shared/player'
import type { Heard, Report } from '~/composables/useDevices'
import type { Untold } from '~/composables/useUntoldPlaces'
import type { Book } from '~/lib/types'
import { useQueryCache } from '@pinia/colada'
import { useDebounceFn, useEventListener, useIntervalFn, useLocalStorage } from '@vueuse/core'
import { voiceAt } from '#shared/links'
import { SILENCE, TELL_EVERY } from '#shared/player'
import { bookQuery, linksQuery } from '~/composables/useBooks'
import { useDevices } from '~/composables/useDevices'
import { useLockScreen } from '~/composables/useLockScreen'
import { useSaved } from '~/composables/useSaved'
import { useSilence } from '~/composables/useSilence'
import { useSleepTimer } from '~/composables/useSleepTimer'
import { useStuckSound } from '~/composables/useStuckSound'
import { useUntoldPages } from '~/composables/useUntoldPages'
import { useUntoldPlaces } from '~/composables/useUntoldPlaces'
import { useVolume } from '~/composables/useVolume'
import { textsOf } from '~/lib/bookTexts'
import { isRefusal } from '~/lib/errors'
import { t } from '~/lib/i18n'
import { deviceId } from '~/lib/ownDevice'
import { idsOf, inBook, segmentsOf, soundOf, trackAt, tracksOf } from '~/lib/timeline'

// «Back» this far into a chapter returns to its beginning, not to the previous one.
const RESTART_AFTER = 4000
// Closer positions are one place, so the history does not fill up with them.
const SAME_PLACE = 5000
const EXPLAIN_FOR = 10_000
// A smaller difference between two devices is not worth a jump of the sound.
const SAME_MOMENT = 1000

// The player lives outside the pages: it holds the only audio element, so the sound goes on wherever the person goes.
// The person has one player for all devices: while the sound is on another one, this one shows and rules it.
export const usePlayer = defineStore('player', () => {
   const cache = useQueryCache()
   const devices = useDevices()
   const saved = useSaved()
   const untoldPages = useUntoldPages()
   const untold = useUntoldPlaces()
   const audio = new Audio()
   const { canSetVolume, volume, keepVolume, toggleMute } = useVolume(audio)
   const { keepAwake, letSleep, meansPlay, onSilence } = useSilence(audio)
   const { sleep, sleepLeft, changeSleep, dropPastSleep, isTimeToSleep } = useSleepTimer()

   const book = shallowRef<Book>()
   // The editor of chapters listens to work, not to read: such listening leaves no trace in the progress.
   const isWork = ref(false)
   // The sound and the place belong to this device; otherwise it repeats what the server says.
   const isHere = ref(false)
   const position = ref(0)
   const isPlaying = ref(false)
   const error = ref('')
   const speed = useLocalStorage('player-speed', 1)
   const { isLost, loadedAnew } = useStuckSound({
      audio,
      revive: () => {
         move(position.value, true)
      },
      giveUp: () => {
         audio.pause()
         fail(t('player.notStarted'))
      },
   })

   const files = computed(() => (book.value ? soundOf(book.value) : []))
   const tracks = computed(() => tracksOf(files.value))
   const segments = computed(() => segmentsOf(files.value, book.value?.chapters ?? []))
   const segment = computed(() => segments.value.findLast((part) => part.start <= position.value) ?? segments.value[0])
   const duration = computed(() => tracks.value.at(-1)?.end ?? 0)

   // Who paused another device from here goes on there; otherwise the sound starts where the person presses.
   const isPausedFromHere = ref(false)
   const awayDevice = computed(() => {
      const { device = null, isPlaying: plays = false } = devices.playback ?? {}
      const isConnected = devices.devices.some(({ id }) => id === device?.id)
      const isAway = !isHere.value && (plays || (isPausedFromHere.value && isConnected))
      // The server forgets the name of a device that is gone.
      return isAway && device ? { ...device, name: device.name || t('device.other') } : null
   })
   const awayText = computed(() => {
      const { id = '', name = '' } = awayDevice.value ?? {}
      const device = devices.others.find((other) => other.id === id)?.name ?? name
      return t(isPlaying.value ? 'player.playsOn' : 'player.pausedOn', { device })
   })
   // The device that is about to take the sound over.
   const nextDevice = ref('')

   let trackId = ''
   // Where to go once the new file says how long it is.
   let pending: number | undefined
   let toldAt = 0
   let tells = 0
   // When the word that did not get through was true; zero while the server knows everything.
   let untoldAt = 0
   let keptPosition = -Infinity
   // The sound has moved here, and the server has not agreed yet.
   let claims = false
   // The place is the choice of the person, not the one they stopped at.
   let isChosen = false
   let pauseAskedAt = 0

   const placeAt = (ms: number) => {
      const track = trackAt(tracks.value, ms)
      return track && { fileId: track.id, ms: Math.max(0, Math.round(ms - track.start)) }
   }
   const isOver = (ms: number) => ms > duration.value - SAME_PLACE

   // measure reads the place from the sound itself, unless a file is still on its way to it.
   function measure(): void {
      const track = tracks.value.find(({ id }) => id === trackId)
      if (isHere.value && track !== undefined && pending === undefined) {
         position.value = track.start + audio.currentTime * 1000
      }
   }

   // What this device can say about its sound, if there is any that counts.
   function placeNow(): Omit<Untold, 'at'> | undefined {
      measure()
      const place = isHere.value && !isWork.value ? placeAt(position.value) : undefined
      return book.value && place && { bookId: book.value.id, ...place, speed: speed.value }
   }

   // isNewPlace tells whether the place is worth a line in the history.
   function isNewPlace(): boolean {
      const isFar = Math.abs(position.value - keptPosition) > SAME_PLACE
      if (isFar) {
         keptPosition = position.value
      }
      return isFar
   }

   // tell says where the sound is and learns whether it still belongs to this device.
   async function tell({ keep = false, plays = isPlaying.value, late = false } = {}): Promise<void> {
      const place = placeNow()
      if (place === undefined) {
         return
      }
      toldAt = Date.now()
      const at = late ? untoldAt : toldAt
      const word = {
         ...place,
         isPlaying: plays,
         sleep: sleep.value ?? null,
         age: toldAt - at,
         keep: keep && isNewPlace(),
         claims,
         continues: claims && !isChosen,
      }
      await send(word, { ...place, at })
   }

   async function send(word: Report, place: Untold): Promise<void> {
      tells += 1
      const turn = tells
      const told = position.value
      try {
         const answer = await devices.report(word)
         untold.forget(word.bookId)
         if (word.claims || word.keep) {
            devices.refreshBooks()
         }
         // Otherwise something newer is on its way, and its answer counts.
         if (turn === tells) {
            untoldAt = 0
            claims = false
            isChosen = false
            devices.playback = answer
            if (word.continues) {
               correct(answer, told)
            }
         }
      } catch (reason) {
         if (isRefusal(reason)) {
            // There is no such recording any more, and nobody to tell about it.
            untold.forget(place.bookId)
            untoldAt = turn === tells ? 0 : untoldAt
            return
         }
         untold.keep(place)
         if (book.value?.id !== place.bookId) {
            untold.leave(place)
         }
         if (turn === tells) {
            // What has played here is the truth by the time the network is back.
            untoldAt = place.at
            isChosen = true
            setTimeout(tellAgain, TELL_EVERY, turn)
         }
      }
   }

   // A sound that plays tells its next word anyway; what is paused has nobody else to repeat it.
   function tellAgain(turn: number): void {
      if (turn === tells && untoldAt > 0 && audio.paused) {
         void tell({ late: true })
      }
   }

   // The person may have listened elsewhere while this device was asleep.
   function correct(answer: Heard | null, told: number): void {
      const truth = answer?.device?.id === deviceId ? inBook(tracks.value, answer.fileId, answer.ms) : undefined
      if (truth !== undefined && Math.abs(truth - told) > SAME_MOMENT) {
         move(isOver(truth) ? 0 : truth, isPlaying.value)
      }
   }

   // takeOver makes the sound of this device the one that counts.
   function takeOver(): void {
      if (!isHere.value) {
         position.value = heardPosition()
         isHere.value = true
         claims = true
      }
   }

   // settle is a take-over without a sound: the file has to come to the place, or it would tell its old one.
   function settle(): void {
      if (!isHere.value) {
         takeOver()
         move(position.value, false)
      }
   }

   // fail returns the sound to the device it has not left yet.
   function fail(text: string): void {
      isPlaying.value = false
      const { device = null, isPlaying: plays = false } = devices.playback ?? {}
      if (claims && plays && device?.id !== deviceId) {
         claims = false
         isHere.value = false
         void follow()
      }
      explain(text)
   }

   // The words stand in place of the chapter, so they do not stay for long.
   function explain(text: string): void {
      error.value = text
      setTimeout(() => {
         if (error.value === text) {
            error.value = ''
         }
      }, EXPLAIN_FOR)
   }

   // The sound itself claims the player, see «playing»: until it is heard here, it goes on elsewhere.
   function start(): void {
      audio.play().catch((reason: unknown) => {
         const { name = '' } = reason instanceof DOMException ? reason : {}
         // A new file cuts off the start of the previous one: that is no failure.
         if (name !== 'AbortError' && isHere.value) {
            fail(name === 'NotAllowedError' ? t('player.notAllowed') : t('player.notStarted'))
         }
      })
   }

   function playHere(): void {
      error.value = ''
      if (isHere.value && !audio.paused) {
         void tell()
         return
      }
      dropPastSleep()
      const isReady = isHere.value && trackId !== '' && audio.error === null && !isLost()
      const page = book.value && placeOfPage(book.value, Math.max(toldAt, devices.playback?.at ?? 0))
      takeOver()
      // The place may have moved on while this device was asleep, so every start asks the server.
      claims = true
      if (page !== undefined) {
         isChosen = true
         move(page, true)
      } else if (isOver(position.value)) {
         // Who finished the book starts it over.
         isChosen = true
         move(0, true)
      } else if (isReady) {
         start()
      } else {
         move(position.value, true)
      }
   }

   function move(ms: number, starts: boolean): void {
      const target = Math.min(Math.max(0, ms), Math.max(0, duration.value - 1000))
      const track = trackAt(tracks.value, target)
      if (track === undefined) {
         return
      }
      position.value = target
      if (track.id === trackId && audio.error === null && pending === undefined && !isLost()) {
         audio.currentTime = (target - track.start) / 1000
      } else {
         trackId = track.id
         pending = target - track.start
         audio.src = saved.urlOf(track.id)
         loadedAnew()
         // A new file resets the speed to the default one.
         audio.defaultPlaybackRate = speed.value
         audio.playbackRate = speed.value
         isPlaying.value = starts
      }
      if (starts) {
         start()
      }
   }

   // jump is a move of the person: they have chosen the place themselves.
   function jump(ms: number): void {
      takeOver()
      isChosen = claims
      move(ms, isPlaying.value)
      void tell()
   }

   function jumpFar(ms: number): void {
      // The place they leave stays in the history.
      void tell({ keep: true })
      if (sleep.value?.until === 'chapter') {
         changeSleep(undefined)
      }
      jump(ms)
   }

   function perform(command: Command): void {
      switch (command.do) {
         case 'play':
         case 'take':
            playHere()
            break
         case 'pause':
            if (audio.paused) {
               void tell()
            } else {
               keepAwake()
               audio.pause()
               // The silence may start before the event of the pause comes, and the locked screen would show it as the book.
               isPlaying.value = false
            }
            break
         case 'goTo':
            jumpFar(command.ms)
            break
         case 'skip':
            jump(position.value + command.ms)
            break
         case 'speed':
            settle()
            speed.value = command.speed
            void tell()
            break
         case 'sleep':
            settle()
            changeSleep(command.sleep ?? undefined)
            void tell()
      }
   }

   // What the other device is about to answer: the buttons must not wait for the network.
   function expect(command: Command): void {
      const now = devices.playback
      if (now) {
         const ms = command.do === 'goTo' ? command.ms : position.value + (command.do === 'skip' ? command.ms : 0)
         devices.playback = {
            ...now,
            ...placeAt(Math.min(Math.max(0, ms), duration.value)),
            ...(command.do === 'speed' && { speed: command.speed }),
            ...(command.do === 'sleep' && { sleep: command.sleep }),
            isPlaying: command.do === 'play' || (command.do !== 'pause' && now.isPlaying),
            at: Date.now(),
         }
      }
   }

   async function ask(device: { id: string; name: string }, command: Command): Promise<void> {
      error.value = ''
      try {
         await devices.ask(device.id, command)
      } catch {
         isPausedFromHere.value = false
         // The guess was wrong: the server repeats what is true.
         devices.connect()
         explain(t('player.noAnswer', { device: device.name }))
      }
   }

   function act(command: Command): void {
      const device = awayDevice.value
      if (device === null) {
         perform(command)
         return
      }
      if (command.do === 'pause' || command.do === 'play') {
         pauseAskedAt = command.do === 'pause' ? Date.now() : 0
      }
      expect(command)
      void ask(device, command)
   }

   // moveTo sends the sound to another device of the person.
   async function moveTo(device: { id: string; name: string }): Promise<void> {
      nextDevice.value = device.name
      await tell()
      await ask(device, { do: 'take' })
      nextDevice.value = ''
   }

   // placeOfPage is where the voice reads the page the person has turned to on this device, while the server does not know of
   // it yet. What they did last counts, the page or the sound.
   function placeOfPage(next: Book, soundAt: number): number | undefined {
      const page = untoldPages.lastOf(next.id)
      if (page?.place === undefined || page.at <= soundAt || isWork.value) {
         return undefined
      }
      const textId = page.textId ?? textsOf(next)[0]?.id ?? ''
      const voice = voiceAt(cache.getQueryData<Link[]>(linksQuery(next.id, textId).key) ?? [], page.place)
      if (voice === undefined) {
         return undefined
      }
      untoldPages.forget(page)
      return inBook(tracks.value, voice.fileId, voice.ms)
   }

   // placeHere is the last place this device knows better than the server, for a start without a network.
   function placeHere(next: Book): number | undefined {
      const heard = untold.take(next.id)
      return placeOfPage(next, heard?.at ?? 0) ?? inBook(tracks.value, heard?.fileId, heard?.ms)
   }

   const placeThere = ({ progress }: Book) => inBook(tracks.value, progress?.audioFileId, progress?.audioMs) ?? 0

   function open(next: Book, at?: number, work = false): void {
      // An editor may have replaced the recording since, or only named the chapters.
      if (book.value?.id === next.id && isWork.value === work && idsOf(files.value) === idsOf(soundOf(next))) {
         book.value = next
         openAgain(at)
         return
      }
      void tell({ keep: true, plays: false })
      unload()
      book.value = next
      isWork.value = work
      isHere.value = true
      claims = true
      const chosen = at ?? (work ? 0 : placeHere(next))
      isChosen = chosen !== undefined
      const place = chosen ?? placeThere(next)
      move(at === undefined && isOver(place) ? 0 : place, true)
   }

   function openAgain(at?: number): void {
      if (at !== undefined) {
         goTo(at)
      }
      if (!isPlaying.value) {
         play()
      }
   }

   function play(): void {
      act({ do: 'play' })
   }

   function pause(): void {
      act({ do: 'pause' })
   }

   function goTo(ms: number): void {
      act({ do: 'goTo', ms: Math.max(0, Math.round(ms)) })
   }

   function skip(ms: number): void {
      act({ do: 'skip', ms })
   }

   function toggle(): void {
      if (isPlaying.value) {
         pause()
      } else {
         play()
      }
   }

   function nextChapter(): void {
      if (segment.value !== undefined && segment.value.end < duration.value) {
         goTo(segment.value.end)
      }
   }

   function previousChapter(): void {
      const { start: from = 0 } = segment.value ?? {}
      const isStart = position.value - from < RESTART_AFTER
      goTo(isStart ? (segments.value.findLast((other) => other.start < from)?.start ?? 0) : from)
   }

   // The slider passes many speeds on its way; the other devices hear about the last one.
   const tellSpeed = useDebounceFn((next: number) => act({ do: 'speed', speed: next }), 300)
   function setSpeed(next: number): void {
      speed.value = next
      void tellSpeed(next)
   }

   const setSleep = (next: Sleep | undefined) => act({ do: 'sleep', sleep: next ?? null })

   function sleepIn(minutes: number): void {
      setSleep({ until: 'time', at: Date.now() + minutes * 60_000 })
   }

   function sleepAfterChapter(): void {
      setSleep({ until: 'chapter', at: segment.value?.end ?? 0 })
   }

   function unload(): void {
      isHere.value = false
      isWork.value = false
      book.value = undefined
      letSleep()
      audio.pause()
      audio.removeAttribute('src')
      trackId = ''
      pending = undefined
      claims = false
      // The answers to the last words are about a book that is gone.
      tells += 1
      untoldAt = 0
      keptPosition = -Infinity
      isPlaying.value = false
      changeSleep(undefined)
      error.value = ''
   }

   // leave stops the sound of this device; the book stays in the player of the others.
   async function leave(): Promise<void> {
      const told = tell({ keep: true, plays: false })
      unload()
      return told
   }

   // close puts the book away on all the devices; the editor of chapters gives the player back.
   function close(): void {
      if (isWork.value) {
         unload()
         // Nobody listened to the server meanwhile, so it has to repeat what is true.
         devices.connect()
      } else {
         void leave()
            .then(devices.close)
            .catch(() => undefined)
      }
   }

   // heardPosition counts on from the last word of the device that plays. After a silence the count is no longer true.
   function heardPosition(): number {
      const news = devices.playback
      if (!news) {
         return position.value
      }
      const passed = news.isPlaying ? Math.min(Date.now() - news.at, SILENCE) * news.speed : 0
      return Math.min((inBook(tracks.value, news.fileId, news.ms) ?? 0) + passed, duration.value)
   }

   // tellUntold repeats what the server has not heard yet, now that it speaks again. A sound that plays is about to tell about
   // itself anyway, unless the server has just heard of an earlier book and takes that for the last word.
   function tellUntold(news: Heard | null): void {
      if (audio.paused) {
         void tell({ late: true })
      } else if (news?.bookId !== book.value?.id) {
         void tell()
      }
   }

   // isOwnNews: what the server says is about the sound of this device, or it has not heard of that sound yet.
   function isOwnNews(news: Heard | null): boolean {
      if (!isHere.value) {
         return false
      }
      if (untoldAt > 0) {
         tellUntold(news)
         return true
      }
      if (claims && !audio.paused) {
         return true
      }
      if (news?.device === null && isPlaying.value) {
         void tell()
         return true
      }
      return news?.device?.id === deviceId
   }

   // follow brings this device in line with what the server says.
   async function follow(): Promise<void> {
      const news = devices.playback
      if (untold.isWaiting()) {
         if (await untold.tellNext()) {
            void follow()
         }
      } else if (news !== undefined && !isWork.value && !isOwnNews(news)) {
         await giveWay(news)
      }
   }

   // giveWay puts the sound of this device out: it is on another one now, or nowhere.
   async function giveWay(news: Heard | null): Promise<void> {
      if (isHere.value && book.value !== undefined) {
         // The sound has gone elsewhere, and the last second kept here is older than what is heard there.
         untold.forget(book.value.id)
      }
      if (news === null) {
         unload()
         return
      }
      isHere.value = false
      claims = false
      isChosen = false
      // A page turned in a pause is news too, and the button on the locked screen still has to work after it.
      if (news.isPlaying) {
         letSleep()
      }
      audio.pause()
      if (book.value?.id !== news.bookId || inBook(tracks.value, news.fileId, news.ms) === undefined) {
         const { data: next } = await cache.refresh(cache.ensure(bookQuery(news.bookId))).catch(() => ({ data: undefined }))
         // Something newer has come, or the person has pressed a button here.
         if (next === undefined || devices.playback !== news || isHere.value || isWork.value) {
            return
         }
         unload()
         book.value = next
      }
      repeat(news)
   }

   function repeat(news: Heard): void {
      if (isPlaying.value !== news.isPlaying) {
         isPausedFromHere.value = !news.isPlaying && Date.now() - pauseAskedAt < SAME_PLACE
         devices.refreshBooks()
      }
      isPlaying.value = news.isPlaying
      speed.value = news.speed
      position.value = heardPosition()
      changeSleep(news.sleep ?? undefined)
      if (!news.isPlaying && isOver(position.value)) {
         // Nothing to go on with.
         unload()
      }
   }
   watch(() => devices.playback, follow, { flush: 'sync' })
   devices.onCommand((command) => {
      if (!isWork.value) {
         perform(command)
      }
   })
   useIntervalFn(() => {
      if (!isHere.value && isPlaying.value) {
         position.value = heardPosition()
         changeSleep(sleep.value)
      }
   }, 250)

   useEventListener(audio, 'loadedmetadata', () => {
      if (pending !== undefined && pending > 0) {
         audio.currentTime = pending / 1000
      }
      pending = undefined
   })
   useEventListener(audio, 'play', () => {
      if (isHere.value) {
         isPlaying.value = true
      }
   })
   useEventListener(audio, 'playing', () => void tell())
   useEventListener(audio, 'pause', () => {
      // Between two files the sound only takes a breath.
      if (isHere.value && !(audio.ended && !isOver(position.value))) {
         isPlaying.value = false
         void tell({ keep: !audio.ended })
      }
   })
   // A timer of the page sleeps while the screen is off; this event comes as long as the sound plays.
   useEventListener(audio, 'timeupdate', () => {
      measure()
      if (isHere.value && pending === undefined && !audio.paused) {
         tellInTime()
         if (isTimeToSleep(position.value)) {
            audio.pause()
         }
      }
   })

   function tellInTime(): void {
      const now = Date.now()
      if (now - toldAt >= TELL_EVERY) {
         void tell()
         return
      }
      // Between the words the place is kept here: a page that crashes loses a second at most.
      const place = placeNow()
      if (place !== undefined && now - (untold.places[place.bookId]?.at ?? 0) >= 1000) {
         untold.keep({ ...place, at: now })
      }
   }

   useEventListener(audio, 'ended', () => {
      const track = tracks.value.find(({ id }) => id === trackId)
      if (track === undefined || track.end >= duration.value || !isHere.value) {
         return
      }
      const sleepsHere = sleep.value?.until === 'chapter' && sleep.value.at <= track.end
      if (sleepsHere) {
         changeSleep(undefined)
      }
      move(track.end, !sleepsHere)
      if (sleepsHere) {
         void tell({ keep: true })
      }
   })
   useEventListener(audio, 'error', () => {
      if (isHere.value) {
         fail(t('player.notLoaded'))
      }
   })
   // A phone may close a page that nobody sees without a goodbye.
   useEventListener(document, 'visibilitychange', () => {
      if (document.visibilityState === 'hidden' && isPlaying.value) {
         void tell()
      }
   })
   useEventListener(window, 'pagehide', () => {
      if (isPlaying.value) {
         void tell({ plays: false })
      }
   })
   // Safari lets a page start the sound by itself, on a word from another device, only after a tap has touched the player.
   useEventListener(
      window,
      'click',
      () => {
         if (trackId === '') {
            audio.load()
         }
      },
      { once: true, capture: true },
   )

   watchEffect(() => {
      audio.playbackRate = speed.value
   })

   useLockScreen({
      audio,
      book,
      segment,
      position,
      speed,
      isPlaying: () => isHere.value && isPlaying.value,
      onSilence,
      // The button on the screen of this device means the sound of this device.
      play: playHere,
      pause: () => {
         if (meansPlay()) {
            playHere()
         } else {
            pause()
         }
      },
      skip,
      goTo,
   })

   return {
      book,
      isWork,
      tracks,
      segments,
      segment,
      position,
      duration,
      isPlaying,
      error,
      speed,
      volume,
      canSetVolume,
      sleep,
      sleepLeft,
      awayDevice,
      awayText,
      nextDevice,
      connect: devices.connect,
      open,
      leave,
      close,
      play,
      playHere,
      moveTo,
      pause,
      toggle,
      goTo,
      skip,
      nextChapter,
      previousChapter,
      setSpeed,
      keepVolume,
      toggleMute,
      sleepIn,
      sleepAfterChapter,
      setSleep,
   }
})
