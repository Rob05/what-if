# Online What If? Game Interview

This document records the product decisions gathered before implementation. The detailed rules are maintained in [the canonical game-rules document](./what-if-game-rules.md).

## Rooms and players

- The game supports multiple independent rooms, each with its own QR join code/link.
- Room names are required, 4–39 characters after trimming, and unique case-insensitively among active rooms. Show the name in the active-room directory and room header, including for private rooms. Release the name when its room closes or expires.
- The landing page shows occupied, open rooms in an **Active rooms** table with each room's name, player count, status, and **Join room** and **View** actions. Include rooms in every game phase; closed and empty rooms are not listed. Disable **Join room** when joining is unavailable, but keep **View** available to open the room's read-only monitor. Players can join a listed room in the lobby or between rounds, and during card submission up until cards are shuffled. A room remains visible but does not accept joins after shuffling until the next between-round period.
- A room can be created as public or private. A private room has a user-defined access code of at least five characters, separate from its room ID and invitation link. The landing page shows private rooms as locked; joining one requires the correct code, which is validated by the server and never included in public room listings or state.
- A room can have one or more occupants, but a round requires at least two active players.
- Creating a room requires the room name and creator's nickname; the creator joins as the first player.
- Players join as guests using a nickname, not a login username; accounts are not required.
- Nicknames are unique within a room and 4–39 characters after trimming.
- Any active player may start a round once there are at least two active players. There is no Ready step; any active player may also start later rounds.
- New players may join while a completed round is awaiting **New Round**, and during the next round's card submission until cards are shuffled.
- Show a Shuffle cards action immediately when all current round participants have submitted. Otherwise, make it available two minutes after card submission begins, once at least two cards have been submitted. Any active player may press it; only players who submitted by that moment take part in the round. Missing submitters remain in the room and may submit up to the moment Shuffle is pressed, in which case they join that round.
- Empty rooms expire. Players have 30 seconds to reconnect after losing connection.

## Cards and turn-based reveal sequence

- Every player submits one card containing both a question and an answer. Questions must begin with “What if…”.
- Questions and answers are limited to 500 characters each.
- Submitted content is hidden from other players until it is revealed.
- Once every current round participant has submitted, any active player may press Shuffle cards immediately. If submissions remain incomplete, enable the action after two minutes from the start of card submission, provided at least two cards have been submitted. Shuffle and assign only submitted cards so no participant receives their own; anyone who has not submitted when Shuffle is pressed sits out that round but stays in the room for the next one. Accept late submissions into the current round until Shuffle is pressed, then stop accepting new players until the next between-round period.
- After shuffling, every participating player may press Go. The first player to do so becomes the starter and publicly reveals the Question on their assigned card.
- Every participating player other than the starter who has not answered yet may press Answer. The first player to press it becomes the current reader and sees the Answer on their assigned card privately. Other players cannot act until that reader presses Question.
- Pressing Question publicly reveals the current reader's assigned-card Question and allows the remaining unanswered players to press Answer. Each player other than the starter gets at most one Answer turn.
- After all other active players have answered, show the starter their assigned-card Answer privately. The monitor says `Waiting on <starter> for the answer` until the starter presses **Answer**. That action completes the round and reveals the final Answer on the monitor. Keep the final Answer off other players’ post-round screens; anyone who opens **Review round** sees the full completed sequence in their own view.
- The comic pairing is between one player's Question and the next player's Answer, even though each submitted card contains both fields.
- Keep the player's nickname attached to their submitted card. In live reveals, show the player who played/read each field as **CARD PLAYED BY** and the original card author as **WRITTEN BY**. Preserve both attributions in private round reviews and round history. Show the final Answer on the post-round screen only to the starter, with both attributions. Random distribution changes only which card a player reads, never the player identity or browser session.
- During card submission, show one **Your card** tab for card entry and its submission status. After a player shuffles the cards, show **Your card** and **Progress** tabs, defaulting to **Your card**.
- In the reveal phase, the card tab shows the public Question or the current reader's private Answer, with the applicable Go, Answer, or Question action; otherwise it shows the latest public Question and turn status. Never send a private Answer to another player's room state before the round completes.
- The Progress tab is always available during reveals and shows public Questions in order and whose action is next. Do not include private Answers until the round completes. Switching tabs does not change the turn or interrupt a reveal.
- Keep each view focused on the active Question/Answer task. Put room sharing (including its QR code) and the player list in a hamburger menu.
- After a round completes, show each Question with the next Answer in reveal order, including the final Question with the closing Answer. Preserve the completed round for review in room history.

