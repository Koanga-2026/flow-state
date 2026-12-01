// Pseudocode:
//   look at the first bytes of an upload to see what it really is
//   (its name and the type the browser claims can be wrong, or faked)
//   picture -> JPEG only, which is what the app makes from any picture
//   music   -> MP3, M4A or WAV
//   anything else -> null

import type { UploadKind } from '../models/upload'

export interface FileType {
  extension: string
  contentType: string
}

const JPEG = { extension: 'jpg', contentType: 'image/jpeg' }
const MP3 = { extension: 'mp3', contentType: 'audio/mpeg' }
const M4A = { extension: 'm4a', contentType: 'audio/mp4' }
const WAV = { extension: 'wav', contentType: 'audio/wav' }

function textAt(bytes: Buffer, start: number, end: number): string {
  return bytes.toString('latin1', start, end)
}

export function detectFileType(
  bytes: Buffer,
  kind: UploadKind,
): FileType | null {
  if (bytes.length < 12) return null
  if (kind === 'picture') {
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    return isJpeg ? JPEG : null
  }
  if (textAt(bytes, 4, 8) === 'ftyp') return M4A
  if (textAt(bytes, 0, 4) === 'RIFF' && textAt(bytes, 8, 12) === 'WAVE')
    return WAV
  // An MP3 starts with a title tag, or goes straight into its sound: eleven
  // 1 bits, then the two bits that say "layer 3"
  const isMp3Frame =
    bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 && (bytes[1] & 6) === 2
  return textAt(bytes, 0, 3) === 'ID3' || isMp3Frame ? MP3 : null
}
