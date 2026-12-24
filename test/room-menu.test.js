import { describe, expect, it } from 'vitest'
import { closeRoomMenuIfOutside } from '../src/room-menu.js'

describe('room menu outside dismissal', () => {
  it('closes the menu when the event target is outside it', () => {
    const menu = {
      open: true,
      contains: () => false,
    }

    closeRoomMenuIfOutside(menu, {})

    expect(menu.open).toBe(false)
  })

  it('keeps the menu open when interacting inside it', () => {
    const menu = {
      open: true,
      contains: () => true,
    }

    closeRoomMenuIfOutside(menu, {})

    expect(menu.open).toBe(true)
  })
})
