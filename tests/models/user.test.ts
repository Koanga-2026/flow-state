import { describe, expect, it } from 'vitest'
import { DEFAULT_PROFILE_PICTURE, pictureOf } from '../../models/user'

const OWN = 'data:image/jpeg;base64,/9j//9k='
const ACCOUNT = 'https://example.com/google.jpg'

describe('pictureOf', () => {
  it("prefers their own picture, then their account's, then the default", () => {
    expect(pictureOf({ display_name: null, picture_url: OWN }, ACCOUNT)).toBe(
      OWN,
    )
    expect(pictureOf({ display_name: null, picture_url: null }, ACCOUNT)).toBe(
      ACCOUNT,
    )
    expect(pictureOf(undefined, undefined)).toBe(DEFAULT_PROFILE_PICTURE)
  })

  it("keeps a chosen default picture over the account's", () => {
    const profile = { display_name: null, picture_url: DEFAULT_PROFILE_PICTURE }

    expect(pictureOf(profile, ACCOUNT)).toBe(DEFAULT_PROFILE_PICTURE)
  })
})