## Read-only room monitor

- Provide a dedicated monitor link from the room menu/sharing UI. The monitor is a separate, read-only view and never joins as a player, consumes a player slot, or exposes gameplay actions.
- Public rooms may be viewed through their monitor link. Private rooms require the existing room access code; do not put that code in the URL or public room state.
- Keep monitor access scoped to monitor-only state. It may show the current Answer during its reader's turn. For the starter's final Answer, show `Waiting on <starter> for the answer` until the starter selects **Answer**, then show the final Question/Answer pair. Do not expose the current private Answer in another player's room state.
- Show the player roster as chips at the top of the monitor, using color rather than visible Active/Inactive labels: red while waiting for card submission and dark grey after submission. After shuffling, keep all participating players' chips dark grey until the first Question is revealed. During reveals, color the player named on the latest Question pink and the player named on the current Answer green; both colors may be visible together. When a new Question replaces the previous one, show the previous Question player's chip light grey. Use light grey for other players, players sitting out, and everyone while paused or complete. Keep the state available to assistive technology; it describes submission and turn progress, not connection status.
- Below the room title, place a status bar, a persistent outlined Question/Answer card, then the player roster. Keep both labeled fields visible in every phase and leave unrevealed content blank. When a new Question replaces the previous pair, clear the old Answer; clear both fields for a new round.
- Keep current status messages in the status bar: waiting for the first player; after a Question, waiting for someone to answer that player's Question; after an Answer, waiting for that player to reveal their Question; when only the starter's final Answer remains, waiting for the starter to reveal it; and after completion, `Great game... let's play another round`. Keep lobby, submission, and paused status there as well.
- In the lobby, show joined player names. During card submission, show the writing prompt and identify who has not submitted. Once all cards are submitted, show that the room is waiting for shuffle; if the two-minute fallback makes Shuffle available, indicate that players can still submit until it is pressed. After shuffling, show that it is waiting for the first player.
- During reveals, show the current turn player's name with the latest public Question. When a player selects Answer, show that player's name and Answer beneath the Question immediately. When that player selects Question, replace the previous pair with only the new Question, then append the following Answer when it is available. Before the starter selects **Answer** on the final turn, show the waiting message instead of the final Answer. Names identify the player taking the turn, not the original card author.
- After the starter selects **Answer**, show only the final Question/Answer pair on the monitor. Return to the lobby display when a new round begins.

## Rounds, departures, and reconnection

- The same room can play multiple rounds using fresh cards.
- After a round completes, show every active player the **Review round**, **New Round**, and **End Game** choices. Show the final Answer on this screen only to the starter who read it. Selecting **Review round** shows the completed question-and-answer sequence only in that player's view; keep **New Round** and **End Game** available at the bottom of the review. Choosing either action still advances the room for everyone.
- During an active round, the menu's Leave game action removes only that player according to the existing departure rules. After a round completes, label the equivalent action Return to lobby; it also removes only that player and returns them to the home screen. Do not add a per-player lobby or spectator state.
- Any active player may choose to start another round or end the game. **New Round** archives the completed round and moves everyone directly into card submission; there is no intermediate lobby or Ready step. New players may join until cards are shuffled.
- Ending the game requires confirmation and returns everyone to the lobby. Keep every completed round available there for review, and leave the room open so players may review or play again later.
- From the lobby after ending the game, any active player may confirm that the room should be closed. Once closed, deny player access and new joins, but retain the room data in the Durable Object store; closing a room is not a request to erase its stored data.
- If a player disconnects, allow 30 seconds to reconnect. If they do not return, pause the active round.
- Any active player may remove a disconnected player. Once all remaining active players are connected, any active player may resume without a Ready step.
- If a player explicitly leaves during a round, remove the card assigned to that player from the round. Keep their submitted card in play if another player received it.
- When a room becomes empty, expire it.

## Hosting and project setup

- Use Cloudflare services available on the Free plan where possible.
- Cloudflare Durable Objects may be used for authoritative room state and realtime coordination.
- Include setup and deployment instructions; call out service limits or any requirement that could incur charges.
- The user is willing to configure the Cloudflare account and deployment as guided by the documentation.
