# Parts

Recipes from the Infinity Labs registry. Each install adds the part plus the two shared files it needs:
`lib/game-feel.ts` (timing) and `lib/coinop.ts` (sound engine, mute, reduced-motion hook).

Set the registry address once. Live docs are coming soon. Until then, use the address `pnpm dev` prints for the local docs site:

```bash
REGISTRY=<docs-url>/r
npx shadcn@latest add $REGISTRY/use-press.json
```

## Game-feel recipes

| Job                           | Part           | Install              | Use                                                                                      |
| ----------------------------- | -------------- | -------------------- | ---------------------------------------------------------------------------------------- |
| Press feedback on any element | `usePress`     | `use-press.json`     | `const press = usePress<HTMLButtonElement>({ sound: "padPress" }); <button ref={press}>` |
| Error on a field or form      | `useShake`     | `use-shake.json`     | `const [ref, shake] = useShake<HTMLFormElement>(); shake()` on failed validation         |
| A value changed               | `usePop`       | `use-pop.json`       | `const ref = usePop<HTMLSpanElement>(count)`                                             |
| A number changed              | `CountUp`      | `count-up.json`      | `<CountUp value={total} format={money} />`                                               |
| Something finished            | `SuccessCheck` | `success-check.json` | `<SuccessCheck show={saved} className="text-green-600" />`                               |
| A real win                    | `RewardBurst`  | `reward-burst.json`  | inside a `relative` parent: `<RewardBurst trigger={wins} />`                             |
| A button that runs async work | `JuicyButton`  | `juicy-button.json`  | `<JuicyButton onPress={() => save()}>Save</JuicyButton>` - return a promise              |

## Example blocks

| Block            | Install                 | Shows                                                               |
| ---------------- | ----------------------- | ------------------------------------------------------------------- |
| Checkout form    | `checkout-form.json`    | Stepper ticks, pop, rolling total, shake on error, juicy pay button |
| Settings toggles | `settings-toggles.json` | Coin-drop toggles, global mute, sound pack picker                   |
| Empty state      | `empty-state.json`      | Insert-coin call to action, one reward burst                        |

## Coin-Op arcade inputs

Whole inputs built as tiny arcade machines. Use one where a moment deserves to be memorable (a
signup's submit, a verification code, a rating), not for every field.

| Input                    | Install                         | Replaces                     |
| ------------------------ | ------------------------------- | ---------------------------- |
| Insert Coin Button       | `insert-coin-button.json`       | An async submit button       |
| Coin Drop Toggle         | `coin-drop-toggle.json`         | A switch                     |
| Slot OTP                 | `slot-otp.json`                 | A one-time-code input        |
| Slingshot Submit         | `slingshot-submit.json`         | A submit button              |
| Claw Select              | `claw-select.json`              | A select                     |
| Plunger Range            | `plunger-range.json`            | A range slider               |
| Safe Dial                | `safe-dial.json`                | A PIN input                  |
| Scratch Password         | `scratch-password.json`         | A password reveal            |
| Skee-Ball Rating         | `skee-ball-rating.json`         | A star rating                |
| Token Counter            | `token-counter.json`            | A character-limited textarea |
| Ticket Progress          | `ticket-progress.json`          | A step progress bar          |
| D-pad Stepper            | `dpad-stepper.json`             | A number stepper             |
| Joystick Pad             | `joystick-pad.json`             | An x/y position picker       |
| Pachinko Radio           | `pachinko-radio.json`           | A radio group                |
| Gumball Color Picker     | `gumball-color-picker.json`     | A colour swatch picker       |
| Whack-a-Mole Multiselect | `whack-a-mole-multiselect.json` | A checkbox group             |
| Roulette Date Picker     | `roulette-date-picker.json`     | A date input                 |
| High Score Input         | `high-score-input.json`         | A short text input           |
| Marquee Field            | `marquee-field.json`            | A text input with a label    |

Every part has a keyboard path, ARIA, a reduced-motion path and a `muted` prop.

## Without the registry

If the project cannot take new files, write the same beat inline with the values in `timing.md`:

```ts
el.animate([{ transform: "scale(0.97)" }], {
  duration: 100,
  easing: "cubic-bezier(0.23,1,0.32,1)",
  fill: "forwards",
});
// on release
el.animate([{ transform: "scale(0.97)" }, { transform: "scale(1)" }], {
  duration: 240,
  easing: "cubic-bezier(0.34,1.56,0.64,1)",
});
```

Guard it with `matchMedia("(prefers-reduced-motion: reduce)")` at the moment of the event.
