# Checkout form

## Before

```tsx
export function Checkout() {
  const [seats, setSeats] = useState(3);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function pay(form: FormData) {
    if (!isEmail(form.get("email"))) return setError("Enter a valid email.");
    setSaving(true);
    await api.pay(seats);
    setSaving(false);
  }

  return (
    <form action={pay}>
      <Input name="email" />
      {error && <p className="text-destructive">{error}</p>}
      <Button type="button" onClick={() => setSeats(seats - 1)}>
        -
      </Button>
      <span>{seats}</span>
      <Button type="button" onClick={() => setSeats(seats + 1)}>
        +
      </Button>
      <p>Total {money(seats * 12)}</p>
      <Button disabled={saving}>{saving ? "Paying..." : "Pay"}</Button>
    </form>
  );
}
```

What feels wrong: presses do nothing visible, the total jumps, the error appears silently below the
fold, and "Paying..." changes the button's width.

## After

```tsx
export function Checkout() {
  const [seats, setSeats] = useState(3);
  const [error, setError] = useState<string | null>(null);
  const [formRef, shake] = useShake<HTMLFormElement>(); // result beat for errors
  const seatsRef = usePop<HTMLSpanElement>(seats); // result beat for changes
  const minus = usePress<HTMLButtonElement>({ sound: "segTick" }); // press beat
  const plus = usePress<HTMLButtonElement>({ sound: "segTick" });

  function pay() {
    const email = new FormData(formRef.current!).get("email");
    if (!isEmail(email)) {
      setError("Enter an email address like name@company.com.");
      shake(); // never the only signal: text + aria-invalid
      return;
    }
    return api.pay(seats); // JuicyButton shows pending, then check or shake
  }

  return (
    <form ref={formRef} noValidate onSubmit={(e) => e.preventDefault()}>
      <Input
        name="email"
        aria-invalid={!!error || undefined}
        aria-describedby="email-error"
      />
      {error && (
        <p id="email-error" className="text-destructive">
          {error}
        </p>
      )}
      <button
        ref={minus}
        type="button"
        aria-label="Remove a seat"
        onClick={() => setSeats(seats - 1)}
      >
        -
      </button>
      <span ref={seatsRef} className="tabular-nums" aria-live="polite">
        {seats}
      </span>
      <button
        ref={plus}
        type="button"
        aria-label="Add a seat"
        onClick={() => setSeats(seats + 1)}
      >
        +
      </button>
      <CountUp value={seats * 12} format={money} duration={400} />
      <JuicyButton
        type="submit"
        onPress={pay}
        pendingLabel="Paying"
        successLabel="Paid"
      >
        Pay
      </JuicyButton>
    </form>
  );
}
```

No reward here: paying is serious, so the check and chime are enough.
