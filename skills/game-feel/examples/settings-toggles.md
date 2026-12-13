# Settings card

## Before

```tsx
<div>
  <Label htmlFor="digest">Weekly digest</Label>
  <Switch id="digest" checked={digest} onCheckedChange={setDigest} />
  <Label htmlFor="sound">Sound</Label>
  <Switch id="sound" checked={sound} onCheckedChange={setSound} />
</div>
```

What feels wrong: nothing confirms the change was saved, and the "Sound" switch controls nothing real.

## After

```tsx
const [muted, setMuted] = useSoundMuted();                   // the one global mute
const [changes, setChanges] = useState(0);
const savedRef = usePop<HTMLParagraphElement>(changes);      // quiet "Saved" pops on each change

<p ref={savedRef} role="status">{changes > 0 ? "Saved" : ""}</p>

<label htmlFor="digest">Weekly digest</label>
<CoinDropToggle id="digest" checked={digest}
  onCheckedChange={(v) => { setDigest(v); setChanges((n) => n + 1); }} />

<label htmlFor="sound">Game sound</label>
<CoinDropToggle id="sound" checked={!muted}
  onCheckedChange={(on) => { setMuted(!on); setChanges((n) => n + 1); }} />
```

Settings are visited rarely, so a whole arcade toggle is fine here. In a toolbar used all day, keep
the shadcn `Switch` and add only `usePress`.
