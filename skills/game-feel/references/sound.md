# Sound

Sound is the cheapest way to make a press feel physical and the fastest way to annoy someone.

## Rules

- **After a gesture only.** Browsers block audio until the first click, tap or key press. Never try to
  play on load; the recipes wait for the first gesture for you.
- **One sound per meaning.** Press = a short tick or pad press. Success = a rising chime. Error = a
  short low buzz. Reward = a payout arpeggio. Don't give two meanings the same sound.
- **Short and quiet.** Under ~250ms, well below speech volume. Rewards may run ~600ms.
- **One global mute,** remembered per browser, reachable from settings. `useSoundMuted()` in
  `lib/coinop.ts` gives `[muted, setMuted]`; every part respects it.
- **Never the only signal.** Assume sound is off: the visible change must carry the meaning alone.
- **No sound on typing,** scrolling, hover or focus.
- **Cap voices.** Rapid presses must not stack into noise; the engine caps simultaneous voices.

## The Coin-Op engine

`lib/coinop.ts` synthesises every sound with the Web Audio API, so there are no audio files to ship
or license. Call `play(name, { pitch, volume })` from an event handler.

Good names for game-feel beats:

| Beat           | Sound                              |
| -------------- | ---------------------------------- |
| Press          | `padPress`, `segTick`              |
| Change / tick  | `reelTick`, `segTick`, `wheelTick` |
| Success        | `chime`                            |
| Error          | `deny`                             |
| Reward         | `prize`, `jackpot`, `coinOut`      |
| Insert / start | `coinInsert`                       |

Sound packs (`arcade`, `retro`, `soft`, `glass`, `crisp`, `industrial`, `minimal`) change the voice of
every sound at once. For a calm product use `soft` or `minimal`.
