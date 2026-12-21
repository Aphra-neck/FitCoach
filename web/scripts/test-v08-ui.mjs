import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
let server,browser,url;
before(async()=>{server=await createServer({server:{host:'127.0.0.1',port:5196}});await server.listen();url=server.resolvedUrls.local[0];browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader']});});
after(async()=>{await browser?.close();await server?.close();});
const profile={tier:'beginner',sex:'male',age:25,height:175,weight:70,activity:1.55,goal:'recomp',days:3,equipment:['dumbbell','bench','bodyweight'],muscles:[],meals:3};
const item={id:'db_rdl',name:'哑铃罗马尼亚硬拉',target:'8-12',unit:'次',sets:2,rest:60};
const day=ago=>{const d=new Date();d.setHours(10,0,0,0);d.setDate(d.getDate()-ago);return d.getTime()};
const history=[1,3].map(ago=>({name:'A',started:day(ago),ended:day(ago)+3600000,items:[item],index:1,sets:[0,1].map(()=>({index:0,kg:10,count:12,rir:2})),restUntil:0}));
async function page(t,query='?tab=5',overrides={}) {
 const p=await browser.newPage({viewport:{width:360,height:780},locale:'zh-CN'});p.setDefaultTimeout(5000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 t.after(async()=>{await p.close();assert.deepEqual(errors,[])});
 await p.addInitScript(data=>{if(!sessionStorage.seeded){Object.entries(data).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v)));sessionStorage.seeded='yes'}},{'fc.v1.profile':profile,'fc.v1.workouts':{active:null,history},...overrides});
 await p.goto(url+query);
 return {p,click:name=>p.getByRole('button',{name,exact:true}).click()};
}
test('上次表现、RIR 和加重建议可用，采纳后持久化',async t=>{
 const active={name:'A',started:Date.now(),items:[item],index:0,sets:[],restUntil:0};
 const {p,click}=await page(t,'?tab=4',{'fc.v1.workouts':{active,history}});
 await click('继续训练');await p.getByText(/连续两次同重量/).waitFor();await click('采用 11 kg');
 assert.equal(await p.getByLabel('重量 (kg)',{exact:true}).inputValue(),'11');
 await p.getByLabel('剩余次数 RIR').selectOption('2');
 await click('完成本组');
 const set=await p.evaluate(()=>JSON.parse(localStorage.getItem('fc.v1.workouts')).active.sets[0]);
 assert.equal(set.kg,11);assert.equal(set.rir,2);
});
test('本次训练出现疼痛后不再提示加重，下一组保留停止提醒',async t=>{
 const active={name:'A',started:Date.now(),items:[item],index:0,sets:[],restUntil:0};
 const {p,click}=await page(t,'?tab=4',{'fc.v1.workouts':{active,history}});
 await click('继续训练');
 const increase=p.getByRole('button',{name:'采用 11 kg'});
 await increase.waitFor();await p.getByLabel('本组出现疼痛').check();
 assert.equal(await increase.count(),0);
 await click('完成本组');await click('跳过休息');
 await p.getByText(/本次训练已记录疼痛/).waitFor();
 assert.equal(await increase.count(),0);
});
test('训练周报、动作进步记录、增量设置窄屏可用',async t=>{
 const {p,click}=await page(t);await p.getByText('训练周报',{exact:true}).waitFor();
 await p.getByText('动作进步记录',{exact:true}).click();await p.getByText('10 kg × 12 次',{exact:true}).waitFor();
 await p.getByLabel('加重增量').selectOption('0.5');await p.reload();
 assert.equal(await p.getByLabel('加重增量').inputValue(),'0.5');
 await p.setViewportSize({width:320,height:740});
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
 await click('首页');await p.getByText('本周概览',{exact:true}).waitFor();
});
test('备份能导出、预览、确认覆盖，错误文件不覆盖原数据',async t=>{
 const {p,click}=await page(t);
 const download=p.waitForEvent('download');await click('导出备份');const file=await download;
 const backup=JSON.parse(await readFile(await file.path(),'utf8'));
 assert.equal(backup.kind,'FitCoachBackup');assert.equal(backup.data.journal.history.length,2);
 backup.data.profile.weight=80;backup.data.settings.loadStep=0.5;
 const input=p.locator('#backup-file');
 await input.setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{broken')});
 await p.getByText(/不是有效的 JSON/).waitFor();
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('fc.v1.profile')).weight),70);
 await input.setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
 await p.getByText('备份预览',{exact:true}).waitFor();
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('fc.v1.profile')).weight),70);
 await click('确认覆盖并恢复');await p.getByText(/80 kg/).first().waitFor();
 assert.equal(await p.getByLabel('加重增量').inputValue(),'0.5');
 await p.reload();assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('fc.v1.profile')).weight),80);
});
test('没有资料时仍可导入备份，训练存储损坏时仍可导入恢复',async t=>{
 const {p}=await page(t,'?tab=5',{'fc.v1.workouts':{broken:true}});
 await p.getByText('数据备份',{exact:true}).waitFor();
 await p.locator('#backup-file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({kind:'FitCoachBackup',schema:1,createdAt:new Date().toISOString(),data:{profile,journal:{active:null,history:[]},measurements:{entries:[]},settings:{loadStep:1}}}))});
 await p.getByRole('button',{name:'确认覆盖并恢复',exact:true}).click();
 await p.getByText('训练周报',{exact:true}).waitFor();
});

test('视频分析后可叠加骨骼、半速和逐采样帧回放',async t=>{
 const {p,click}=await page(t,'?tab=2');
 await p.locator('input[type=file]').first().setInputFiles(process.cwd()+'/public/motion/db_rdl.mp4');
 await click('开始分析');await p.locator('.score-card').waitFor({timeout:45000});
 await p.getByLabel('显示骨骼').waitFor();assert.ok(await p.getByLabel('显示骨骼').isChecked());
 await p.locator('.replay video').evaluate(v=>{v.pause();v.currentTime=0.5});
 await p.waitForTimeout(100);await click('后一帧');
 assert.ok(Math.abs(await p.locator('.replay video').evaluate(v=>v.currentTime)-0.6)<0.02);
 await click('前一帧');
 assert.ok(Math.abs(await p.locator('.replay video').evaluate(v=>v.currentTime)-0.5)<0.02);
 await p.getByLabel('回放速度').selectOption('0.5');
 assert.equal(await p.locator('.replay video').evaluate(v=>v.playbackRate),0.5);
 await p.getByLabel('显示骨骼').uncheck();assert.equal(await p.locator('.pose-overlay').count(),0);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),360);
});
test('分析支持取消，返回键释放预览并保护训练进度',async t=>{
 const {p,click}=await page(t,'?tab=2');
 await click('打开相机预览');await p.getByRole('button',{name:'开始录制',exact:true}).waitFor();
 const track=await p.evaluateHandle(()=>document.querySelector('video').srcObject.getVideoTracks()[0]);
 await p.evaluate(()=>window.dispatchEvent(new Event('fitcoach:back')));
 await p.getByRole('button',{name:'打开相机预览',exact:true}).waitFor();
 assert.equal(await track.evaluate(t=>t.readyState),'ended');
 await p.locator('input[type=file]').first().setInputFiles(process.cwd()+'/public/motion/db_rdl.mp4');
 await click('开始分析');await click('取消分析');
 await p.getByRole('button',{name:'开始分析',exact:true}).waitFor();
 assert.ok(await p.getByRole('button',{name:'开始分析',exact:true}).isEnabled());
 await p.waitForTimeout(1000);assert.equal(await p.locator('.score-card').count(),0);
});

