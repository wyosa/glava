import type { Device } from '#shared/player'
import { t } from '~/lib/i18n'

const browsers = (): [RegExp, string][] => [
   [/YaBrowser/, t('device.yandex')],
   [/Edg/, 'Edge'],
   [/OPR/, 'Opera'],
   [/Firefox|FxiOS/, 'Firefox'],
   [/Chrome|CriOS/, 'Chrome'],
   [/Safari/, 'Safari'],
]
const systems: [RegExp, string][] = [
   [/iPhone/, 'iPhone'],
   [/iPad/, 'iPad'],
   [/Android/, 'Android'],
   [/Mac OS/, 'Mac'],
   [/Windows/, 'Windows'],
   [/Linux/, 'Linux'],
]

// deviceName tells in words where a session lives: enough to know one's own.
export function deviceName(userAgent: string | null | undefined): string {
   const find = (names: [RegExp, string][]) => names.find(([pattern]) => pattern.test(userAgent ?? ''))?.[1]
   return [find(systems), find(browsers())].filter((name) => name !== undefined).join(', ') || t('device.unknown')
}

// deviceKind tells which picture stands for a device.
export function deviceKind(name: string): 'phone' | 'tablet' | 'computer' {
   if (/^(?:iPhone|Android)/.test(name)) {
      return 'phone'
   }
   return name.startsWith('iPad') ? 'tablet' : 'computer'
}

// otherDevices lists where else the sound can go. The tabs of one browser are one device for the person: the one that
// plays, or the one opened last. The browser of this tab is here already, unless another tab of it plays.
export function otherDevices(devices: Device[], ownId: string, playingId?: string): Device[] {
   const own = devices.find(({ id }) => id === ownId)?.session
   return devices
      .filter(({ id, session }) => id !== ownId && (session !== own || id === playingId))
      .toReversed()
      .sort((a, b) => Number(b.id === playingId) - Number(a.id === playingId))
      .filter(({ session }, i, all) => all.findIndex((other) => other.session === session) === i)
      .map((device) => (device.session === own ? { ...device, name: t('device.otherTab') } : device))
}
