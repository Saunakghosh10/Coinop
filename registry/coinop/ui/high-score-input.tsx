"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { play, usePrefersReducedMotion } from "@/registry/coinop/lib/coinop";

/**
 * HighScoreInput: arcade initials entry.
 *
 * Each slot is a letter reel. Roll it up or down to the letter you want and
 * press Set, the way you sign a high score table. Underneath is one real text
 * input (typing, paste, autofill and form posts behave natively): a typed
 * letter rolls the reel to it and moves on, the arrow keys roll and move
 * between slots, Enter sets the letter and Backspace takes the last one back.
 */

export type HighScoreInputStatus = "idle" | "success" | "error";

export interface HighScoreInputProps {
  /** Number of letters. */
  length?: number;
  /** Controlled value: up to `length` characters from `characters`. */
  value?: string;
  /** Initial value when uncontrolled. */
  defaultValue?: string;
  /** Called with the new value on every change. */
  onValueChange?: (value: string) => void;
  /** Called whenever a change leaves every slot filled. Check the name here and set `status`. */
  onComplete?: (value: string) => void;
  /** Set to "success" or "error" after you have checked the name. */
  status?: HighScoreInputStatus;
  /** The characters on each reel, in reel order. Upper case. */
  characters?: string;
  /** The line above the reels. */
  title?: string;
  disabled?: boolean;
  required?: boolean;
  /** Silence this input only. The global mute still applies. */
  muted?: boolean;
  /** Posts the value with a form. */
  name?: string;
  /** Goes on the text input, so a `<label htmlFor>` works. */
  id?: string;
  className?: string;
  /** Accessible name of the text input. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
}

const DEFAULT_CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

const mod = (n: number, m: number) => ((n % m) + m) % m;

const sanitize = (text: string, characters: string, length: number) => {
  let out = "";
  for (const char of text.toUpperCase()) {
    if (out.length >= length) {
      break;
    }
    if (characters.includes(char)) {
      out += char;
    }
  }
  return out;
};

/** Keeps focus on the text input while a reel button is pressed. */
const keepFocus = (event: React.MouseEvent) => event.preventDefault();

const Chevron = ({ up }: { up?: boolean }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 16 16"
    className={cn("size-4", !up && "rotate-180")}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M4 10l4-4 4 4" />
  </svg>
);

/** One letter window. Rolls the new letter in when it changes. */
const Reel = ({
  char,
  draft,
  active,
  index,
  dirs,
  reduced,
}: {
  char: string;
  draft: boolean;
  active: boolean;
  index: number;
  dirs: React.RefObject<number[]>;
  reduced: boolean;
}) => {
  const ref = React.useRef<HTMLSpanElement>(null);
  const prev = React.useRef(char);

  React.useEffect(() => {
    if (prev.current === char) {
      return;
    }
    prev.current = char;
    const el = ref.current;
    if (!el || !char) {
      return;
    }
    if (reduced) {
      el.animate([{ opacity: 0.2 }, { opacity: 1 }], {
        duration: 120,
        easing: "ease-out",
      });
      return;
    }
    const from = (dirs.current[index] ?? 1) > 0 ? "55%" : "-55%";
    el.animate(
      [
        { opacity: 0, transform: `translateY(${from})` },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 140, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
    );
  }, [char, dirs, index, reduced]);

  return (
    <span
      aria-hidden="true"
      data-active={active ? "" : undefined}
      className="relative flex h-16 w-12 items-center justify-center overflow-hidden rounded-md border bg-muted font-mono text-3xl font-semibold text-foreground transition-[border-color] duration-150 data-[active]:border-coin-ink"
    >
      {char ? (
        <span ref={ref} className={cn(draft && "text-muted-foreground")}>
          {char}
        </span>
      ) : (
        <span ref={ref} className="h-0.5 w-5 rounded-full bg-foreground/20" />
      )}
      <span
        className={cn(
          "absolute bottom-1 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-coin opacity-0 transition-opacity duration-150",
          active && "opacity-100"
        )}
      />
    </span>
  );
};

export const HighScoreInput = ({
  length = 3,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onComplete,
  status = "idle",
  characters = DEFAULT_CHARACTERS,
  title = "Enter your name",
  disabled = false,
  required,
  muted = false,
  name,
  id,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
}: HighScoreInputProps) => {
  const reduced = usePrefersReducedMotion();
  const uid = React.useId();
  const [internal, setInternal] = React.useState(() =>
    sanitize(defaultValue, characters, length)
  );
  const value = sanitize(valueProp ?? internal, characters, length);
  const [cursor, setCursor] = React.useState(() =>
    Math.min(value.length, length - 1)
  );
  const [draft, setDraft] = React.useState(0);
  const [announce, setAnnounce] = React.useState("");

  /** The slot being edited: never past the first empty one. */
  const active = Math.max(0, Math.min(cursor, value.length, length - 1));
  const lastEditable = Math.min(value.length, length - 1);

  const dirs = React.useRef<number[]>([]);
  const cabinetRef = React.useRef<HTMLDivElement>(null);
  const rowRef = React.useRef<HTMLDivElement>(null);

  const live = React.useRef({ muted, value });
  live.current = { muted, value };

  const sound = React.useCallback(
    (
      soundName: Parameters<typeof play>[0],
      options?: Parameters<typeof play>[1]
    ) => {
      if (!live.current.muted) {
        play(soundName, options);
      }
    },
    []
  );

  const commit = (next: string) => {
    if (next === value) {
      return;
    }
    if (valueProp === undefined) {
      setInternal(next);
    }
    onValueChange?.(next);
    if (next.length === length) {
      if (value.length < length) {
        sound("nameEntered");
        setAnnounce(`Name entered: ${[...next].join(" ")}`);
      }
      onComplete?.(next);
    }
  };

  /** Roll the reel in `slot` by `delta` letters. */
  const roll = (slot: number, delta: number) => {
    if (disabled || slot > lastEditable) {
      return;
    }
    const count = characters.length;
    dirs.current[slot] = delta;
    setCursor(slot);
    sound("letterTick", { pitch: delta > 0 ? 1.04 : 0.96 });
    if (slot < value.length) {
      const at = characters.indexOf(value[slot] ?? "");
      const char = characters[mod(at + delta, count)] ?? "";
      commit(value.slice(0, slot) + char + value.slice(slot + 1));
      setAnnounce(`${char}, letter ${slot + 1}`);
    } else {
      const next = mod(draft + delta, count);
      setDraft(next);
      setAnnounce(`${characters[next]}, letter ${slot + 1}`);
    }
  };

  /** Put `char` in the active slot and move to the next one. */
  const place = (char: string) => {
    const before = value[active];
    const next =
      active < value.length
        ? value.slice(0, active) + char + value.slice(active + 1)
        : value + char;
    dirs.current[active] =
      before && characters.indexOf(char) < characters.indexOf(before) ? -1 : 1;
    sound("padPress");
    setDraft(0);
    setCursor(Math.min(active + 1, length - 1));
    if (next.length < length) {
      setAnnounce(`${char} set, letter ${active + 1} of ${length}`);
    }
    commit(next);
  };

  /** Set the letter showing on the active reel. */
  const setLetter = () => {
    if (disabled) {
      return;
    }
    if (active < value.length) {
      setCursor(Math.min(active + 1, length - 1));
      sound("padPress");
      return;
    }
    place(characters[draft] ?? "");
  };

  const removeLast = () => {
    if (disabled || value.length === 0) {
      return;
    }
    const next = value.slice(0, -1);
    dirs.current[next.length] = -1;
    sound("thud", { volume: 0.5 });
    setCursor(next.length);
    setDraft(Math.max(0, characters.indexOf(value.at(-1) ?? "")));
    setAnnounce(`Removed ${value.at(-1)}`);
    commit(next);
  };

  // Outcome feedback, once per status change.
  const lastStatus = React.useRef(status);
  React.useEffect(() => {
    if (status === lastStatus.current) {
      return;
    }
    lastStatus.current = status;
    if (status === "success") {
      sound("credit");
      setAnnounce("Name accepted");
    } else if (status === "error") {
      sound("deny");
      setAnnounce("Name not accepted. Try another.");
      if (!reduced) {
        cabinetRef.current?.animate(
          [
            { transform: "translateX(0)" },
            { transform: "translateX(-6px)" },
            { transform: "translateX(5px)" },
            { transform: "translateX(-3px)" },
            { transform: "translateX(0)" },
          ],
          { duration: 280, easing: "ease-out" }
        );
      }
    }
  }, [status, sound, reduced]);

  const moveBy = (step: number) => {
    const next = Math.max(0, Math.min(lastEditable, active + step));
    if (next !== active) {
      sound("segTick");
      setCursor(next);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled || event.nativeEvent.isComposing) {
      return;
    }
    const { key } = event;
    const actions: Record<string, () => void> = {
      ArrowDown: () => roll(active, -1),
      ArrowLeft: () => moveBy(-1),
      ArrowRight: () => moveBy(1),
      ArrowUp: () => roll(active, 1),
      Backspace: removeLast,
      Delete: removeLast,
      End: () => setCursor(lastEditable),
      Home: () => setCursor(0),
    };
    const action = actions[key];
    if (action) {
      event.preventDefault();
      action();
      return;
    }
    if (key === "Enter") {
      // A full name lets Enter submit the form natively.
      if (value.length < length) {
        event.preventDefault();
        setLetter();
      }
      return;
    }
    if (key.length !== 1 || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    event.preventDefault();
    const char = key.toUpperCase();
    if (characters.includes(char)) {
      place(char);
    }
  };

  // Paste, autofill and keyboards that do not report keys land here.
  const handleInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = sanitize(event.target.value, characters, length);
    if (next === value) {
      return;
    }
    for (let i = 0; i < next.length; i += 1) {
      dirs.current[i] = 1;
    }
    sound("letterTick");
    setDraft(0);
    setCursor(Math.min(next.length, length - 1));
    commit(next);
  };

  /** A tap on the reels picks the slot under the finger. */
  const handlePointerDown = (event: React.PointerEvent<HTMLInputElement>) => {
    const row = rowRef.current;
    if (disabled || !row) {
      return;
    }
    const rect = row.getBoundingClientRect();
    if (rect.width <= 0) {
      return;
    }
    const slot = Math.floor(
      ((event.clientX - rect.left) / rect.width) * length
    );
    setCursor(Math.max(0, Math.min(lastEditable, slot)));
  };

  const slots = React.useMemo(
    () => Array.from({ length }, (_, i) => `${uid}-s${i}`),
    [length, uid]
  );
  const titleId = `${uid}-title`;
  const hintId = `${uid}-hint`;
  const complete = value.length === length;

  const arrowClass =
    "flex h-11 w-12 items-center justify-center rounded-md text-muted-foreground outline-none transition-[color,background-color,scale] duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.96] disabled:pointer-events-none disabled:opacity-30 motion-reduce:transition-colors";
  const actionClass =
    "inline-flex h-11 min-w-16 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium outline-none transition-[color,background-color,scale] duration-150 hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-colors";

  return (
    <div
      ref={cabinetRef}
      data-slot="high-score-input"
      data-status={status}
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "relative inline-flex flex-col items-center gap-3 rounded-2xl border bg-card p-4 text-card-foreground shadow-sm transition-[border-color,box-shadow] duration-200 select-none data-[disabled]:opacity-50 sm:p-5",
        status === "success" &&
          "border-emerald-500 shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-emerald-500)_25%,transparent)]",
        status === "error" &&
          "border-destructive shadow-[0_0_0_3px_color-mix(in_oklab,var(--destructive)_25%,transparent)]",
        className
      )}
    >
      <p
        id={titleId}
        className="font-mono text-sm font-semibold text-coin-ink uppercase"
      >
        {title}
      </p>

      <div className="flex flex-col items-center gap-1">
        <div className="flex gap-2">
          {slots.map((slotId, i) => (
            <button
              key={`${slotId}-up`}
              type="button"
              tabIndex={-1}
              aria-label={`Next letter, letter ${i + 1}`}
              disabled={disabled || i > lastEditable}
              onMouseDown={keepFocus}
              onClick={() => roll(i, 1)}
              className={arrowClass}
            >
              <Chevron up />
            </button>
          ))}
        </div>

        <div
          ref={rowRef}
          className="relative flex gap-2 rounded-lg outline-none has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/50"
        >
          {slots.map((slotId, i) => {
            const filled = i < value.length;
            const showDraft = !filled && i === active && !complete;
            let char = "";
            if (filled) {
              char = value[i] ?? "";
            } else if (showDraft) {
              char = characters[draft] ?? "";
            }
            return (
              <Reel
                key={slotId}
                index={i}
                dirs={dirs}
                reduced={reduced}
                active={i === active && !disabled}
                draft={showDraft}
                char={char}
              />
            );
          })}
          <input
            id={id}
            name={name}
            aria-label={
              ariaLabelledby
                ? undefined
                : (ariaLabel ?? (id === undefined ? "Initials" : undefined))
            }
            aria-labelledby={ariaLabelledby}
            aria-describedby={`${titleId} ${hintId}`}
            aria-invalid={status === "error" ? true : undefined}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            className="absolute inset-0 size-full cursor-pointer rounded-lg opacity-0 disabled:cursor-not-allowed"
            disabled={disabled}
            required={required}
            type="text"
            value={value}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            onPointerDown={handlePointerDown}
            onSelect={(event) => {
              // The caret stays at the end; a select-all is kept.
              const field = event.currentTarget;
              const end = field.value.length;
              if (field.selectionStart === 0 && field.selectionEnd === end) {
                return;
              }
              field.setSelectionRange(end, end);
            }}
          />
        </div>

        <div className="flex gap-2">
          {slots.map((slotId, i) => (
            <button
              key={`${slotId}-down`}
              type="button"
              tabIndex={-1}
              aria-label={`Previous letter, letter ${i + 1}`}
              disabled={disabled || i > lastEditable}
              onMouseDown={keepFocus}
              onClick={() => roll(i, -1)}
              className={arrowClass}
            >
              <Chevron />
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          disabled={disabled || value.length === 0}
          onMouseDown={keepFocus}
          onClick={removeLast}
          className={cn(
            actionClass,
            "text-muted-foreground hover:text-foreground"
          )}
        >
          Back
        </button>
        <button
          type="button"
          aria-label="Set letter"
          disabled={disabled || complete}
          onMouseDown={keepFocus}
          onClick={setLetter}
          className={actionClass}
        >
          Set
        </button>
      </div>

      <p id={hintId} className="text-xs text-muted-foreground">
        Roll a letter, then Set. Or type it.
      </p>
      <span aria-live="polite" className="sr-only">
        {announce}
      </span>
    </div>
  );
};
