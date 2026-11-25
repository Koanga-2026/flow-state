// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import * as api from '../../../client/apis/sessions'
import { startSession } from '../../../client/lib/timer'
import useSaveProgress from '../../../client/hooks/useSaveProgress'

vi.mock('../../../client/apis/sessions')

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      {children}
    </QueryClientProvider>
  )
}

describe('useSaveProgress', () => {
  it('sends saves one at a time, in the order they were made', async () => {
    const order: string[] = []
    let finishFirst = () => {}
    vi.mocked(api.updateSession)
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finishFirst = () => {
              order.push('first')
              resolve()
            }
          }),
      )
      .mockImplementationOnce(async () => {
        order.push('second')
      })
    const { result } = renderHook(() => useSaveProgress(), { wrapper })
    const session = startSession(3, 25, 5)

    const first = result.current(session)
    const second = result.current(session, true)
    await waitFor(() => expect(api.updateSession).toHaveBeenCalledTimes(1))
    // The second save waits until the first one has finished
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(api.updateSession).toHaveBeenCalledTimes(1)

    finishFirst()
    await Promise.all([first, second])

    expect(order).toEqual(['first', 'second'])
    expect(vi.mocked(api.updateSession).mock.calls[1][1]).toHaveProperty(
      'ended_at',
    )
  })

  it('still sends the next save after one fails', async () => {
    vi.mocked(api.updateSession)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(undefined)
    const { result } = renderHook(() => useSaveProgress(), { wrapper })
    const session = startSession(3, 25, 5)

    await expect(result.current(session)).rejects.toThrow('offline')
    await expect(result.current(session)).resolves.toBeUndefined()
    expect(api.updateSession).toHaveBeenCalledTimes(2)
  })
})
