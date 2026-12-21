import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

let server, browser, url;
before(async () => {
  server = await createServer({ server: { host: '127.0.0.1', port: 5195 } });
  await server.listen();
  url = server.resolvedUrls.local[0];
  browser = await chromium.launch({ channel: 'chrome', args: [
    '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--enable-unsafe-swiftshader',
  ] });
});
after(async () => { await browser?.close(); await server?.close(); });
async function mobile(t, query = '') {
  const p = await browser.newPage({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, locale: 'zh-CN' });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  t.after(async () => { await p.close(); assert.deepEqual(errors, []); });
  p.setDefaultTimeout(4500);
  await p.goto(url + query);
  const button = name => p.getByRole('button', { name, exact: typeof name === 'string' });
  return { p, button, click: name => button(name).click() };
}

test('体态重组从资料同步到计划和饮食', async t => {
  const { p, click } = await mobile(t);
  await p.locator('.tier-card').first().click();
  await p.getByLabel('训练目标').selectOption('recomp');
  await click('开始');
  await click('训练');
  await p.getByText('体态重组', { exact: true }).waitFor();
  await p.reload();
  await click('饮食');
  await p.getByText('查看估算方式与营养目标',{exact:true}).click();
  await p.getByText(/140 \/ 56/).waitFor();
  assert.match(await p.locator('.card').first().innerText(), /蛋白 2.0 g\/kg · 脂肪 0.8 g\/kg.*接近维持热量/s);
});

test('记录身体变化，同一天更新，重新打开后可删除', async t => {
  const { p, click } = await mobile(t, '?demo=1&tab=5');
  await click('记录身体数据');
  await p.getByLabel('体重（kg）', {exact:true}).fill('71.5');
  await p.getByLabel('腰围（cm）').fill('82');
  await p.getByLabel('体脂率（%）').fill('22');
  await click('保存记录');
  await p.reload();
  await p.getByText('71.5 kg', {exact:true}).waitFor();
  await click('更新今日记录');
  await p.getByLabel('体重（kg）', {exact:true}).fill('72');
  await click('保存记录');
  await p.getByText('72 kg', {exact:true}).waitFor();
  await p.getByText(/查看记录.*1/).click();
  assert.match(await p.locator('.measure-row').innerText(), /82 cm.*22%/s);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 360);
  await click('删除'); await click('确认删除');
  await p.reload(); await p.getByText('记录身体数据').waitFor();
});

test('实时画面先出现，取消不留录像，确认后录制，可以回看并分析', async t => {
  const { p, click, button } = await mobile(t, '?demo=1&tab=2');
  await p.evaluate(() => {
    window.starts = 0;
    const start = MediaRecorder.prototype.start;
    MediaRecorder.prototype.start = function (...args) { window.starts++; return start.apply(this, args); };
  });
  await click('打开相机预览');
  await p.waitForFunction(() => document.querySelector('video')?.currentTime > 0.3);
  assert.ok(await p.locator('video').isVisible());
  assert.equal(await p.evaluate(() => window.starts), 0);
  const track = await p.evaluateHandle(() => document.querySelector('video').srcObject.getVideoTracks()[0]);
  await click('取消预览');
  assert.equal(await track.evaluate(tr => tr.readyState), 'ended');
  assert.ok(await button('开始分析').isDisabled());
  await click('打开相机预览'); await click('开始录制');
  await click(/停止录制.*1s/);
  await p.locator('video[controls]').waitFor();
  assert.equal(await p.evaluate(() => window.starts), 1);
  await click('开始分析');
  await p.locator('.score-card, .hint').first().waitFor({timeout:30000});
  assert.equal(await p.locator('.hint').allTextContents().then(x=>x.join('')), '');
  await p.locator('.score-card').waitFor();
  await click('打开相机预览'); await button('开始录制').waitFor();
  assert.ok(await button('开始分析').isDisabled());
  await click('取消预览');
  assert.ok(await button('开始分析').isEnabled());
});

test('相机授权等待期间允许取消，迟到的视频流应释放', async t => {
  const { p, click, button } = await mobile(t, '?demo=1&tab=2');
  await p.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => new Promise(resolve => {
      const stream = document.createElement('canvas').captureStream();
      window.track = stream.getTracks()[0];
      window.grant = () => resolve(stream);
    });
  });
  await click('打开相机预览');
  assert.equal(await button('打开相机预览').count(), 0);
  await click('取消预览');
  await p.evaluate(() => window.grant());
  await p.waitForFunction(() => window.track.readyState === 'ended');
  assert.equal(await button('开始录制').count(), 0);
});

