// The part of a picture the person has chosen for the avatar or the banner.
export interface Crop {
   // The middle of the frame, in shares of the whole picture.
   x: number
   y: number
   // How many times the frame is smaller than the largest one that fits into the turned picture.
   zoom: number
   // Quarters of a full turn, clockwise, and the degrees added to them to level a horizon.
   turns: number
   tilt: number
   // The picture is mirrored first and turned after that.
   isMirrored: boolean
}

export const MAX_ZOOM = 8
export const MAX_TILT = 45

// The whole picture and the part taken from it: with them the person can choose another part later.
export interface PictureEdit {
   source: string
   crop: Crop
}

// A picture that moves is an MP4, whatever it was made of. Its first frame lies beside it under the same name.
export const isMoving = (path: string): boolean => path.endsWith('.mp4')
export const stillOf = (path: string): string => path.replace(/\.mp4$/, '.jpg')

// The longest a picture moves before it starts over, and the largest file it can be made of.
export const MOVING_SECONDS = 15
export const MAX_MOVING = 100 * 1024 * 1024
