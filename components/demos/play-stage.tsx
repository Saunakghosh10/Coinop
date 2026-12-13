"use client";

import Link from "next/link";
import * as React from "react";

import { PLANS } from "@/components/demos/claw-select-demo";
import { CoinDropToggleStage } from "@/components/demos/coin-drop-toggle-demo";
import { SoundPackPicker, SoundToggle } from "@/components/demos/demo-frame";
import { DpadStepperStage } from "@/components/demos/dpad-stepper-demo";
import { GumballColorPickerStage } from "@/components/demos/gumball-color-picker-demo";
import { HighScoreInputStage } from "@/components/demos/high-score-input-demo";
import { InsertCoinButtonStage } from "@/components/demos/insert-coin-button-demo";
import { JoystickPadStage } from "@/components/demos/joystick-pad-demo";
import { MarqueeFieldStage } from "@/components/demos/marquee-field-demo";
import { PachinkoRadioStage } from "@/components/demos/pachinko-radio-demo";
import { RouletteDatePickerStage } from "@/components/demos/roulette-date-picker-demo";
import { SkeeBallRatingStage } from "@/components/demos/skee-ball-rating-demo";
import { TicketProgressStage } from "@/components/demos/ticket-progress-demo";
import { TokenCounterStage } from "@/components/demos/token-counter-demo";
import { wait } from "@/components/demos/wait";
import { WhackAMoleMultiselectStage } from "@/components/demos/whack-a-mole-multiselect-demo";
import { PLAY_TITLES } from "@/constants/play";
import type { PlayName } from "@/constants/play";
import { ClawSelect } from "@/registry/coinop/ui/claw-select";
import { PlungerRange } from "@/registry/coinop/ui/plunger-range";
import { SafeDial } from "@/registry/coinop/ui/safe-dial";
import type { SafeDialStatus } from "@/registry/coinop/ui/safe-dial";
import { ScratchPassword } from "@/registry/coinop/ui/scratch-password";
import { SlingshotSubmit } from "@/registry/coinop/ui/slingshot-submit";
import { SlotOtp } from "@/registry/coinop/ui/slot-otp";
import type { SlotOtpStatus } from "@/registry/coinop/ui/slot-otp";

const CODE = "314159";

const SlotStage = () => {
  const [value, setValue] = React.useState("");
  const [status, setStatus] = React.useState<SlotOtpStatus>("idle");
  return (
    <>
      <SlotOtp
        aria-label="Verification code"
        length={6}
        value={value}
        status={status}
        className="min-[27rem]:[--cell:3rem] sm:[--cell:4.5rem] md:[--cell:5.5rem]"
        onValueChange={(next) => {
          setValue(next);
          setStatus("idle");
        }}
        onComplete={(code) => setStatus(code === CODE ? "success" : "error")}
      />
      <p className="text-muted-foreground">
        The code is{" "}
        <span className="text-foreground font-mono tabular-nums">{CODE}</span>
      </p>
    </>
  );
};

const ClawStage = () => {
  const [plan, setPlan] = React.useState<string | null>(null);
  const picked = PLANS.find((option) => option.value === plan);
  return (
    <>
      <ClawSelect
        aria-label="Plan"
        options={PLANS}
        value={plan}
        onValueChange={setPlan}
        className="max-w-[720px]"
      />
      <p className="text-muted-foreground">
        {picked ? (
          <>
            Picked:{" "}
            <span className="text-foreground font-medium">{picked.label}</span>
          </>
        ) : (
          "Pick a plan"
        )}
      </p>
    </>
  );
};

const SlingshotStage = () => (
  <SlingshotSubmit
    label="Send message"
    className="max-w-[860px]"
    onSubmit={async () => {
      await wait(900);
    }}
  />
);

const PlungerStage = () => {
  const [size, setSize] = React.useState(10);
  return (
    <div className="flex w-full max-w-[720px] flex-col gap-3">
      <label htmlFor="play-plunger" className="text-lg font-medium">
        Team size
      </label>
      <PlungerRange
        id="play-plunger"
        min={0}
        max={50}
        value={size}
        onValueChange={setSize}
        className="max-w-none"
      />
    </div>
  );
};

const ScratchStage = () => {
  const [password, setPassword] = React.useState("");
  return (
    // Drawn larger for screen recording. zoom keeps layout and pointer
    // coordinates in step, unlike a transform.
    <div className="flex w-full max-w-[400px] flex-col gap-3 sm:[zoom:1.6]">
      <label htmlFor="play-scratch" className="text-base font-medium">
        Password
      </label>
      <ScratchPassword
        id="play-scratch"
        name="password"
        autoComplete="new-password"
        placeholder="Type a password"
        value={password}
        onValueChange={setPassword}
        className="max-w-none"
      />
    </div>
  );
};

const PIN = "2580";

const SafeStage = () => {
  const [pin, setPin] = React.useState("");
  const [status, setStatus] = React.useState<SafeDialStatus>("idle");
  return (
    <div className="flex flex-col items-center gap-4 sm:[zoom:1.5]">
      <SafeDial
        aria-label="PIN"
        value={pin}
        status={status}
        onValueChange={(next) => {
          setPin(next);
          setStatus("idle");
        }}
        onComplete={(code) => setStatus(code === PIN ? "success" : "error")}
      />
      <p className="text-muted-foreground">
        The PIN is{" "}
        <span className="text-foreground font-mono tabular-nums">{PIN}</span>
      </p>
    </div>
  );
};

const STAGES: Record<PlayName, () => React.ReactElement> = {
  "claw-select": ClawStage,
  "coin-drop-toggle": CoinDropToggleStage,
  "dpad-stepper": DpadStepperStage,
  "gumball-color-picker": GumballColorPickerStage,
  "high-score-input": HighScoreInputStage,
  "insert-coin-button": InsertCoinButtonStage,
  "joystick-pad": JoystickPadStage,
  "marquee-field": MarqueeFieldStage,
  "pachinko-radio": PachinkoRadioStage,
  "plunger-range": PlungerStage,
  "roulette-date-picker": RouletteDatePickerStage,
  "safe-dial": SafeStage,
  "scratch-password": ScratchStage,
  "skee-ball-rating": SkeeBallRatingStage,
  "slingshot-submit": SlingshotStage,
  "slot-otp": SlotStage,
  "ticket-progress": TicketProgressStage,
  "token-counter": TokenCounterStage,
  "whack-a-mole-multiselect": WhackAMoleMultiselectStage,
};

/** One input, full screen, for playing and screen recording. */
export const PlayStage = ({ name }: { name: PlayName }) => {
  const Stage = STAGES[name];
  return (
    <div className="bg-background flex min-h-svh flex-col">
      <header className="flex items-center justify-between px-6 py-4">
        <p className="text-sm">
          <Link
            href={`/docs/coinop/components/${name}`}
            className="text-muted-foreground hover:text-foreground -my-2.5 inline-block py-2.5 underline-offset-4 hover:underline"
          >
            coinop
          </Link>
          <span className="text-muted-foreground"> / </span>
          <span className="font-medium">{PLAY_TITLES[name]}</span>
        </p>
        <div className="flex items-center">
          <SoundPackPicker />
          <SoundToggle />
        </div>
      </header>
      <main
        data-slot="play-stage"
        className="flex flex-1 flex-col items-center justify-center gap-6 px-6 pb-16"
      >
        <Stage />
      </main>
    </div>
  );
};
