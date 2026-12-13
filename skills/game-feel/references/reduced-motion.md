# Reduced motion

`prefers-reduced-motion: reduce` means "less movement", not "no feedback". Keep the beat, drop the travel.

| Effect           | Under reduced motion                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------- |
| Press squash     | Removed. The colour/active state still changes                                                      |
| Release spring   | Removed                                                                                             |
| Error shake      | Replaced by an opacity dip (1 → 0.55 → 1, ~300ms)                                                   |
| Pop on change    | Replaced by an opacity rise (0.5 → 1, 150ms)                                                        |
| Number roll      | The number jumps to the new value                                                                   |
| Check draw       | Fades in already drawn                                                                              |
| Reward burst     | No pieces. The sound may still play                                                                 |
| Spinner          | Kept, it carries meaning; use `motion-safe:animate-spin` only if a static icon still says "working" |
| Label cross-fade | Kept as opacity; drop any blur                                                                      |

## How

- Read the setting **at the moment of the event** (`matchMedia(...).matches`) so a change in system
  settings takes effect without a reload. `usePrefersReducedMotion()` in `lib/coinop.ts` does this for
  render-time decisions.
- Server render assumes motion is allowed; nothing animates on first render anyway, so there is no
  hydration mismatch.
- Test both paths: Chrome DevTools > Rendering > Emulate `prefers-reduced-motion`, or Playwright
  `browser.newContext({ reducedMotion: "reduce" })`.
