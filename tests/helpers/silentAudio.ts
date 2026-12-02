// Pseudocode:
//   a stand-in for client/lib/audio.ts that makes no sound, for tests that
//   are about something else
//   -> accepts any call, so a new method there does not break them
//
// Use it in a test file with:
//   vi.mock('../../client/lib/audio', () => import('../helpers/silentAudio'))

export class SessionAudio {
  constructor() {
    return new Proxy(this, { get: () => () => Promise.resolve() })
  }
}
