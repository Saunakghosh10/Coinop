# Timing and curves

All values are in one file in the recipes (`lib/game-feel.ts`). Use them, or copy them, so every
reaction on a page feels like it comes from the same machine.

## Curves

| Name        | Value                               | Use                                                                        |
| ----------- | ----------------------------------- | -------------------------------------------------------------------------- |
| Ease out    | `cubic-bezier(0.23, 1, 0.32, 1)`    | Press, shake, entrances, anything that reacts                              |
| Settle      | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Release, pop, a result landing. Small overshoot; keep it on small elements |
| Ease in-out | `cubic-bezier(0.77, 0, 0.175, 1)`   | Something that moves across the screen and stops                           |
| Linear      | `linear`                            | Progress bars and timers only                                              |

Never `ease-in` on a reaction: it starts slow, which is the exact moment the person is watching.

## Durations

| Beat                    | ms      | Why                                                          |
| ----------------------- | ------- | ------------------------------------------------------------ |
| Press down              | 100     | Under the ~100ms line where a reaction reads as instant      |
| Release                 | 240     | Long enough to see the spring, short enough to press again   |
| Pop                     | 220     | A blip, not a bounce; the value is the news, not the motion  |
| Shake                   | 320     | Three readable swings that decay; longer reads as broken     |
| Result lands            | 300     | One settle after the draw                                    |
| Number roll             | 400-700 | Long enough to see it count, short enough not to wait for it |
| Reward                  | 800     | The one place a moment may linger                            |
| Reduced-motion stand-in | 150     | An opacity blink that keeps the rhythm                       |

Closing, hiding and resetting are faster than opening. Nothing delays a close.

## Scales and distances

- Press: 0.97 (0.95-0.98). Below 0.95 looks like the element broke.
- Pop: 1.12 peak (1.08-1.15). Only on small things: a count, a badge, an icon.
- Result: from 0.96 to 1. Never from 0.
- Shake: 6px, then 4.8, 3, 1.5, 0. Decaying, ends exactly where it started.
- Burst: 12 pieces, 64px spread, 24 pieces maximum.

## Frequency

| How often                                             | What it gets                     |
| ----------------------------------------------------- | -------------------------------- |
| Hundreds of times a day (typing, shortcuts, list nav) | Nothing                          |
| Tens of times a day (buttons, toggles, steppers)      | Press + result                   |
| A few times a day (submit, save, create)              | Press + pending + result + sound |
| Once (first project, finished onboarding, paid)       | All of the above + reward        |
