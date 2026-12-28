import {expect,it,vi} from "vitest";
import {presets,requestAI} from "./client";

const input={method:"POST",headers:{Authorization:"Bearer fake-test"},body:JSON.stringify({
  model:"gpt-6.1-terra",messages:[{role:"user",content:"test"}],max_tokens:5000,temperature:0.3,
  response_format:{type:"json_object"}
})};
it.each(presets)("路由 $label 不转发到其他主机",async p=>{
  const send=vi.fn(async (url:string,options:RequestInit)=>{
    expect(new URL(url).origin).toBe(new URL(p.baseUrl).origin);
    expect(options.redirect).toBe("error");
    const body=JSON.parse(String(options.body));
    if(p.id.startsWith("mimo")){
      const h=new Headers(options.headers);
      expect(h.get("api-key")).toBe("fake-test");
      expect(h.has("Authorization")).toBe(false);
    }
    if(p.id==="openai"){
      expect(url).toBe(p.baseUrl+"/responses");
      expect(body.max_output_tokens).toBe(5000);
      expect(body.input[0].content).toBe("test");
      return Response.json({output:[{content:[{type:"output_text",text:"ok"}]}]});
    }
    expect(url).toBe(p.baseUrl+"/chat/completions");
    return Response.json({choices:[{message:{content:"ok"}}]});
  });
  const r=await requestAI(send as unknown as typeof fetch,p.baseUrl+"/chat/completions",input);
  expect((await r.json()).choices[0].message.content).toBe("ok");
});
it("跨包 SSE 不混入推理内容",async()=>{
  const data='data: {"choices":[{"delta":{"reasoning_content":"skip","content":"中文"}}]}\r\n\ndata: [DONE]\n';
  const bytes=new TextEncoder().encode(data);
  const response=new Response(new ReadableStream({start(c){
    for(const b of bytes)c.enqueue(Uint8Array.of(b));
    c.close();
  }}),{headers:{"content-type":"text/event-stream"}});
  const r=await requestAI(async()=>response,"https://example.org/chat/completions",input);
  expect((await r.json()).choices[0].message.content).toBe("中文");
});
it("认证失败只请求一次",async()=>{
  const send=vi.fn(async()=>new Response("",{status:401}));
  await requestAI(send,"https://example.org/chat/completions",input);
  expect(send).toHaveBeenCalledTimes(1);
});

import {bindKey,readBoundKey} from "./binding";
it("同源不同路径和不同平台均不能复用旧 Key",()=>{
  const data=bindKey("https://host/a","fake");
  expect(readBoundKey("https://host/a",data)).toBe("fake");
  expect(readBoundKey("https://host/b",data)).toBe("");
  expect(readBoundKey("https://other/a",data)).toBe("");
});
