// Pseudocode:
//   decode a chosen photo, crop it to a square, and export a small JPEG

export async function prepareProfilePicture(file: File): Promise<string> {
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Choose an image smaller than 10 MB.')
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()

    const size = Math.min(image.naturalWidth, image.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 192
    const context = canvas.getContext('2d')
    if (!context || !size) throw new Error('Could not resize image.')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(
      image,
      (image.naturalWidth - size) / 2,
      (image.naturalHeight - size) / 2,
      size,
      size,
      0,
      0,
      canvas.width,
      canvas.height,
    )
    return canvas.toDataURL('image/jpeg', 0.8)
  } catch {
    throw new Error('Could not open that image. Try a JPEG, PNG, or WebP.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
