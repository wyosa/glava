// How BookBackdrop shows the picture: how much bigger than its frame, how far the blur spreads and how dark it gets.
const SCALE = 1.25
const SPREAD = 50
const BRIGHTNESS = 0.5
// The band of the picture that the blur mixes into its top edge, in a few dots: their average is the colour.
const COLUMNS = 40
const ROWS = 10
// WebKit gives a picture to a canvas only a frame or two after it has loaded, and decode() does not wait for that.
const FRAMES = 10

function readTone(image: HTMLImageElement): string | null {
   const { offsetWidth: width, offsetHeight: height, naturalWidth, naturalHeight } = image
   const canvas = document.createElement('canvas')
   canvas.width = COLUMNS
   canvas.height = ROWS
   const context = canvas.getContext('2d')
   if (context === null || width === 0 || naturalWidth === 0) {
      return null
   }
   // The same place as object-cover gives it, with the top edge of the frame in the middle of the band.
   const fit = SCALE * Math.max(width / naturalWidth, height / naturalHeight)
   context.imageSmoothingQuality = 'high'
   context.scale(COLUMNS / width, ROWS / (2 * SPREAD))
   context.drawImage(
      image,
      (width - naturalWidth * fit) / 2,
      (height - naturalHeight * fit) / 2 + SPREAD,
      naturalWidth * fit,
      naturalHeight * fit,
   )
   const { data } = context.getImageData(0, 0, COLUMNS, ROWS)
   const average = (channel: number) => {
      let sum = 0
      for (let at = channel; at < data.length; at += 4) {
         sum += data[at] ?? 0
      }
      return sum / (COLUMNS * ROWS)
   }
   // Nothing is drawn yet.
   if (average(3) === 0) {
      return null
   }
   const [red, green, blue] = [0, 1, 2].map((channel) => Math.round(average(channel) * BRIGHTNESS))
   return `rgb(${red}, ${green}, ${blue})`
}

// topTone is the average colour of the top edge of a blurred cover: the bar of a phone above it takes one flat colour.
export async function topTone(image: HTMLImageElement): Promise<string | null> {
   for (let frame = 0; frame < FRAMES; frame++) {
      await new Promise(requestAnimationFrame)
      const tone = readTone(image)
      if (tone !== null) {
         return tone
      }
   }
   return null
}
