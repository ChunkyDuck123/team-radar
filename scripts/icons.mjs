// Renders PNG app icons and the share image from SVG. Run: node scripts/icons.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import fs from "node:fs";
const svg = fs.readFileSync(new URL("../public/icons/icon.svg", import.meta.url), "utf8");
const b = await chromium.launch(); const p = await b.newPage();
const shot = async (size, out, pad = 0, bg = "transparent") => {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<body style="margin:0;background:${bg}"><div style="padding:${pad}px;width:${size}px;height:${size}px;box-sizing:border-box">${svg.replace("<svg ", '<svg width="100%" height="100%" ')}</div></body>`);
  await p.screenshot({ path: out, omitBackground: bg === "transparent" });
};
await shot(192, "public/icons/icon-192.png");
await shot(512, "public/icons/icon-512.png");
await shot(180, "public/icons/apple-touch-icon.png", 0, "#0C0A2A");
await shot(512, "public/icons/icon-maskable-512.png", 60, "#0C0A2A");
await shot(32, "public/icons/favicon-32.png");
await b.close();
