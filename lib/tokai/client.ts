/** 预设只提供起点。账号权限、可用模型以服务端返回为准。 */
const catalog = [
  ["openai", "OpenAI · GPT", "https://api.openai.com/v1", "gpt-6.1-terra"],
  ["deepseek", "DeepSeek", "https://api.deepseek.com/v1", "deepseek-flash"],
  ["kimi", "Kimi · 月之暗面", "https://api.moonshot.cn/v1", "kimi-k3.1-pro"],
  ["mimo", "小米 MiMo", "https://api.xiaomimimo.com/v1", "mimo-v2.5-pro"],
  ["mimo-plan", "MiMo · Token Plan", "https://token-plan-cn.xiaomimimo.com/v1", "mimo-v2.5-pro"],
  ["gemini", "Google · Gemini", "https://generativelanguage.googleapis.com/v1beta/openai", "gemini-helium"],
  ["qwen", "通义千问", "https://dashscope.aliyuncs.com/compatible-mode/v1", "qwen-plus"],
  ["openrouter", "OpenRouter", "https://openrouter.ai/api/v1", "openrouter/auto"],
  ["ollama", "Ollama 本地", "http://localhost:11434/v1", "llama3.2"],
  ["studio", "LM Studio 本地", "http://localhost:1234/v1", "local-model"],
];
export const presets = catalog.map(([id,label,baseUrl,model]) => ({
  id, label, provider: label.split(" · ")[0], baseUrl, model, note: label
}));

export function loopback(url: string) {
  try { return ["localhost","127.0.0.1","[::1]"].includes(new URL(url).hostname); }
  catch { return false; }
}

export function streamKey() {
  return "tokai.stream." + location.pathname.split("/")[1] + "." + document.title;
}
export function streaming() {
  try { return localStorage.getItem(streamKey()) === "1"; } catch { return false; }
}

function completion(content: string, usage?: {input_tokens?:number;output_tokens?:number;prompt_tokens?:number}) {
  return Response.json({choices:[{message:{content},finish_reason:"stop"}],
    usage: usage?.input_tokens !== undefined ? {
      prompt_tokens:usage.input_tokens,completion_tokens:usage.output_tokens
    } : usage});
}

/** 拼接 SSE 跨包行，只提交完整正文，不把推理片段混入卡片。 */
async function collect(response: Response) {
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let pending="", text="", done=false, usage;
  try {
    while (!done) {
      const chunk=await reader.read();
      pending+=chunk.value ?? "";
      const lines=pending.split(/\r?\n/);
      pending=chunk.done ? "" : lines.pop()!;
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const data=line.slice(5).trim();
        if (data==="[DONE]") {done=true; break;}
        if (!data) continue;
        const event=JSON.parse(data);
        const choice=event.choices?.[0];
        if (event.error || ["response.failed","response.incomplete","error"].includes(event.type)
          || ["length","content_filter"].includes(choice?.finish_reason)) {
          return Response.json({error:{message:"模型输出中断，请缩短输入或更换模型"}},{status:422});
        }
        text+=choice?.delta?.content ?? (event.type==="response.output_text.delta" ? event.delta : "");
        usage=event.usage ?? event.response?.usage ?? usage;
        if(event.type==="response.completed") done=true;
        if(typeof window!=="undefined") window.dispatchEvent(new CustomEvent("tokai-progress",{detail:text.length}));
      }
      if(chunk.done) break;
    }
  } finally { await reader.cancel().catch(()=>{}); }
  if(!done) throw Error("流式响应未完整结束");
  return completion(text,usage);
}

/** 所有请求保留上层的超时与取消信号，不跟随重定向，也不跨供应商重试。 */
export async function requestAI(fetcher:typeof fetch,url:string,init:RequestInit,allowFallback=true) {
  const endpoint=new URL(url);
  const headers=new Headers(init.headers);
  if(headers.get("Authorization")?.trim()==="Bearer") headers.delete("Authorization");
  if(endpoint.protocol!=="https:" && !loopback(url) && headers.has("Authorization"))
    return Response.json({error:{message:"请使用 HTTPS 接口"}},{status:403});
  const options:RequestInit={...init,headers:headers.has("Authorization")?init.headers:headers,redirect:"error",credentials:"omit"};
  // 小米的官方接口使用 api-key，不能在其他服务的请求中携带该头。
  if(["api.xiaomimimo.com","token-plan-cn.xiaomimimo.com"].includes(endpoint.hostname)){
    const token=headers.get("Authorization")?.replace(/^Bearer +/i,"");
    headers.delete("Authorization");
    if(token)headers.set("api-key",token);
    options.headers=headers;
  }
  if(!init.body) return fetcher(url,options);
  const body=JSON.parse(String(init.body));
  const host=endpoint.hostname;
  const responses=host==="api.openai.com" && /^gpt-[56]|^o[134]/i.test(body.model);
  const stream=streaming();
  if(stream) body.stream=true;
  if(responses) {
    url=url.replace(/\/chat\/completions$/, "/responses");
    body.input=body.messages;
    body.store=false;
    delete body.messages;
    delete body.temperature;
    if(body.max_tokens) body.max_output_tokens=Math.max(body.max_tokens,1024);
    delete body.max_tokens;
    if(body.response_format) body.text={format:body.response_format};
    delete body.response_format;
  } else if(presets.some(p=>new URL(p.baseUrl).hostname===host)) {
    // 部分推理模型只接受固定采样参数，交由供应商选择默认值。
    delete body.temperature;
    if(body.max_tokens===16) body.max_tokens=1024;
    if(host==="api.openai.com" && body.max_tokens) {
      body.max_completion_tokens=body.max_tokens;
      delete body.max_tokens;
    }
  }
  const send=()=>fetcher(url,{...options,body:JSON.stringify(body)});
  let res=await send();
  // 只在明确拒绝格式参数时降级一次，不重发认证失败或限流请求。
  if(allowFallback && res.status===400 && (body.response_format || body.text) &&
      /response_format|json_object|text\.format/i.test(await res.clone().text())) {
    delete body.response_format;
    delete body.text;
    res=await send();
  }
  if(!res.ok) return res;
  if(res.headers.get("content-type")?.includes("text/event-stream")) return collect(res);
  if(!responses) return res;
  const result=await res.json();
  if(result.status==="incomplete" || result.error) return Response.json({error:{message:"生成未完成"}},{status:422});
  const parts: {type:string;text:string}[]=(result.output??[]).flatMap((item:{content?:unknown[]})=>item.content??[]);
  return completion(parts.filter(p=>p.type==="output_text").map(p=>p.text).join(""),result.usage);
}
