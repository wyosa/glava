// What the service worker keeps by itself, see pwa.ts.
const SHELL = 'shell'
const ANSWERS = 'answers'
const COVERS = 'covers'
// The shell of the app is not here: without it nothing opens offline.
const CLEARED = [ANSWERS, COVERS, 'fonts']

// A page over plain HTTP has no caches.
const canCache = () => 'caches' in window

// keepAnswers puts the answers a book needs offline beside those the service worker has seen itself. On the first visit it
// has not seen even the page of the app.
export async function keepAnswers(addresses: string[], cover: string | null): Promise<void> {
   if (canCache()) {
      await (await caches.open(SHELL)).add('/')
      await (await caches.open(ANSWERS)).addAll(addresses)
      if (cover !== null) {
         await (await caches.open(COVERS)).add(cover)
      }
   }
}

// clearCaches frees what comes back by itself. isKept saves the answers of the books that stay on the device.
export async function clearCaches(isKept: (path: string) => boolean): Promise<void> {
   if (!canCache()) {
      return
   }
   for (const name of CLEARED) {
      const cache = await caches.open(name)
      for (const request of await cache.keys()) {
         if (!isKept(new URL(request.url).pathname)) {
            await cache.delete(request)
         }
      }
   }
}

// removeEveryCache takes the service worker away too: the next start sets it up anew, with the shell.
export async function removeEveryCache(): Promise<void> {
   if (canCache()) {
      await Promise.all((await caches.keys()).map(async (name) => caches.delete(name)))
   }
   const workers = (await navigator.serviceWorker?.getRegistrations()) ?? []
   await Promise.all(workers.map(async (worker) => worker.unregister()))
}

export async function usedSpace(): Promise<number | undefined> {
   return (await navigator.storage?.estimate())?.usage
}
