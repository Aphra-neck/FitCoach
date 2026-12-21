import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
const handlers: {run:()=>boolean;priority:number}[]=[];
export function handleBack() {
  for(const handler of [...handlers].reverse().sort((a,b)=>b.priority-a.priority)) if(handler.run()) return true;
  return false;
}
export function useBack(handler:()=>boolean, priority=1) {
  const current=useRef(handler);current.current=handler;
  useEffect(()=>{const callback={run:()=>current.current(),priority};handlers.push(callback);return ()=>{const i=handlers.indexOf(callback);if(i>=0)handlers.splice(i,1);};},[]);
}
export async function startMobile() {
  window.addEventListener('fitcoach:back',()=>handleBack());
  if(Capacitor.isNativePlatform()) {
    const {App}=await import('@capacitor/app');
    await App.addListener('backButton',()=>{if(!handleBack())void App.minimizeApp();});
    await App.addListener('appStateChange',({isActive})=>{
      window.dispatchEvent(new CustomEvent('fitcoach:active',{detail:isActive}));
    });
  }
}
export async function exportFile(name:string,text:string) {
  if(Capacitor.isNativePlatform()) {
    const [{Filesystem,Directory,Encoding},{Share}]=await Promise.all([import('@capacitor/filesystem'),import('@capacitor/share')]);
    const {uri}=await Filesystem.writeFile({path:name,data:text,directory:Directory.Cache,encoding:Encoding.UTF8});
    await Share.share({files:[uri],title:'FitCoach 数据备份',dialogTitle:'将备份保存到文件或选择目标'});
    return '已打开系统分享。请确认已保存到你选择的位置。';
  }
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),10000);
  return '已生成备份下载，请确认文件已保存。';
}
