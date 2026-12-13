---
name: game-feel
description: Adds "game feel" to web UI - press squash, springy release, error shake, value pops, rolling numbers, drawn check marks, reward bursts and short synthesised sounds, all with reduced-motion and keyboard paths. Use when someone asks to make a UI "feel better", "juicier", "more satisfying", "more alive", "playful", "tactile" or "like a game"; to add micro-interactions, feedback, delight, success or error states, or sound to buttons, forms, toggles, counters or empty states; or when reviewing whether existing feedback animations are too much, too slow or inaccessible. Works with React, shadcn/ui and Tailwind; the rules apply to any stack.
---

# Game feel

Game feel is the sense that the interface heard you, did something, and finished. Games get it from
tiny, fast reactions stacked on every action. Most web forms have none, so a press feels like nothing
happened until the page changes.

This skill adds those reactions to web UI without turning the product into a toy. The goal is a
form that feels solid, not a form that performs.

## The feedback ladder

Every action has up to four beats. Add them in this order and stop as soon as the action feels finished.

1. **Hover** - only on pointer devices, colour or a 1-2px lift, no delay. Often skip it.
2. **Press** - the element squashes to 0.97 in ~100ms. This is the beat that matters most.
3. **Result** - what happened: a value pops, a number rolls, a check draws, a field shakes.
4. **Reward** - rare and earned: a burst, a payout sound. Only for real wins.

Most controls need beats 2 and 3. Beat 4 belongs to maybe one moment per screen.

## The six rules

1. **Fast first, then settle.** Reactions start within 100ms and use a strong ease-out
   (`cubic-bezier(0.23, 1, 0.32, 1)`). Nothing a person starts runs past 300ms, except a reward.
2. **One meaning, one motion.** Press is always squash. Error is always shake. Change is always pop.
   If the same motion means two things, people stop reading it.
3. **Small on frequent, big on rare.** A thing used 100 times a day gets a press and nothing else.
   Typing, keyboard shortcuts and list navigation get no motion at all.
4. **Never the only signal.** A shake comes with written error text and `aria-invalid`. A check comes
   with a live-region message. Sound comes with something visible. Motion and sound are extra.
5. **Sound is quiet, short and opt-out.** One sound per meaning, after a user gesture, never on load,
   with one global mute. See `references/sound.md`.
6. **Reduced motion keeps the beat, loses the movement.** Squash, shake and bursts are removed; a short
   opacity change stands in so the moment still lands. See `references/reduced-motion.md`.

## Timing

| Beat                    | Duration  | Curve                    | Notes                                |
| ----------------------- | --------- | ------------------------ | ------------------------------------ |
| Press down              | 80-120ms  | ease-out                 | scale 0.97 (keep in 0.95-0.98)       |
| Release                 | 200-260ms | settle (small overshoot) | back to 1                            |
| Pop on change           | 180-240ms | settle                   | peak 1.08-1.15, small elements only  |
| Error shake             | 280-340ms | ease-out                 | 6px, decaying, ends where it started |
| Check / result lands    | 250-320ms | settle                   | from 0.96, never from 0              |
| Number roll             | 400-700ms | ease-out cubic           | tabular digits                       |
| Reward burst            | 700-900ms | ease-out                 | 12 pieces, 24 max, removed after     |
| Reduced-motion stand-in | 120-200ms | ease-out                 | opacity only                         |

Full table with the reasons in `references/timing.md`.

## How to work

1. **Read the screen first.** List every action on it and how often a person does it. Decide the
   ladder per action: most get press + result, one may get a reward, frequent ones get press only.
2. **Prefer the parts.** If the project uses shadcn, install the recipes instead of writing motion
   code by hand. `references/parts.md` maps each job to its part and install line:
   `usePress`, `useShake`, `usePop`, `CountUp`, `SuccessCheck`, `RewardBurst`, `JuicyButton`, and the
   Coin-Op arcade inputs for moments that deserve a whole game. If the project should not take new
   files, write the same thing with the Web Animations API (`element.animate`) and the values above.
3. **Animate only `transform` and `opacity`.** Never width, height, top, left or margin. Use transitions
   or WAAPI so a second press retargets instead of restarting.
4. **Keep layout still.** A button that changes label keeps its width (stack every label in one grid
   cell). A rolling number uses `tabular-nums`. Nothing jumps.
5. **Wire the accessible path at the same time,** not after: keyboard press gets the same squash,
   live regions announce pending/success/error, decorative pieces are `aria-hidden` and
   `pointer-events: none`, touch targets stay 44px.
6. **Check it.** Run the review checklist below, then try it with the keyboard only, with reduced
   motion on (`--force-prefers-reduced-motion` in Chrome, or Playwright `reducedMotion: "reduce"`), and
   with sound muted.

## When not to add feel

- Dense data tools, tables and editors where people work for hours: press only, nothing else.
- Destructive or serious moments (delete, payment failure, security warnings): no reward, no playful
  sound; a plain, clear result.
- Anything on page load. Feel answers a person's action; it never starts by itself.
- When the product's tone is formal and the user did not ask for play. Then use press + result only
  and skip the arcade parts.

## Review checklist

Read the code and answer each with yes or no. Every "no" is a finding.

- [ ] Every pressable element squashes on pointer **and** on Space/Enter.
- [ ] No animation runs longer than 300ms except a reward (max 900ms).
- [ ] No `scale(0)` entrances; starts at 0.95 or higher with opacity.
- [ ] Only `transform` and `opacity` animate; no `transition: all`.
- [ ] Every shake has error text and `aria-invalid` beside it.
- [ ] Every success/error has a live-region message.
- [ ] Changing labels do not change the element's width; numbers use `tabular-nums`.
- [ ] Nothing animates or plays sound on first render or page load.
- [ ] Reduced motion removes movement and keeps a short opacity beat.
- [ ] Sound plays only after a gesture, has a global mute, and is never the only signal.
- [ ] Reward bursts are capped, `aria-hidden`, removed after they land, and used at most once per flow.
- [ ] Typing and keyboard shortcuts have no motion.

## Examples

`examples/` has three before/after pairs written as plain TSX: a checkout form, a settings card and an
empty state. Read the one closest to the task before editing; the "after" shows how little code each
beat needs.
