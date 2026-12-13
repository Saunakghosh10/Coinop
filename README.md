# coinop

![Slot OTP, Safe Dial, Claw Select and Slingshot Submit being played](demo/coinop-hero.gif)

Form inputs that play like arcade machines. 19 shadcn registry components, each a real form control underneath, so typing, paste, autofill, screen readers and plain `<form>` posts still work.

Live docs: coming soon.

| Component                  | What it is                                                                                                           |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `slingshot-submit`         | A submit button you fire at a target                                                                                 |
| `slot-otp`                 | A one-time-code input drawn as a slot machine                                                                        |
| `claw-select`              | A single-choice select drawn as a claw machine                                                                       |
| `plunger-range`            | A number range input played as a pinball plunger                                                                     |
| `scratch-password`         | A password field where every character is a scratch-off foil tile                                                    |
| `safe-dial`                | A PIN input entered by turning a safe's combination dial                                                             |
| `roulette-date-picker`     | A date input played on a roulette wheel                                                                              |
| `whack-a-mole-multiselect` | A checkbox group played as whack-a-mole                                                                              |
| `dpad-stepper`             | A number input played on an arcade D-pad: up and down step by one, left and right by ten, on a seven-segment readout |
| `high-score-input`         | Arcade initials entry                                                                                                |
| `token-counter`            | A character budget held as tokens in a coin tube                                                                     |
| `skee-ball-rating`         | A 1 to 5 rating you give by rolling a ball up a skee-ball lane into a numbered ring                                  |
| `gumball-color-picker`     | A colour picker in a gumball machine                                                                                 |
| `pachinko-radio`           | A radio group where a ball drops through a field of pegs into the slot you picked                                    |
| `ticket-progress`          | Step progress as prize tickets                                                                                       |
| `marquee-field`            | A form field wrapper whose label hangs on an arcade marquee sign                                                     |
| `joystick-pad`             | A 2D value, like a focal point, steered with an arcade joystick or placed by tapping the field                       |
| `insert-coin-button`       | A button you press by dropping a coin into its slot                                                                  |
| `coin-drop-toggle`         | An on/off switch flipped by a falling coin that tips a lever                                                         |

Every sound is made in the browser with the Web Audio API. There are no audio files and no extra dependencies beyond React, `lucide-react` and your `cn` helper.

The repo also holds **Game feel**: an agent skill (`skills/game-feel/`) and 10 registry recipes that add press, shake, pop, count-up, reward and success feedback to ordinary shadcn UI, reusing Coinop's sound module.

| Recipe             | Type  | What it is                                                                                                                      |
| ------------------ | ----- | ------------------------------------------------------------------------------------------------------------------------------- |
| `use-press`        | hook  | Press-down squash and a springy release for any element, pointer and keyboard                                                   |
| `use-shake`        | hook  | The error head-shake for a field or form, with a buzz                                                                           |
| `use-pop`          | hook  | A small pop when a value changes, for counters, badges and totals                                                               |
| `count-up`         | ui    | A number that rolls to its new value with tabular digits                                                                        |
| `success-check`    | ui    | A check mark that draws itself and lands with a small settle and a chime                                                        |
| `reward-burst`     | ui    | A small burst of coins or confetti from the middle of its parent                                                                |
| `juicy-button`     | ui    | A shadcn Button that squashes on press, shows a spinner while a promise runs, then draws a check or shakes                      |
| `checkout-form`    | block | Example block: a plain shadcn checkout with game feel                                                                           |
| `settings-toggles` | block | Example block: a settings card where every switch is a Coin-Op coin-drop toggle, wired to the shared mute and sound pack        |
| `empty-state`      | block | Example block: an empty project list whose call to action is an insert-coin button, with one reward burst for the first project |

## Run it

```bash
pnpm install
pnpm dev
```

`pnpm dev` prints the local address (port 3000 by default). The home page has a playable input above the fold. Docs live under `/docs/coinop` and `/docs/game-feel`, with one page per component.

## Install a component

With the dev server running, add any item by name:

```bash
npx shadcn@latest add <docs-url>/r/slot-otp.json
npx shadcn@latest add <docs-url>/r/safe-dial.json
npx shadcn@latest add <docs-url>/r/juicy-button.json
```

Every item follows the same pattern: `<docs-url>/r/<name>.json`. Each Coinop input also installs `lib/coinop.ts`, the shared sound module.

Live docs: coming soon. Until then, run the site with `pnpm dev` and use the address it prints as `<docs-url>`.

To install the agent skill:

