import type { App } from '~~/server/app'
import { hc } from 'hono/client'
import { deviceId } from '~/lib/ownDevice'

export const api = hc<App>('/', { headers: { 'x-device': deviceId } }).api
