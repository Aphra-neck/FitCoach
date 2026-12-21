import { APP_VERSION } from '../version';
import { parseDietState, type DietState } from './diet';
import type { Profile } from '../types';
import { EQUIPMENT_PRESETS, MUSCLES } from '../data';
import { readJournal, type Journal } from './workout';
import { parseMeasurements, type Measurements } from './measurements';
export const KEYS = {profile:'fc.v1.profile',journal:'fc.v1.workouts',measurements:'fc.v1.measurements',settings:'fc.v1.settings'};
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const PENDING='fc.v1.restore.pending';
export type Settings = { loadStep: number; diet?: DietState };
export type BackupData = {profile:Profile;journal:Journal;measurements:Measurements;settings:Settings};
export type StorageIO = Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export function parseProfile(value:unknown): Profile {
  const p=value as Profile;
  const range=(v:number,a:number,b:number)=>Number.isFinite(v)&&v>=a&&v<=b;
  const equipment=new Set(Object.values(EQUIPMENT_PRESETS).flat());
  if (!p || !['beginner','intermediate'].includes(p.tier) || !['male','female'].includes(p.sex) ||
    !['muscle_gain','recomp','strength','fat_loss','general'].includes(p.goal) || !range(p.age,1,120) ||
    !range(p.weight,1,1000) || !range(p.height,30,300) || !range(p.activity,1,2.5) ||
    !Number.isInteger(p.days) || !range(p.days,2,6) || ![2,3].includes(p.meals) ||
    !Array.isArray(p.equipment) || p.equipment.length > 50 || !p.equipment.every(e=>equipment.has(e)) ||
    !Array.isArray(p.muscles) || p.muscles.length > 50 || !p.muscles.every(m=>MUSCLES.some(x=>x.id===m))) throw new Error('个人资料格式无效');
  const {tier,sex,age,height,weight,activity,goal,days,equipment:eq,muscles,meals}=p;
  return {tier,sex,age,height,weight,activity,goal,days,equipment:eq,muscles,meals};
}
export function parseSettings(v:unknown):Settings {
  const data=v as Settings;
  if(!data || ![0.25,0.5,1,1.25,2,2.5,5].includes(data.loadStep)) throw new Error('训练设置格式无效');
  return {loadStep:data.loadStep,...(data.diet===undefined?{}:{diet:parseDietState(data.diet)})};
}
export function loadSettings():Settings {
  try {return parseSettings(JSON.parse(localStorage.getItem(KEYS.settings)??'{"loadStep":1}'));} catch {return {loadStep:1};}
}
function validate(data:BackupData):BackupData {
  if(!data) throw new Error('缺少备份内容');
  return {profile:parseProfile(data.profile),journal:readJournal(JSON.stringify(data.journal)),measurements:parseMeasurements(data.measurements),settings:parseSettings(data.settings)};
}
export function encodeBackup(data:BackupData, now=Date.now()) {
  const text = JSON.stringify({kind:'FitCoachBackup',schema:1,appVersion:APP_VERSION,createdAt:new Date(now).toISOString(),data:validate(data)});
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) throw new Error('标准备份超过 5 MB，请使用原始数据导出保存记录。');
  return text;
}
export function decodeBackup(text:string) {
  if (new TextEncoder().encode(text).length>MAX_BACKUP_BYTES) throw new Error('备份文件超过 5 MB，请检查文件是否正确');
  let value;try {value=JSON.parse(text);} catch {throw new Error('文件不是有效的 JSON 备份');}
  if(value?.kind!=='FitCoachBackup'||value.schema!==1||typeof value.createdAt!=='string'||!Number.isFinite(Date.parse(value.createdAt))) throw new Error('备份版本或格式不受支持');
  return {createdAt:value.createdAt as string,data:validate(value.data)};
}
function rollback(storage:StorageIO, snapshot:Record<string,string|null>) {
  for(const key of Object.values(KEYS)) snapshot[key]===null?storage.removeItem(key):storage.setItem(key,snapshot[key]);
  storage.removeItem(PENDING);
}
export function recoverRestore(storage:StorageIO):boolean {
  const raw=storage.getItem(PENDING);if(raw===null)return false;
  const snapshot=JSON.parse(raw);
  if(!snapshot || !Object.values(KEYS).every(k=>snapshot[k]===null||typeof snapshot[k]==='string')) throw new Error('待恢复数据损坏，请先导出原始数据');
  rollback(storage,snapshot);return true;
}
export function restoreBackup(storage:StorageIO,data:BackupData) {
  const checked=validate(data);
  if(storage.getItem(PENDING)!==null) recoverRestore(storage);
  const snapshot=Object.fromEntries(Object.values(KEYS).map(k=>[k,storage.getItem(k)]));
  storage.setItem(PENDING,JSON.stringify(snapshot));
  try {
    for(const name of Object.keys(KEYS) as (keyof typeof KEYS)[]) storage.setItem(KEYS[name],JSON.stringify(checked[name]));
    storage.removeItem(PENDING);
  } catch {
    try {rollback(storage,snapshot);} catch {throw new Error('恢复被中断，原始数据已保留在恢复日志中。请释放存储空间后重新打开应用。');}
    throw new Error('恢复未完成，已还原原始数据。请检查存储空间后重试。');
  }
}
