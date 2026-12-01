// Pseudocode:
//   useAddFlow    -> upload the flow's files, then POST it
//   useUpdateFlow -> upload any new files, then PATCH the flow by id
//   useDeleteFlow -> DELETE a flow by id (the server deletes its files)
//   each sends the user's token
//   after any of them succeeds -> mark the flows stale so they reload

import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { FlowData } from '../../models/flow'
import { addFlow, deleteFlow, updateFlow } from '../apis/flows'
import { uploadFile } from '../apis/uploads'
import preparePicture from '../lib/preparePicture'
import useAccessToken from './useAccessToken'
import { FLOWS_KEY } from './useFlows'

// What the form hands over. Files: undefined -> no change, null -> remove
export interface FlowDraft {
  data: FlowData
  picture?: File | null
  music?: File | null
}

// Swap the chosen files for the links they were uploaded to
async function withUploads(
  { data, picture, music }: FlowDraft,
  token?: string,
): Promise<FlowData> {
  const [image_url, audio_url] = await Promise.all([
    picture
      ? preparePicture(picture).then((jpeg) =>
          uploadFile('picture', jpeg, token),
        )
      : picture,
    music ? uploadFile('music', music, token) : music,
  ])
  return { ...data, image_url, audio_url }
}

export function useAddFlow() {
  const queryClient = useQueryClient()
  const { getToken } = useAccessToken()
  return useMutation({
    mutationFn: async (draft: FlowDraft) => {
      const token = await getToken()
      return addFlow(await withUploads(draft, token), token)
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
      return updateFlow(id, await withUploads(draft, token), token)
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
