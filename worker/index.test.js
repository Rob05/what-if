import { describe, expect, it } from 'vitest'
import worker, { Room, RoomDirectory } from './index.js'

class MemoryStorage {
  constructor() {
    this.values = new Map()
  }

  async get(key) {
    return this.values.get(key)
  }

  async put(key, value) {
    this.values.set(key, structuredClone(value))
  }

  async delete(key) {
    this.values.delete(key)
  }

  async deleteAll() {
    this.values.clear()
  }

  async setAlarm(time) {
    this.alarmAt = time
  }

  async deleteAlarm() {
    this.alarmAt = null
  }
}

function createContext() {
  const storage = new MemoryStorage()
  return {
    storage,
    blockConcurrencyWhile: (operation) => operation(),
    getWebSockets: () => [],
  }
}

function createDirectoryBinding(directory) {
  return {
    idFromName: (name) => name,
    get: () => ({ fetch: (request, init) => directory.fetch(new Request(request, init)) }),
  }
}

function createRoomBinding(directory) {
  const rooms = new Map()
  return {
    idFromName: (name) => name,
    get: (roomId) => {
      if (!rooms.has(roomId)) {
        rooms.set(roomId, new Room(createContext(), {
          ROOM_DIRECTORY: createDirectoryBinding(directory),
        }))
      }
      const room = rooms.get(roomId)
      return { fetch: (request, init) => room.fetch(new Request(request, init)) }
    },
  }
}

