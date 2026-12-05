// Step a real-time animated page frame by frame and save PNGs (for ffmpeg).
// The page must expose window.__draw(t) (seconds) and skip its own rAF loop when window.__STEP is set.
//   node step_capture.mjs <page.html> <out_dir> <seconds> [--w 600 --h 800 --scale 1.8 --fps 30]
// Then: ffmpeg -framerate 30 -i out_dir/%04d.png -vf "scale=1080:1440,format=yuv420p" -c:v libx264 -crf 18 out.mp4
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
const require = createRequire(process.env.PLAYWRIGHT_FROM ?? `${process.env.KSF_HOME ?? process.env.HOME + "/.koubo-skill-fusion"}/runtime/playwright/package.json`);
const { chromium } = require("playwright");
const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? Number(a[i + 1]) : d; };
const [html, outDir, seconds] = a;
const W = opt("--w", 600), H = opt("--h", 800), SCALE = opt("--scale", 1.8), FPS = opt("--fps", 30);
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=metal"], executablePath: process.env.CHROME_PATH || undefined }); // CHROME_PATH: any headless Chrome (e.g. a Remotion project's .remotion/chrome-headless-shell) when Playwright's own download is missing
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE });
await page.addInitScript(() => { window.__STEP = true; });
await page.goto("file://" + resolve(html));
await page.waitForTimeout(800);
const N = Math.round(Number(seconds) * FPS);
for (let f = 0; f < N; f++) {
  await page.evaluate((t) => window.__draw(t), f / FPS);
  await page.screenshot({ path: `${outDir}/${String(f).padStart(4, "0")}.png` });
}
await browser.close();
console.log("frames", N);
