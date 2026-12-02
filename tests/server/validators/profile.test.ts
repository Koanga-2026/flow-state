import { describe, expect, it } from 'vitest'
import { parseProfile } from '../../../server/validators/profile'
import { DEFAULT_PROFILE_PICTURE } from '../../../models/user'

describe('parseProfile', () => {
  it('trims both fields, and treats blank as none', () => {
    expect(parseProfile({ display_name: ' Alice ', picture_url: ' ' })).toEqual(
      { display_name: 'Alice', picture_url: null },
    )
  })

  it.each([
    DEFAULT_PROFILE_PICTURE,
    'https://example.com/me.jpg',
    'data:image/jpeg;base64,/9j//9k=',
  ])('takes %s as a picture', (picture_url) => {
    expect(parseProfile({ display_name: 'A', picture_url })).toEqual({
      display_name: 'A',
      picture_url,
    })
  })

  it.each([null, [], 'text', { display_name: 'A' }, { picture_url: '' }])(
    'refuses %j',
    (body) => {
      expect(parseProfile(body)).toBeNull()
    },
  )
})
