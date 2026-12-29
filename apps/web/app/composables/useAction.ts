import { errorText } from '~/lib/errors'

// useAction runs an action of a form: whether it runs now, and why the last try failed.
export function useAction<Args extends unknown[]>(action: (...args: Args) => Promise<unknown>) {
   const busy = ref(false)
   const error = ref('')

   async function run(...args: Args): Promise<void> {
      busy.value = true
      error.value = ''
      try {
         await action(...args)
      } catch (reason) {
         error.value = errorText(reason)
      } finally {
         busy.value = false
      }
   }
   return { busy, error, run }
}
