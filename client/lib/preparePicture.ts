// Pseudocode:
//   open the picture the person chose -> not a picture -> a friendly error
//   shrink it to fit 1920 x 1920 (never enlarge)
//   -> redraw it as a JPEG, which makes it quick to load and leaves out hidden
//      details such as where a phone photo was taken

const MAX_SIDE = 1920
const JPEG_QUALITY = 0.85

export default async function preparePicture(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('That picture could not be opened. Try a JPEG or PNG.')
  })
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const jpeg = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  )
  if (!jpeg) throw new Error('That picture could not be prepared.')
  return jpeg
}
