import { expect, test } from 'bun:test'
import { deviceKind, otherDevices } from '../app/lib/device'

const devices = [
   { id: 'tab-1', name: 'Mac, Chrome', session: 'mac' },
   { id: 'tab-2', name: 'Mac, Chrome', session: 'mac' },
   { id: 'phone', name: 'iPhone', session: 'phone' },
]
const names = (ownId: string, playingId?: string) => otherDevices(devices, ownId, playingId).map(({ id, name }) => [id, name])

test('the tabs of one browser are one device', () => {
   expect(names('phone')).toEqual([['tab-2', 'Mac, Chrome']])
   expect(names('phone', 'tab-1')).toEqual([['tab-1', 'Mac, Chrome']])
   expect(names('tab-1')).toEqual([['phone', 'iPhone']])
   expect(names('tab-1', 'tab-2')).toEqual([
      ['tab-2', 'Другая вкладка'],
      ['phone', 'iPhone'],
   ])
})

test('a device has a picture of its kind', () => {
   expect(['iPhone', 'Android, Chrome', 'iPad, Safari', 'Mac, Chrome'].map(deviceKind)).toEqual([
      'phone',
      'phone',
      'tablet',
      'computer',
   ])
})
