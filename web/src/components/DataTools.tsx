import { APP_VERSION } from '../version';
import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { decodeBackup, encodeBackup, KEYS, MAX_BACKUP_BYTES, parseSettings, restoreBackup, type BackupData } from '../engine/backup';
import { loadMeasurements } from '../engine/measurements';
import { readJournal } from '../engine/workout';
import { exportFile, useBack } from '../engine/mobile';
import type { Profile } from '../types';

export default function DataTools({profile,onRestore}:{profile:Profile|null;onRestore:(data:BackupData)=>void}) {
  const input=useRef<HTMLInputElement>(null);
  const [preview,setPreview]=useState<ReturnType<typeof decodeBackup>|null>(null);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  useBack(()=>{if(!preview)return false;setPreview(null);return true;});
  async function download(raw=false) {
    setError('');setMessage('');setBusy(true);
    try {
      let json;
      if(raw) json=JSON.stringify({kind:'FitCoachRecovery',createdAt:new Date().toISOString(),raw:Object.fromEntries([...Object.values(KEYS),'fc.v1.restore.pending'].map(k=>[k,localStorage.getItem(k)]))},null,2);
      else {
        if(!profile) throw new Error('请先填写资料，或使用原始数据导出');
        const measurements=loadMeasurements();if(!measurements)throw new Error('身体记录无法读取，请先导出原始数据');
        json=encodeBackup({profile,journal:readJournal(localStorage.getItem(KEYS.journal)),measurements,settings:parseSettings(JSON.parse(localStorage.getItem(KEYS.settings)??'{"loadStep":1}'))});
      }
      setMessage(await exportFile(`FitCoach-${raw?'recovery':'backup'}-${new Date().toISOString().replace(/[:.]/g,'-')}.json`,json));
    } catch(e) {setError(e instanceof Error?e.message:'导出失败，请重试');}
    finally {setBusy(false);}
  }
  async function importFile(file:File|undefined) {
    if(!file)return;setPreview(null);setMessage('');setError('');setBusy(true);
    try {
      if(file.size>MAX_BACKUP_BYTES)throw new Error('备份文件超过 5 MB');
      setPreview(decodeBackup(await file.text()));
    } catch(e) {setError(e instanceof Error?e.message:'无法读取备份');}
    finally {setBusy(false);if(input.current)input.current.value='';}
  }
  return <section className="card data-tools">
    <h2>数据备份</h2>
    <p className="muted small">备份包含身体资料、训练、测量和设置，属于个人信息。请选择可信位置保存。视频不在备份内。</p>
    <input id="backup-file" ref={input} type="file" accept=".json,application/json" hidden onChange={e=>void importFile(e.target.files?.[0])} />
    <div className="rec-row">
      <button className="btn" disabled={busy||!profile} onClick={()=>void download()}><Download size={16}/>导出备份</button>
      <button className="btn" disabled={busy} onClick={()=>input.current?.click()}><Upload size={16}/>导入备份</button>
    </div>
    {preview&&<div className="restore-preview" role="region" aria-label="备份预览">
      <h3>备份预览</h3>
      <p>{new Date(preview.createdAt).toLocaleString('zh-CN')}</p>
      <p>{preview.data.profile.weight} kg · {preview.data.journal.history.length} 次训练 · {preview.data.measurements.entries.length} 条身体记录</p>
      <p className="hint">确认后将替换本机全部资料、训练和身体记录，包括进行中的训练。建议先导出当前数据。</p>
      <div className="rec-row"><button className="btn danger" disabled={busy} onClick={()=>{
        try {restoreBackup(localStorage,preview.data);onRestore(preview.data);setPreview(null);setError('');setMessage('备份已恢复');}
        catch(e){setError(e instanceof Error?e.message:'恢复失败');}
      }}>确认覆盖并恢复</button><button className="btn ghost" onClick={()=>setPreview(null)}>取消导入</button></div>
    </div>}
    {error&&<p className="hint" role="alert">{error}</p>}
    {message&&<p className="small" role="status">{message}</p>}
    <details><summary className="muted small">原始数据与隐私说明</summary>
      <p className="muted small">FitCoach {APP_VERSION} 测试版。无账号、广告或云同步。训练、身体记录和动作分析在本机处理。卸载或清除数据会删除记录。相机仅在预览和录制时使用，分析页退出后临时录像不保留。导出后的文件由你管理。</p>
      <p className="muted small">遇到损坏记录时可导出原始数据用于排查。原始恢复文件不能直接作为标准备份导入。</p>
      <button className="btn small" disabled={busy} onClick={()=>void download(true)}>导出原始数据</button>
    </details>
  </section>;
}
