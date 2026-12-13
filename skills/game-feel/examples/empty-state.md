# Empty state

## Before

```tsx
<div className="border-dashed p-10 text-center">
  <h3>No projects yet</h3>
  <Button onClick={create}>Create project</Button>
</div>
```

What feels wrong: the most important first action on the product feels like every other button.

## After

```tsx
const [wins, setWins] = useState(0);

async function create() {
  const name = await api.createProject();
  setWins((n) => n + 1); // the one reward on this flow
  setTimeout(() => setProject(name), 700); // let the payout play before the list replaces it
}

<div className="border-dashed p-10 text-center">
  <h3>No projects yet</h3>
  <div className="relative">
    <InsertCoinButton
      label="Create project"
      pendingLabel="Creating"
      successLabel="Created"
      onPress={create}
    />
    <RewardBurst trigger={wins} />{" "}
    {/* aria-hidden, capped, off under reduced motion */}
  </div>
</div>;
```

The first project is a real win, so it earns the burst. The second one does not: show the burst only
when the list was empty.
