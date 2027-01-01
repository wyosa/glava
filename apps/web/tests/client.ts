import type { Role } from '../shared/roles'
import process from 'node:process'
import { app } from '../server/app'
import { createInvite } from '../server/features/users/service'

const ORIGIN = process.env.APP_URL ?? ''
// Better Auth asks the dev provider over HTTP, so the app listens for real.
Bun.serve({ port: new URL(ORIGIN).port, fetch: app.fetch })

export async function send(method: string, path: string, options: { cookie?: string; body?: unknown } = {}): Promise<Response> {
   return fetch(`${ORIGIN}/api${path}`, {
      method,
      redirect: 'manual',
      headers: { 'content-type': 'application/json', origin: ORIGIN, cookie: options.cookie ?? '' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
   })
}

const cookieOf = (response: Response) =>
   response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(';')[0])
      // An empty value takes the cookie off.
      .filter((cookie) => cookie?.endsWith('=') === false)
      .join('; ')

// signIn walks through the provider as a browser does and tells where the person landed and with what cookie.
export async function signIn(name: string, invite?: string): Promise<{ landed: string; cookie: string }> {
   const body = { provider: 'dev', callbackURL: '/', errorCallbackURL: '/login', additionalData: { invite } }
   const start = await send('POST', '/auth/sign-in/social', { body })
   return comeBack(name, start)
}

// link adds one more way to sign in to the account of the cookie.
export async function link(name: string, cookie: string): Promise<string> {
   const start = await send('POST', '/auth/link-social', {
      cookie,
      body: { provider: 'dev', callbackURL: '/settings', errorCallbackURL: '/settings' },
   })
   return (await comeBack(name, start, cookie)).landed
}

async function comeBack(name: string, start: Response, cookie = ''): Promise<{ landed: string; cookie: string }> {
   const { url } = (await start.json()) as { url: string }
   const state = new URL(url).searchParams.get('state') ?? ''
   const callback = `/auth/callback/dev?code=${encodeURIComponent(name)}&state=${state}`
   const back = await send('GET', callback, { cookie: [cookie, cookieOf(start)].filter(Boolean).join('; ') })
   return { landed: back.headers.get('location') ?? '', cookie: cookieOf(back) }
}

export async function sessionOf(cookie: string): Promise<{ user: { id: string; role: Role; name: string } } | null> {
   return (await (await send('GET', '/auth/get-session', { cookie })).json()) as never
}

export async function register(name: string, role: Role): Promise<{ cookie: string; id: string }> {
   const { cookie } = await signIn(name, createInvite(role, null))
   const session = await sessionOf(cookie)
   if (session?.user.role !== role) {
      throw new Error(`${name} did not become ${role}`)
   }
   return { cookie, id: session.user.id }
}

// The form of a book with nothing filled in.
export const emptyBook = {
   title: 'Книга',
   description: '',
   cover: null,
   age: null,
   year: null,
   century: null,
   language: null,
   series: null,
   authors: [],
   genres: [],
}

export const written = (name: string) => [{ name, role: 'author' }]

// addBook fills in only what the test is about.
export async function addBook(cookie: string, filled: object): Promise<string> {
   const made = await send('POST', '/books', { cookie, body: { ...emptyBook, ...filled } })
   return ((await made.json()) as { id: string }).id
}