test('切换镜头仍处于预览，离开页面时关闭摄像头', async t => {
  const { p, click, button } = await mobile(t, '?demo=1&tab=2');
  await click('打开相机预览'); await button('开始录制').waitFor();
  const first = await p.evaluateHandle(() => document.querySelector('video').srcObject.getVideoTracks()[0]);
  await click('切换镜头'); await button('开始录制').waitFor();
  assert.equal(await first.evaluate(tr => tr.readyState), 'ended');
  const second = await p.evaluateHandle(() => document.querySelector('video').srcObject.getVideoTracks()[0]);
  assert.equal(await second.evaluate(tr => tr.getConstraints().facingMode), 'environment');
  await click('首页');
  assert.equal(await second.evaluate(tr => tr.readyState), 'ended');
});

test('体重趋势按测量日期排列，目标可选，体脂率上限校验', async t => {
  const { p, click } = await mobile(t, '?demo=1&tab=5');
  await click('记录身体数据');
  await p.getByLabel('测量日期').fill('2025-01-03');
  await p.getByLabel('体重（kg）', {exact:true}).fill('71.5');
  await p.getByLabel('目标体重').fill('74');
  await p.getByLabel('体脂率（%）').fill('120');
  await click('保存记录');
  assert.ok(await p.getByLabel('体脂率（%）').evaluate(el => !el.validity.valid));
  await p.getByLabel('体脂率（%）').fill('');
  await click('保存记录');
  await click('记录身体数据');
  await p.getByLabel('测量日期').fill('2025-01-01');
  await p.getByLabel('体重（kg）', {exact:true}).fill('70');
  await click('保存记录');
  await p.reload();
  await p.getByText('71.5 kg', {exact:true}).waitFor();
  await p.getByText(/较首次 \+1.5 kg/).waitFor();
  await p.getByText(/目标 74 kg/).waitFor();
  await p.getByText(/查看记录.*2/).click();
  assert.match(await p.locator('.measure-row').first().innerText(), /2025-01-03/);
});

test('连续分析时模型的时间戳持续递增，每段报告时间仍从零开始', async t => {
  const { p } = await mobile(t, '?demo=1&tab=2');
  const result = await p.evaluate(async () => {
    const { extractFrames, getLandmarker } = await import('/src/engine/pose/runner.ts');
    const model = await getLandmarker();
    const stamps = [];
    const detect = model.detectForVideo.bind(model);
    model.detectForVideo = (frame, time) => { stamps.push(time); return detect(frame, time); };
    const starts = [];
    for (const id of ['db_rdl', 'lateral_raise']) {
      const frames = await extractFrames(`/motion/${id}.mp4`, undefined, 1);
      starts.push(frames[0].t);
    }
    return { stamps, starts };
  });
  assert.deepEqual(result.starts, [0, 0]);
  assert.ok(result.stamps.length > 2 && result.stamps.every((n,i,a) => !i || n > a[i-1]), JSON.stringify(result.stamps));
});

test('相机权限被拒绝后可以重试或改选文件', async t => {
  const { p, button, click } = await mobile(t, '?demo=1&tab=2');
  await p.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Denied', 'NotAllowedError'));
  });
  await click('打开相机预览');
  await p.getByText(/未获得相机权限/).waitFor();
  assert.ok(await button('选视频文件').isEnabled());
  assert.ok(await button('打开相机预览').isEnabled());
});

test('录制视频初始时长未知时尝试读取结尾', async t => {
  const { p } = await mobile(t, '?demo=1&tab=2');
  const count = await p.evaluate(async () => {
    const { extractFrames } = await import('/src/engine/pose/runner.ts');
    const original = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'duration').get;
    document.addEventListener('seeked', event => { event.target.probed = true; }, true);
    Object.defineProperty(HTMLMediaElement.prototype, 'duration', {get() {
      return this.probed || this.currentTime > 0 ? original.call(this) : Infinity;
    }});
    const frames = await extractFrames('/motion/db_rdl.mp4', undefined, 1);
    return frames.length;
  });
  assert.ok(count >= 3);
});

test('竖屏预览时画面和开始录制按钮同时可见', async t => {
  const { p, button, click } = await mobile(t, '?demo=1&tab=2');
  await p.setViewportSize({width: 360, height: 700});
  await p.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 360; canvas.height = 640;
    const ctx = canvas.getContext('2d');
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = canvas.captureStream(10);
      setInterval(() => ctx.fillRect(0,0,360,640), 100);
      return stream;
    };
  });
  await click('打开相机预览'); await button('开始录制').waitFor();
  const box = await button('开始录制').boundingBox();
  const dock = await p.locator('.dock').boundingBox();
  assert.ok(box.y + box.height <= dock.y, `button ${box.y + box.height}, dock ${dock.y}`);
  assert.ok((await p.locator('video').boundingBox()).y >= 0);
});
