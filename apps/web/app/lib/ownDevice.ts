import { deviceKind, deviceName } from '~/lib/device'

// One opened page is one device: two tabs of a browser are two players. A local address without HTTPS has no randomUUID.
export const deviceId = Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join(
   '',
)

// ownDeviceName is what the other devices of the person call this one. An iPad says that it is a Mac, but no Mac has a touch screen.
export function ownDeviceName(): string {
   const name = deviceName(navigator.userAgent)
   return navigator.maxTouchPoints > 1 ? name.replace(/^Mac/, 'iPad') : name
}

// isPocketApp says that this is the app on the home screen of a phone or a tablet, not a page in a browser.
export const isPocketApp = () => matchMedia('(display-mode: standalone)').matches && deviceKind(ownDeviceName()) !== 'computer'

// isApplePocketApp is for what only an iPhone and an iPad do with such an app.
export const isApplePocketApp = () => isPocketApp() && !ownDeviceName().startsWith('Android')
