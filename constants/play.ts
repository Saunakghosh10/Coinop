/** Inputs that have a full-screen play page at /play/<name>. */
export const PLAY_TITLES = {
  "claw-select": "Claw Select",
  "coin-drop-toggle": "Coin Drop Toggle",
  "dpad-stepper": "D-pad Stepper",
  "gumball-color-picker": "Gumball Color Picker",
  "high-score-input": "High Score Input",
  "insert-coin-button": "Insert Coin Button",
  "joystick-pad": "Joystick Pad",
  "marquee-field": "Marquee Field",
  "pachinko-radio": "Pachinko Radio",
  "plunger-range": "Plunger Range",
  "roulette-date-picker": "Roulette Date Picker",
  "safe-dial": "Safe Dial",
  "scratch-password": "Scratch Password",
  "skee-ball-rating": "Skee-Ball Rating",
  "slingshot-submit": "Slingshot Submit",
  "slot-otp": "Slot OTP",
  "ticket-progress": "Ticket Progress",
  "token-counter": "Token Counter",
  "whack-a-mole-multiselect": "Whack-a-Mole Multiselect",
} as const;

export type PlayName = keyof typeof PLAY_TITLES;
