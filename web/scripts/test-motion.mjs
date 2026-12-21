import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
const expected=['db_bench_press','db_bent_over_row','push_up','plank','barbell_squat','barbell_rdl'];
const browser=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files','--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage();await p.goto(pathToFileURL(resolve('../tools/motion/studio.html')).href);
 const ids=await p.evaluate(()=>window.moves);
 const exercises=JSON.parse(await (await import('node:fs/promises')).readFile('src/data/exercises.json','utf8'));
 for(const id of ids)assert.ok(exercises.some(e=>e.id===id),id+' catalog ID');
 for(const id of expected) assert.ok(ids.includes(id),id+' should have an original demo');
 for(const id of ids) {
   const rigs=[];
   for(const t of [0,.5,1]) {
     const rig=await p.evaluate(([id,t])=>{window.pose(id,t);return window.rig},[id,t]);
     assert.ok(rig?.length>=8,id+' needs joint geometry checks');
     rigs.push(rig);
     for(const bone of rig){assert.ok(Number.isFinite(bone.length)&&bone.length>0);assert.ok(Math.min(...bone.a,...bone.b)>-3,id+' finite rig');}
   }
   for(let i=0;i<rigs[0].length;i++) assert.ok(Math.max(...rigs.map(r=>r[i].length))-Math.min(...rigs.map(r=>r[i].length))<.002,id+' fixed bone '+i);
   if(process.env.CHECK_ASSETS) for(const ext of ['jpg','mp4']) assert.ok(existsSync(`public/motion/${id}.${ext}`),id+'.'+ext);
 }
 mkdirSync('.tmp',{recursive:true});
 for(const id of expected) writeFileSync(`.tmp/${id}.jpg`,Buffer.from(await p.evaluate(id=>window.pose(id,.7),id),'base64'));
 console.log('Original 3D motion geometry checks passed for '+ids.length+' exercises');
}finally{await browser.close()}
