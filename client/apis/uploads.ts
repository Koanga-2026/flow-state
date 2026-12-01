// Pseudocode:
//   send one file to our server, with the signed-in user's token
//   -> it stores the file and answers with its link
//   deleteUpload -> take back a file that turned out not to be needed
//   the connection dropped -> try once more, then say so in plain words

import type { UploadKind } from '../../models/upload'
import request, { ApiError, send } from './request'

export async function uploadFile(
  kind: UploadKind,
  file: Blob,
  token?: string,
): Promise<string> {
  const upload = () =>
    send<{ url: string }>(
      `/api/v1/uploads/${kind}`,
      'POST',
      'application/octet-stream',
      file,
      token,
    )
  try {
    const { url } = await upload().catch((error: unknown) => {
      // The server answered, so asking again would get the same answer
      if (error instanceof ApiError) throw error
      return upload()
    })
    return url
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new Error(
      `Your ${kind} could not be uploaded. Check your connection and try again.`,
    )
  }
}

export function deleteUpload(url: string, token?: string): Promise<void> {
  return request<void>('/api/v1/uploads', 'DELETE', { url }, token)
}
