import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  MAX_FIELD_LENGTH,
  MAX_NAME_LENGTH,
  MIN_NAME_LENGTH,
  pairRevealsBySequence,
  RECONNECT_GRACE_MS,
} from './game.js'
import { getCompletedFinalAnswer, getRevealCardField } from './reveal-view.js'
import { closeRoomMenuIfOutside } from './room-menu.js'
import './App.css'

const SESSION_PREFIX = 'what-if-room:'

function App() {
  const [route, setRoute] = useState(getRouteFromPath)

  useEffect(() => {
    const handlePopState = () => setRoute(getRouteFromPath())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const navigate = useCallback((nextRoomId, player) => {
    if (nextRoomId && player) {
      window.localStorage.setItem(
        `${SESSION_PREFIX}${nextRoomId}`,
        JSON.stringify(player),
      )
    }
    const path = nextRoomId ? `/room/${nextRoomId}` : '/'
    window.history.pushState({}, '', path)
    setRoute({ roomId: nextRoomId, isMonitor: false })
  }, [])

  return route.roomId
    ? route.isMonitor
      ? <MonitorPage roomId={route.roomId} onLeave={() => navigate(null)} />
      : <RoomPage roomId={route.roomId} onLeave={() => navigate(null)} />
    : <HomePage onRoomCreated={navigate} />
}

function HomePage({ onRoomCreated }) {
  const [roomCode, setRoomCode] = useState('')
  const [rooms, setRooms] = useState([])
  const [roomName, setRoomName] = useState('')
  const [nickname, setNickname] = useState('')
  const [isPrivate, setIsPrivate] = useState(false)
  const [accessCode, setAccessCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [roomListError, setRoomListError] = useState('')

  useEffect(() => {
    let active = true
    let requestInProgress = false

    async function refreshRooms() {
      if (requestInProgress) {
        return
      }
      requestInProgress = true
      try {
        const response = await fetch('/api/rooms')
        const payload = await readResponse(response)
        if (active) {
          setRooms(payload.rooms)
          setRoomListError('')
        }
      } catch (requestError) {
        if (active) {
          setRoomListError(requestError.message)
        }
      } finally {
        requestInProgress = false
      }
    }

    refreshRooms()
    const timer = window.setInterval(refreshRooms, 5000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  async function createRoom() {
    if (!isValidName(roomName)) {
      setError(`Room names must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`)
      return
    }
    if (!isValidName(nickname)) {
      setError(`Nicknames must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`)
      return
    }
    const cleanAccessCode = accessCode.trim()
    if (isPrivate && [...cleanAccessCode].length < 5) {
      setError('Private room codes must be at least 5 characters.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          roomName,
          nickname,
          isPrivate,
          accessCode: cleanAccessCode,
        }),
      })
      const payload = await readResponse(response)
      onRoomCreated(payload.roomId, payload.player)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  function joinRoom(event) {
    event.preventDefault()
    const id = roomCode.trim()
    if (!id) {
      setError('Enter the room code from your host.')
      return
    }
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      setError('That room code does not look valid.')
      return
    }
    setError('')
    onRoomCreated(id)
  }

  return (
    <main className="home-shell">
      <header className="brand-lockup">
        <div className="brand-mark" aria-hidden="true">?</div>
        <span>what if?</span>
      </header>

      <section className="home-hero">
        <p className="eyebrow">A party game for unexpected answers</p>
        <h1>One little question.<br /><span>A room full of possibilities.</span></h1>
        <p className="hero-copy">
          Write a “What if…” and an answer. Shuffle the cards, then see what happens
          when the room reads them out of order.
        </p>
      </section>

      <section className="home-actions" aria-label="Start or join a game">
        <form
          className="action-card create-card create-form"
          onSubmit={(event) => {
            event.preventDefault()
            createRoom()
          }}
        >
          <div className="action-icon" aria-hidden="true">✳</div>
          <h2>Start a new room</h2>
          <p>Make a room and invite everyone with its QR code.</p>
          <label className="private-code-field">
            Room name
            <input
              autoComplete="off"
              maxLength={MAX_NAME_LENGTH}
              minLength={MIN_NAME_LENGTH}
              value={roomName}
              onChange={(event) => setRoomName(event.target.value)}
              required
            />
          </label>
          <label className="private-code-field">
            Your nickname
            <input
              autoComplete="nickname"
              maxLength={MAX_NAME_LENGTH}
              minLength={MIN_NAME_LENGTH}
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
              required
            />
          </label>
          <label className="private-room-option">
            <input
              type="checkbox"
              checked={isPrivate}
              onChange={(event) => setIsPrivate(event.target.checked)}
            />
            Make this room private
          </label>
          {isPrivate && (
            <label className="private-code-field">
              Access code (at least 5 characters)
              <input
                type="password"
                autoComplete="new-password"
                value={accessCode}
                onChange={(event) => setAccessCode(event.target.value)}
                minLength={5}
                required={isPrivate}
              />
            </label>
          )}
          <button className="button button-primary" type="submit" disabled={busy}>
            {busy ? 'Creating room…' : 'Create a room'}
          </button>
        </form>

        <div className="action-card join-card">
          <div className="action-icon action-icon-lilac" aria-hidden="true">↗</div>
          <h2>Join a room</h2>
          <p>Already have an invite? Enter the room code.</p>
          <form onSubmit={joinRoom} className="join-form">
            <label className="sr-only" htmlFor="room-code">Room code</label>
            <input
              id="room-code"
              autoComplete="off"
              value={roomCode}
              onChange={(event) => setRoomCode(event.target.value)}
              placeholder="Paste room code"
            />
            <button className="button button-dark" type="submit">Join</button>
          </form>
        </div>
      </section>

      <section className="room-directory" aria-labelledby="room-directory-title">
        <ActiveRoomsDirectory
          rooms={rooms}
          roomListError={roomListError}
          onRoomCreated={onRoomCreated}
        />
      </section>

      {error && <p className="error-banner" role="alert">{error}</p>}

      <footer className="home-footer">
        <span>Good questions. Unexpected answers.</span>
        <details className="home-help">
          <summary>How to play</summary>
          <p>Any player can start the round. Everyone writes a “What if…” and an answer on one card. Shuffle as soon as everyone submits, or after two minutes if someone is still writing.</p>
        </details>
      </footer>
    </main>
  )
}

function RoomPage({ roomId, onLeave }) {
  const [credentials, setCredentials] = useState(() => readCredentials(roomId))
  const [nickname, setNickname] = useState('')
  const [roomAccessCode, setRoomAccessCode] = useState('')
  const [room, setRoom] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [socketStatus, setSocketStatus] = useState('connecting')
  const [now, setNow] = useState(0)
  const socketRef = useRef(null)
  const roomMenuRef = useRef(null)

  const joinUrl = useMemo(() => `${window.location.origin}/room/${roomId}`, [roomId])
  const monitorUrl = useMemo(() => `${joinUrl}/monitor`, [joinUrl])
  const myPlayer = room?.players.find((player) => player.id === credentials?.playerId)

  const refreshRoom = useCallback(async () => {
    const params = new URLSearchParams()
    if (credentials) {
      params.set('playerId', credentials.playerId)
      params.set('token', credentials.token)
    }
    const query = params.size ? `?${params}` : ''
    const response = await fetch(`/api/rooms/${roomId}${query}`)
    const payload = await readResponse(response)
    setRoom(payload.state)
    setError('')
  }, [credentials, roomId])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      refreshRoom()
        .catch((requestError) => {
          if (active) {
            setError(requestError.message)
          }
        })
        .finally(() => {
          if (active) {
            setLoading(false)
          }
        })
    }, 0)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [refreshRoom])

  useEffect(() => {
    if (!credentials) {
      return undefined
    }

    let retryTimer
    let retryDelay = 1000
    let stopped = false
    let socket

    function connect() {
      if (stopped) {
        return
      }
      setSocketStatus('connecting')
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const params = new URLSearchParams({
        playerId: credentials.playerId,
        token: credentials.token,
      })
      socket = new WebSocket(`${protocol}//${window.location.host}/api/rooms/${roomId}/connect?${params}`)
      socketRef.current = socket

      socket.onopen = () => {
        retryDelay = 1000
        setSocketStatus('connected')
        refreshRoom().catch((requestError) => setError(requestError.message))
      }
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data)
          if (message.type === 'state') {
            setRoom(message.state)
            setError('')
            if (message.state.phase === 'closed') {
              window.localStorage.removeItem(`${SESSION_PREFIX}${roomId}`)
              setCredentials(null)
              setSocketStatus('connected')
            }
          }
        } catch (parseError) {
          setError(`Could not read the room update: ${parseError.message}`)
        }
      }
      socket.onerror = () => setSocketStatus('disconnected')
      socket.onclose = () => {
        setSocketStatus('disconnected')
        if (!stopped) {
          retryTimer = window.setTimeout(connect, retryDelay)
          retryDelay = Math.min(retryDelay * 2, 5000)
        }
      }
    }

    retryTimer = window.setTimeout(connect, 0)
    return () => {
      stopped = true
      window.clearTimeout(retryTimer)
      socket?.close()
      socketRef.current = null
    }
  }, [credentials, refreshRoom, roomId])

  useEffect(() => {
    if (socketStatus === 'connected') {
      return undefined
    }
    const timer = window.setInterval(() => {
      refreshRoom().catch((requestError) => setError(requestError.message))
    }, 3000)
    return () => window.clearInterval(timer)
  }, [refreshRoom, socketStatus])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  async function act(action, details = {}) {
    setError('')
    try {
      const response = await fetch(`/api/rooms/${roomId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action,
          ...details,
          ...(credentials ?? {}),
        }),
      })
      const payload = await readResponse(response)
      if (action === 'join') {
        const nextCredentials = payload.player
        window.localStorage.setItem(
          `${SESSION_PREFIX}${roomId}`,
          JSON.stringify(nextCredentials),
        )
        setCredentials(nextCredentials)
      }
      if (payload.state) {
        setRoom(payload.state)
      }
      if (payload.warning) {
        setError(payload.warning)
      }
      if (action === 'delete-room') {
        window.localStorage.removeItem(`${SESSION_PREFIX}${roomId}`)
        socketRef.current?.close()
        setCredentials(null)
        setSocketStatus('connected')
      }
      if (action === 'leave') {
        window.localStorage.removeItem(`${SESSION_PREFIX}${roomId}`)
        socketRef.current?.close()
        onLeave()
      }
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(joinUrl)
      setError('')
    } catch (copyError) {
      setError(`Could not copy the invite link: ${copyError.message}`)
    }
  }

  async function copyMonitorLink() {
    try {
      await navigator.clipboard.writeText(monitorUrl)
      setError('')
    } catch (copyError) {
      setError(`Could not copy the monitor link: ${copyError.message}`)
    }
  }

  if (loading) {
    return <main className="loading-screen">Opening your room…</main>
  }

  if (error && !room) {
    return (
      <main className="error-screen">
        <p className="eyebrow">Room unavailable</p>
        <h1>We can’t open this room.</h1>
        <p>{error}</p>
        <button className="button button-primary" type="button" onClick={onLeave}>Back to home</button>
      </main>
    )
  }

  if (!room) {
    return <main className="loading-screen">Loading room…</main>
  }

  if (room.phase === 'closed') {
    return (
      <main className="error-screen">
        <p className="eyebrow">Room closed</p>
        <h1>This room is no longer available.</h1>
        <p>The room has been closed. Its saved data is retained.</p>
        <button className="button button-primary" type="button" onClick={onLeave}>Back to home</button>
      </main>
    )
  }

  if (!credentials || !myPlayer) {
    return (
      <main className="join-screen">
        <header className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">?</div>
          <span>what if?</span>
        </header>
        <section className="join-panel">
          <p className="eyebrow">You’re invited</p>
          <h1>Join the room</h1>
          <p>Pick a nickname so everyone knows who’s playing.</p>
          <form
            className="nickname-form"
            onSubmit={(event) => {
              event.preventDefault()
              if (!isValidName(nickname)) {
                setError(`Nicknames must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`)
                return
              }
              act('join', { nickname, accessCode: roomAccessCode })
            }}
          >
            <label htmlFor="nickname">Your nickname</label>
            <input
              id="nickname"
              autoComplete="nickname"
              maxLength={MAX_NAME_LENGTH}
              minLength={MIN_NAME_LENGTH}
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
              placeholder="e.g. Captain Maybe"
              required
            />
            {room.isPrivate && (
              <>
                <label htmlFor="private-room-code">Room access code</label>
                <input
                  id="private-room-code"
                  type="password"
                  autoComplete="current-password"
                  value={roomAccessCode}
                  onChange={(event) => setRoomAccessCode(event.target.value)}
                  required
                />
              </>
            )}
            <button className="button button-primary" type="submit">Join room</button>
          </form>
          {error && <p className="error-banner" role="alert">{error}</p>}
        </section>
      </main>
    )
  }

  const canStartRound = room.phase === 'lobby' && room.players.length >= 2
  const canResume = room.phase === 'paused'
    && room.players.some((player) => player.inRound)
    && room.players.filter((player) => player.inRound).every((player) => player.connected)

  return (
    <main
      className="room-shell"
      onClick={(event) => closeRoomMenuIfOutside(roomMenuRef.current, event.target)}
    >
      <header className="room-topbar">
        <button className="brand-lockup brand-button" type="button" onClick={onLeave}>
          <span className="brand-mark" aria-hidden="true">?</span>
          <span>what if?</span>
        </button>
        <div className="room-top-actions">
          <span className={`connection-indicator ${socketStatus}`}>
            <span aria-hidden="true" />
            {socketStatus === 'connected' ? 'Live room' : 'Reconnecting'}
          </span>
          <RoomMenu
            menuRef={roomMenuRef}
            room={room}
            me={myPlayer}
            now={now}
            onSetPlayOrder={(playerIds) => act('set-play-order', { playerIds })}
            onSetConfiguredOrder={(enabled) => act('set-play-order-mode', { enabled })}
            joinUrl={joinUrl}
            monitorUrl={monitorUrl}
            onCopy={copyInvite}
            onCopyMonitor={copyMonitorLink}
            onSkip={(targetPlayerId) => act('skip-player', { targetPlayerId })}
            onRemoveFromRound={(targetPlayerId) => act('remove-round-player', { targetPlayerId })}
            onRemoveFromRoom={(targetPlayerId) => act('remove-player', { targetPlayerId })}
            onLeave={() => act('leave')}
          />
        </div>
      </header>

      <div className="room-layout">
        <section className="game-column">
          <div className="room-heading">
            <div>
              <p className="eyebrow">{room.roomName} · ROOM {shortRoomId(room.id)}</p>
              <h1>{room.phase === 'lobby' ? 'The room is yours.' : `Round ${room.roundNumber}`}</h1>
            </div>
            <div className={`phase-pill phase-${room.phase}`}>
              <span className="phase-dot" />
              {phaseLabel(room.phase)}
            </div>
          </div>

          {error && <p className="error-banner" role="alert">{error}</p>}

          {room.phase === 'lobby' && (
            <LobbyPanel
              room={room}
              onStart={() => act('start-round')}
              onDelete={() => {
                if (window.confirm('Close this room for everyone? Players will lose access, but saved data will be retained.')) {
                  act('delete-room')
                }
              }}
              canStart={canStartRound}
            />
          )}

          {room.phase === 'submitting' && (
            <SubmissionPanel
              room={room}
              me={myPlayer}
              onSubmit={(question, answer) => act('submit', { question, answer })}
              onShuffle={() => act('shuffle-cards')}
            />
          )}

          {room.phase === 'revealing' && (
            <RevealPanel
              room={room}
              onReveal={(type) => act('reveal', { type })}
            />
          )}

          {room.phase === 'paused' && (
            <PausedPanel
              canResume={canResume}
              onResume={() => act('resume')}
            />
          )}

          {room.phase === 'completed' && (
            <CompletedPanel
              room={room}
              onNextRound={() => act('begin-next-round')}
              onEndGame={() => {
                if (window.confirm('End the game? Everyone will return to the lobby, where all completed rounds remain available to review.')) {
                  act('end-game')
                }
              }}
            />
          )}
        </section>

      </div>
    </main>
  )
}

export function ActiveRoomsDirectory({ rooms, roomListError, onRoomCreated }) {
  return (
    <>
      <div className="room-directory-heading">
        <div>
          <p className="eyebrow">Come play</p>
          <h2 id="room-directory-title">Active rooms</h2>
        </div>
        <span>{rooms.length} {rooms.length === 1 ? 'room' : 'rooms'}</span>
      </div>
      {roomListError && <p className="error-banner" role="alert">{roomListError}</p>}
      {rooms.length === 0 ? (
        <p className="room-directory-empty">No active rooms yet. Start one and invite your friends.</p>
      ) : (
        <table className="room-directory-table">
          <caption className="sr-only">Active rooms, player counts, status, and available actions.</caption>
          <thead>
            <tr>
              <th scope="col">Room</th>
              <th scope="col">Players</th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rooms.map((room) => {
              const canJoin = ['lobby', 'completed', 'submitting'].includes(room.phase)
              const roomName = room.roomName ?? `Room ${shortRoomId(room.roomId)}`
              return (
                <tr key={room.roomId}>
                  <td className="room-directory-name">
                    <span>
                      {roomName}
                      {room.isPrivate && <span className="room-lock" aria-label="Private room">🔒</span>}
                    </span>
                  </td>
                  <td data-label="Players">{room.playerCount} {room.playerCount === 1 ? 'player' : 'players'}</td>
                  <td className="room-directory-status" data-label="Status">{phaseLabel(room.phase)}</td>
                  <td className="room-directory-actions">
                    <button
                      className="button button-outline button-small"
                      type="button"
                      disabled={!canJoin}
                      onClick={() => onRoomCreated(room.roomId)}
                    >
                      Join room
                    </button>
                    <a
                      className="button button-outline button-small"
                      href={`/room/${room.roomId}/monitor`}
                      rel="noreferrer"
                      target="_blank"
                    >
                      View
                    </a>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </>
  )
}

function MonitorPage({ roomId, onLeave }) {
  const [monitorToken, setMonitorToken] = useState(null)
  const [monitorState, setMonitorState] = useState(null)
  const [accessCode, setAccessCode] = useState('')
  const [requiresCode, setRequiresCode] = useState(false)
  const [loading, setLoading] = useState(true)
  const [accessBusy, setAccessBusy] = useState(false)
  const [error, setError] = useState('')
  const [socketStatus, setSocketStatus] = useState('connecting')
  const storageKey = `what-if-monitor:${roomId}`

  const requestAccess = useCallback(async (suppliedCode = '') => {
    setAccessBusy(true)
    setError('')
    try {
      const response = await fetch(`/api/rooms/${roomId}/monitor`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ accessCode: suppliedCode }),
      })
      if (response.status === 403) {
        setRequiresCode(true)
        setError(suppliedCode ? 'The private room code is incorrect.' : '')
        return
      }
      const payload = await readResponse(response)
      window.sessionStorage.setItem(storageKey, payload.monitorToken)
      setMonitorToken(payload.monitorToken)
      setMonitorState(payload.state)
      setRequiresCode(false)
      setAccessCode('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
      setAccessBusy(false)
    }
  }, [roomId, storageKey])

  useEffect(() => {
    let active = true

    async function restoreMonitor() {
      const savedToken = window.sessionStorage.getItem(storageKey)
      if (savedToken) {
        const params = new URLSearchParams({ token: savedToken })
        const response = await fetch(`/api/rooms/${roomId}/monitor/state?${params}`)
        if (response.status === 401) {
          window.sessionStorage.removeItem(storageKey)
        } else {
          const payload = await readResponse(response)
          if (active) {
            setMonitorToken(savedToken)
            setMonitorState(payload.state)
            setLoading(false)
          }
          return
        }
      }
      if (active) {
        await requestAccess()
      }
    }

    restoreMonitor().catch((requestError) => {
      if (active) {
        setError(requestError.message)
        setLoading(false)
      }
    })
    return () => {
      active = false
    }
  }, [requestAccess, roomId, storageKey])

  useEffect(() => {
    if (!monitorToken) {
      return undefined
    }

    let stopped = false
    let retryTimer
    let retryDelay = 1000
    let socket

    function connect() {
      if (stopped) {
        return
      }
      setSocketStatus('connecting')
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const params = new URLSearchParams({ token: monitorToken })
      socket = new WebSocket(
        `${protocol}//${window.location.host}/api/rooms/${roomId}/monitor/connect?${params}`,
      )
      socket.onopen = () => {
        retryDelay = 1000
        setSocketStatus('connected')
      }
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data)
          if (message.type === 'state') {
            setMonitorState(message.state)
            setError('')
          }
        } catch (parseError) {
          setError(`Could not read the monitor update: ${parseError.message}`)
        }
      }
      socket.onerror = () => setSocketStatus('disconnected')
      socket.onclose = () => {
        setSocketStatus('disconnected')
        if (!stopped) {
          retryTimer = window.setTimeout(connect, retryDelay)
          retryDelay = Math.min(retryDelay * 2, 5000)
        }
      }
    }

    retryTimer = window.setTimeout(connect, 0)
    return () => {
      stopped = true
      window.clearTimeout(retryTimer)
      socket?.close()
    }
  }, [monitorToken, roomId])

  useEffect(() => {
    if (!monitorToken || socketStatus === 'connected') {
      return undefined
    }
    let requestInProgress = false
    const timer = window.setInterval(async () => {
      if (requestInProgress) {
        return
      }
      requestInProgress = true
      try {
        const params = new URLSearchParams({ token: monitorToken })
        const response = await fetch(`/api/rooms/${roomId}/monitor/state?${params}`)
        const payload = await readResponse(response)
        setMonitorState(payload.state)
        setError('')
      } catch (requestError) {
        setError(requestError.message)
      } finally {
        requestInProgress = false
      }
    }, 3000)
    return () => window.clearInterval(timer)
  }, [monitorToken, roomId, socketStatus])

  return (
    <main className="monitor-shell">
      <header className="monitor-topbar">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">?</div>
          <span>what if?</span>
        </div>
        <span className={`connection-indicator ${socketStatus}`}>
          <span aria-hidden="true" />
          {socketStatus === 'connected' ? 'Live display' : 'Reconnecting'}
        </span>
      </header>

      {loading && <p className="monitor-message">Opening room monitor…</p>}
      {!loading && requiresCode && (
        <section className="monitor-access">
          <p className="eyebrow">Private room monitor</p>
          <h1>Enter the room access code.</h1>
          <form
            className="nickname-form"
            onSubmit={(event) => {
              event.preventDefault()
              requestAccess(accessCode.trim())
            }}
          >
            <label htmlFor="monitor-access-code">Room access code</label>
            <input
              id="monitor-access-code"
              type="password"
              autoComplete="current-password"
              value={accessCode}
              onChange={(event) => setAccessCode(event.target.value)}
              required
            />
            <button className="button button-primary" type="submit" disabled={accessBusy}>
              {accessBusy ? 'Opening monitor…' : 'Open monitor'}
            </button>
          </form>
          {error && <p className="error-banner" role="alert">{error}</p>}
        </section>
      )}
      {!loading && !requiresCode && error && !monitorState && (
        <section className="monitor-access">
          <p className="eyebrow">Monitor unavailable</p>
          <h1>We can’t open this room monitor.</h1>
          <p className="error-banner" role="alert">{error}</p>
          <button className="button button-outline" type="button" onClick={onLeave}>
            Back to home
          </button>
        </section>
      )}
      {!loading && monitorState && (
        <>
          {error && <p className="error-banner" role="alert">{error}</p>}
          <MonitorDisplay state={monitorState} />
        </>
      )}
    </main>
  )
}