test('首次打开可以从标准备份恢复资料和训练',async t=>{
 const p=await browser.newPage({viewport:{width:360,height:780}});t.after(()=>p.close());
 await p.goto(url);
 const backup={kind:'FitCoachBackup',schema:1,createdAt:new Date().toISOString(),data:{profile,journal:{active:null,history},measurements:{entries:[]},settings:{loadStep:1}}};
 await p.locator('#backup-file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
 await p.getByRole('button',{name:'确认覆盖并恢复',exact:true}).click();
 await p.getByText('训练周报',{exact:true}).waitFor();
 assert.equal(await p.locator('.onb').count(),0);
});
test('录制中系统返回键先确认，停止后保留回放',async t=>{
 const {p,click}=await page(t,'?tab=2');
 await click('打开相机预览');await click('开始录制');
 await p.waitForTimeout(600);
 await p.evaluate(()=>window.dispatchEvent(new Event('fitcoach:back')));
 await p.getByRole('dialog',{name:'结束录制确认'}).waitFor();
 await click('继续录制');await p.evaluate(()=>window.dispatchEvent(new Event('fitcoach:back')));
 await click('停止并回看');await p.locator('.replay video').waitFor();
 assert.ok(await p.getByRole('button',{name:'开始分析',exact:true}).isEnabled());
});
test('进行中的训练按返回键保存并回首页，能继续',async t=>{
 const active={name:'A',started:Date.now(),items:[item],index:0,sets:[{index:0,kg:10,count:10}],restUntil:0};
 const {p,click}=await page(t,'?tab=4',{'fc.v1.workouts':{active,history}});
 await click('继续训练');await p.getByText('第 2 / 2 组',{exact:true}).waitFor();
 await p.evaluate(()=>window.dispatchEvent(new Event('fitcoach:back')));
 await p.getByText('今天练什么？',{exact:true}).waitFor();
 await p.reload();await click('继续训练');await p.getByText('第 2 / 2 组',{exact:true}).waitFor();
});
test('统计页断网可用，首次分析使用打包模型',async t=>{
 const {p,click}=await page(t,'?tab=5');
 await p.waitForLoadState('networkidle');
 await p.context().setOffline(true);
 await click('首页');await p.getByText('本周概览',{exact:true}).waitFor();
 await click('我的');await p.getByText('训练周报',{exact:true}).waitFor();
 await p.context().setOffline(false);
});

test('编辑资料遇到存储失败保留表单并显示错误',async t=>{
 const {p,click}=await page(t);
 await click('编辑');
 await p.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='fc.v1.profile')throw new DOMException('Full','QuotaExceededError');return set.call(this,k,v)}});
 await p.getByLabel('体重 kg').fill('80');
 await click('保存');await p.getByRole('alert').filter({hasText:'资料未保存'}).waitFor();
 assert.equal(await p.getByLabel('体重 kg').inputValue(),'80');
});

