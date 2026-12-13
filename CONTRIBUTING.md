# Contributing to coinop

Thanks for helping. Bug reports, fixes and new arcade inputs are all welcome.

## Set up

You need Node 22 or newer and pnpm 10.

```bash
pnpm install
pnpm dev
```

`pnpm dev` starts the docs site and prints its address. Each component has a docs page under `/docs/coinop` or `/docs/game-feel` and a full-screen page at `/play/<name>`.

## Where code lives

- `registry/coinop/ui/`: the Coinop inputs. `registry/coinop/lib/coinop.ts` is the shared sound engine.
- `registry/game-feel/`: Game-feel hooks, parts and example blocks.
- `registry.json`: the list of registry items. `pnpm registry:build` writes them to `public/r/`.
- `content/docs/`: the docs pages (MDX).
- `skills/game-feel/`: the agent skill that teaches an AI coding agent to use the parts.
- `tests/`: Vitest tests.

## Before you open a pull request

Run these and make sure they pass:

```bash
pnpm check      # lint and format (Ultracite)
pnpm typecheck
pnpm test
pnpm build
```

`pnpm fix` fixes most lint and format problems for you.

## Adding or changing a component

- Keep a real form control underneath (`<input>`, `<button>`, `<select>` or a proper ARIA role), so typing, paste, autofill, screen readers and plain `<form>` posts keep working.
- Give every control a label, a keyboard path and visible focus.
- Respect `prefers-reduced-motion` and the shared mute switch in `lib/coinop.ts`.
- Add the item to `registry.json`, add a docs page in `content/docs/`, and add tests in `tests/`.

## Reporting bugs

Open an issue with the component name, the browser and device, what you did, and what you expected to happen. A short screen recording helps a lot.

## Licence

By contributing you agree that your work is released under the MIT licence in [LICENSE](./LICENSE).
