// Pseudocode:
//   useAddFlow    -> upload the flow's files, then POST it
//   useUpdateFlow -> upload any new files, then PATCH the flow by id
//   useDeleteFlow -> DELETE a flow by id (the server deletes its files)
//   if a flow cannot be saved, take back the files uploaded for it
//   each sends the user's token
//   after any of them succeeds -> mark the flows stale so they reload

import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { FlowData } from '../../models/flow'
import type { UploadKind } from '../../models/upload'
import { addFlow, deleteFlow, updateFlow } from '../apis/flows'
import { deleteUpload, uploadFile } from '../apis/uploads'
import preparePicture from '../lib/preparePicture'
import useAccessToken from './useAccessToken'
import { FLOWS_KEY } from './useFlows'

// What the form hands over. Files: undefined -> no change, null -> remove
export interface FlowDraft {
  data: FlowData
  picture?: File | null
  music?: File | null
}

// Uploads any chosen files, then saves the flow with the links they were
// given. If either part fails, no uploaded file is left behind: the server
// keeps one only if a flow did get saved with it.
async function saveWithUploads<T>(
  { data, picture, music }: FlowDraft,
  save: (flow: FlowData) => Promise<T>,
  token?: string,
): Promise<T> {
  const uploaded: string[] = []
  async function upload(kind: UploadKind, file: Blob) {
    const url = await uploadFile(kind, file, token)
    uploaded.push(url)
    return url
  }
  // Settled, so a slower upload is known about before anything is taken back
  const [image, audio] = await Promise.allSettled([
    picture
      ? preparePicture(picture).then((jpeg) => upload('picture', jpeg))
      : picture,
    music ? upload('music', music) : music,
  ])
  try {
    if (image.status === 'rejected') throw image.reason
    if (audio.status === 'rejected') throw audio.reason
    return await save({
      ...data,
      image_url: image.value,
      audio_url: audio.value,
    })
  } catch (error) {
    // The person needs to know why saving failed, not this
    await Promise.allSettled(uploaded.map((url) => deleteUpload(url, token)))
    throw error
  }
}

export function useAddFlow() {
  const queryClient = useQueryClient()
  const { getToken } = useAccessToken()
  return useMutation({
    mutationFn: async (draft: FlowDraft) => {
      const token = await getToken()
      return saveWithUploads(draft, (flow) => addFlow(flow, token), token)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FLOWS_KEY }),
  })
}

export function useUpdateFlow() {
  const queryClient = useQueryClient()
  const { getToken } = useAccessToken()
  return useMutation({
    mutationFn: async ({ id, draft }: { id: number; draft: FlowDraft }) => {
      const token = await getToken()
      return saveWithUploads(
        draft,
        (flow) => updateFlow(id, flow, token),
        token,
      )
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FLOWS_KEY }),
  })
}

export function useDeleteFlow() {
  const queryClient = useQueryClient()
  const { getToken } = useAccessToken()
  return useMutation({
    mutationFn: async (id: number) => deleteFlow(id, await getToken()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FLOWS_KEY }),
  })
}