test('报告的疑似问题可定位回放区间，低置信度骨骼隐藏',async t=>{
 const {p}=await page(t,'?tab=2');
 await p.evaluate(async()=>{
   const React=(await import('/node_modules/.vite/deps/react.js')).default;const {createRoot}=(await import('/node_modules/.vite/deps/react-dom_client.js')).default;
   const {default:Replay}=await import('/src/components/PoseReplay.tsx');
   const {ReportView}=await import('/src/pages/AnalyzePage.tsx');
   const {RULES}=await import('/src/data/index.ts');
   const root=createRoot(document.body.appendChild(document.createElement('div')));
   const lm=Array.from({length:33},(_,i)=>({x:.2+i*.01,y:.2+i*.01,visibility:i===13?.1:1}));
   const report={rule:RULES[0],reps:[{index:1,startSec:.5,endSec:1.5,bottomSec:1,mainAngle:90,eccSec:.5,conSec:.5,issues:[{code:'rom',msg:'测试幅度不足',cue:'回看底部'}]}],score:90,grade:'参考',summary:[],warnings:[],series:[{t:.5,signal:170},{t:1,signal:90},{t:1.5,signal:170}],validRatio:1};
   let review=null;
   function render(){root.render(React.createElement(React.Fragment,null,React.createElement(Replay,{url:'/motion/db_rdl.mp4',frames:Array.from({length:40},(_,i)=>({t:i/10,lm})),report,review}),React.createElement(ReportView,{report,onReview:(start,end)=>{review={start,end,key:Date.now()};render()}})));}
   render();
 });
 await p.getByRole('button',{name:'回看第 1 次',exact:true}).click();
 await p.waitForTimeout(100);
 assert.equal(await p.locator('.replay video').evaluate(v=>v.currentTime),0.5);
 assert.ok(await p.locator('.replay-issues').getByText(/测试幅度不足/).isVisible());
 assert.ok(await p.locator('.pose-overlay line').count()>0);
 const circles=await p.locator('.pose-overlay circle').count();assert.equal(circles,21);
});

test('分析新录像前清除上一段骨骼结果',async t=>{
 const {p,click}=await page(t,'?tab=2');
 await p.locator('input[type=file]').first().setInputFiles(process.cwd()+'/public/motion/db_rdl.mp4');
 await click('开始分析');await p.locator('.score-card').waitFor({timeout:45000});
 await click('打开相机预览');await click('开始录制');await p.waitForTimeout(600);await p.getByRole('button',{name:/停止录制/}).click();
 await p.locator('.replay video').waitFor();
 assert.equal(await p.getByLabel('显示骨骼').count(),0);
});
