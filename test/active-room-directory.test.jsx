import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ActiveRoomsDirectory } from '../src/App.jsx'

describe('active rooms directory', () => {
  it('shows every active room with its player count and adjacent join and monitor actions', () => {
    const markup = renderToStaticMarkup(createElement(ActiveRoomsDirectory, {
      rooms: [
        {
          roomId: '00000000-0000-0000-0000-000000000001',
          roomName: 'In-progress room',
          isPrivate: true,
          phase: 'revealing',
          playerCount: 3,
        },
        {
          roomId: '00000000-0000-0000-0000-000000000002',
          roomName: 'Lobby room',
          isPrivate: false,
          phase: 'lobby',
          playerCount: 1,
        },
      ],
      roomListError: '',
      onRoomCreated: () => {},
    }))

    expect(markup).toContain('<table class="room-directory-table">')
    expect(markup).toContain('In-progress room')
    expect(markup).toContain('3 players')
    expect(markup).toContain('Lobby room')
    expect(markup).toContain('1 player')
    expect(markup).toContain('href="/room/00000000-0000-0000-0000-000000000001/monitor"')
    expect(markup).toContain('target="_blank"')
    expect(markup).toMatch(/<button[^>]*disabled="">Join room<\/button>/)
    expect(markup).toContain('>View</a>')
  })
})
