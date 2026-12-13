"use client";

import * as React from "react";

// Each docs page loads only its own demo, and only when it nears the viewport.
// Heights are measured from the rendered demo so the placeholder holds the same space (no layout shift).
type Loader = () => Promise<React.ComponentType>;

const DEMOS: Record<string, { desktop: number; load: Loader; phone: number }> =
  {
    BeforeAfterDemo: {
      desktop: 433,
      load: async () => {
        const { BeforeAfterDemo } =
          await import("@/components/demos/game-feel-demos");
        return BeforeAfterDemo;
      },
      phone: 840,
    },
    CheckoutFormDemo: {
      desktop: 469,
      load: async () => {
        const { CheckoutFormDemo } =
          await import("@/components/demos/game-feel-demos");
        return CheckoutFormDemo;
      },
      phone: 469,
    },
    ClawSelectDemo: {
      desktop: 387,
      load: async () => {
        const { ClawSelectDemo } =
          await import("@/components/demos/claw-select-demo");
        return ClawSelectDemo;
      },
      phone: 350,
    },
    CoinDropToggleDemo: {
      desktop: 322,
      load: async () => {
        const { CoinDropToggleDemo } =
          await import("@/components/demos/coin-drop-toggle-demo");
        return CoinDropToggleDemo;
      },
      phone: 322,
    },
    CountUpDemo: {
      desktop: 322,
      load: async () => {
        const { CountUpDemo } =
          await import("@/components/demos/game-feel-demos");
        return CountUpDemo;
      },
      phone: 322,
    },
    DpadStepperDemo: {
      desktop: 322,
      load: async () => {
        const { DpadStepperDemo } =
          await import("@/components/demos/dpad-stepper-demo");
        return DpadStepperDemo;
      },
      phone: 322,
    },
    EmptyStateDemo: {
      desktop: 332,
      load: async () => {
        const { EmptyStateDemo } =
          await import("@/components/demos/game-feel-demos");
        return EmptyStateDemo;
      },
      phone: 332,
    },
    GumballColorPickerDemo: {
      desktop: 356,
      load: async () => {
        const { GumballColorPickerDemo } =
          await import("@/components/demos/gumball-color-picker-demo");
        return GumballColorPickerDemo;
      },
      phone: 356,
    },
    HighScoreInputDemo: {
      desktop: 452,
      load: async () => {
        const { HighScoreInputDemo } =
          await import("@/components/demos/high-score-input-demo");
        return HighScoreInputDemo;
      },
      phone: 444,
    },
    InsertCoinButtonDemo: {
      desktop: 322,
      load: async () => {
        const { InsertCoinButtonDemo } =
          await import("@/components/demos/insert-coin-button-demo");
        return InsertCoinButtonDemo;
      },
      phone: 322,
    },
    JoystickPadDemo: {
      desktop: 368,
      load: async () => {
        const { JoystickPadDemo } =
          await import("@/components/demos/joystick-pad-demo");
        return JoystickPadDemo;
      },
      phone: 512,
    },
    JuicyButtonDemo: {
      desktop: 322,
      load: async () => {
        const { JuicyButtonDemo } =
          await import("@/components/demos/game-feel-demos");
        return JuicyButtonDemo;
      },
      phone: 322,
    },
    MarqueeFieldDemo: {
      desktop: 322,
      load: async () => {
        const { MarqueeFieldDemo } =
          await import("@/components/demos/marquee-field-demo");
        return MarqueeFieldDemo;
      },
      phone: 322,
    },
    PachinkoRadioDemo: {
      desktop: 376,
      load: async () => {
        const { PachinkoRadioDemo } =
          await import("@/components/demos/pachinko-radio-demo");
        return PachinkoRadioDemo;
      },
      phone: 376,
    },
    PlungerRangeDemo: {
      desktop: 323,
      load: async () => {
        const { PlungerRangeDemo } =
          await import("@/components/demos/plunger-range-demo");
        return PlungerRangeDemo;
      },
      phone: 322,
    },
    RewardBurstDemo: {
      desktop: 322,
      load: async () => {
        const { RewardBurstDemo } =
          await import("@/components/demos/game-feel-demos");
        return RewardBurstDemo;
      },
      phone: 322,
    },
    RouletteDatePickerDemo: {
      desktop: 668,
      load: async () => {
        const { RouletteDatePickerDemo } =
          await import("@/components/demos/roulette-date-picker-demo");
        return RouletteDatePickerDemo;
      },
      phone: 648,
    },
    SafeDialDemo: {
      desktop: 376,
      load: async () => {
        const { SafeDialDemo } =
          await import("@/components/demos/safe-dial-demo");
        return SafeDialDemo;
      },
      phone: 440,
    },
    ScratchPasswordDemo: {
      desktop: 322,
      load: async () => {
        const { ScratchPasswordDemo } =
          await import("@/components/demos/scratch-password-demo");
        return ScratchPasswordDemo;
      },
      phone: 322,
    },
    SettingsTogglesDemo: {
      desktop: 468,
      load: async () => {
        const { SettingsTogglesDemo } =
          await import("@/components/demos/game-feel-demos");
        return SettingsTogglesDemo;
      },
      phone: 550,
    },
    SkeeBallRatingDemo: {
      desktop: 458,
      load: async () => {
        const { SkeeBallRatingDemo } =
          await import("@/components/demos/skee-ball-rating-demo");
        return SkeeBallRatingDemo;
      },
      phone: 450,
    },
    SlingshotSubmitDemo: {
      desktop: 331,
      load: async () => {
        const { SlingshotSubmitDemo } =
          await import("@/components/demos/slingshot-submit-demo");
        return SlingshotSubmitDemo;
      },
      phone: 322,
    },
    SlotOtpDemo: {
      desktop: 322,
      load: async () => {
        const { SlotOtpDemo } =
          await import("@/components/demos/slot-otp-demo");
        return SlotOtpDemo;
      },
      phone: 322,
    },
    SoundPacksDemo: {
      desktop: 322,
      load: async () => {
        const { SoundPacksDemo } =
          await import("@/components/demos/sound-packs-demo");
        return SoundPacksDemo;
      },
      phone: 410,
    },
    SuccessCheckDemo: {
      desktop: 322,
      load: async () => {
        const { SuccessCheckDemo } =
          await import("@/components/demos/game-feel-demos");
        return SuccessCheckDemo;
      },
      phone: 322,
    },
    ThemePasteDemo: {
      desktop: 540,
      load: async () => {
        const { ThemePasteDemo } =
          await import("@/components/demos/theme-paste-demo");
        return ThemePasteDemo;
      },
      phone: 540,
    },
    TicketProgressDemo: {
      desktop: 429,
      load: async () => {
        const { TicketProgressDemo } =
          await import("@/components/demos/ticket-progress-demo");
        return TicketProgressDemo;
      },
      phone: 429,
    },
    TokenCounterDemo: {
      desktop: 322,
      load: async () => {
        const { TokenCounterDemo } =
          await import("@/components/demos/token-counter-demo");
        return TokenCounterDemo;
      },
      phone: 322,
    },
    UsePopDemo: {
      desktop: 322,
      load: async () => {
        const { UsePopDemo } =
          await import("@/components/demos/game-feel-demos");
        return UsePopDemo;
      },
      phone: 322,
    },
    UsePressDemo: {
      desktop: 322,
      load: async () => {
        const { UsePressDemo } =
          await import("@/components/demos/game-feel-demos");
        return UsePressDemo;
      },
      phone: 322,
    },
    UseShakeDemo: {
      desktop: 322,
      load: async () => {
        const { UseShakeDemo } =
          await import("@/components/demos/game-feel-demos");
        return UseShakeDemo;
      },
      phone: 322,
    },
    WhackAMoleMultiselectDemo: {
      desktop: 329,
      load: async () => {
        const { WhackAMoleMultiselectDemo } =
          await import("@/components/demos/whack-a-mole-multiselect-demo");
        return WhackAMoleMultiselectDemo;
      },
      phone: 592,
    },
  };

