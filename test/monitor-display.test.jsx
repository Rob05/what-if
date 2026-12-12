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
    expect(markup).toMatch(/class="monitor-player-chip is-inactive"[^>]*aria-label="Ada, inactive"/)
    expect(markup).toMatch(/class="monitor-player-chip is-active"[^>]*aria-label="Lin, active"/)
  })

  it('marks every player inactive when there is no current turn', () => {
    const markup = renderMonitor({
      phase: 'revealing',
      currentTurnPlayerId: null,
      currentQuestion: null,
      currentAnswer: null,
    })

    expect(markup).toMatch(/class="monitor-player-chip is-inactive"[^>]*aria-label="Ada, inactive"/)
    expect(markup).toMatch(/class="monitor-player-chip is-inactive"[^>]*aria-label="Lin, inactive"/)
    expect(markup).toContain('Waiting for the first player')
  })
})
