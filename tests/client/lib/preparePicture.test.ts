// @vitest-environment jsdom
// jsdom cannot open or draw pictures, so stand in a picture of a given size
// and remember how large it was drawn

import { describe, expect, it, vi } from 'vitest'
import preparePicture from '../../../client/lib/preparePicture'

const FILE = new File(['photo'], 'photo.png', { type: 'image/png' })

function pictureOf(width: number, height: number, jpeg: Blob | null) {
  const close = vi.fn()
  vi.stubGlobal('createImageBitmap', async () => ({ width, height, close }))
  const drawImage = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage,
  } as unknown as null)
  const toBlob = vi
    .spyOn(HTMLCanvasElement.prototype, 'toBlob')
    .mockImplementation((callback) => callback(jpeg))
  return {
    close,
    drawnSize: () => drawImage.mock.calls[0].slice(3),
    madeAs: () => toBlob.mock.calls[0][1],
  }
}

describe('preparePicture', () => {
  it.each([
    ['a wide picture', 3840, 1080, [1920, 540]],
    ['a tall picture', 1000, 4000, [480, 1920]],
    ['a small picture, without enlarging it', 800, 600, [800, 600]],
    ['a very thin picture, at least 1 pixel wide', 1, 9000, [1, 1920]],
  ])('fits %s', async (_, width, height, size) => {
    const { drawnSize } = pictureOf(width, height, new Blob(['jpeg']))
    await preparePicture(FILE)

    expect(drawnSize()).toEqual(size)
  })

  it('redraws it as a JPEG, which leaves hidden details behind', async () => {
    const jpeg = new Blob(['jpeg'])
    const { madeAs, close } = pictureOf(800, 600, jpeg)

    expect(await preparePicture(FILE)).toBe(jpeg)
    expect(madeAs()).toBe('image/jpeg')
    expect(close).toHaveBeenCalled()
  })

  it('explains a file that is not a picture', async () => {
    vi.stubGlobal('createImageBitmap', async () => {
      throw new Error('Not a picture')
    })

    await expect(preparePicture(FILE)).rejects.toThrow(
      'That picture could not be opened. Try a JPEG or PNG.',
    )
  })

  it('explains a picture the browser cannot redraw', async () => {
    pictureOf(800, 600, null)

    await expect(preparePicture(FILE)).rejects.toThrow(
      'That picture could not be prepared.',
    )
  })
})
