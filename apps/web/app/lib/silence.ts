const RATE = 8000
const SECONDS = 60
const HEADER = 44
// The middle of the scale of eight bits.
const NOTHING = 128

// silentSound is a WAV file with nothing to hear in it.
export function silentSound(): Blob {
   const size = RATE * SECONDS
   const bytes = new Uint8Array(HEADER + size).fill(NOTHING)
   const view = new DataView(bytes.buffer)
   const text = (at: number, word: string) => {
      bytes.set(new TextEncoder().encode(word), at)
   }
   text(0, 'RIFF')
   view.setUint32(4, HEADER - 8 + size, true)
   text(8, 'WAVEfmt ')
   view.setUint32(16, 16, true)
   // Plain samples, one channel.
   view.setUint16(20, 1, true)
   view.setUint16(22, 1, true)
   view.setUint32(24, RATE, true)
   view.setUint32(28, RATE, true)
   view.setUint16(32, 1, true)
   view.setUint16(34, 8, true)
   text(36, 'data')
   view.setUint32(40, size, true)
   return new Blob([bytes], { type: 'audio/wav' })
}
