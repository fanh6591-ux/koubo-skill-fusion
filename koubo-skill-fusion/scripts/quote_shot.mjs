// Screenshot authoritative public pages with the quoted sentence highlighted (for on-screen citation).
//   node quote_shot.mjs <out_dir> <jobs.json>
// jobs.json: [{ "name": "pnnl-savings", "url": "https://…", "find": "text inside the paragraph",
//              "mark": "exact sentence to highlight (optional)", "pad": 60, "h": 420 }]
// Needs Playwright (reuses the copy installed with the machine skill). Declines non-essential cookies.
// Some sites render white for headless browsers (e.g. Deloitte Insights) — then use a quote card instead.
import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
const require = createRequire(process.env.PLAYWRIGHT_FROM ?? `${process.env.KSF_HOME ?? process.env.HOME + "/.koubo-skill-fusion"}/runtime/playwright/package.json`);
const { chromium } = require("playwright");
const [OUT, JOBS_FILE] = process.argv.slice(2);
if (!OUT || !JOBS_FILE) { console.error("usage: node quote_shot.mjs <out_dir> <jobs.json>"); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const JOBS = JSON.parse(readFileSync(JOBS_FILE, "utf8"));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined }); // CHROME_PATH: see step_capture.mjs
const page = await browser.newPage({ viewport: { width: 900, height: 1100 }, deviceScaleFactor: 2 });
let last = "";
for (const j of JOBS) {
  if (j.url !== last) {
    await page.goto(j.url, { waitUntil: "domcontentloaded", timeout: 60000 }); last = j.url;
    await page.waitForTimeout(3000);
    for (const re of [/reject all/i, /necessary only/i, /decline/i, /reject/i]) {
      const b = page.getByRole("button", { name: re }).first();
      if (await b.count().catch(() => 0)) { await b.click({ timeout: 2000 }).catch(() => {}); break; }
    }
    await page.waitForTimeout(800);
  }
  const box = await page.evaluate(({ find, mark }) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    // skip text inside <script>/<style>/hidden copies (e.g. GitHub embeds the README in a JSON <script>)
    const visible = (n) => { const e = n.parentElement; if (!e || /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(e.tagName)) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    let node; while ((node = walker.nextNode())) if (node.nodeValue.includes(find) && visible(node)) break;
    if (!node) return null;
    const el = node.parentElement;
    if (mark && el.innerHTML.includes(mark)) el.innerHTML = el.innerHTML.replace(mark, `<mark style="background:#ffe066;padding:0 2px">${mark}</mark>`);
    el.scrollIntoView({ block: "center" });
    const r = el.getBoundingClientRect();
    return { y: r.top + window.scrollY };
  }, j);
  if (!box) { console.log("MISS", j.name); continue; }
  await page.waitForTimeout(500);
  const h = j.h ?? 420, y = Math.max(0, box.y - (j.pad ?? 60));
  await page.screenshot({ path: `${OUT}/${j.name}.png`, fullPage: true, clip: { x: 0, y, width: 900, height: h } });
  console.log("ok", j.name);
}
await browser.close();
