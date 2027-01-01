// useBarColor colours what lies under the clock of a phone. Since iOS 26 a page scrolls there behind a blur of the system,
// and the blur takes the background of the document. Browsers that paint a flat bar take theme-color.
export function useBarColor(color: () => string): void {
   useHead({
      htmlAttrs: { style: () => `background-color: ${color()}` },
      meta: [{ name: 'theme-color', content: color }],
   })
}
