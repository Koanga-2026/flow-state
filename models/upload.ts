// Pseudocode:
//   the two kinds of file people can upload for a flow, the largest size of
//   each (in bytes), and the file types the music picker offers
//   the form and the API both use these, so they always agree

export const UPLOAD_KINDS = ['picture', 'music'] as const
export type UploadKind = (typeof UPLOAD_KINDS)[number]

const MEGABYTE = 1024 * 1024

export const MAX_UPLOAD_BYTES: Record<UploadKind, number> = {
  picture: 5 * MEGABYTE,
  music: 20 * MEGABYTE,
}

export function isUploadKind(value: string): value is UploadKind {
  return (UPLOAD_KINDS as readonly string[]).includes(value)
}