export function MonitorDisplay({ state }) {
  const roomName = state.roomName ?? `Room ${shortRoomId(state.id)}`
  const question = state.phase === 'completed'
    ? state.finalPair?.question ?? null
    : ['revealing', 'paused'].includes(state.phase)
      ? state.currentQuestion
      : null
  const answer = state.phase === 'completed'
    ? state.finalPair?.answer ?? null
    : ['revealing', 'paused'].includes(state.phase)
      ? state.currentAnswer
      : null

  return (
    <section className="monitor-display" aria-live="polite">
      <p className="eyebrow">{roomName} · ROOM MONITOR</p>
      <div className="monitor-status" role="status" aria-live="polite">
        {monitorStatus(state)}
      </div>
      <MonitorReveal question={question} answer={answer} />
      <MonitorRoster
        players={state.players}
        questionPlayerId={state.phase === 'revealing' ? state.currentQuestion?.playerId : null}
        answerPlayerId={state.phase === 'revealing' ? state.currentAnswer?.playerId : null}
        waitingForFirstReveal={state.phase === 'revealing' && !state.currentQuestion}
        showSubmissionStatus={state.phase === 'submitting'}
      />
    </section>
  )
}

function monitorStatus(state) {
  if (state.phase === 'lobby') {
    return 'Waiting for players to join'
  }
  if (state.phase === 'submitting') {
    if (state.allSubmitted) {
      return 'Everyone has submitted. Waiting for the cards to be shuffled.'
    }
    if (state.canShuffle) {
      return 'Shuffle is available. Players who submit before Shuffle is pressed can still join this round.'
    }
    return 'Please write a What If question and answer. Shuffle opens after two minutes once at least two cards have been submitted.'
  }
  if (state.phase === 'revealing') {
    if (!state.currentQuestion) {
      return 'Waiting for the first player'
    }
    if (state.currentAnswer) {
      return `Waiting on ${state.currentAnswer.playerNickname} to reveal their question.`
    }
    if (state.waitingForAnswer) {
      return `Waiting on ${state.waitingForAnswer} to reveal their answer.`
    }
    const nextAnswerPlayer = state.expectedAnswerPlayerId
      ? state.players.find((player) => player.id === state.expectedAnswerPlayerId)
      : null
    if (nextAnswerPlayer) {
      return `${nextAnswerPlayer.nickname}, you're up—let's hear your answer to ${state.currentQuestion.playerNickname}'s question!`
    }
    return `Waiting for someone to answer ${state.currentQuestion.playerNickname}'s question.`
  }
  if (state.phase === 'paused') {
    return 'Waiting for the game to resume'
  }
  if (state.phase === 'completed') {
    return "Great game... let's play another round"
  }
  return 'Room status unavailable'
}

