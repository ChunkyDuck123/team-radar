import { createRequire } from "node:module";
import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const svg = fs.readFileSync(new URL("../public/icons/icon.svg", import.meta.url), "utf8");
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.setContent(`<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@900&family=Figtree:wght@700&display=swap"></head>
<body style="margin:0;width:1200px;height:630px;display:flex;align-items:center;gap:56px;padding:0 90px;box-sizing:border-box;background:radial-gradient(800px 500px at 30% 0,#2A1D7A,transparent 70%),#0C0A2A;color:#F4F1FF;font-family:Figtree">
<div style="width:300px;height:300px;flex:none">${svg.replace("<svg ", '<svg width="300" height="300" ')}</div>
<div><div style="font:900 128px/0.9 'Big Shoulders Display';text-transform:uppercase">Team <span style="color:#FF3EA5">Radar</span></div>
<div style="font-size:36px;margin-top:22px;color:#C9C3FF">Guess today's mystery NFL, NBA, NHL or MLB team in 8 tries.</div></div></body></html>`);
await p.waitForTimeout(1500); await p.screenshot({ path: "public/icons/share.png" }); await b.close();
