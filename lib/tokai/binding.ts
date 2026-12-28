// 与凭据一起加密保存地址，避免刷新或跨标签页后将旧凭据套用到新地址。
const prefix="tokai:v1:";
export function bindKey(base:string,key:string){
  return key ? prefix+JSON.stringify([base.trim(),key]) : "";
}
export function readBoundKey(base:string,value:string){
  // 接受升级前没有封装的值，首次加载后立即迁移。
  if(!value.startsWith(prefix)) return value;
  try{
    const [address,key]=JSON.parse(value.slice(prefix.length));
    return address===base.trim() && typeof key==="string" ? key : "";
  }catch{return "";}
}
