# What If? Game Rules

This document is the canonical reference for the party game mechanics in this project. Use the standard rules as the default for the online game. The variations below are optional and should not silently replace standard play.

## Game description

What If? is a pen-and-paper group game for family gatherings, parties, classrooms, youth groups, and team events. Each player writes a question beginning with “What if…”, places it in a basket, then draws a question and writes an answer. The papers are collected, redistributed, and read aloud in sequence, creating unexpected and often hilarious combinations.

The humor comes from the mismatch between a question and an unrelated answer. For example, “What if the sky fell?” might be answered with “Then everyone would have to learn to swim.”

The game encourages imagination, creative thinking, and conversation.

## Players and materials

- At least 4 players; 6–12 works especially well.
- One small slip of paper or index card and a pen or pencil per player.
- A basket, bowl, hat, or box.
- Optional: a timer and a theme, such as family, travel, school, animals, or the future.

## Standard round

1. Give each player one slip of paper and a pen.
2. Each player writes a question at the top of the slip beginning with “What if…”. For example: “What if animals could talk?”
3. Players fold their papers and put them in the basket.
4. Mix the papers thoroughly.
5. Each player takes one paper, making sure it is not their own if possible. Exchange or redraw if someone gets their own.
6. Without showing anyone, each player writes an answer to the question on the slip they received.
7. Fold the papers again and return them to the basket.
8. Mix the papers again and redistribute them so everyone has a different slip.
9. Sit or stand in a circle and choose who will begin.
10. The first player reads only the question on their paper.
11. The next player reads only the answer on their paper, then reads the question on that same paper.
12. Continue around the circle: each next player reads the answer on their slip and then the question on that slip. Continue until every player has read both an answer and a question.

The defining read-aloud pattern is: a question, another player's answer, then the question on that answer-reader's slip, continuing around the circle. The answer is meant to mismatch the question just heard; the group should enjoy the surprise rather than explain the connection.

Answers may begin with “Then…” to make the flow clearer, but this is optional.

## Standard rules

- Every question must begin with “What if…”.
- Keep answers short, ideally one sentence, so the reading stays lively.
- Do not show your question or answer to anyone before the reading round.
- Do not explain, defend, or correct an answer while it is being read.
- If someone receives their own paper, have them exchange it with another player or redraw.
- Keep questions respectful; avoid embarrassing, offensive, or overly personal topics.
- After the round, the group may vote for the funniest pairing, strangest question, or best answer.

## Example round

- Player 1: “What if pets could talk?”
- Player 2: “Then the moon would be made of cheese.”
- Player 2: “What if everyone had to wear pajamas to work?”
- Player 3: “Then penguins would rule the world.”
- Player 3: “What if the internet disappeared for a week?”
- Player 4: “Then everyone would become a professional dancer.”

The comedy comes from hearing answers that have little or nothing to do with the questions, and occasionally one that almost makes sense.

## Optional variations

- **Family-friendly round:** Use questions about school, holidays, food, animals, or imaginary inventions.
- **Themed round:** Choose one topic, such as travel, technology, sports, or Guyana.
- **Speed round:** Give players 30 seconds to write their answers.
- **Story round:** After each answer, ask the group to briefly explain how it could connect to the question.
- **Kept-question version:** Instead of redistributing after answers are written, return the original question to its writer for the final reading. This makes the chain more coherent but less surprising.

## Sample prompts

- What if you could teleport anywhere once a year?
- What if animals could vote?
- What if gravity stopped working for one hour?
- What if everyone had to sing instead of speak?
- What if you could swap lives with any historical person for a day?
- What if the internet disappeared for a month?
- What if you could invent one new holiday?
- What if money grew on trees?
- What if you could speak every language in the world?
- What if your home could talk?

## Online mode

The online version uses the same imaginative, mismatched Question/Answer reveal pattern while adapting cards and turns to a shared room.

### Rooms and starting a round

