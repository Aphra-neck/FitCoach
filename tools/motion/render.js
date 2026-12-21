// Offline build only. The phone plays the exported H.264 loop without WebGL.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const out = fileURLToPath(new URL('../../web/public/motion/', import.meta.url));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({channel:'chrome', args:['--allow-file-access-from-files','--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage();
  page.on('pageerror', console.error);
  await page.goto(new URL('./studio.html', import.meta.url).href);
  const moves = await page.evaluate(() => window.moves);
  for (const id of moves) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) continue;
    const frame = async i => Buffer.from(await page.evaluate(([id,i])=>window.pose(id,i), [id,i]),'base64');
    writeFileSync(`${out}${id}.jpg`,await frame(.75));
    if (process.env.STILLS) continue;
    const ff = spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','24','-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-movflags','+faststart',`${out}${id}.mp4`],{stdio:['pipe','ignore','inherit']});
    const done = once(ff,'close');
    const frames = [];
    for (let i=0;i<=48;i++) frames.push(await frame((1-Math.cos(Math.PI*i/48))/2));
    for (const f of [...frames,...frames.slice(1,-1).reverse()]) if (!ff.stdin.write(f)) await once(ff.stdin,'drain');
    ff.stdin.end();
    if ((await done)[0]) throw new Error(id);
    console.log('Rendered',id);
  }
} finally { await browser.close(); }
