import type { InferRequestType } from 'hono/client'
import type { Command, Device, Message, Playback } from '#shared/player'
import { createEventHook, until, useEventListener, useIntervalFn } from '@vueuse/core'
import { parseResponse } from 'hono/client'
import { PING_EVERY } from '#shared/player'
import { useRefreshBooks } from '~/composables/useBooks'
import { api } from '~/lib/api'
import { otherDevices } from '~/lib/device'
import { deviceId, ownDeviceName } from '~/lib/ownDevice'

export type Report = Omit<InferRequestType<typeof api.my.player.$put>['json'], 'n'>
// What the server has said, with the moment by the clock of this device when the place was true.
export type Heard = Omit<Playback, 'age'> & { at: number }

const RETRY_AFTER = 3000
// A device answers within a moment or not at all; a start over a slow network takes longer.
const ANSWER_WITHIN = 7000

const heardNow = (playback: Playback | null): Heard | null => playback && { ...playback, at: Date.now() - playback.age }

// The line to the other devices of the person: what plays on them, and what they ask this one to do.
export const useDevices = defineStore('devices', () => {
   const refresh = useRefreshBooks()
   const refreshBooks = () => void refresh()
   const devices = shallowRef<Device[]>([])
   // Undefined until the server has spoken, null when the player is closed.
   const playback = shallowRef<Heard | null>()
   const commands = createEventHook<Command>()
   const others = computed(() => otherDevices(devices.value, deviceId, playback.value?.device?.id))

   let events: EventSource | undefined
   let heardAt = 0
   let reports = 0

   function receive(message: Message): void {
      switch (message.type) {
         case 'ping':
            api.my.player.alive.$put().catch(() => undefined)
            break
         case 'playback':
            playback.value = heardNow(message.playback)
            break
         case 'devices':
            devices.value = message.devices
            break
         case 'command':
            void commands.trigger(message.command)
            break
         case 'changed':
            refreshBooks()
      }
   }

   function connect(): void {
      const isBack = events !== undefined
      events?.close()
      const line = new EventSource(
         `/api/my/player/events?${new URLSearchParams({ device: deviceId, name: ownDeviceName() }).toString()}`,
      )
      events = line
      heardAt = Date.now()
      line.onmessage = ({ data }: MessageEvent<string>) => {
         heardAt = Date.now()
         receive(JSON.parse(data) as Message)
      }
      line.onopen = () => {
         // Whatever has changed while the line was down.
         if (isBack) {
            refreshBooks()
         }
      }
      line.onerror = () => {
         // The browser comes back by itself after a lost network, but not after an answer like 502.
         if (line.readyState === EventSource.CLOSED) {
            setTimeout(() => {
               if (events === line) {
                  connect()
               }
            }, RETRY_AFTER)
         }
      }
   }

   // A phone that wakes up holds a dead line and does not know it yet.
   function checkLine(): void {
      if (events !== undefined && document.visibilityState === 'visible' && Date.now() - heardAt > PING_EVERY + RETRY_AFTER) {
         connect()
      }
   }
   useEventListener(document, 'visibilitychange', checkLine)
   useEventListener(window, ['online', 'pageshow'], checkLine)
   useIntervalFn(checkLine, RETRY_AFTER)

   async function report(json: Report): Promise<Heard | null> {
      reports += 1
      // The request outlives a page that closes.
      const answer = await parseResponse(api.my.player.$put({ json: { ...json, n: reports } }, { init: { keepalive: true } }))
      return heardNow(answer.playback)
   }

   async function close(): Promise<void> {
      playback.value = null
      await parseResponse(api.my.player.$delete())
   }

   // ask resolves when the other device has done it, and throws when nothing comes back.
   async function ask(to: string, command: Command): Promise<void> {
      const before = playback.value
      await parseResponse(api.my.player.commands.$post({ json: { to, command } }))
      await until(playback).toMatch((now) => now !== before && now?.device?.id === to, {
         timeout: ANSWER_WITHIN,
         throwOnTimeout: true,
      })
   }

   return { devices, others, playback, onCommand: commands.on, connect, report, close, ask, refreshBooks }
})
