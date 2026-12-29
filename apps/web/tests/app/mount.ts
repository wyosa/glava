import { PiniaColada } from '@pinia/colada'
import { createPinia, setActivePinia } from 'pinia'
import { createRenderer } from 'vue'

const nothing = () => undefined
const node = () => ({})
// Composables need an app around them, and nobody looks at what it draws.
const { createApp } = createRenderer<object, object>({
   insert: nothing,
   remove: nothing,
   patchProp: nothing,
   createElement: node,
   createText: node,
   createComment: node,
   setText: nothing,
   setElementText: nothing,
   parentNode: () => null,
   nextSibling: () => null,
})

// The stores live as long as the page, whatever opens and closes on it.
const store = createPinia()

export function mount<T>(setup: () => T): { value: T; unmount: () => void } {
   let value: T | undefined
   const app = createApp({
      setup() {
         value = setup()
         return () => null
      },
   })
   app.use(store).use(PiniaColada, {})
   setActivePinia(store)
   app.mount({})
   return {
      value: value as T,
      unmount: () => {
         app.unmount()
      },
   }
}
