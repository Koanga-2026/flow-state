// @vitest-environment jsdom
// jsdom cannot open or draw pictures, so stand in a picture of a given size
// and remember which part of it was drawn

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prepareProfilePicture } from '../../../client/lib/profilePicture'

const READY = 'data:image/jpeg;base64,/9j//9k='
const revoke = vi.fn()
let drawImage: ReturnType<typeof vi.fn>

function pictureOf(width: number, height: number, opens = true) {
  vi.stubGlobal(
    'Image',
    class {
      src = ''
      naturalWidth = width
      naturalHeight = height
      async decode() {
        if (!opens) throw new Error('Not a picture')
      }
    },
  )
}

function fileOf(bytes: number) {
  const file = new File(['photo'], 'me.png', { type: 'image/png' })
  Object.defineProperty(file, 'size', { value: bytes })
  return file
}

beforeEach(() => {
  revoke.mockClear()
  drawImage = vi.fn()
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: () => 'blob:photo',
      revokeObjectURL: revoke,
    }),
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage,
    fillRect: vi.fn(),
  } as unknown as null)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(READY)
})

describe('prepareProfilePicture', () => {
  it.each([
    ['wide', 400, 200, [100, 0, 200, 200]],
    ['tall', 200, 600, [0, 200, 200, 200]],
    ['square', 300, 300, [0, 0, 300, 300]],
  ])('takes the middle square of a %s picture', async (_, w, h, part) => {
    pictureOf(w, h)

    expect(await prepareProfilePicture(fileOf(1000))).toBe(READY)
    expect(drawImage.mock.calls[0].slice(1)).toEqual([...part, 0, 0, 192, 192])
  })

  it('refuses more than 10 MB, without opening it', async () => {
    pictureOf(200, 200)

    await expect(
      prepareProfilePicture(fileOf(10 * 1024 * 1024 + 1)),
    ).rejects.toThrow('Choose an image smaller than 10 MB.')
    expect(drawImage).not.toHaveBeenCalled()
  })

  it('takes exactly 10 MB', async () => {
    pictureOf(200, 200)

    expect(await prepareProfilePicture(fileOf(10 * 1024 * 1024))).toBe(READY)
  })

  it.each([
    ['a file that is not a picture', 200, 200, false],
    ['an empty picture', 0, 0, true],
  ])('explains %s, and lets go of it', async (_, w, h, opens) => {
    pictureOf(w, h, opens)

    await expect(prepareProfilePicture(fileOf(1000))).rejects.toThrow(
      'Could not open that image. Try a JPEG, PNG, or WebP.',
    )
    expect(revoke).toHaveBeenCalledWith('blob:photo')
  })
})
