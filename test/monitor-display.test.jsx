import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MonitorDisplay } from '../src/App.jsx'

const players = [
  { id: 'player-1', nickname: 'Ada' },
  { id: 'player-2', nickname: 'Lin' },
]

function renderMonitor(state) {
  return renderToStaticMarkup(createElement(MonitorDisplay, {
    state: {
      roomName: 'Monitor room',
      players,
      ...state,
    },
  }))
}

describe('monitor player chips', () => {
  it('shows the roster above the phase content and marks the current turn active', () => {
    const markup = renderMonitor({
      phase: 'revealing',
      currentTurnPlayerId: 'player-2',
      currentQuestion: { playerNickname: 'Ada', text: 'What if it rained?' },
      currentAnswer: null,
    })

    expect(markup.indexOf('monitor-roster')).toBeLessThan(markup.indexOf('monitor-reveal'))
    expect(markup).toMatch(/class="monitor-player-chip is-inactive"[^>]*aria-label="Ada, not taking a turn"/)
    expect(markup).toMatch(/class="monitor-player-chip is-active"[^>]*aria-label="Lin, taking a turn"/)
    expect(markup).not.toContain('Inactive')
    expect(markup).not.toContain('Active')
  })

  it('marks every player inactive when there is no current turn', () => {
    const markup = renderMonitor({
      phase: 'revealing',
      currentTurnPlayerId: null,
      currentQuestion: null,
      currentAnswer: null,
    })

    expect(markup).toMatch(/class="monitor-player-chip is-inactive"[^>]*aria-label="Ada, not taking a turn"/)
    expect(markup).toMatch(/class="monitor-player-chip is-inactive"[^>]*aria-label="Lin, not taking a turn"/)
    expect(markup).toContain('Waiting for the first player')
  })

  it('uses separate chip states while players submit cards', () => {
    const markup = renderMonitor({
      phase: 'submitting',
      players: [
        { id: 'player-1', nickname: 'Ada', submitted: false },
        { id: 'player-2', nickname: 'Lin', submitted: true },
      ],
      allSubmitted: false,
      canShuffle: false,
    })

    expect(markup).toMatch(/class="monitor-player-chip is-submission-pending"[^>]*aria-label="Ada, waiting to submit"/)
    expect(markup).toMatch(/class="monitor-player-chip is-submitted"[^>]*aria-label="Lin, submitted"/)
    expect(markup).toContain('Still writing')
    expect(markup).toContain('Card submitted')
    expect(markup).not.toContain('Active')
    expect(markup).not.toContain('Inactive')
  })

  it('does not highlight a current turn outside the reveal phase', () => {
    const markup = renderMonitor({
      phase: 'paused',
      currentTurnPlayerId: 'player-2',
      currentQuestion: null,
    })

    expect(markup).toMatch(/class="monitor-player-chip is-inactive"[^>]*aria-label="Lin, not taking a turn"/)
  })
})
