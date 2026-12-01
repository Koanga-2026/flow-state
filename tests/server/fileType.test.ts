import { describe, expect, it } from 'vitest'
import { detectFileType } from '../../server/fileType'

const pad = (start: Buffer) => Buffer.concat([start, Buffer.alloc(16)])
const JPEG = pad(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))
const MP3_TAGGED = pad(Buffer.from('ID3'))
const MP3_PLAIN = pad(Buffer.from([0xff, 0xfb, 0x90]))
const M4A = pad(Buffer.from('\0\0\0 ftypM4A ', 'latin1'))
const WAV = pad(Buffer.from('RIFF\0\0\0\0WAVE', 'latin1'))
const PAGE = pad(Buffer.from('<html><script>'))
const AAC = pad(Buffer.from([0xff, 0xf1, 0x50]))

describe('detectFileType', () => {
  it('knows a JPEG picture', () => {
    expect(detectFileType(JPEG, 'picture')?.contentType).toBe('image/jpeg')
  })

  it.each([
    ['a tagged MP3', MP3_TAGGED, 'mp3'],
    ['a plain MP3', MP3_PLAIN, 'mp3'],
    ['an M4A', M4A, 'm4a'],
    ['a WAV', WAV, 'wav'],
  ])('knows %s', (_, bytes, extension) => {
    expect(detectFileType(bytes, 'music')?.extension).toBe(extension)
  })

  it.each([
    ['a web page as a picture', PAGE, 'picture'],
    ['a web page as music', PAGE, 'music'],
    ['music as a picture', MP3_TAGGED, 'picture'],
    ['a picture as music', JPEG, 'music'],
    ['another kind of sound', AAC, 'music'],
    ['an empty file', Buffer.alloc(0), 'music'],
  ] as const)('refuses %s', (_, bytes, kind) => {
    expect(detectFileType(bytes, kind)).toBeNull()
  })
})
