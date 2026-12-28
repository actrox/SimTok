"use client";
import {useEffect,useState} from "react";
import {loopback,requestAI,streaming,streamKey} from "./client";

/** 模型列表只在用户点击时获取。切换接口后通过组件 key 丢弃旧结果。 */
export function ModelTools({base,token,choose}:{base:string;token:string;choose:(model:string)=>void}) {
  const [models,setModels]=useState<string[]>([]);
  const [status,setStatus]=useState("");
  const [busy,setBusy]=useState(false);
  const [stream,setStream]=useState(false);
  useEffect(()=>setStream(streaming()),[]);
  async function discover(){
    setBusy(true);setStatus("");setModels([]);
    try{
      const path=base.trim().replace(/\/+$/,"").replace(/\/(chat\/completions|models)$/,"");
      if(!token.trim()&&!loopback(path)){setStatus("请先填写此供应商的 Key");return;}
      const response=await requestAI(fetch,path+"/models",{
        headers:token.trim()?{Authorization:"Bearer "+token.trim()}:{},signal:AbortSignal.timeout(20000)
      });
      if(!response.ok){setStatus("HTTP "+response.status+" · 请核对地址与权限，也可手填模型");return;}
      const list:string[]=(await response.json()).data.map((m:{id:string})=>m.id)
        .filter((id:unknown)=>typeof id==="string"&&id.length>0);
      setModels([...new Set(list)].sort());
      setStatus(list.length?"可选 "+list.length+" 个模型，请选择文本生成模型":"列表为空，请手填模型");
    }catch{setStatus("无法读取列表，请检查网络、跨域限制或手填模型");}
    finally{setBusy(false);}
  }
  return <div style={{display:"grid",gap:10,marginBlock:12,fontSize:13}}>
    <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:14}}>
      <button type="button" disabled={busy} onClick={discover}
        style={{border:"1px solid currentColor",borderRadius:12,color:"inherit",background:"transparent",padding:"8px 14px"}}>
        {busy?"正在获取…":"获取模型列表"}</button>
      <label style={{display:"flex",alignItems:"center",gap:5}}>
        <input type="checkbox" style={{width:16}} checked={stream} onChange={e=>{
          try{localStorage.setItem(streamKey(),e.target.checked?"1":"0");setStream(e.target.checked);}
          catch{setStatus("当前环境不能保存流式设置");}
        }}/>流式接收</label>
    </div>
    {status&&<span role="status">{status}</span>}
    {!!models.length&&<select aria-label="可用模型" defaultValue="" style={{width:"100%",maxWidth:"100%"}}
      onChange={e=>choose(e.target.value)}><option value="" disabled>选择模型</option>
      {models.map(id=><option key={id}>{id}</option>)}</select>}
    <small>切换地址会清空当前 Key。模型以账号可用列表为准，也可手动填写。</small>
  </div>;
}

export function Progress(){
  const [count,setCount]=useState(0);
  useEffect(()=>{
    const update=(e:Event)=>setCount((e as CustomEvent<number>).detail);
    window.addEventListener("tokai-progress",update);
    return ()=>window.removeEventListener("tokai-progress",update);
  },[]);
  return count?<small>本次响应已接收 {count} 字符</small>:null;
}
