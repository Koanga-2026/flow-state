// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ActiveSession } from '../../../models/activeSession'
import type { Theme } from '../../../models/session'
import useSessionMusic from '../../../client/hooks/useSessionMusic'
import { startSession } from '../../../client/lib/timer'

const audio = vi.hoisted(() => ({
  playFocus: vi.fn(async () => {}),
  playBreak: vi.fn(async () => {}),
  stop: vi.fn(),
  tick: vi.fn(),
  chime: vi.fn(),
  unlock: vi.fn(),
  primeBreakMusic: vi.fn(),
  resetTracks: vi.fn(),
  setFocusTimeRemaining: vi.fn(),
  setBreathingTime: vi.fn(),
  setAtmosphere: vi.fn(),
  setOwnTrack: vi.fn(),
}))
vi.mock('../../../client/lib/audio', () => ({
  SessionAudio: class {
    constructor() {
      return audio
    }
  },
}))
beforeEach(() => vi.clearAllMocks())

// Pseudocode:
//   advance the same timer through countdown and pause
//   verify ticks happen once per second and pause stays silent
it('ticks once per remaining second, and stays silent when paused', () => {
  const notify = vi.fn()
  const session = startSession(1, 1, 1, 0)
  const { rerender } = renderHook(
    ({ session, now }: { session: ActiveSession; now: number }) =>
      useSessionMusic(session, notify, now),
    { initialProps: { session, now: 50_000 } },
  )
  expect(audio.tick).toHaveBeenCalledTimes(1)
  rerender({ session, now: 50_250 })
  expect(audio.tick).toHaveBeenCalledTimes(1)
  rerender({ session, now: 51_000 })
  expect(audio.tick).toHaveBeenCalledTimes(2)
  rerender({ session: { ...session, paused: true, remaining: 9 }, now: 52_000 })
  expect(audio.stop).toHaveBeenCalled()
  expect(audio.tick).toHaveBeenCalledTimes(2)
})

it('stops music and chimes once when the break finishes', () => {
  const notify = vi.fn()
  const session: ActiveSession = { ...startSession(1, 1, 1, 0), phase: 'break' }
  const { rerender } = renderHook(
    ({ session }: { session: ActiveSession }) =>
      useSessionMusic(session, notify, 50_000),
    { initialProps: { session } },
  )
  expect(audio.playBreak).toHaveBeenCalledTimes(1)
  rerender({
    session: { ...session, phase: 'ready', paused: true, remaining: 0 },
  })
  expect(audio.stop).toHaveBeenCalled()
  expect(audio.chime).toHaveBeenCalledTimes(1)
  expect(audio.playBreak).toHaveBeenCalledTimes(1)
})

it('drives the fade with exact remaining time and freezes it while paused', () => {
  const notify = vi.fn()
  const session = startSession(1, 1, 1, 0)
  const { result, rerender } = renderHook(
    ({ session, now }: { session: ActiveSession; now: number }) =>
      useSessionMusic(session, notify, now),
    { initialProps: { session, now: 40_000 } },
  )
  expect(audio.setFocusTimeRemaining).toHaveBeenLastCalledWith(20)
  rerender({ session, now: 45_250 })
  expect(audio.setFocusTimeRemaining).toHaveBeenLastCalledWith(14.75)
  const paused = { ...session, paused: true, remaining: 14.75 }
  rerender({ session: paused, now: 50_000 })
  expect(audio.setFocusTimeRemaining).toHaveBeenLastCalledWith(14.75)
  rerender({
    session: { ...session, phase: 'break', deadline: 120_000, intervals: 1 },
    now: 60_000,
  })
  act(() => result.current.playNextFocus())
  expect(audio.setFocusTimeRemaining).toHaveBeenLastCalledWith(60)
})

it('syncs breathing sounds to the guide and silences them on pause and countdown', () => {
  const session: ActiveSession = { ...startSession(1, 1, 1, 0), phase: 'break' }
  const { rerender, unmount } = renderHook(
    ({ session, now }: { session: ActiveSession; now: number }) =>
      useSessionMusic(session, vi.fn(), now),
    { initialProps: { session, now: 0 } },
  )
  expect(audio.setBreathingTime).toHaveBeenLastCalledWith(0)
  rerender({ session, now: 8_500 })
  expect(audio.setBreathingTime).toHaveBeenLastCalledWith(8.5)
  rerender({
    session: { ...session, paused: true, remaining: 51.5 },
    now: 9_000,
  })
  expect(audio.setBreathingTime).toHaveBeenLastCalledWith(null)
  rerender({ session: { ...session, deadline: 61_000 }, now: 9_500 })
  expect(audio.setBreathingTime).toHaveBeenLastCalledWith(8.5)
  rerender({ session, now: 50_000 })
  expect(audio.setBreathingTime).toHaveBeenLastCalledWith(null)
  unmount()
  expect(audio.stop).toHaveBeenCalled()
})

it('sets the atmosphere before playing, and plays again when it changes', () => {
  const notify = vi.fn()
  const session = startSession(25, 5, 1, 0)
  const { rerender } = renderHook(
    ({ theme }: { theme: Theme }) =>
      useSessionMusic(session, notify, 1_000, theme),
    { initialProps: { theme: 'ocean' as Theme } },
  )
  expect(audio.setAtmosphere).toHaveBeenLastCalledWith('ocean')
  expect(audio.setAtmosphere.mock.invocationCallOrder[0]).toBeLessThan(
    audio.playFocus.mock.invocationCallOrder[0],
  )
  const plays = audio.playFocus.mock.calls.length
  rerender({ theme: 'dusk' })
  expect(audio.setAtmosphere).toHaveBeenLastCalledWith('dusk')
  expect(audio.playFocus.mock.calls.length).toBeGreaterThan(plays)
})

it("sets a flow's sound before its first play, inside the click", () => {
  const { result } = renderHook(() => useSessionMusic(null, vi.fn(), 0))
  vi.clearAllMocks()

  act(() =>
    result.current.startFresh({
      theme: 'ocean',
      ownTrackUrl: 'https://cdn.example/mine.mp3',
    }),
  )

  expect(audio.setAtmosphere.mock.calls[0]).toEqual(['ocean'])
  expect(audio.setOwnTrack.mock.calls[0]).toEqual([
    'https://cdn.example/mine.mp3',
  ])
  expect(audio.setOwnTrack.mock.invocationCallOrder[0]).toBeLessThan(
    audio.playFocus.mock.invocationCallOrder[0],
  )
})

// Pseudocode:
//   start a session from a click
//   verify the same click readies the break player after focus starts
it('readies the break music inside the click that starts focus', () => {
  const { result } = renderHook(() => useSessionMusic(null, vi.fn(), 0))
  vi.clearAllMocks()

  act(() => result.current.startFresh({ theme: 'lofi' }))

  expect(audio.primeBreakMusic).toHaveBeenCalledTimes(1)
  expect(audio.playFocus.mock.invocationCallOrder[0]).toBeLessThan(
    audio.primeBreakMusic.mock.invocationCallOrder[0],
  )
})