- A room has its own QR join code/link and can have one or more occupants. A playable round requires at least two active players.
- Every room has a required 4–39 character display name, trimmed before validation and unique case-insensitively among active rooms. The name appears in the active-room directory and room header, including for private rooms. Release the name when its room closes or expires.
- The landing page lists occupied, open rooms. It marks private rooms with a lock, and allows joining while the room is in its lobby, between rounds, or collecting cards before they are shuffled.
- A room may be public or private. Private rooms require a user-defined access code of at least five characters to join. The access code is separate from the room's invitation link and is checked by the server; it is not shown in public room listings or room state.
- Creating a room requires a room name and the creator's nickname; creating the room also joins the creator as its first player.
- The creator controls the room's persistent play order, initially the creator followed by join order. The creator may reorder active players; late joiners append and can be reordered before Shuffle. The default-on **Use configured play order** switch controls whether turns follow that order or remain claim-anytime. Freeze the participating players' order when Shuffle is pressed and retain the room order across rounds.
- Players join with a guest nickname, not a login username; no account is required.
- Nicknames are unique in their room and 4–39 characters long after trimming.
- Any active player may start a round once the room has at least two active players; there is no Ready step. Any active player may start a later round.
- A room can host multiple rounds. New players may join while a completed round is awaiting **New Round**, and during card submission until cards are shuffled. Selecting **New Round** archives the completed round and starts card submission immediately, without an intermediate lobby or Ready step.
- Rooms expire when empty.

### Online cards and turn-based reveal sequence

- Each player submits one hidden card containing both a question and an answer. The question must begin with “What if…”.
- Each question and answer is limited to 500 characters.
- Show the Shuffle cards button only to the current room host (the creator, or the acting host after the existing disconnect handoff) when everyone has submitted. If submissions are incomplete, make it available to that host two minutes after card submission begins, provided at least two cards have been submitted. Only the current room host may shuffle and assign submitted cards so nobody receives their own; players without a submitted card sit out that round but remain in the room for the next round. The host may shuffle even without submitting a card. A player who submits before Shuffle is pressed joins the current round. After shuffling, the room no longer accepts new players until the next between-round period.
- With configured order enabled, after cards are shuffled only the first participating player in the frozen order sees **Reveal Question**; all other players see who is up. Selecting it publicly reveals the Question on that player's assigned card. With the switch off, any participating player may select **Reveal Question**, and the first to do so becomes the starter.
- With configured order enabled, each non-starter takes their Answer-and-Question turn in frozen order. Only the next player sees **Reveal Answer** and their assigned-card Answer privately; everyone else sees whose turn it is. After revealing the Answer, that same player sees **Reveal Question**. Selecting it publicly reveals that player's assigned-card Question and unlocks the next Answer turn: the next scheduled player in configured-order mode, or any remaining non-starter when claim-anytime is enabled.
- In claim-anytime mode, continue until every non-starter has answered or their unavailable turn has been skipped twice; a deferred player becomes eligible after the other available players have answered. In configured-order mode, wait at a disconnected player's scheduled turn until they reconnect or are removed. The starter then sees the Answer on their assigned card privately and selects **Reveal Answer**. The monitor says `Waiting on <starter> for the answer` until the starter reveals it; that action completes the round and reveals the final Answer on the monitor. If the disconnected starter's final Answer is skipped twice in claim-anytime mode, complete the round without revealing that Answer. Keep the final Answer off other players' post-round screens; anyone who opens **Review round** sees the full completed sequence in their own view.
- Questions and answers are stored together on a card, but the read-aloud pairing is across successive players: a public Question is followed by another player's privately read Answer, then that reader's public Question.
- Keep each card's author name attached to it as the card is shuffled and assigned. During live reveals, show the player who played/read each field as **CARD PLAYED BY** and the card's original author as **WRITTEN BY**. Preserve both attributions in private round reviews and round history. Show the final Answer on the post-round screen only to the starter, with both attributions.
- Card assignment changes only which card a player reads; it never changes the player's identity, nickname, or browser session.
- After a round completes, show every active player the **Review round**, **New Round**, and **End Game** choices. Show the final Answer on this screen only to the starter who read it. Selecting **Review round** shows the completed question-and-answer sequence only in that player's view; keep **New Round** and **End Game** available at the bottom of the review. Choosing either action still advances the room for everyone.

### Read-only room monitor

