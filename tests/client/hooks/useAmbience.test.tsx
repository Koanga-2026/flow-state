// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import useAmbience from '../../../client/hooks/useAmbience'
import { mockFetch } from '../../helpers/mockFetch'

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      {children}
    </QueryClientProvider>
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useAmbience', () => {
  it('fetches the link for a nature theme as soon as it is picked', async () => {
    mockFetch(() => ({ body: { url: 'https://cdn.example/rain.mp3' } }))

    const { result } = renderHook(() => useAmbience('forest'), { wrapper })

    expect(result.current).toBeUndefined()
    await waitFor(() =>
      expect(result.current).toBe('https://cdn.example/rain.mp3'),
    )
  })

  it('fetches nothing for lofi', () => {
    const fetchMock = mockFetch(() => ({ body: {} }))

    const { result } = renderHook(() => useAmbience('lofi'), { wrapper })

    expect(result.current).toBeUndefined()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