function MonitorRoster({
  players,
  questionPlayerId,
  answerPlayerId,
  waitingForFirstReveal,
  showSubmissionStatus = false,
}) {
  return (
    <ul className="monitor-roster">
      {players.map((player) => {
        let chipState = 'is-inactive'
        let accessibleState = 'not taking a turn'
        if (showSubmissionStatus) {
          chipState = player.submitted ? 'is-submitted' : 'is-submission-pending'
          accessibleState = player.submitted ? 'submitted' : 'waiting to submit'
        } else if (!player.inRound) {
          accessibleState = 'sitting out this round'
        } else if (player.id === questionPlayerId) {
          chipState = 'is-question'
          accessibleState = 'asking a question'
        } else if (player.id === answerPlayerId) {
          chipState = 'is-active'
          accessibleState = 'answering'
        } else if (waitingForFirstReveal) {
          chipState = 'is-unrevealed'
          accessibleState = 'card not yet revealed'
        }

        return (
          <li
            key={player.id}
            className={`monitor-player-chip ${chipState}`}
            aria-label={`${player.nickname}, ${accessibleState}`}
          >
            <span className="monitor-player-name">{player.nickname}</span>
            {showSubmissionStatus && (
              <span className={player.submitted ? 'monitor-submitted' : 'monitor-pending'}>
                {player.submitted ? 'Card submitted' : 'Still writing'}
              </span>
            )}
            {!player.inRound && (
              <span className="monitor-pending">Sitting out this round</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function MonitorReveal({ question, answer }) {
  return (
    <div className="monitor-reveal" role="group" aria-label="Question and answer card">
      <div className="monitor-field">
        <span className="monitor-field-label">
          QUESTION{question ? ` · ${question.playerNickname}` : ''}
        </span>
        <p>{question?.text}</p>
      </div>
      <div className="monitor-field monitor-answer">
        <span className="monitor-field-label">
          ANSWER{answer ? ` · ${answer.playerNickname}` : ''}
        </span>
        <p>{answer?.text}</p>
      </div>
    </div>
  )
}

function LobbyPanel({ room, onStart, onDelete, canStart }) {
  return (
    <section className="stage-card">
      <span className="stage-number">01 / START ROUND</span>
      <h2>{room.gameEnded ? 'The game has ended.' : 'Ready to begin?'}</h2>
      <p className="stage-copy">
        {room.gameEnded
          ? 'The room is still open. Review completed rounds or start another round.'
          : 'Any player can start when at least two players are in the room. More people can join until cards are shuffled.'}
      </p>
      <div className="stage-action-row">
        <button
          className="button button-dark"
          type="button"
          disabled={!canStart}
          onClick={onStart}
        >
          Start round
        </button>
      </div>
      {!canStart && (
        <p className="helper-text">
          {room.players.length < 2
            ? 'Invite at least one more player to begin.'
            : 'Waiting for another active player to join.'}
        </p>
      )}
      <RoundHistory history={room.history} />
      {room.gameEnded && (
        <button className="button button-danger" type="button" onClick={onDelete}>
          Delete room
        </button>
      )}
    </section>
  )
}

export function SubmissionPanel({ room, me, onSubmit, onShuffle }) {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const canShuffleCards = room.canShuffle && room.canManagePlayOrder

  if (!room.inRound) {
    return (
      <section className="stage-card">
        <span className="stage-number">02 / WRITE A CARD</span>
        <h2>You’re sitting out this round.</h2>
        <p className="stage-copy">
          Reconnect before the cards are shuffled to rejoin this round and submit your card.
        </p>
      </section>
    )
  }

  if (me.submitted) {
    return (
      <section className="stage-card">
        <RoundTabs activeTab="card" tabs={[{ id: 'card', label: 'Your card' }]} />
        <div id="round-card-panel" role="tabpanel" aria-labelledby="round-card-tab">
          <span className="stage-number">02 / WRITE A CARD</span>
          <h2>Your card is in the basket.</h2>
          <p className="stage-copy">
            {room.allSubmitted
              ? room.canManagePlayOrder
                ? 'Everyone has submitted. Shuffle the cards to begin the reveal.'
                : `Everyone has submitted. Waiting for ${nicknameFor(room, room.orderControllerId)} to shuffle the cards.`
              : room.canShuffle
                ? room.canManagePlayOrder
                  ? 'The two-minute wait has passed. Shuffle now to begin with submitted cards; anyone who submits before you shuffle will still join.'
                  : `Shuffle is available. Waiting for ${nicknameFor(room, room.orderControllerId)} to shuffle; players who submit before then can still join.`
              : 'Your Question and Answer are hidden from the room until they are revealed.'}
          </p>
          <div className="waiting-row">
            <span className="waiting-spinner" aria-hidden="true" />
            <span>{room.players.filter((player) => player.submitted).length} of {room.players.length} cards submitted</span>
          </div>
          {canShuffleCards && (
            <div className="stage-action-row">
              <button className="button button-primary" type="button" onClick={onShuffle}>
                Shuffle cards
              </button>
            </div>
          )}
        </div>
      </section>
    )
  }

  return (
    <section className="stage-card">
      <RoundTabs activeTab="card" tabs={[{ id: 'card', label: 'Your card' }]} />
      <div id="round-card-panel" role="tabpanel" aria-labelledby="round-card-tab">
        <span className="stage-number">02 / WRITE A CARD</span>
        <h2>What if… you wrote the next surprise?</h2>
        <p className="stage-copy">Write both parts on one card. Keep it short, and keep it kind.</p>
        <form
          className="card-form"
          onSubmit={async (event) => {
            event.preventDefault()
            setSubmitting(true)
            const cleanQuestion = question.trim()
            const fullQuestion = /^what if(?:\s|[.!?…]|$)/i.test(cleanQuestion)
              ? cleanQuestion
              : `What if ${cleanQuestion}`
            await onSubmit(fullQuestion, answer)
            setSubmitting(false)
          }}
        >
          <label htmlFor="question">Question</label>
          <div className="input-prefix">
            <span aria-hidden="true">What if</span>
            <input
              id="question"
              maxLength={MAX_FIELD_LENGTH - 8}
              value={question}
              onChange={(event) => setQuestion(event.target.value.replace(/^what if\s*/i, ''))}
              placeholder="animals could talk?"
              required
            />
          </div>
          <label htmlFor="answer">Answer</label>
          <textarea
            id="answer"
            maxLength={MAX_FIELD_LENGTH}
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            placeholder="Then the moon would be made of cheese."
            rows={3}
            required
          />
          <div className="form-footer">
            <span>Answers are best in one short sentence.</span>
            <button className="button button-primary" type="submit" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit card'}
            </button>
          </div>
        </form>
        <p className="helper-text">
          {room.players.filter((player) => player.submitted).length} of {room.players.length} players have submitted
        </p>
        {room.canShuffle && !room.allSubmitted && (
          <p className="helper-text">
            Submit before {room.canManagePlayOrder ? 'you shuffle' : `${nicknameFor(room, room.orderControllerId)} shuffles`} to take part in this round.
          </p>
        )}
        {!room.canShuffle && (
          <p className="helper-text">
            Shuffle becomes available after two minutes if anyone has not submitted, once at least two cards are in.
          </p>
        )}
        {canShuffleCards && (
          <div className="stage-action-row">
            <button className="button button-primary" type="button" onClick={onShuffle}>
              Shuffle cards
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

export function RevealPanel({ room, onReveal }) {
  const [activeTab, setActiveTab] = useState('card')
  const action = room.nextReveal
  const currentReveal = room.reveals.at(-1)
  const privateField = getRevealCardField(room)
  const displayedField = privateField ?? currentReveal
  const questionCount = room.reveals.filter((reveal) => reveal.type === 'question').length
  const firstRoundPlayerId = room.playOrder?.find((playerId) => room.players.some(
    (player) => player.id === playerId && player.inRound,
  ))
  const headline = !room.starterId
    ? room.roundUsesConfiguredOrder
      ? room.canGo
        ? 'Your turn to reveal the opening Question.'
        : `${nicknameFor(room, firstRoundPlayerId)} is up first—let's hear the opening question!`
      : "Who's ready to kick things off with the first question?"
    : action?.type === 'question'
      ? room.canQuestion
        ? 'Your turn to reveal your Question.'
        : `${nicknameFor(room, action.playerId)} has the answer—let's hear their question!`
      : action?.type === 'answer'
        ? room.canAnswer
          ? 'Your turn to reveal the final Answer.'
          : `${nicknameFor(room, action.playerId)} is up for the final answer—let's hear it!`
        : room.expectedAnswerPlayerId
          ? room.canAnswer
            ? 'Your turn to reveal the Answer.'
            : `${nicknameFor(room, room.expectedAnswerPlayerId)} is up next—let's hear the answer!`
          : room.canAnswer
            ? 'Ready to reveal an Answer? You can claim the turn.'
            : "Who's ready to reveal an answer next?"

  if (!room.inRound) {
    return (
      <section className="stage-card reveal-stage">
        <span className="stage-number">03 / ROUND IN PROGRESS</span>
        <h2>You’re sitting out this round.</h2>
        <p className="stage-copy">
          Your card was not submitted before Shuffle. You’ll be able to play in the next round.
        </p>
      </section>
    )
  }

  return (
    <section className="stage-card reveal-stage">
      <RoundTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'card', label: 'Your card' },
          { id: 'progress', label: 'Progress' },
        ]}
      />
      <div
        id="round-card-panel"
        role="tabpanel"
        aria-labelledby="round-card-tab"
        hidden={activeTab !== 'card'}
      >
        <span className="stage-number">03 / READ THE ROOM</span>
        <h2>{headline}</h2>
        <p className="stage-copy">
          {room.canGo
            ? room.roundUsesConfiguredOrder
              ? 'Reveal your Question to start the round.'
              : 'Choose Reveal Question. The first player to select it starts the round.'
            : !room.starterId && room.roundUsesConfiguredOrder
              ? `Waiting for ${nicknameFor(room, firstRoundPlayerId)} to reveal the first Question.`
            : action?.type === 'question'
              ? `${nicknameFor(room, action.playerId)} is reading an Answer privately.`
              : action?.type === 'answer'
                ? room.canAnswer
                  ? 'Reveal the final Answer on the monitor to complete the round.'
                  : `${nicknameFor(room, action.playerId)} is reading the final Answer privately.`
                : room.canAnswer
                    ? room.roundUsesConfiguredOrder
                      ? 'Your assigned-card Answer stays private until you reveal it.'
                    : 'The first eligible player to reveal the Answer gets to read it.'
                  : room.roundUsesConfiguredOrder && room.expectedAnswerPlayerId
                    ? `Waiting for ${nicknameFor(room, room.expectedAnswerPlayerId)} to reveal the Answer.`
                    : 'Waiting for an eligible player to reveal the Answer.'}
        </p>

        {displayedField && (
          <div className={`current-reveal reveal-${displayedField.type}`} aria-live="polite" aria-atomic="true">
            <span className="reveal-label">
              {displayedField.type === 'question' ? 'QUESTION' : 'ANSWER'}
              <CardAttribution
                playedBy={privateField ? nicknameFor(room, room.myPlayerId) : currentReveal?.nickname}
                writtenBy={displayedField.authorNickname}
              />
            </span>
            <p>{displayedField.text}</p>
          </div>
        )}

        {room.canGo && (
          <button className="button button-primary reveal-button" type="button" onClick={() => onReveal('go')}>
            Reveal Question
          </button>
        )}
        {room.canAnswer && (
          <button className="button button-primary reveal-button" type="button" onClick={() => onReveal('answer')}>
            Reveal Answer
          </button>
        )}
        {room.canQuestion && (
          <button className="button button-primary reveal-button" type="button" onClick={() => onReveal('question')}>
            Reveal Question
          </button>
        )}
        {!room.canGo && !room.canAnswer && !room.canQuestion && action && (
          <div className="waiting-row">
            <span className="waiting-spinner" aria-hidden="true" />
            <span>
              Waiting for {nicknameFor(room, action.playerId)} to
              {action.type === 'question'
                ? ' reveal their Question…'
                : action.type === 'answer'
                  ? ' reveal the final Answer…'
                  : ' reveal the Answer…'}
            </span>
          </div>
        )}
        {room.canQuestion && (
          <p className="turn-hint">
            Your answer is private. Reveal Question when you are ready to share it with the room.
          </p>
        )}
      </div>
      <div
        id="round-progress-panel"
        role="tabpanel"
        aria-labelledby="round-progress-tab"
        hidden={activeTab !== 'progress'}
      >
        <span className="stage-number">ROUND PROGRESS</span>
        <h2>{questionCount} {questionCount === 1 ? 'question' : 'questions'} revealed</h2>
        <p className="stage-copy" aria-live="polite">
          {room.canGo
            ? room.roundUsesConfiguredOrder
              ? 'The first participating player in the configured order may reveal the first Question.'
              : 'Any player may reveal the first Question to start.'
            : !room.starterId && room.roundUsesConfiguredOrder
              ? `Waiting for ${nicknameFor(room, firstRoundPlayerId)} to reveal the first Question.`
            : action
              ? action.type === 'question'
                ? `${nicknameFor(room, action.playerId)} is reading an Answer and can then reveal their Question.`
                : `${nicknameFor(room, action.playerId)} can reveal the final Answer to complete the round.`
              : room.canAnswer
                ? room.roundUsesConfiguredOrder
                  ? 'The next player in the configured order may reveal the Answer.'
                  : 'Answer is open to players who have not taken a turn.'
                : room.roundUsesConfiguredOrder && room.expectedAnswerPlayerId
                  ? `Waiting for ${nicknameFor(room, room.expectedAnswerPlayerId)} to reveal the Answer.`
                  : 'Waiting for the next eligible player.'}
        </p>
        {room.reveals.length > 0 ? (
          <ol className="reveal-list" aria-label="Revealed questions in order">
            {room.reveals.map((reveal, index) => (
              <li className={`reveal-item reveal-${reveal.type}`} key={`${index}-${reveal.playerId}`}>
                <span className="reveal-index">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <span className="reveal-label">
                    {reveal.type === 'question' ? 'QUESTION' : 'ANSWER'}
                    <CardAttribution playedBy={reveal.nickname} writtenBy={reveal.authorNickname} />
                  </span>
                  <p>{reveal.text}</p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="helper-text">Questions appear here as they are revealed. Answers stay private until the round completes.</p>
        )}
      </div>
    </section>
  )
}

function RoundTabs({ activeTab, onChange, tabs }) {
  const tabRefs = useRef({})

  function handleKeyDown(event, tabIndex) {
    let nextIndex
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (tabIndex + 1) % tabs.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (tabIndex - 1 + tabs.length) % tabs.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1
    }

    if (nextIndex !== undefined) {
      event.preventDefault()
      const nextTab = tabs[nextIndex]
      onChange?.(nextTab.id)
      tabRefs.current[nextTab.id]?.focus()
    }
  }

  return (
    <div className="round-tabs" role="tablist" aria-label="Round view">
      {tabs.map((tab, index) => (
        <button
          aria-controls={`round-${tab.id}-panel`}
          aria-selected={activeTab === tab.id}
          className="round-tab"
          id={`round-${tab.id}-tab`}
          key={tab.id}
          onClick={() => onChange?.(tab.id)}
          onKeyDown={(event) => handleKeyDown(event, index)}
          ref={(element) => { tabRefs.current[tab.id] = element }}
          role="tab"
          tabIndex={activeTab === tab.id ? 0 : -1}
          type="button"
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

function PausedPanel({ canResume, onResume }) {
  return (
    <section className="stage-card paused-stage">
      <span className="stage-number">ROUND PAUSED</span>
      <h2>Let’s get everyone back on the same page.</h2>
      <p className="stage-copy">
        A player was disconnected for more than 30 seconds. They can still reconnect until
        an active player removes them. Any active player can resume once everyone remaining is connected.
      </p>
      <div className="stage-action-row">
        <button className="button button-dark" type="button" disabled={!canResume} onClick={onResume}>
          Resume round
        </button>
      </div>
      {!canResume && <p className="helper-text">Waiting for all remaining players to reconnect.</p>}
    </section>
  )
}

function CompletedPanel({ room, onNextRound, onEndGame }) {
  const [reviewing, setReviewing] = useState(false)
  const finalAnswer = getCompletedFinalAnswer(room)
  const canStartNextRound = room.players.length >= 2

  return (
    <section className="stage-card completed-stage">
      <span className="stage-number">{reviewing ? 'ROUND REVIEW' : 'ROUND COMPLETE'}</span>
      <h2>{reviewing ? 'Review the round.' : 'That was a good what-if.'}</h2>
      <p className="stage-copy">
        {reviewing
          ? 'This review is only visible to you. Choose what happens next when you are ready.'
          : 'Choose to review the round, start another round, or end the game.'}
      </p>
      {finalAnswer && !reviewing && (
        <div className="current-reveal reveal-answer" aria-live="polite" aria-atomic="true">
          <span className="reveal-label">
            FINAL ANSWER
            <CardAttribution
              playedBy={finalAnswer.nickname}
              writtenBy={finalAnswer.authorNickname}
            />
          </span>
          <p>{finalAnswer.text}</p>
        </div>
      )}
      {reviewing && <RevealPairs reveals={room.reveals} />}
      <div className="stage-action-row round-end-actions">
        {!reviewing && (
          <button className="button button-outline" type="button" onClick={() => setReviewing(true)}>
            Review round
          </button>
        )}
        <button
          className="button button-primary"
          type="button"
          disabled={!canStartNextRound}
          onClick={onNextRound}
        >
          New Round
        </button>
        <button className="button button-outline" type="button" onClick={onEndGame}>
          End Game
        </button>
      </div>
      <p className="helper-text">
        {canStartNextRound
          ? 'New Round starts card submission right away. Players can join until cards are shuffled.'
          : 'Invite at least one more player before starting the next round.'}
      </p>
    </section>
  )
}

function RoundHistory({ history }) {
  if (!history?.length) {
    return null
  }
  return (
    <details className="round-history">
      <summary>Review completed rounds ({history.length})</summary>
      <div className="round-history-list">
        {[...history].reverse().map((round) => (
          <section className="round-history-item" key={round.roundNumber}>
            <h3>Round {round.roundNumber}</h3>
            <RevealPairs reveals={round.reveals} />
          </section>
        ))}
      </div>
    </details>
  )
}

function CardAttribution({ playedBy, writtenBy }) {
  return (
    <>
      {' · CARD PLAYED BY '}
      {playedBy ?? 'PLAYER UNAVAILABLE'}
      {' · WRITTEN BY '}
      {writtenBy ?? 'AUTHOR UNAVAILABLE'}
    </>
  )
}

export function RevealPairs({ reveals }) {
  const pairs = pairRevealsBySequence(reveals)

  return (
    <ol className="reveal-list reveal-pair-list">
      {pairs.map(({ question, answer }, index) => (
        <li className="reveal-item reveal-pair" key={`${index}-${question.playerId}`}>
          <span className="reveal-index">{String(index + 1).padStart(2, '0')}</span>
          <div className="reveal-pair-fields">
            <div className="reveal-pair-field">
              <span className="reveal-label">
                QUESTION
                <CardAttribution playedBy={question.nickname} writtenBy={question.authorNickname} />
              </span>
              <p>{question.text}</p>
            </div>
            <div className="reveal-pair-field reveal-answer">
              <span className="reveal-label">
                NEXT ANSWER
                <CardAttribution playedBy={answer.nickname} writtenBy={answer.authorNickname} />
              </span>
              <p>{answer.text}</p>
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}

function RoomMenu({
  menuRef,
  room,
  me,
  now,
  onSetPlayOrder,
  onSetConfiguredOrder,
  joinUrl,
  monitorUrl,
  onCopy,
  onCopyMonitor,
  onSkip,
  onRemoveFromRound,
  onRemoveFromRoom,
  onLeave,
}) {
  const exitLabel = room.phase === 'completed' ? 'Return to lobby' : 'Leave game'

  return (
    <details className="room-menu" ref={menuRef}>
      <summary aria-label="Open room menu" title="Room menu">
        <span aria-hidden="true">☰</span>
      </summary>
      <div className="room-menu-panel">
        <InviteCard joinUrl={joinUrl} onCopy={onCopy} />
        <MonitorCard monitorUrl={monitorUrl} onCopy={onCopyMonitor} />
        <PlayersCard
          players={room.players}
          me={me}
          now={now}
          phase={room.phase}
          playOrder={room.playOrder}
          canManagePlayOrder={room.canManagePlayOrder}
          useConfiguredOrder={room.useConfiguredOrder}
          roundUsesConfiguredOrder={room.roundUsesConfiguredOrder}
          expectedAnswerPlayerId={room.expectedAnswerPlayerId}
          onSetPlayOrder={onSetPlayOrder}
          onSetConfiguredOrder={onSetConfiguredOrder}
          onSkip={onSkip}
          onRemoveFromRound={onRemoveFromRound}
          onRemoveFromRoom={onRemoveFromRoom}
        />
        <button className="button button-danger button-full" type="button" onClick={onLeave}>
          {exitLabel}
        </button>
      </div>
    </details>
  )
}

function MonitorCard({ monitorUrl, onCopy }) {
  return (
    <section className="sidebar-card">
      <div className="sidebar-card-heading">
        <div>
          <p className="eyebrow">For the shared screen</p>
          <h2>Room monitor</h2>
        </div>
        <span className="sidebar-icon" aria-hidden="true">▣</span>
      </div>
      <p className="qr-help">A live display only. It won’t join as a player.</p>
      <a
        className="button button-outline button-full"
        href={monitorUrl}
        rel="noreferrer"
        target="_blank"
      >
        Open room monitor
      </a>
      <button className="button button-outline button-full" type="button" onClick={onCopy}>
        Copy monitor link
      </button>
    </section>
  )
}

function InviteCard({ joinUrl, onCopy }) {
  return (
    <section className="sidebar-card invite-card">
      <div className="sidebar-card-heading">
        <div>
          <p className="eyebrow">Bring everyone in</p>
          <h2>Share this room</h2>
        </div>
        <span className="sidebar-icon" aria-hidden="true">⌁</span>
      </div>
      <div className="qr-frame">
        <QRCodeSVG value={joinUrl} size={160} bgColor="#ffffff" fgColor="#20201f" level="M" />
      </div>
      <p className="qr-help">Scan the code to join on another device.</p>
      <p className="room-code">{new URL(joinUrl).pathname.split('/').pop()}</p>
      <button className="button button-outline button-full" type="button" onClick={onCopy}>
        Copy invite link
      </button>
    </section>
  )
}

function PlayersCard({
  players,
  me,
  now,
  phase,
  playOrder,
  canManagePlayOrder,
  useConfiguredOrder,
  roundUsesConfiguredOrder,
  expectedAnswerPlayerId,
  onSetPlayOrder,
  onSetConfiguredOrder,
  onSkip,
  onRemoveFromRound,
  onRemoveFromRoom,
}) {
  const orderedPlayers = orderPlayers(players, playOrder)

  return (
    <section className="sidebar-card players-card">
      <div className="sidebar-card-heading">
        <div>
          <p className="eyebrow">The group</p>
          <h2>Players <span className="player-count">{players.length}</span></h2>
        </div>
        <span className="sidebar-icon" aria-hidden="true">◉</span>
      </div>
      {canManagePlayOrder && (
        <div className="play-order-controls">
          <label className="play-order-toggle">
            <input
              type="checkbox"
              checked={useConfiguredOrder}
              onChange={(event) => onSetConfiguredOrder(event.target.checked)}
            />
            <span>Use configured play order</span>
          </label>
          <p className="helper-text">
            {useConfiguredOrder
              ? 'Players take turns in the order below.'
              : 'Any player can claim an available turn.'}
          </p>
        </div>
      )}
      {phase === 'revealing' && roundUsesConfiguredOrder && expectedAnswerPlayerId && (
        <p className="helper-text" aria-live="polite">
          Next to answer: {players.find((player) => player.id === expectedAnswerPlayerId)?.nickname ?? 'a player'}
        </p>
      )}
      <ul className="player-list">
        {orderedPlayers.map((player, index) => {
          const timedOut = !player.connected
            && player.disconnectedAt
            && now - player.disconnectedAt >= RECONNECT_GRACE_MS
          return (
            <li className="player-row" key={player.id}>
              <span className={`avatar avatar-${index % 5}`}>{player.nickname.charAt(0).toUpperCase()}</span>
              <span className="player-name">
                <span>{player.nickname}{player.id === me.id ? ' (you)' : ''}</span>
                <span className="player-status">
                  {!player.inRound
                    ? 'Sitting out this round'
                    : !player.connected
                      ? timedOut ? 'Disconnected' : 'Reconnecting'
                      : player.submitted ? 'Card submitted' : 'In the room'}
                </span>
                {canManagePlayOrder && (
                  <span className="play-order-actions">
                    <button
                      className="button button-small button-outline remove-player-button"
                      type="button"
                      aria-label={`Move ${player.nickname} up`}
                      disabled={index === 0}
                      onClick={() => onSetPlayOrder(movePlayer(orderedPlayers, index, -1))}
                    >
                      Up
                    </button>
                    <button
                      className="button button-small button-outline remove-player-button"
                      type="button"
                      aria-label={`Move ${player.nickname} down`}
                      disabled={index === orderedPlayers.length - 1}
                      onClick={() => onSetPlayOrder(movePlayer(orderedPlayers, index, 1))}
                    >
                      Down
                    </button>
                  </span>
                )}
                {timedOut && (
                  <span className="disconnect-actions">
                    {player.canSkip && (
                      <button
                        className="button button-small button-outline remove-player-button"
                        type="button"
                        onClick={() => onSkip(player.id)}
                      >
                        {player.deferred ? 'Skip again' : 'Skip turn'}
                      </button>
                    )}
                    {player.inRound && ['submitting', 'revealing', 'paused'].includes(phase) && (
                      <button
                        className="button button-small button-outline remove-player-button"
                        type="button"
                        onClick={() => onRemoveFromRound(player.id)}
                      >
                        Remove from round
                      </button>
                    )}
                    <button
                      className="button button-small button-outline remove-player-button"
                      type="button"
                      onClick={() => onRemoveFromRoom(player.id)}
                    >
                      Remove from room
                    </button>
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function orderPlayers(players, playOrder = []) {
  const playerById = new Map(players.map((player) => [player.id, player]))
  const ordered = playOrder.map((playerId) => playerById.get(playerId)).filter(Boolean)
  const orderedIds = new Set(ordered.map((player) => player.id))
  return [...ordered, ...players.filter((player) => !orderedIds.has(player.id))]
}

function movePlayer(players, index, offset) {
  const destination = index + offset
  if (destination < 0 || destination >= players.length) {
    return players.map((player) => player.id)
  }
  const nextPlayers = [...players]
  ;[nextPlayers[index], nextPlayers[destination]] = [nextPlayers[destination], nextPlayers[index]]
  return nextPlayers.map((player) => player.id)
}

function getRouteFromPath() {
  const match = window.location.pathname.match(/^\/room\/([0-9a-f-]{36})(?:\/(monitor))?\/?$/i)
  return {
    roomId: match?.[1] ?? null,
    isMonitor: match?.[2]?.toLowerCase() === 'monitor',
  }
}

function readCredentials(roomId) {
  try {
    const value = window.localStorage.getItem(`${SESSION_PREFIX}${roomId}`)
    if (!value) {
      return null
    }
    const credentials = JSON.parse(value)
    return credentials.playerId && credentials.token ? credentials : null
  } catch {
    window.localStorage.removeItem(`${SESSION_PREFIX}${roomId}`)
    return null
  }
}

async function readResponse(response) {
  let payload
  try {
    payload = await response.json()
  } catch {
    throw new Error(`The server returned an unreadable response (${response.status}).`)
  }
  if (!response.ok) {
    throw new Error(payload.error ?? `Request failed (${response.status}).`)
  }
  return payload
}

function nicknameFor(room, playerId) {
  return room.players.find((player) => player.id === playerId)?.nickname ?? 'A player'
}

function shortRoomId(id) {
  return id.slice(0, 8).toUpperCase()
}

function phaseLabel(phase) {
  return {
    lobby: 'Lobby',
    submitting: 'Writing cards',
    revealing: 'Reveal round',
    paused: 'Paused',
    completed: 'Between rounds',
  }[phase] ?? phase
}

function isValidName(value) {
  const length = [...value.trim()].length
  return length >= MIN_NAME_LENGTH && length <= MAX_NAME_LENGTH
}

export default App