- Provide a dedicated monitor link from the room menu. The monitor is read-only and does not join as a player, consume a player slot, or expose gameplay actions.
- Public rooms may be viewed through their monitor link; private rooms require the existing room access code. Keep the access code out of the URL and public room state.
- Use a separate, scoped monitor view. It may reveal the current Answer to the monitor during its reader's turn. For the starter's final Answer, show `Waiting on <starter> for the answer` until the starter selects **Reveal Answer**, then show the final Question/Answer pair. Keep the final Answer off other players' post-round screens until they open **Review round**.
- Show joined names in the lobby; during card submission, show the writing prompt and who is still submitting. Color roster chips red while waiting for submission and dark grey after submission. After shuffling, keep all participating players' chips dark grey until the first Question is revealed. During reveals, color the player named on the latest Question pink and the player named on the current Answer green; these may appear together. When a new Question replaces the previous one, show the previous Question player's chip light grey. Use light grey for other players, players sitting out, and everyone while paused or complete. Do not show visible Active/Inactive labels; keep the state available to assistive technology. Indicate when Shuffle becomes available after the two-minute fallback. Then show waiting for shuffle and, after shuffling, waiting for the first player.
- Below the room title, place a status bar, a persistent outlined Question/Answer card, then the player roster. Keep both labeled fields visible in every phase and leave unrevealed content blank. When a new Question replaces the previous pair, clear the old Answer; clear both fields for a new round.
- Keep current status messages in the status bar: waiting for the first player; after a Question, waiting for someone to answer that player's Question; after an Answer, waiting for that player to reveal their Question; when only the starter's final Answer remains, waiting for the starter to reveal it; and after completion, `Great game... let's play another round`. Keep lobby, submission, and paused status there as well.
- During reveals, label each Question and Answer with the player taking that turn, not the card author. Show the latest Question alone; add the next player's Answer immediately when they select Reveal Answer. When they select Reveal Question, replace the pair with the new Question alone. Before the starter selects **Reveal Answer** on the final turn, show the waiting message instead of the final Answer.
- After the starter selects **Reveal Answer**, show only the final Question/Answer pair on the monitor. Show the lobby again when a new round begins.

### Ending and reviewing online games

- After a completed round, any active player can choose to start another round or end the game.
- Starting another round saves the completed reveal sequence to the room's history and immediately starts card submission. Any active player may start the next round; there is no intermediate lobby or Ready step. New players may join before **New Round** is selected and during card submission until cards are shuffled.
- Ending the game requires confirmation, saves the completed round, and returns everyone to the lobby. All completed rounds remain available for review, and the room stays open.
- After ending the game, any active player can confirm closing the room. A closed room no longer accepts joins or player access, but its data remains in the Durable Object store. Closing the room does not erase the stored history.

### Online departures and reconnection

- A disconnected player has 30 seconds to reconnect. They remain in the room after that window, and their disconnection does not pause the active round. Reconnecting restores their room membership, nickname, and assigned card.
- In claim-anytime mode, after the reconnect window any active player may defer a disconnected non-starter's pending Answer turn. Deferred players become eligible after the other available players have answered. If a deferred player is still unavailable, any active player may skip them again; the second skip waives that turn. Apply the same two-skip behavior to the starter's final Answer.
- In configured-order mode, wait at a disconnected player's scheduled turn until they reconnect or are removed from the round; do not offer skip/defer actions. If the creator disconnects, their room controls transfer after the 30-second reconnect window to the first connected, non-removed player in configured order; the controls return to the creator if they reconnect. When the creator explicitly leaves, transfer control permanently to the first remaining connected player in order.
- A player who has claimed Answer but has not yet revealed Question cannot be deferred mid-turn. They may reconnect to finish the turn, or another active player may remove them from the round or room.
- Any active player may remove a disconnected player from the current round or from the room. Removing them from the round removes their own assigned card and pending turn but keeps their submitted card in play if another player received it. A player removed from the room can reconnect with their nickname; before cards are shuffled they may rejoin the current round and submit, otherwise they wait for the next round.
- If a player explicitly leaves during an active round, remove the card assigned to them from that round. Keep their submitted card in play if another player received it.
