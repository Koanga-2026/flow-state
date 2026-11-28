// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import useAccessToken from '../../../client/hooks/useAccessToken'
import { fakeAuth, resetAuth, signIn } from '../../helpers/fakeAuth0'

vi.mock('@auth0/auth0-react', () => import('../../helpers/fakeAuth0'))

describe('useAccessToken', () => {
  afterEach(() => resetAuth())

  it("gives a signed-in user's token", async () => {
    signIn('abc123')
    const { result } = renderHook(() => useAccessToken())

    expect(await result.current.getToken()).toBe('abc123')
  })

  it('gives no token to a guest, without asking Auth0', async () => {
    const { result } = renderHook(() => useAccessToken())

    expect(await result.current.getToken()).toBeUndefined()
    expect(fakeAuth.getAccessTokenSilently).not.toHaveBeenCalled()
  })

  it('is not ready while Auth0 is still loading', () => {
    fakeAuth.isLoading = true
    const { result } = renderHook(() => useAccessToken())

    expect(result.current.isReady).toBe(false)
  })
})
