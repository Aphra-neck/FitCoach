import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
let browser,server,url;
before(async()=>{server=await createServer({server:{host:'127.0.0.1',port:5203}});await server.listen();url=server.resolvedUrls.local[0];browser=await chromium.launch({channel:'chrome'});});
after(async()=>{await browser?.close();await server?.close();});
const profile={tier:'beginner',sex:'male',age:25,height:175,weight:70,activity:1.55,goal:'recomp',days:3,equipment:['dumbbell'],muscles:[],meals:3};
async function open(t,settings={loadStep:2.5}) {
 const p=await browser.newPage({viewport:{width:360,height:800},locale:'zh-CN'});p.setDefaultTimeout(6000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 t.after(async()=>{await p.close();assert.deepEqual(errors,[])});
 await p.addInitScript(({profile,settings})=>{if(!sessionStorage.seeded){localStorage.setItem('fc.v1.profile',JSON.stringify(profile));localStorage.setItem('fc.v1.settings',JSON.stringify(settings));sessionStorage.seeded='yes'}},{profile,settings});
 await p.goto(url+'?tab=1');return p;
}
const meal=(p,name)=>p.getByRole('region',{name:name+'安排',exact:true});
const saved=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('fc.v1.settings')));
test('七天生活餐单可浏览，四个场景切换持久化，两餐与加餐独立',async t=>{
 const p=await open(t);await p.getByRole('heading',{name:'日常饮食',exact:true}).waitFor();
 assert.equal(await p.getByRole('button',{name:/周[一二三四五六日] /}).count(),7);
 await p.getByRole('button',{name:/周一 /}).click();
 await p.getByLabel('整体用餐场景').selectOption('canteen');
 assert.match(await meal(p,'午餐').innerText(),/点餐参考/);
 await p.getByLabel('整体用餐场景').selectOption('quick');
 assert.match(await meal(p,'午餐').innerText(),/简单准备/);
 await p.getByLabel('整体用餐场景').selectOption('takeout');
 await p.getByRole('button',{name:'2 餐',exact:true}).click();
 assert.equal(await meal(p,'早餐').count(),0);
 await p.getByLabel('安排加餐').uncheck();assert.equal(await meal(p,'加餐').count(),0);
 await p.reload();assert.equal(await p.getByLabel('整体用餐场景').inputValue(),'takeout');
 assert.equal((await saved(p)).loadStep,2.5);assert.equal((await saved(p)).diet.snack,false);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),360);
});
test('单独换餐、换菜、改份量只影响选中餐次，返回键关闭选择器',async t=>{
 const p=await open(t);await p.getByRole('button',{name:/周一 /}).click();
 const breakfast=await meal(p,'早餐').innerText();
 await meal(p,'午餐').getByRole('button',{name:'换午餐',exact:true}).click();
 let picker=p.getByRole('dialog',{name:'替换午餐',exact:true});await picker.waitFor();
 await picker.getByRole('button',{name:/选用 /}).first().click();
 const part=meal(p,'午餐').locator('.dish-row').first();
 const recipeName=await part.locator('strong').first().innerText();
 await part.getByRole('button',{name:`替换${recipeName}`,exact:true}).click();
 picker=p.getByRole('dialog',{name:'替换'+recipeName,exact:true});await picker.waitFor();
 await picker.getByRole('button',{name:/选用 /}).first().click();
 assert.notEqual(await meal(p,'午餐').locator('.dish-row strong').first().innerText(),recipeName);
 const before=await meal(p,'午餐').getByRole('heading').first().innerText();
 assert.equal(await meal(p,'早餐').innerText(),breakfast);
 const increase=meal(p,'午餐').getByRole('button',{name:/增加午餐的/}).first();
 const old=await meal(p,'午餐').locator('.diet-meal-total').innerText();
 if(await increase.isEnabled()){await increase.click();assert.notEqual(await meal(p,'午餐').locator('.diet-meal-total').innerText(),old);}
 await p.reload();await p.getByRole('button',{name:/周一 /}).click();assert.equal(await meal(p,'午餐').getByRole('heading').first().innerText(),before);
 await meal(p,'午餐').getByRole('button',{name:'换午餐',exact:true}).click();
 await p.evaluate(()=>window.dispatchEvent(new Event('fitcoach:back')));
 await p.getByRole('dialog').waitFor({state:'detached'});assert.equal(await p.getByRole('dialog').count(),0);await p.getByRole('heading',{name:'日常饮食',exact:true}).waitFor();
});
test('排除食材用于整餐及替换，采购区分外食，训练设置不覆盖饮食设置',async t=>{
 const p=await open(t);await p.getByText('饮食偏好与食材筛选',{exact:true}).click();
 await p.getByLabel('不吃乳制品',{exact:true}).check();
 assert.deepEqual((await saved(p)).diet.avoid,['milk']);
 assert.equal(await p.locator('.dish-row').filter({hasText:/牛奶|酸奶/}).count(),0);
 await meal(p,'午餐').getByLabel('午餐用餐场景').selectOption('takeout');
 assert.equal((await saved(p)).diet.overrides[await meal(p,'午餐').getAttribute('data-meal-key')].scene,'takeout');
 await p.getByText('采购清单',{exact:true}).click();await p.getByText('外卖和食堂原料不计入采购',{exact:false}).waitFor();
 await p.getByRole('button',{name:'我的',exact:true}).click();await p.getByLabel('加重增量').selectOption('1.25');
 assert.deepEqual((await saved(p)).diet.avoid,['milk']);assert.equal((await saved(p)).loadStep,1.25);
 await p.getByRole('button',{name:'饮食',exact:true}).click();await p.getByRole('button',{name:'换一周餐单',exact:true}).click();
 assert.equal((await saved(p)).diet.seed,1);
});
test('保存失败保留原选择并提示，320px 窄屏无横向溢出',async t=>{
 const p=await open(t);await p.setViewportSize({width:320,height:740});
 await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw new Error('quota')}});
 await p.getByLabel('整体用餐场景').selectOption('quick');
 await p.getByRole('alert').filter({hasText:'饮食设置未保存'}).waitFor();
 assert.equal(await p.getByLabel('整体用餐场景').inputValue(),'home');
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
 await p.screenshot({path:'.tmp/diet-everyday.png',fullPage:true});
});
test('选择器保存失败在弹层内提示，保留餐单，Esc 可退出',async t=>{
 const p=await open(t);const lunch=meal(p,'午餐');const title=await lunch.getByRole('heading').first().innerText();
 await lunch.getByRole('button',{name:'换午餐',exact:true}).click();
 const dialog=p.getByRole('dialog',{name:'替换午餐',exact:true});
 await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw new Error('quota')}});
 await dialog.getByRole('button',{name:/选用 /}).first().click();
 await dialog.getByRole('alert').filter({hasText:'饮食设置未保存'}).waitFor();
 assert.equal(await lunch.getByRole('heading').first().innerText(),title);
 await p.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
});
test('损坏的饮食设置不能在标准导出时被静默丢弃',async t=>{
 const p=await open(t,{loadStep:1,diet:{scene:'invalid'}});
 await p.getByRole('button',{name:'我的',exact:true}).click();
 await p.getByRole('button',{name:'导出备份',exact:true}).click();
 await p.getByRole('alert').filter({hasText:'饮食设置格式无效'}).waitFor();
 assert.equal((await saved(p)).diet.scene,'invalid');
});
