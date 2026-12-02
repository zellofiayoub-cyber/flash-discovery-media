// usage: node scripts/stills.mjs <comp> <outPrefix> <f1,f2,...> [scale] [bundleDir]
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition, openBrowser } from "@remotion/renderer";
import fs from "fs"; import path from "path";
const [comp, prefix, frames, scale = "0.5", bdir] = process.argv.slice(2);
const exe = fs.readdirSync("/opt/pw-browsers").filter(d => d.startsWith("chromium_headless_shell-")).map(d => `/opt/pw-browsers/${d}/chrome-headless-shell-linux64/chrome-headless-shell`)[0];
const serveUrl = bdir && fs.existsSync(bdir) ? bdir : await bundle({ entryPoint: path.resolve("src/index.ts"), outDir: bdir || undefined });
const browser = await openBrowser("chrome", { browserExecutable: exe, chromiumOptions: { gl: "swangle" } });
const composition = await selectComposition({ serveUrl, id: comp, puppeteerInstance: browser, browserExecutable: exe });
fs.mkdirSync(path.dirname(prefix), { recursive: true });
for (const f of frames.split(",").map(Number)) {
  const t = Date.now();
  await renderStill({ serveUrl, composition, frame: f, output: `${prefix}${String(f).padStart(4, "0")}.jpg`, imageFormat: "jpeg", jpegQuality: 88, scale: Number(scale), puppeteerInstance: browser, browserExecutable: exe });
  console.log(f, ((Date.now() - t) / 1000).toFixed(1) + "s");
}
await browser.close({ silent: true });