```bash
npx skills add Saunakghosh10/Coinop --skill game-feel
```

## How they behave

- **Keyboard.** Every input has a full keyboard path, listed in a Keyboard table on its docs page. For example: the slot input takes typing, paste and autofill; the claw follows the arrow keys, Home and End; the safe dial turns with the arrow keys, Enter or Space sets a digit and you can also type the PIN; Enter on the slingshot takes an assisted shot that always lands.
- **Screen readers.** Every control has an accessible name (a `label` prop or `aria-label`). State changes are announced through a live region. The game art is `aria-hidden`, so only the control is read.
- **Reduced motion.** With the system setting on, nothing flies, spins, swings or rolls. State changes become a short fade.
- **Sound.** Off until the first key press or tap, as browsers require. `setMuted(true)` from `lib/coinop.ts` silences everything and remembers the choice. Each component also takes a `muted` prop.
- **Theme.** Colours come from the shadcn tokens, so light and dark mode follow your app.

## Play pages

Each input has a full-screen page at `/play/<name>` (not indexed by search engines), sized for screen recording. The GIF at the top was recorded from those pages with `demo/record.mjs`. Recordings are silent; to get a clip with sound, screen-record a play page in a normal browser.

## Sponsors

Sponsorship is not open yet. The home page and `/sponsor` say "coming soon". The slot code is kept in `constants/sponsors.ts` and `components/sponsor-slots.tsx` for when it opens.

## Where things are

```
registry/coinop/ui/       the Coinop inputs
registry/coinop/lib/      coinop.ts, the sound module
registry/game-feel/       Game-feel hooks, ui, lib and example blocks
skills/game-feel/         the Game-feel agent skill
registry.json             registry manifest
content/docs/             docs pages (MDX)
components/demos/         the demos and play pages used on the site
constants/sponsors.ts     sponsor slots, tiers, prices and contact
demo/                     the README GIF and the script that records clips from the play pages
public/r/                 built registry files (pnpm registry:build)
```

## Scripts

| Command                   | What it does                                  |
| ------------------------- | --------------------------------------------- |
| `pnpm dev`                | Start the site                                |
| `pnpm build`              | Build the registry files, then the site       |
| `pnpm registry:build`     | Build only the registry files into `public/r` |
| `pnpm typecheck`          | Run TypeScript                                |
| `pnpm check` / `pnpm fix` | Lint and format with Ultracite                |

## Site features

- **Sound packs.** A picker next to the mute toggle switches every input between seven synthesised packs (Arcade, Retro, Soft, Glass, Crisp, Minimal, Industrial). The choice is saved in the browser. See `/docs/coinop/sound-packs`.
- **Coin-flip theme switch.** The light/dark toggle flips like a coin and the new theme opens as a circle from the button, using a View Transition. With reduced motion the theme swaps instantly.
- **Your Theme.** On `/docs/coinop/your-theme`, paste the `:root` and `.dark` blocks from a shadcn `globals.css` and every input preview on the site takes those colours and radius. It is saved in the browser, nothing is uploaded, and Reset puts the site back.

## Credits

- [snapcn](https://github.com/shadcn-labs/snapcn) (MIT, Copyright (c) 2026 Sri Nath): its Remotion components (terminal, screen recording, block wordmark) were used to make the product demo video. The video source is not part of this repo.

Built by studying projects from the [shadcn-labs](https://github.com/shadcn-labs) organisation:

- [startercn](https://github.com/shadcn-labs/startercn) is the site and registry starter this project is built on.
- [sensory-ui](https://github.com/shadcn-labs/sensory-ui) showed how to build interface sounds from oscillators and noise instead of audio files. The sound module here is written from scratch using that approach.
- [form-builder](https://github.com/shadcn-labs/form-builder) has a file upload you play as a basketball shot, which is where the idea of a playable input came from. No code is copied from it.
- [transition-kit](https://github.com/shadcn-labs/transition-kit) (MIT) gave the circle reveal behind the coin-flip theme switch.
- [inspectcn](https://github.com/shadcn-labs/inspectcn) (MIT) gave the token list and value handling behind the Your Theme panel.
- The sound packs adapt the instrument settings in sensory-ui (MIT, Copyright (c) 2026 Satyam Vyas).
- [pin-ui](https://github.com/shadcn-labs/pin-ui)'s Thermal Dial gave the idea of a turning dial input. pin-ui has no licence file, so only the idea is borrowed and Safe Dial is written from scratch.

The design pass on the docs site used [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md) for setup and the checks to run.

## Licence

MIT. See [LICENSE](./LICENSE).
