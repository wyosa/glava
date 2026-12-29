// isAnimated tells a GIF that moves from one that stands: every frame that waits for the next has a block of its own.
export function isAnimated(gif: Uint8Array): boolean {
   let frames = 0
   for (let i = gif.indexOf(0x21); i !== -1 && frames < 2; i = gif.indexOf(0x21, i + 1)) {
      if (gif[i + 1] === 0xf9 && gif[i + 2] === 4 && gif[i + 7] === 0) {
         frames += 1
      }
   }
   return frames > 1
}
