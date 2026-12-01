// Pseudocode:
//   keep the files people upload
//     R2 settings present    -> in the Cloudflare R2 bucket
//     none, not production   -> in ./uploads, served by our own API
//     none, in production    -> refuse (Render wipes its disk on each deploy)
//   each person has their own folder, named by a hash of their id so their
//   Auth0 id never shows in a link, and every file gets a random name
//
//   saveFile   -> store the bytes, return the link
//   isOwnFile  -> is this link a file of that kind, uploaded by that user?
//   deleteFile -> remove it, but only if it is that user's

import { AwsClient } from 'aws4fetch'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import type { UploadKind } from '../models/upload'
import type { FileType } from './fileType'

export const LOCAL_UPLOADS = resolve('uploads')

export class StorageUnavailableError extends Error {}

const EXTENSIONS: Record<UploadKind, string[]> = {
  picture: ['jpg'],
  music: ['mp3', 'm4a', 'wav'],
}

interface R2 {
  bucketUrl: string
  publicUrl: string
  client: AwsClient
}

function r2(): R2 | null {
  const {
    R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY,
    R2_BUCKET,
    R2_PUBLIC_URL,
  } = process.env
  if (
    !R2_ACCOUNT_ID ||
    !R2_ACCESS_KEY_ID ||
    !R2_SECRET_ACCESS_KEY ||
    !R2_BUCKET ||
    !R2_PUBLIC_URL
  )
    return null
  return {
    bucketUrl: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET}`,
    publicUrl: R2_PUBLIC_URL.replace(/\/+$/, ''),
    client: new AwsClient({
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
      service: 's3',
      region: 'auto',
      retries: 2,
    }),
  }
}

function publicUrl(): string {
  const bucket = r2()
  if (bucket) return bucket.publicUrl
  const port = Number(process.env.PORT) || 3000
  return `http://localhost:${port}/api/v1/uploads/files`
}

function folderFor(userId: string): string {
  const hash = createHash('sha256').update(userId).digest('hex').slice(0, 32)
  return `uploads/${hash}`
}

async function sendToR2(
  bucket: R2,
  key: string,
  init: {
    method: string
    body?: Uint8Array<ArrayBuffer>
    headers?: HeadersInit
  },
): Promise<void> {
  const response = await bucket.client.fetch(`${bucket.bucketUrl}/${key}`, init)
  if (!response.ok) throw new Error(`R2 replied ${response.status}`)
}

export async function saveFile(
  bytes: Buffer,
  type: FileType,
  userId: string,
): Promise<string> {
  const key = `${folderFor(userId)}/${randomUUID()}.${type.extension}`
  const bucket = r2()
  if (bucket) {
    await sendToR2(bucket, key, {
      method: 'PUT',
      body: new Uint8Array(bytes),
      headers: {
        'Content-Type': type.contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  } else if (process.env.NODE_ENV === 'production') {
    throw new StorageUnavailableError('The R2 settings are missing')
  } else {
    const path = join(LOCAL_UPLOADS, key)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, bytes)
  }
  return `${publicUrl()}/${key}`
}

export function isOwnFile(
  url: string,
  kind: UploadKind,
  userId: string,
): boolean {
  const start = `${publicUrl()}/${folderFor(userId)}/`
  if (!url.startsWith(start)) return false
  const [, extension] =
    url.slice(start.length).match(/^[0-9a-f-]{36}\.([a-z0-9]+)$/) ?? []
  return EXTENSIONS[kind].includes(extension)
}

export async function deleteFile(url: string, userId: string): Promise<void> {
  if (!isOwnFile(url, 'picture', userId) && !isOwnFile(url, 'music', userId))
    return
  const key = url.slice(publicUrl().length + 1)
  const bucket = r2()
  if (bucket) await sendToR2(bucket, key, { method: 'DELETE' })
  else await rm(join(LOCAL_UPLOADS, key), { force: true })
}
