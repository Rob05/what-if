export function getRevealCardField(room) {
  if (room.phase !== 'revealing' || !room.myAnswer) {
    return null
  }

  return {
    type: 'answer',
    text: room.myAnswer.text,
    authorNickname: room.myAnswer.authorNickname,
  }
}