describe('active room directory', () => {
  it('requires valid room and creator names when creating a room', async () => {
    const shortRoomName = await worker.fetch(new Request('https://game.test/api/rooms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ roomName: 'abc', nickname: 'Creator' }),
    }), {})
    const shortNickname = await worker.fetch(new Request('https://game.test/api/rooms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ roomName: 'Party Room', nickname: 'abc' }),
    }), {})

    expect(shortRoomName.status).toBe(400)
    expect(await shortRoomName.json()).toEqual({
      error: 'Room names must be between 4 and 39 characters.',
    })
    expect(shortNickname.status).toBe(400)
    expect(await shortNickname.json()).toEqual({
      error: 'Nicknames must be between 4 and 39 characters.',
    })
  })

  it('rejects private room codes shorter than five characters at the API boundary', async () => {
    const response = await worker.fetch(new Request('https://game.test/api/rooms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomName: 'Private Table',
        nickname: 'Private Host',
        isPrivate: true,
        accessCode: 'four',
      }),
    }), {})

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'Private room codes must be at least 5 characters.',
    })
  })

  it('lists only occupied open rooms and exposes only room access metadata', async () => {
    const ctx = createContext()
    const directory = new RoomDirectory(ctx)
    await directory.fetch(new Request('https://directory.internal/rooms', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomId: '00000000-0000-0000-0000-000000000001',
        roomName: 'Private Table',
        isPrivate: true,
        phase: 'lobby',
        playerCount: 2,
        createdAt: 1,
        accessCode: 'not-listed',
      }),
    }))
    await directory.fetch(new Request('https://directory.internal/rooms', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomId: '00000000-0000-0000-0000-000000000002',
        roomName: 'Empty Room',
        isPrivate: false,
        phase: 'lobby',
        playerCount: 0,
        createdAt: 2,
      }),
    }))
    const response = await directory.fetch(new Request('https://directory.internal/rooms'))
    const { rooms } = await response.json()

    expect(rooms).toEqual([{
      roomId: '00000000-0000-0000-0000-000000000001',
      roomName: 'Private Table',
      isPrivate: true,
      phase: 'lobby',
      playerCount: 2,
      createdAt: 1,
    }])
  })

  it('requires the private room code and does not expose private room state before joining', async () => {
    const directory = new RoomDirectory(createContext())
    const env = { ROOM_DIRECTORY: createDirectoryBinding(directory) }
    const room = new Room(createContext(), env)
    const roomId = '00000000-0000-0000-0000-000000000003'

    await room.fetch(new Request('https://room.internal/init', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomId,
        roomName: 'Private Table',
        nickname: 'Private Host',
        accessCode: 'private code',
      }),
    }))

    const publicState = await room.fetch(new Request('https://room.internal/state'))
    expect(await publicState.json()).toEqual({
      state: { id: roomId, roomName: 'Private Table', phase: 'lobby', isPrivate: true, players: [] },
    })

    const wrongCode = await room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'join', nickname: 'Guest', accessCode: 'incorrect' }),
    }))
    expect(wrongCode.status).toBe(403)

    const accepted = await room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'join', nickname: 'Guest', accessCode: 'private code' }),
    }))
    expect(accepted.status).toBe(201)
    const { state } = await accepted.json()
    expect(state.players).toHaveLength(2)
    expect(state).not.toHaveProperty('accessCode')
    expect(state.isPrivate).toBe(true)

    const listing = await directory.fetch(new Request('https://directory.internal/rooms'))
    const { rooms } = await listing.json()
    expect(rooms).toMatchObject([{
      roomId,
      roomName: 'Private Table',
      isPrivate: true,
      playerCount: 2,
      phase: 'lobby',
    }])
    expect(JSON.stringify(rooms)).not.toContain('private code')
  })

  it('keeps public room joins available without an access code', async () => {
    const directory = new RoomDirectory(createContext())
    const room = new Room(createContext(), {
      ROOM_DIRECTORY: createDirectoryBinding(directory),
    })

    await room.fetch(new Request('https://room.internal/init', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomId: '00000000-0000-0000-0000-000000000004',
        roomName: 'Public Table',
        nickname: 'Public Host',
      }),
    }))
    const response = await room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'join', nickname: 'Guest' }),
    }))

    expect(response.status).toBe(201)
    expect((await response.json()).state.isPrivate).toBe(false)
  })

  it('lets the creator manage play order and temporarily hands over control after disconnect', async () => {
    const directory = new RoomDirectory(createContext())
    const ctx = createContext()
    const room = new Room(ctx, {
      ROOM_DIRECTORY: createDirectoryBinding(directory),
    })
    const initialized = await room.fetch(new Request('https://room.internal/init', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomId: '00000000-0000-0000-0000-000000000020',
        roomName: 'Order Room',
        nickname: 'Creator',
      }),
    }))
    const { player: creator } = await initialized.json()
    const joined = await room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'join', nickname: 'Guest Player' }),
    }))
    const { player: guest } = await joined.json()
    const lateJoin = await room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'join', nickname: 'Late Player' }),
    }))
    const { player: latePlayer } = await lateJoin.json()
    for (const player of room.room.players) {
      player.connected = true
      player.disconnectedAt = null
    }

    const act = (player, action, fields = {}) => room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, ...player, ...fields }),
    }))
    const stateFor = async (player) => {
      const response = await room.fetch(new Request(
        `https://room.internal/state?playerId=${player.playerId}&token=${player.token}`,
      ))
      return (await response.json()).state
    }

    const initialState = await stateFor(creator)
    expect(initialState.useConfiguredOrder).toBe(true)
    expect(initialState.playOrder).toEqual([creator.playerId, guest.playerId, latePlayer.playerId])
    expect(initialState.canManagePlayOrder).toBe(true)
    expect((await stateFor(guest)).canManagePlayOrder).toBe(false)

    const unauthorized = await act(guest, 'set-play-order', {
      playerIds: [guest.playerId, creator.playerId, latePlayer.playerId],
    })
    expect(unauthorized.status).toBe(403)

    const reorder = await act(creator, 'set-play-order', {
      playerIds: [guest.playerId, creator.playerId, latePlayer.playerId],
    })
    expect(reorder.status).toBe(200)
    expect((await stateFor(creator)).playOrder).toEqual([
      guest.playerId,
      creator.playerId,
      latePlayer.playerId,
    ])
    expect((await act(creator, 'set-play-order-mode', { enabled: false })).status).toBe(200)
    expect((await stateFor(creator)).useConfiguredOrder).toBe(false)
    expect((await act(creator, 'set-play-order-mode', { enabled: true })).status).toBe(200)

    const creatorRecord = room.room.players.find((player) => player.id === creator.playerId)
    creatorRecord.connected = false
    creatorRecord.disconnectedAt = Date.now() - 31_000
    await room.alarm()
    expect((await stateFor(guest)).canManagePlayOrder).toBe(true)
    expect((await stateFor(guest)).orderControllerId).toBe(guest.playerId)

    await room.mutate((nextRoom) => {
      const reconnectedCreator = nextRoom.players.find((player) => player.id === creator.playerId)
      reconnectedCreator.connected = true
      reconnectedCreator.disconnectedAt = null
    })
    expect((await stateFor(creator)).canManagePlayOrder).toBe(true)
    expect((await stateFor(guest)).canManagePlayOrder).toBe(false)

    const leave = await act(creator, 'leave')
    expect(leave.status).toBe(200)
    expect((await stateFor(guest)).canManagePlayOrder).toBe(true)
  })

  it('restricts Shuffle to the creator or current acting host', async () => {
    const directory = new RoomDirectory(createContext())
    const room = new Room(createContext(), {
      ROOM_DIRECTORY: createDirectoryBinding(directory),
    })
    const initialized = await room.fetch(new Request('https://room.internal/init', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomId: '00000000-0000-0000-0000-000000000022',
        roomName: 'Shuffle Room',
        nickname: 'Creator',
      }),
    }))
    const { player: creator } = await initialized.json()
    const joined = await room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'join', nickname: 'Guest Player' }),
    }))
    const { player: guest } = await joined.json()
    for (const player of room.room.players) {
      player.connected = true
      player.disconnectedAt = null
    }
    room.room.useConfiguredOrder = false
    const act = (player, action, fields = {}) => room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, ...player, ...fields }),
    }))

    await act(creator, 'start-round')
    await act(creator, 'submit', {
      question: 'What if clouds were green?',
      answer: 'Then grass would be blue.',
    })
    await act(guest, 'submit', {
      question: 'What if trees could sing?',
      answer: 'Then birds would be quiet.',
    })

    const unauthorizedShuffle = await act(guest, 'shuffle-cards')
    expect(unauthorizedShuffle.status).toBe(403)
    expect(room.room.phase).toBe('submitting')

    const creatorRecord = room.room.players.find((player) => player.id === creator.playerId)
    creatorRecord.connected = false
    creatorRecord.disconnectedAt = Date.now() - 31_000
    await room.alarm()

    const actingHostShuffle = await act(guest, 'shuffle-cards')
    expect(actingHostShuffle.status).toBe(200)
    expect((await actingHostShuffle.json()).state.phase).toBe('revealing')
  })

  it('migrates legacy active rooms without changing their claim-anytime turn behavior', async () => {
    const ctx = createContext()
    const players = [
      { id: 'creator-id', nickname: 'Creator', token: 'creator-token', connected: true, removed: false },
      { id: 'guest-id', nickname: 'Guest Player', token: 'guest-token', connected: true, removed: false },
    ]
    ctx.storage.values.set('room', {
      id: '00000000-0000-0000-0000-000000000021',
      phase: 'revealing',
      roundNumber: 1,
      players,
      cards: [],
      assignments: {},
      starterId: null,
      nextReveal: null,
      reveals: [],
      answerReveals: [],
      currentAnswer: null,
      answeredPlayerIds: [],
      deferredPlayerIds: [],
    })
    const room = new Room(ctx, {
      ROOM_DIRECTORY: createDirectoryBinding(new RoomDirectory(createContext())),
    })
    await room.ready

    const response = await room.fetch(new Request(
      'https://room.internal/state?playerId=guest-id&token=guest-token',
    ))
    const { state } = await response.json()

    expect(state.playOrder).toEqual(['creator-id', 'guest-id'])
    expect(state.creatorId).toBe('creator-id')
    expect(state.roundUsesConfiguredOrder).toBe(false)
    expect(state.inRound).toBe(true)
    expect(state.canGo).toBe(true)
  })

  it('creates a named room and automatically joins its creator', async () => {
    const directory = new RoomDirectory(createContext())
    const env = {
      ROOM_DIRECTORY: createDirectoryBinding(directory),
      ROOMS: createRoomBinding(directory),
    }
    const response = await worker.fetch(new Request('https://game.test/api/rooms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomName: '  Family Night  ',
        nickname: '  Host Player  ',
      }),
    }), env)
    const payload = await response.json()
    const listing = await directory.fetch(new Request('https://directory.internal/rooms'))

    expect(response.status).toBe(201)
    expect(payload.player).toMatchObject({
      playerId: expect.any(String),
      token: expect.any(String),
    })
    expect((await listing.json()).rooms).toMatchObject([{
      roomId: payload.roomId,
      roomName: 'Family Night',
      playerCount: 1,
    }])

    const roomState = await worker.fetch(new Request(
      `https://game.test/api/rooms/${payload.roomId}?playerId=${payload.player.playerId}&token=${payload.player.token}`,
    ), env)
    expect((await roomState.json()).state).toMatchObject({
      roomName: 'Family Night',
      players: [{ nickname: 'Host Player' }],
    })

    const invalidJoin = await worker.fetch(new Request(`https://game.test/api/rooms/${payload.roomId}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'join', nickname: 'abc' }),
    }), env)
    expect(invalidJoin.status).toBe(400)
    expect(await invalidJoin.json()).toEqual({
      error: 'Nicknames must be between 4 and 39 characters.',
    })
  })

  it('allows joining until the creator shuffles after everyone submits', async () => {
    const directory = new RoomDirectory(createContext())
    const room = new Room(createContext(), {
      ROOM_DIRECTORY: createDirectoryBinding(directory),
    })
    const initialized = await room.fetch(new Request('https://room.internal/init', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomId: '00000000-0000-0000-0000-000000000009',
        roomName: 'Shuffle Cards Room',
        nickname: 'Host Player',
      }),
    }))
    const { player: host } = await initialized.json()
    const joined = await room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'join', nickname: 'Guest Player' }),
    }))
    const { player: guest } = await joined.json()
    for (const player of room.room.players) {
      player.connected = true
      player.disconnectedAt = null
    }

    const act = (player, action, fields = {}) => room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, ...player, ...fields }),
    }))
    room.room.useConfiguredOrder = false
    await act(guest, 'start-round')
    await act(host, 'submit', {
      question: 'What if the clouds were made of popcorn?',
      answer: 'Then the birds would bring butter.',
    })
    expect(room.room.phase).toBe('submitting')

    const lateJoin = await room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'join', nickname: 'Late Player' }),
    }))
    expect(lateJoin.status).toBe(201)
    const { player: latePlayer, state: joinedState } = await lateJoin.json()
    expect(joinedState).toMatchObject({
      phase: 'submitting',
      allSubmitted: false,
    })

    await act(guest, 'submit', {
      question: 'What if the ocean turned purple?',
      answer: 'Then the fish would wear sunglasses.',
    })
    const finalSubmission = await act(latePlayer, 'submit', {
      question: 'What if trees could dance?',
      answer: 'Then the squirrels would play music.',
    })
    const { state: submittedState } = await finalSubmission.json()
    expect(submittedState).toMatchObject({
      phase: 'submitting',
      allSubmitted: true,
    })

    const polledState = await room.fetch(new Request(
      `https://room.internal/state?playerId=${latePlayer.playerId}&token=${latePlayer.token}`,
    ))
    expect((await polledState.json()).state.phase).toBe('submitting')

    const shuffled = await act(host, 'shuffle-cards')
    const { state } = await shuffled.json()

    expect(state).toMatchObject({
      phase: 'revealing',
      reveals: [],
      canGo: true,
      myAnswer: null,
    })
    expect(state).not.toHaveProperty('myCard')
    const rejectedJoin = await room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'join', nickname: 'After Shuffle' }),
    }))
    expect(rejectedJoin.status).toBe(400)
    expect(await rejectedJoin.json()).toEqual({
      error: 'You can only join between rounds or before cards are shuffled.',
    })

    for (const player of room.room.players) {
      const card = room.room.cards.find((item) => item.id === room.room.assignments[player.id])
      expect(card.authorId).not.toBe(player.id)
    }
  })

  it('enables Shuffle after two minutes and excludes non-submitters from that round only', async () => {
    const directory = new RoomDirectory(createContext())
    const ctx = createContext()
    const room = new Room(ctx, {
      ROOM_DIRECTORY: createDirectoryBinding(directory),
    })
    const initialized = await room.fetch(new Request('https://room.internal/init', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomId: '00000000-0000-0000-0000-000000000011',
        roomName: 'Timed Shuffle',
        nickname: 'Host Player',
      }),
    }))
    const { player: host } = await initialized.json()
    const players = [host]
    for (const nickname of ['Guest Player', 'Waiting Player']) {
      const response = await room.fetch(new Request('https://room.internal/action', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'join', nickname }),
      }))
      players.push((await response.json()).player)
    }
    for (const player of room.room.players) {
      player.connected = true
      player.disconnectedAt = null
    }

    const act = (player, action, fields = {}) => room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, ...player, ...fields }),
    }))
    await act(host, 'start-round')
    expect(ctx.storage.alarmAt).toBe(room.room.submittingStartedAt + 120_000)
    await act(players[0], 'submit', {
      question: 'What if clouds were green?',
      answer: 'Then grass would be blue.',
    })
    expect(room.view(room.room, host.playerId).canShuffle).toBe(false)

    room.room.submittingStartedAt = Date.now() - 120_000
    await room.alarm()
    expect(room.view(room.room, host.playerId)).toMatchObject({
      phase: 'submitting',
      allSubmitted: false,
      canShuffle: false,
    })
    expect(ctx.storage.alarmAt).toBeNull()

    await act(players[1], 'submit', {
      question: 'What if trees could sing?',
      answer: 'Then birds would be quiet.',
    })
    expect(room.view(room.room, host.playerId).canShuffle).toBe(true)
    expect(room.monitorView(room.room).canShuffle).toBe(true)

    const shuffled = await act(host, 'shuffle-cards')
    const state = (await shuffled.json()).state
    expect(state.players).toEqual([
      expect.objectContaining({ id: host.playerId, inRound: true }),
      expect.objectContaining({ id: players[1].playerId, inRound: true }),
      expect.objectContaining({ id: players[2].playerId, inRound: false }),
    ])
    expect(state.canGo).toBe(true)

    const excludedAction = await act(players[2], 'reveal', { type: 'go' })
    expect(excludedAction.status).toBe(400)
    expect(await excludedAction.json()).toEqual({
      error: 'You are not taking part in this round.',
    })
  })

  it('keeps answers private to their reader until the starter reveals the final Answer', async () => {
    const directory = new RoomDirectory(createContext())
    const room = new Room(createContext(), {
      ROOM_DIRECTORY: createDirectoryBinding(directory),
    })
    const initialized = await room.fetch(new Request('https://room.internal/init', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomId: '00000000-0000-0000-0000-000000000010',
        roomName: 'Private Answers',
        nickname: 'Host Player',
      }),
    }))
    const { player: host } = await initialized.json()
    const joined = await room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'join', nickname: 'Guest Player' }),
    }))
    const { player: guest } = await joined.json()
    const act = (player, action, fields = {}) => room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, ...player, ...fields }),
    }))

    await act(host, 'start-round')
    await act(host, 'submit', {
      question: 'What if the clouds were made of popcorn?',
      answer: 'HOST_PRIVATE_ANSWER',
    })
    await act(guest, 'submit', {
      question: 'What if the ocean turned purple?',
      answer: 'GUEST_PRIVATE_ANSWER',
    })
    const shuffled = await act(host, 'shuffle-cards')
    expect((await shuffled.json()).state).toMatchObject({
      phase: 'revealing',
      canGo: true,
      canAnswer: false,
      myAnswer: null,
    })

    const goResponse = await act(host, 'reveal', { type: 'go' })
    expect((await goResponse.json()).state).toMatchObject({
      starterId: host.playerId,
      canAnswer: false,
      reveals: [expect.objectContaining({ type: 'question' })],
    })
    const guestWaiting = await room.fetch(new Request(
      `https://room.internal/state?playerId=${guest.playerId}&token=${guest.token}`,
    ))
    expect((await guestWaiting.json()).state.canAnswer).toBe(true)

    const claimResponse = await act(guest, 'reveal', { type: 'answer' })
    const readerState = (await claimResponse.json()).state
    expect(readerState.myAnswer).toMatchObject({
      type: 'answer',
      text: 'HOST_PRIVATE_ANSWER',
    })
    expect(readerState.reveals.map(({ type }) => type)).toEqual(['question'])
    const hostReadingState = await room.fetch(new Request(
      `https://room.internal/state?playerId=${host.playerId}&token=${host.token}`,
    ))
    const hostReadingPayload = (await hostReadingState.json()).state
    expect(hostReadingPayload.myAnswer).toBeNull()
    expect(JSON.stringify(hostReadingPayload)).not.toContain('HOST_PRIVATE_ANSWER')
    expect((await act(host, 'reveal', { type: 'answer' })).status).toBe(400)

    const questionResponse = await act(guest, 'reveal', { type: 'question' })
    expect((await questionResponse.json()).state).toMatchObject({
      nextReveal: { playerId: host.playerId, type: 'answer' },
      myAnswer: null,
      reveals: [
        expect.objectContaining({ type: 'question' }),
        expect.objectContaining({ type: 'question' }),
      ],
    })
    const starterStateResponse = await room.fetch(new Request(
      `https://room.internal/state?playerId=${host.playerId}&token=${host.token}`,
    ))
    const starterState = (await starterStateResponse.json()).state
    expect(starterState.canAnswer).toBe(true)
    expect(starterState.myAnswer.text).toBe('GUEST_PRIVATE_ANSWER')
    const guestFinalWaitingResponse = await room.fetch(new Request(
      `https://room.internal/state?playerId=${guest.playerId}&token=${guest.token}`,
    ))
    const guestFinalWaitingState = (await guestFinalWaitingResponse.json()).state
    expect(guestFinalWaitingState.myAnswer).toBeNull()
    expect(JSON.stringify(guestFinalWaitingState)).not.toContain('GUEST_PRIVATE_ANSWER')
    expect((await act(host, 'reveal', { type: 'finish' })).status).toBe(400)
    expect((await act(guest, 'reveal', { type: 'answer' })).status).toBe(400)

    const completed = await act(host, 'reveal', { type: 'answer' })
    const completedState = (await completed.json()).state
    expect(completedState.phase).toBe('completed')
    expect(completedState.myAnswer).toBeNull()
    expect(completedState.reveals.map(({ type }) => type)).toEqual([
      'question',
      'answer',
      'question',
      'answer',
    ])
    expect(completedState.reveals.map(({ text }) => text)).toContain('HOST_PRIVATE_ANSWER')
    expect(completedState.reveals.map(({ text }) => text)).toContain('GUEST_PRIVATE_ANSWER')

    const lateJoin = await room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'join', nickname: 'New Player' }),
    }))
    const { player: newPlayer, state: betweenRoundsState } = await lateJoin.json()
    expect(betweenRoundsState).toMatchObject({
      phase: 'completed',
      players: expect.arrayContaining([
        expect.objectContaining({ id: newPlayer.playerId, nickname: 'New Player' }),
      ]),
    })

    const nextRound = await act(guest, 'begin-next-round')
    expect((await nextRound.json()).state).toMatchObject({
      phase: 'submitting',
      allSubmitted: false,
      players: expect.arrayContaining([
        expect.objectContaining({ id: newPlayer.playerId, submitted: false }),
      ]),
      history: [expect.objectContaining({ roundNumber: 1 })],
    })
  })

  it('does not pause for a disconnected player and defers their Answer turn', async () => {
    const directory = new RoomDirectory(createContext())
    const room = new Room(createContext(), {
      ROOM_DIRECTORY: createDirectoryBinding(directory),
    })
    const initialized = await room.fetch(new Request('https://room.internal/init', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomId: '00000000-0000-0000-0000-000000000011',
        roomName: 'Keep Playing',
        nickname: 'Host Player',
      }),
    }))
    const { player: host } = await initialized.json()
    const act = (player, action, fields = {}) => room.fetch(new Request('https://room.internal/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, ...player, ...fields }),
    }))
    const join = async (nickname) => {
      const response = await room.fetch(new Request('https://room.internal/action', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'join', nickname }),
      }))
      return (await response.json()).player
    }
    const guest = await join('Guest Player')
    const third = await join('Third Player')
    for (const player of room.room.players) {
      player.connected = true
      player.disconnectedAt = null
    }

    room.room.useConfiguredOrder = false
    await act(host, 'start-round')
    for (const [player, name] of [
      [host, 'host'],
      [guest, 'guest'],
      [third, 'third'],
    ]) {
      await act(player, 'submit', {
        question: `What if ${name} could fly?`,
        answer: `${name} would build a lighthouse.`,
      })
    }
    await act(host, 'shuffle-cards')
    await act(host, 'reveal', { type: 'go' })
    const guestRecord = room.room.players.find((player) => player.id === guest.playerId)
    guestRecord.connected = false
    guestRecord.disconnectedAt = Date.now() - 31_000

    await room.alarm()
    expect(room.room.phase).toBe('revealing')

    const skipped = await act(host, 'skip-player', { targetPlayerId: guest.playerId })
    expect(skipped.status).toBe(200)
    expect((await skipped.json()).state.players).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: guest.playerId,
        deferred: true,
        canSkip: false,
      }),
    ]))
    const thirdState = await room.fetch(new Request(
      `https://room.internal/state?playerId=${third.playerId}&token=${third.token}`,
    ))
    expect((await thirdState.json()).state.canAnswer).toBe(true)

    await act(third, 'reveal', { type: 'answer' })
    await act(third, 'reveal', { type: 'question' })
    await act(host, 'skip-player', { targetPlayerId: guest.playerId })
    const hostRecord = room.room.players.find((player) => player.id === host.playerId)
    hostRecord.connected = false
    hostRecord.disconnectedAt = Date.now() - 31_000
    await act(third, 'skip-player', { targetPlayerId: host.playerId })
    await act(third, 'skip-player', { targetPlayerId: host.playerId })

    expect(room.room.phase).toBe('completed')
    expect(room.monitorView(room.room).finalPair).toMatchObject({
      question: { playerNickname: 'Third Player' },
      answer: null,
    })
  })

  it('atomically rejects duplicate active room names ignoring case and surrounding spaces', async () => {
    const directory = new RoomDirectory(createContext())
    const env = {
      ROOM_DIRECTORY: createDirectoryBinding(directory),
      ROOMS: createRoomBinding(directory),
    }
    const create = (roomName) => worker.fetch(new Request('https://game.test/api/rooms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ roomName, nickname: 'Host Player' }),
    }), env)

    const responses = await Promise.all([
      create('Game Night'),
      create('  game night  '),
    ])
    const listing = await directory.fetch(new Request('https://directory.internal/rooms'))

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409])
    expect((await listing.json()).rooms).toHaveLength(1)
  })

  it('allows a room name to be reused after its active listing is removed', async () => {
    const directory = new RoomDirectory(createContext())
    const register = (roomId) => directory.fetch(new Request('https://directory.internal/rooms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomId,
        roomName: 'Game Night',
        phase: 'lobby',
        playerCount: 1,
        createdAt: 1,
      }),
    }))

    expect((await register('00000000-0000-0000-0000-000000000005')).status).toBe(200)
    await directory.fetch(new Request(
      'https://directory.internal/rooms/00000000-0000-0000-0000-000000000005',
      { method: 'DELETE' },
    ))
    expect((await register('00000000-0000-0000-0000-000000000006')).status).toBe(200)
  })

  it('expires a room whose creator never connects and releases its name', async () => {
    const directory = new RoomDirectory(createContext())
    const room = new Room(createContext(), {
      ROOM_DIRECTORY: createDirectoryBinding(directory),
    })
    const roomId = '00000000-0000-0000-0000-000000000007'
    const initialized = await room.fetch(new Request('https://room.internal/init', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomId,
        roomName: 'Creator Away',
        nickname: 'Host Player',
      }),
    }))
    expect(initialized.status).toBe(201)
    room.room.players[0].disconnectedAt = Date.now() - 31_000

    await room.alarm()
    const listing = await directory.fetch(new Request('https://directory.internal/rooms'))
    const reusableName = await directory.fetch(new Request('https://directory.internal/rooms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        roomId: '00000000-0000-0000-0000-000000000008',
        roomName: 'Creator Away',
        phase: 'lobby',
        playerCount: 1,
        createdAt: 2,
      }),
    }))

    expect(await listing.json()).toEqual({ rooms: [] })
    expect(reusableName.status).toBe(200)
  })
})
