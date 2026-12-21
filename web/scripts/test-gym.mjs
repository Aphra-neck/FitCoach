import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({server:{host:'127.0.0.1',port:5197}});await server.listen();
const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
try {
const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN'});
p.setDefaultTimeout(5000);
const errors=[];p.on('pageerror',e=>{errors.push(e);console.log(e)});
const click=name=>p.getByRole('button',{name,exact:true}).first().click();
const shot=name=>p.screenshot({path:`.tmp/gym-${name}.png`});
const visible=txt=>p.getByText(txt,{exact:false}).first().waitFor();
await p.goto(server.resolvedUrls.local[0]);
await p.locator('.tier-card').first().click();await p.locator('.preset-card').first().click();await click('开始');await visible('今天练什么');await p.waitForLoadState('networkidle');await shot('home');
await click('开始训练');await p.waitForFunction(()=>document.querySelector('video')?.currentTime>0);await shot('session');await click('切换播放速度');assert.equal(await p.locator('video').evaluate(el=>el.playbackRate),0.5);
await p.locator('input[type=number]').first().fill('12.5');await p.locator('input[type=number]').last().fill('11');await click('完成本组');await visible('组间休息');await p.reload();await click('继续训练');await visible('组间休息');await click('撤销上一组');await visible('第 1 / 4 组');
for(let i=0;i<15;i++) {if(i)await click('跳过休息');if(i===12){await visible('时长 (秒)');await p.locator('input[type=number]').first().fill('0');await p.locator('input[type=number]').last().fill('25')} else {await p.locator('input[type=number]').first().fill('12.5');await p.locator('input[type=number]').last().fill('11')};await click('完成本组')}
await visible('已完成全部动作');await click('保存训练记录');await visible('训练历史');await shot('history');await click('首页');await visible('全身 B');await click('动作库');await click('3D 演示');await visible('共 12 个动作');await p.locator('.lib-head').first().click();await shot('guide');await click('录像分析');await visible('机位');
await p.getByRole('button',{name:'打开相机预览',exact:true}).waitFor();
await p.setViewportSize({width:340,height:740});for (const tab of ['首页','训练','动作库','饮食','我的']) {await click(tab);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),340,tab)}
assert.deepEqual(errors,[]);console.log('Mobile flow passed');
}finally{await browser.close();await server.close()}
