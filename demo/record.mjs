/**
 * Records the demo clips in this folder from the running site.
 *
 * Needs Playwright with Chromium and ffmpeg on the PATH:
 *   npm i -D playwright && npx playwright install chromium
 *   pnpm build && PORT=3417 pnpm start
 *   node demo/record.mjs [base-url] [chromium-executable]
 *   (CLIPS=plunger-range,scratch-password records only those)
 *
 * Each clip opens the input's full-screen play page (/play/<name>) at
 * 1280 x 720, draws a cursor (headless Chromium has none), scripts a short
 * interaction while Chrome's screencast saves every painted frame, then
 * writes an MP4 and a GIF. The screencast has no sound: for a clip with
 * sound, screen-record /play/<name> in a normal browser.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { chromium } from "playwright";

const OUT = process.env.DEMO_OUT ?? import.meta.dirname;
const [BASE = "http://localhost:3417", EXE] = process.argv.slice(2);
const VIEW = {
  height: Number(process.env.VIEW_H ?? 720),
  width: Number(process.env.VIEW_W ?? 1280),
};
// SCALE=1.5 records a 1280 x 720 page as 1920 x 1080 video.
const SCALE = Number(process.env.SCALE ?? 1);
const SIZE = {
  height: Math.round(VIEW.height * SCALE),
  width: Math.round(VIEW.width * SCALE),
};
// SUFFIX=-9x16 writes slot-otp-9x16.mp4; NO_GIF=1 skips the GIF.
const SUFFIX = process.env.SUFFIX ?? "";

const CURSOR = `
(() => {
  const el = document.createElement("div");
  el.style.cssText = "position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);transition:scale 90ms ease-out;";
  el.innerHTML = '<svg viewBox="0 0 22 22" width="26" height="26"><path d="M3 2 L3 18 L7.5 13.8 L10.5 20.5 L13.4 19.2 L10.5 12.7 L16.5 12.5 Z" fill="#111" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  const mount = () => document.body.appendChild(el);
  if (document.body) mount(); else addEventListener("DOMContentLoaded", mount);
  addEventListener("pointermove", (e) => { el.style.transform = "translate(" + (e.clientX - 3) + "px," + (e.clientY - 2) + "px)"; }, true);
  addEventListener("pointerdown", () => { el.style.scale = "0.85"; }, true);
  addEventListener("pointerup", () => { el.style.scale = "1"; }, true);
})();`;

const glide = async (page, from, to, ms) => {
  // Paced by the clock, not by a step count: on pages that keep animating,
  // each mouse move round-trip is slow and a fixed count of steps stretches
  // the glide far past `ms`.
  const start = Date.now();
  for (;;) {
    const t = Math.min(1, (Date.now() - start) / ms);
    const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    await page.mouse.move(
      from.x + (to.x - from.x) * e,
      from.y + (to.y - from.y) * e
    );
    if (t === 1) {
      break;
    }
    await page.waitForTimeout(16);
  }
};

const click = async (page, hold = 90) => {
  await page.mouse.down();
  await page.waitForTimeout(hold);
  await page.mouse.up();
};

const center = async (locator) => {
  const b = await locator.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

// Clips that are not an input open their own page.
const PATHS = {
  "game-feel": "/play/game-feel",
  "theme-paste": "/docs/your-theme",
};

// oxlint-disable-next-line sort-keys -- clips run in a hand-picked order
const CLIPS = {
  // The same moves on the plain form, then on the game-feel form.
  "game-feel": async (page) => {
    const sides = page.locator('[data-slot="play-stage"] figure');
    let at = { x: VIEW.width / 2, y: VIEW.height - 60 };
    await page.mouse.move(at.x, at.y);
    await page.waitForTimeout(500);
    for (const i of [0, 1]) {
      const side = sides.nth(i);
      const plus = await center(
        side.getByRole("button", { name: /more seats|add a seat/i })
      );
      await glide(page, at, plus, 450);
      at = plus;
      await click(page, 90);
      await page.waitForTimeout(350);
      await click(page, 90);
      await page.waitForTimeout(400);
      const email = await center(
        side.locator('input[type="email"], input[name="email"]').first()
      );
      await glide(page, at, email, 400);
      at = email;
      await click(page, 70);
      await page.keyboard.type("sam@", { delay: 90 });
      const pay = await center(side.getByRole("button", { name: /pay/i }));
      await glide(page, at, pay, 380);
      at = pay;
      await click(page, 110);
      await page.waitForTimeout(900);
      await glide(page, at, email, 380);
      at = email;
      await click(page, 70);
      await page.keyboard.type("acme.com", { delay: 80 });
      await glide(page, at, pay, 380);
      at = pay;
      await click(page, 110);
      await page.waitForTimeout(1900);
    }
  },
  "claw-select": async (page) => {
    const opt = (i) => center(page.locator('[role="option"]').nth(i));
    let at = { x: VIEW.width - 120, y: 220 };
    await page.mouse.move(at.x, at.y);
    await page.waitForTimeout(700);
    for (const i of [3, 1, 2]) {
      const to = await opt(i);
      await glide(page, at, to, 520);
      at = to;
      await page.waitForTimeout(260);
    }
    await click(page);
    await page.waitForTimeout(2700);
    const to = await opt(3);
    await glide(page, at, to, 600);
    await page.waitForTimeout(300);
    await click(page);
    await page.waitForTimeout(2600);
  },
  "plunger-range": async (page) => {
    const svg = await page
      .locator('[data-slot="plunger-range"] svg')
      .first()
      .boundingBox();
    // The SVG shows y 34 to 118 of a 360-wide drawing; the lane is at y 66.
    const k = svg.width / 360;
    const lane = svg.y + (66 - 34) * k;
    const knob = { x: svg.x + 24 * k, y: lane };
    const start = { x: svg.x + svg.width * 0.55, y: svg.y + svg.height + 90 };
    await page.mouse.move(start.x, start.y);
    await page.waitForTimeout(600);
    await glide(page, start, knob, 600);
    await page.mouse.down();
    // A short pull: the ball lands low.
    const short = { x: knob.x - 60, y: lane };
    await glide(page, knob, short, 450);
    await page.waitForTimeout(300);
    await page.mouse.up();
    await page.waitForTimeout(1500);
    // A longer pull for a bigger team.
    await glide(page, short, knob, 400);
    await page.mouse.down();
    const long = { x: knob.x - 140, y: lane + 4 };
    await glide(page, knob, long, 750);
    await page.waitForTimeout(450);
    await page.mouse.up();
    await page.waitForTimeout(1700);
    // Keyboard and typing still work.
    const num = await center(
      page.locator('[data-slot="plunger-range"] input[type="number"]')
    );
    await glide(page, long, num, 500);
    await click(page, 80);
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("42", { delay: 160 });
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1600);
  },
  "safe-dial": async (page) => {
    const dial = page.locator('[data-slot="safe-dial"]');
    const set = await center(dial.getByRole("button", { name: "Set digit" }));
    let at = { x: set.x + 260, y: set.y + 180 };
    await page.mouse.move(at.x, at.y);
    await page.waitForTimeout(500);
    // Click a number to turn it to the marker, then press Set.
    for (const digit of ["2", "5", "8", "0"]) {
      const num = await center(
        dial.locator("svg text").filter({ hasText: new RegExp(`^${digit}$`) })
      );
      await glide(page, at, num, 450);
      await click(page, 80);
      await page.waitForTimeout(550);
      await glide(page, num, set, 350);
      await click(page, 90);
      await page.waitForTimeout(450);
      at = set;
    }
    await page.waitForTimeout(1400);
  },
  "scratch-password": async (page) => {
    const field = page.locator('[data-slot="scratch-password"]');
    const box = await field.boundingBox();
    const input = await center(field.locator("input"));
    const start = { x: box.x + box.width * 0.7, y: box.y + box.height + 140 };
    await page.mouse.move(start.x, start.y);
    await page.waitForTimeout(500);
    await glide(page, start, input, 500);
    await click(page, 80);
    await page.keyboard.type("pinball42", { delay: 120 });
    await page.waitForTimeout(600);
    // Rub the first four tiles back and forth.
    const y = box.y + box.height / 2;
    const left = { x: box.x + 18, y };
    const tiles = await page.evaluate(() =>
      [...document.querySelectorAll('[data-slot="scratch-password"] canvas')]
        .slice(0, 4)
        .map((c) => c.getBoundingClientRect().right)
    );
    const right = { x: tiles.at(-1) - 2, y };
    await glide(page, { x: input.x, y: input.y }, left, 400);
    await page.mouse.down();
    for (let i = 0; i < 4; i += 1) {
      await glide(page, i % 2 ? right : left, i % 2 ? left : right, 260);
    }
    await page.mouse.up();
    await page.waitForTimeout(900);
    // The eye shows the rest in one press, then hides it again.
    const eye = await center(field.locator("button"));
    await glide(page, left, eye, 600);
    await click(page, 90);
    await page.waitForTimeout(1500);
    await click(page, 90);
    await page.waitForTimeout(1300);
  },
  "slingshot-submit": async (page) => {
    const svg = await page
      .locator('[data-slot="slingshot-submit"] svg')
      .first()
      .boundingBox();
    const k = svg.width / 420;
    const pellet = { x: svg.x + 84 * k, y: svg.y + 98 * k };
    const start = { x: svg.x + svg.width * 0.62, y: svg.y + svg.height * 0.92 };
    await page.mouse.move(start.x, start.y);
    await page.waitForTimeout(800);
    await glide(page, start, pellet, 600);
    await page.mouse.down();
    const high = { x: pellet.x - 60 * k, y: pellet.y - 6 * k };
    await glide(page, pellet, high, 650);
    await page.waitForTimeout(350);
    await page.mouse.up();
    await page.waitForTimeout(2900);
    await glide(page, high, pellet, 450);
    await page.mouse.down();
    const mid = { x: pellet.x - 40 * k, y: pellet.y + 20 * k };
    const aim = { x: pellet.x - 60 * k, y: pellet.y + 44 * k };
    await glide(page, pellet, mid, 450);
    await glide(page, mid, aim, 500);
    await page.waitForTimeout(550);
    await page.mouse.up();
    // The shot flies, sits in the bullseye while the send is pending, then
    // turns "Sent": hold long enough for the payoff to read.
    await page.waitForTimeout(4200);
  },
  "slot-otp": async (page) => {
    const reels = await center(page.locator('[data-slot="slot-otp"] input'));
    const lever = await center(
      page.getByRole("button", { name: "Spin the reels and check the code" })
    );
    const start = { x: reels.x - 160, y: reels.y + 200 };
    await page.mouse.move(start.x, start.y);
    await page.waitForTimeout(700);
    await glide(page, start, reels, 500);
    await click(page, 80);
    await page.keyboard.type("271828", { delay: 140 });
    await page.waitForTimeout(1000);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    await page.keyboard.type("314159", { delay: 140 });
    await page.waitForTimeout(1000);
    await glide(page, reels, lever, 550);
    await click(page, 120);
    await page.waitForTimeout(2600);
  },
  "theme-paste": async (page) => {
    const sample = await center(
      page.getByRole("button", { name: "Try a sample" })
    );
    const start = { x: sample.x - 300, y: sample.y + 200 };
    await page.mouse.move(start.x, start.y);
    await page.waitForTimeout(800);
    await glide(page, start, sample, 600);
    await click(page, 90);
    await page.waitForTimeout(900);
    // Scroll down to the inputs wearing the pasted colours, from the margin
    // so the page scrolls and not the textarea.
    const margin = { x: sample.x + 160, y: sample.y + 260 };
    await glide(page, sample, margin, 400);
    const scrollTo = (block) =>
      page.evaluate((b) => {
        document
          .querySelector("[data-theme-frame]")
          ?.scrollIntoView({ behavior: "smooth", block: b });
      }, block);
    await scrollTo("center");
    await page.waitForTimeout(2800);
    await page.evaluate(() => {
      document.querySelector("main")?.scrollIntoView({ behavior: "smooth" });
      window.scrollTo({ behavior: "smooth", top: 0 });
    });
    await page.waitForTimeout(700);
    const reset = await center(page.getByRole("button", { name: "Reset" }));
    await glide(page, margin, reset, 400);
    await click(page, 90);
    await page.waitForTimeout(1600);
  },
};

// The newer inputs share one simple script: glide to the real control, then
// click, type or press keys on it. Visually hidden inputs are reached
// through their label.
const aim = async (locator) => {
  const box = await locator.boundingBox();
  if (box && box.width >= 8 && box.height >= 8) {
    return locator;
  }
  return locator.locator("xpath=ancestor::label[1]");
};

const steps = (list) => async (page) => {
  let at = { x: VIEW.width - 120, y: 200 };
  await page.mouse.move(at.x, at.y);
  await page.waitForTimeout(700);
  for (const step of list) {
    if (step.at) {
      const target = await aim(step.at(page));
      const to = await center(target);
      await glide(page, at, to, 520);
      at = to;
      await page.waitForTimeout(200);
      await click(page);
    }
    if (step.focus) {
      await step.focus(page).focus();
    }
    if (step.type) {
      await page.keyboard.type(step.type, { delay: 140 });
    }
    for (const key of step.keys ?? []) {
      await page.keyboard.press(key);
      await page.waitForTimeout(step.gap ?? 260);
    }
    await page.waitForTimeout(step.wait ?? 900);
  }
};

const nth = (role, i) => (page) => page.getByRole(role).nth(i);
const first = (selector) => (page) => page.locator(selector).first();

Object.assign(CLIPS, {
  "coin-drop-toggle": steps([
    { at: nth("switch", 0), wait: 2200 },
    { at: nth("switch", 0), wait: 1800 },
  ]),
  "dpad-stepper": steps([
    {
      at: (page) =>
        page.getByRole("button", { name: /up|increase|more/i }).first(),
      wait: 500,
    },
    {
      focus: first('main input[type="number"]'),
      gap: 420,
      keys: ["ArrowUp", "ArrowUp", "ArrowRight", "ArrowDown"],
      wait: 1600,
    },
  ]),
  "gumball-color-picker": steps([
    { at: nth("radio", 2), wait: 2600 },
    { at: nth("radio", 4), wait: 2600 },
  ]),
  "high-score-input": steps([
    { at: first("main input"), keys: ["Enter"], type: "INF", wait: 2400 },
  ]),
  "insert-coin-button": steps([
    {
      at: (page) => page.getByRole("button", { name: "Start game" }),
      wait: 3200,
    },
  ]),
  "joystick-pad": steps([
    { at: first('main [role="group"]'), wait: 700 },
    {
      focus: first('main input[data-axis="x"]'),
      gap: 240,
      keys: [
        "Shift+ArrowLeft",
        "Shift+ArrowLeft",
        "Shift+ArrowLeft",
        "Shift+ArrowLeft",
        "Shift+ArrowLeft",
      ],
      wait: 300,
    },
    {
      focus: first('main input[data-axis="y"]'),
      gap: 240,
      keys: ["Shift+ArrowUp", "Shift+ArrowUp", "Shift+ArrowUp"],
      wait: 1600,
    },
  ]),
  "marquee-field": steps([
    { at: first("main input"), type: "pinball", wait: 600 },
    { at: (page) => page.getByRole("button", { name: /check/i }), wait: 2200 },
  ]),
  "pachinko-radio": steps([
    { at: nth("radio", 2), wait: 2600 },
    { at: nth("radio", 0), wait: 2600 },
    { at: nth("radio", 3), wait: 3000 },
  ]),
  "roulette-date-picker": steps([
    {
      at: nth("slider", 0),
      keys: ["ArrowRight", "ArrowRight", "ArrowRight", "Enter"],
      wait: 3200,
    },
  ]),
  "skee-ball-rating": steps([{ at: nth("radio", 3), wait: 3000 }]),
  "ticket-progress": steps([
    { at: nth("checkbox", 0), wait: 700 },
    { at: nth("checkbox", 1), wait: 700 },
    { at: nth("checkbox", 2), wait: 700 },
    { at: nth("checkbox", 3), wait: 2000 },
  ]),
  "token-counter": steps([
    {
      at: first("main textarea"),
      type: "Ship it on Friday, with sound on.",
      wait: 1600,
    },
  ]),
  "whack-a-mole-multiselect": steps([
    { at: nth("checkbox", 0), wait: 900 },
    { at: nth("checkbox", 2), wait: 900 },
    { at: nth("checkbox", 3), wait: 1600 },
  ]),
});

const ONLY = process.env.CLIPS?.split(",");
const SPARSE = new Set(["whack-a-mole-multiselect"]);

const record = async (browser, name, act) => {
  const tmp = join(OUT, ".frames");
  rmSync(tmp, { force: true, recursive: true });
  mkdirSync(tmp);
  const context = await browser.newContext({
    deviceScaleFactor: SCALE,
    viewport: VIEW,
  });
  await context.addInitScript(CURSOR);
  const page = await context.newPage();
  await page.goto(`${BASE}${PATHS[name] ?? `/play/${name}`}`, {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(500);

  // One JPEG per painted frame, with the time it was painted.
  const cdp = await context.newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
    const file = join(tmp, `${String(frames.length).padStart(5, "0")}.jpg`);
    writeFileSync(file, Buffer.from(data, "base64"));
    frames.push({ file, time: metadata.timestamp });
    try {
      await cdp.send("Page.screencastFrameAck", { sessionId });
    } catch {
      // The page closed after the last frame.
    }
  });
  await cdp.send("Page.startScreencast", {
    // Pages that never stop painting (the moles' idle bob) flood the stream
    // and stall the mouse; those clips capture every second frame.
    everyNthFrame: SPARSE.has(name) ? 2 : 1,
    format: "jpeg",
    maxHeight: SIZE.height,
    maxWidth: SIZE.width,
    quality: 95,
  });
  const started = Date.now() / 1000;
  await act(page);
  const ended = Date.now() / 1000;
  await cdp.send("Page.stopScreencast");
  await context.close();

  // Each frame lasts until the next one; the last one until the clip ends.
  const end = frames[0].time + (ended - started);
  const lines = ["ffconcat version 1.0"];
  for (const [i, frame] of frames.entries()) {
    const next = frames[i + 1]?.time ?? end;
    lines.push(
      `file '${frame.file}'`,
      `duration ${Math.max(0.001, next - frame.time).toFixed(4)}`
    );
  }
  lines.push(`file '${frames.at(-1).file}'`);
  const list = join(tmp, "list.txt");
  writeFileSync(list, lines.join("\n"));

  const mp4 = join(OUT, `${name}${SUFFIX}.mp4`);
  const gif = join(OUT, `${name}${SUFFIX}.gif`);
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    list,
    "-vf",
    `scale=${SIZE.width}:${SIZE.height}:flags=lanczos,fps=30,format=yuv420p`,
    "-c:v",
    "libx264",
    "-crf",
    "18",
    "-preset",
    "slow",
    "-movflags",
    "+faststart",
    mp4,
  ]);
  if (process.env.NO_GIF) {
    rmSync(tmp, { force: true, recursive: true });
    console.log(
      `${name}: ${(ended - started).toFixed(1)}s, ${frames.length} frames`
    );
    return;
  }
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-i",
    mp4,
    "-vf",
    "fps=15,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4",
    gif,
  ]);
  rmSync(tmp, { force: true, recursive: true });
  console.log(
    `${name}: ${(ended - started).toFixed(1)}s, ${frames.length} frames`
  );
};

const browser = await chromium.launch(EXE ? { executablePath: EXE } : {});
for (const [name, act] of Object.entries(CLIPS)) {
  if (ONLY && !ONLY.includes(name)) {
    continue;
  }
  await record(browser, name, act);
}
await browser.close();
