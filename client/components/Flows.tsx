// Pseudocode:
//   guest -> show the page locked, with a "sign in" message
//   signed in -> load their flows, with loading / error messages
//     -> fetch the sounds of their themes, ready for the Use click
//     -> list them with a "New flow" button (or the empty message)
//     -> new or edit -> show the form in place of the list
//     -> save -> upload any new files, POST or PATCH, then back to the list
//     -> delete -> DELETE, then announce it
//     -> a failed save keeps the form open, so nothing typed is lost
//   after saving, cancelling or deleting -> move focus to the heading

import { useQueries } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import type { Flow } from '../../models/flow'
import useAccessToken from '../hooks/useAccessToken'
import { ambienceQuery } from '../hooks/useAmbience'
import {
  useAddFlow,
  useDeleteFlow,
  useUpdateFlow,
} from '../hooks/useFlowMutations'
import type { FlowDraft } from '../hooks/useFlowMutations'
import useFlows from '../hooks/useFlows'
import type { Notify } from '../hooks/useToast'
import errorMessage from '../lib/errorMessage'
import FlowForm from './FlowForm'
import FlowRow from './FlowRow'
import LockedPanel from './LockedPanel'
import '../styles/flows.css'

interface Props {
  isDisabled?: boolean
  notify: Notify
  onUse: (flow: Flow) => void
}

function Flows({ isDisabled = false, notify, onUse }: Props) {
  const { isReady, isSignedIn } = useAccessToken()
  const { data, isPending, isError } = useFlows()
  const themes = [...new Set(data?.map((flow) => flow.theme))]
  useQueries({ queries: themes.map(ambienceQuery) })
  const addFlow = useAddFlow()
  const updateFlow = useUpdateFlow()
  const deleteFlow = useDeleteFlow()
  // null -> the list, 'new' -> an empty form, a flow -> that flow's form
  const [editing, setEditing] = useState<Flow | 'new' | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  function handleClose() {
    setEditing(null)
    headingRef.current?.focus()
  }

  async function handleSave(draft: FlowDraft) {
    try {
      if (editing && editing !== 'new') {
        await updateFlow.mutateAsync({ id: editing.id, draft })
      } else {
        await addFlow.mutateAsync(draft)
      }
      handleClose()
      notify('Flow saved.')
    } catch (error) {
      notify(errorMessage(error))
    }
  }

  async function handleDelete(id: number) {
    try {
      await deleteFlow.mutateAsync(id)
      headingRef.current?.focus()
      notify('Flow deleted.')
    } catch (error) {
      notify(errorMessage(error))
    }
  }

  const isGuest = isReady && !isSignedIn
  const isList = !isGuest && editing === null
  const deletingId = deleteFlow.isPending ? deleteFlow.variables : null
  const formHeading = editing === 'new' ? 'New Flow' : 'Edit Flow'

  return (
    <section className="history flows" aria-labelledby="flows-heading">
      <h1 id="flows-heading" ref={headingRef} tabIndex={-1}>
        {isGuest || isList ? 'My Flows' : formHeading}
      </h1>
      <div role="status">
        {isList && isPending && <p>Loading your flows...</p>}
        {isList && isError && (
          <p>Flows unavailable. Check that the server is running.</p>
        )}
        {deletingId !== null && <p className="sr-only">Deleting flow…</p>}
      </div>
      {isGuest && (
        <LockedPanel
          title="Sign in to make your own flows"
          description="Save the theme and lengths you like, with your own picture and music."
        />
      )}
      {isList && data && (
        <>
          {data.length === 0 && (
            <p className="empty">
              No flows yet. Save the theme and lengths you like as your first.
            </p>
          )}
          <ul className="history-list">
            {data.map((flow) => (
              <FlowRow
                key={flow.id}
                flow={flow}
                isDisabled={isDisabled}
                deletingId={deletingId}
                onUse={onUse}
                onEdit={setEditing}
                onDelete={(id) => void handleDelete(id)}
              />
            ))}
          </ul>
          <button
            type="button"
            className="primary flow-new"
            onClick={() => setEditing('new')}
          >
            New flow
          </button>
        </>
      )}
      {!isGuest && editing && (
        <FlowForm
          flow={editing === 'new' ? undefined : editing}
          isSaving={addFlow.isPending || updateFlow.isPending}
          onSave={(draft) => void handleSave(draft)}
          onCancel={handleClose}
        />
      )}
    </section>
  )
}

export default Flows