export type LazyDemoName = keyof typeof DEMOS;

// React.lazy fetches nothing until the component renders, so building these up front is free.
const LAZY = Object.fromEntries(
  Object.entries(DEMOS).map(([name, entry]) => [
    name,
    React.lazy(async () => ({ default: await entry.load() })),
  ])
) as Record<LazyDemoName, React.LazyExoticComponent<React.ComponentType>>;

export const LazyDemo = ({ name }: { name: LazyDemoName }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const [visible, setVisible] = React.useState(false);
  const entry = DEMOS[name];

  React.useEffect(() => {
    const node = ref.current;
    if (!node) {
      return;
    }
    const observer = new IntersectionObserver(
      (items) => {
        if (items.some((item) => item.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "300px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const Demo = LAZY[name];
  const placeholder = (
    <div
      aria-hidden="true"
      className="bg-surface/40 h-full min-h-[inherit] rounded-xl border"
    />
  );

  return (
    <div
      ref={ref}
      data-slot="lazy-demo"
      className="not-prose min-h-(--demo-h-phone) md:min-h-(--demo-h-desktop)"
      style={
        {
          "--demo-h-desktop": `${entry.desktop}px`,
          "--demo-h-phone": `${entry.phone}px`,
        } as React.CSSProperties
      }
    >
      {visible ? (
        <React.Suspense fallback={placeholder}>
          <Demo />
        </React.Suspense>
      ) : (
        placeholder
      )}
    </div>
  );
};
