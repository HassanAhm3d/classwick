/* Classwick (public site): the tutor connector.
   Gives app.js the same small interface it has inside Claude (window.claude.use('sample' | 'tts' | ...)),
   backed by whichever AI the visitor chooses:
     - their own key for Claude (Anthropic) or OpenAI: requests go straight from this browser to that
       company, billed to the visitor. The key is kept only in this browser.
       (Google Gemini was left out on purpose: Google's API terms don't allow apps likely to be used by under-18s.)
     - a free tutor that runs on the visitor's own computer (WebLLM), downloaded only when they pick it.
   Nothing is ever sent to the site owner: this site has no server. */
(function(){
'use strict';
const CFG='classwick-ai',KEYK='classwick-ai-key';
const store={
  get(){try{const v=JSON.parse(localStorage.getItem(CFG)||'null');return v&&typeof v==='object'?v:null}catch(e){return null}},
  key(){try{return sessionStorage.getItem(KEYK)||localStorage.getItem(KEYK)||''}catch(e){return ''}},
  save(cfg,key){
    try{localStorage.setItem(CFG,JSON.stringify(cfg))}catch(e){}
    try{localStorage.removeItem(KEYK);sessionStorage.removeItem(KEYK);if(key)(cfg.remember?localStorage:sessionStorage).setItem(KEYK,key)}catch(e){}
  },
  clear(){try{localStorage.removeItem(CFG);localStorage.removeItem(KEYK);sessionStorage.removeItem(KEYK)}catch(e){}}
};
const PROVIDERS={
  claude:{name:'Claude (Anthropic)',keyHint:'starts with sk-ant-',keyUrl:'https://platform.claude.com/settings/keys',
    terms:'https://www.anthropic.com/legal/commercial-terms',age:"I'm 18 or older, this is my own Anthropic API key, and I agree to follow Anthropic's terms and usage policy. I accept Classwick's terms of use."},
  openai:{name:'OpenAI',keyHint:'starts with sk-',keyUrl:'https://platform.openai.com/api-keys',
    terms:'https://openai.com/policies/',age:"I'm 18 or older (or my parent or guardian said yes), this is my own OpenAI API key, and I agree to follow OpenAI's terms and usage policies. I accept Classwick's terms of use."},
  local:{name:'Free tutor on this computer'}
};
// Sent with every request to every AI: the app is used by students, some of them teenagers.
const SYSTEM='You are an AI study tutor inside Classwick, a study app used by students, some of them teenagers. Keep everything suitable for school. Be accurate, and say so when you are not sure. When a student asks you to write work they will hand in as their own, help them learn to do it themselves instead of writing it for them.';
// Free tutor models (prebuilt WebLLM ids). Both permissively licensed; see THIRD_PARTY_NOTICES.md.
const LOCAL={
  small:{label:'Small (about 1 GB download, works on most computers)',ids:['Qwen2.5-1.5B-Instruct-q4f16_1-MLC','Qwen2.5-1.5B-Instruct-q4f32_1-MLC']},
  better:{label:'Better (about 2.3 GB download, needs a newer graphics chip)',ids:['Phi-4-mini-instruct-q4f16_1-MLC','Phi-4-mini-instruct-q4f32_1-MLC']}
};
const CLAUDE_DEFAULT='claude-opus-5-5';
// models that take the server-side refusal fallback ("default" routing)
const CLAUDE_FALLBACK=new Set(['claude-fable-5-2','claude-fable-5-1','claude-opus-5-5','claude-opus-5','claude-sonnet-5-5']);

const err=(msg,code)=>{const e=new Error(msg);e.userMessage=msg;if(code)e.code=code;return e};
const b64=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]||'');r.onerror=()=>rej(r.error);r.readAsDataURL(blob)});
// app.js sends a string or [{role,content}]; returns clean alternating-friendly turns
function turns(input){
  const a=typeof input==='string'?[{role:'user',content:input}]:(Array.isArray(input)?input:[]);
  return a.filter(m=>m&&typeof m.content==='string').map(m=>({role:m.role==='assistant'?'assistant':'user',content:m.content}));
}
// Small models often wrap JSON in code fences, add // comments or trailing commas, or write LaTeX like \( inside strings.
// relaxJson repairs those (outside strings: drop comments and trailing commas; inside: escape stray backslashes and newlines).
function relaxJson(t){
  let o='',inS=false;
  for(let i=0;i<t.length;i++){const c=t[i];
    if(inS){
      if(c==='\\'){const n=t[i+1];if(n&&'"\\/bfnrt'.includes(n)){o+=c+n;i++}else if(n==='u'&&/^[0-9a-fA-F]{4}$/.test(t.substr(i+2,4))){o+=t.substr(i,6);i+=5}else o+='\\\\';continue}
      if(c==='"')inS=false;
      o+=c==='\n'?'\\n':c==='\r'?'':c==='\t'?'\\t':c;continue}
    if(c==='"'){inS=true;o+=c;continue}
    if(c==='/'&&t[i+1]==='/'){while(i<t.length&&t[i]!=='\n')i++;o+='\n';continue}
    if(c==='/'&&t[i+1]==='*'){const k=t.indexOf('*/',i+2);i=k<0?t.length:k+1;continue}
    o+=c}
  return o.replace(/,(\s*[}\]])/g,'$1');
}
function parseJson(t){
  t=String(t||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/```\s*$/,'');
  const i=t.indexOf('{'),j=t.lastIndexOf('}'),cut=i>=0&&j>i?t.slice(i,j+1):t;
  for(const s of [t,cut,relaxJson(cut)]){try{const v=JSON.parse(s);if(v&&typeof v==='object')return v}catch(e){}}
  return null;
}
async function sse(res,onData){
  const rd=res.body.getReader(),dec=new TextDecoder();let buf='';
  for(;;){const {done,value}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});
    let k;while((k=buf.indexOf('\n'))>=0){const line=buf.slice(0,k).replace(/\r$/,'');buf=buf.slice(k+1);
      if(line.startsWith('data:')){const d=line.slice(5).trim();if(d&&d!=='[DONE]'){try{onData(JSON.parse(d))}catch(e){}}}}}
}
async function httpError(res,who){
  let msg='';try{const j=await res.json();msg=(j&&j.error&&(j.error.message||j.error.status))||''}catch(e){}
  msg=String(msg).slice(0,300);
  if(res.status===401||res.status===403)return err(`${who} didn't accept your key. Open Tutor settings and check it.${msg?' ('+msg+')':''}`);
  if(res.status===429)return err(`${who} says you've hit a limit (too many requests, or no credit left on your account). Wait a minute, or check your ${who} account.${msg?' ('+msg+')':''}`,'rate_limited');
  return err(`${who} returned an error${msg?': '+msg:` (${res.status})`}.`);
}

/* ---------- Claude: the official Anthropic SDK, self-hosted in vendor/ ---------- */
let sdkP=null;
const sdk=()=>sdkP||(sdkP=import('./vendor/anthropic/anthropic-sdk.mjs').then(m=>m.default).catch(e=>{sdkP=null;throw err("Couldn't load the Claude library. Check your internet connection.")}));
async function claudeClient(key){const Anthropic=await sdk();return {Anthropic,client:new Anthropic({apiKey:key,dangerouslyAllowBrowser:true,maxRetries:2})}}
function claudeError(Anthropic,e){
  if(e&&e.userMessage)return e;
  if(e instanceof Anthropic.AuthenticationError)return err("Claude didn't accept your key. Open Tutor settings and check it.");
  if(e instanceof Anthropic.PermissionDeniedError)return err("Your Claude key isn't allowed to use this model. Pick another model in Tutor settings.");
  if(e instanceof Anthropic.RateLimitError)return err('Claude says you are sending too many requests. Wait a minute and try again.','rate_limited');
  if(e instanceof Anthropic.BadRequestError)return err('Claude refused the request: '+String(e.message||'').slice(0,300));
  if(e instanceof Anthropic.APIError)return err(`Claude returned an error (${e.status||'?'}): `+String(e.message||'').slice(0,300));
  return err("Couldn't reach Claude. Check your internet connection and try again.");
}
async function claudeModels(key){
  const {Anthropic,client}=await claudeClient(key);const ids=[];
  try{for await(const m of client.models.list()){if(m&&/^claude-/.test(m.id))ids.push(m.id);if(ids.length>=60)break}}catch(e){throw claudeError(Anthropic,e)}
  return ids;
}
async function claudeRun(cfg,key,msgs,imgs,onText){
  const {Anthropic,client}=await claudeClient(key);
  const messages=msgs.map(m=>({role:m.role,content:m.content}));
  if(imgs.length){const last=messages[messages.length-1];last.content=[...await Promise.all(imgs.map(async b=>({type:'image',source:{type:'base64',media_type:b.type||'image/jpeg',data:await b64(b)}}))),{type:'text',text:last.content}]}
  const model=cfg.model||CLAUDE_DEFAULT,params={model,max_tokens:16000,system:SYSTEM,messages};
  try{
    let stream;
    if(CLAUDE_FALLBACK.has(model))stream=client.beta.messages.stream({...params,betas:['server-side-fallback-2026-07-01'],fallbacks:'default'});
    else stream=client.messages.stream(params);
    let acc='';stream.on('text',d=>{acc+=d;onText&&onText(acc)});
    const msg=await stream.finalMessage();
    if(msg.stop_reason==='refusal')return "Sorry, I can't help with that one. Try asking it a different way.";
    return msg.content.filter(b=>b.type==='text').map(b=>b.text).join('');
  }catch(e){throw claudeError(Anthropic,e)}
}

/* ---------- OpenAI: chat completions over fetch ---------- */
async function openaiModels(key){
  const r=await fetch('https://api.openai.com/v1/models',{headers:{Authorization:'Bearer '+key}}).catch(()=>{throw err("Couldn't reach OpenAI. Check your internet connection.")});
  if(!r.ok)throw await httpError(r,'OpenAI');
  const j=await r.json();
  return (j.data||[]).map(m=>String(m.id||'')).filter(id=>/^(gpt|o\d|chatgpt)/i.test(id)&&!/(audio|realtime|tts|transcribe|image|search|embedding|moderation|instruct)/i.test(id)).sort();
}
async function openaiRun(cfg,key,msgs,imgs,onText,json){
  const messages=[{role:'system',content:SYSTEM},...msgs.map(m=>({role:m.role,content:m.content}))];
  if(imgs.length){const last=messages[messages.length-1];last.content=[{type:'text',text:last.content},...await Promise.all(imgs.map(async b=>({type:'image_url',image_url:{url:`data:${b.type||'image/jpeg'};base64,${await b64(b)}`}})))]}
  const body={model:cfg.model,messages,stream:true};if(json)body.response_format={type:'json_object'};
  const r=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(body)}).catch(()=>{throw err("Couldn't reach OpenAI. Check your internet connection.")});
  if(!r.ok)throw await httpError(r,'OpenAI');
  let acc='';await sse(r,d=>{const t=d&&d.choices&&d.choices[0]&&d.choices[0].delta&&d.choices[0].delta.content;if(t){acc+=t;onText&&onText(acc)}});
  return acc;
}

/* ---------- Free tutor on this computer (WebLLM + WebGPU) ---------- */
let engP=null;
async function localModelId(size){
  const a=navigator.gpu&&await navigator.gpu.requestAdapter().catch(()=>null);
  if(!a)throw err("This browser or computer can't run the free tutor (it needs WebGPU: a recent Chrome or Edge on a computer with a graphics chip). You can connect your own AI key instead.");
  const ids=(LOCAL[size]||LOCAL.small).ids;return a.features&&a.features.has('shader-f16')?ids[0]:ids[1];
}
function engine(size){
  if(!engP)engP=(async()=>{
    const id=await localModelId(size),w=await import('./vendor/webllm/web-llm.mjs');
    const t=toast('Getting the free tutor ready…');
    try{return await w.CreateMLCEngine(id,{initProgressCallback:r=>t.set(r&&r.text?'Free tutor: '+String(r.text).slice(0,140):'Getting the free tutor ready…')})}
    finally{t.done()}
  })().catch(e=>{engP=null;throw e&&e.userMessage?e:err("The free tutor couldn't start on this computer"+(e&&e.message?': '+String(e.message).slice(0,160):'.')+' You can connect your own AI key instead.')});
  return engP;
}
// small models have a 4k-token window: keep the newest turns and the start and end of long ones
function fitLocal(msgs){
  const cut=(s,n)=>s.length<=n?s:s.slice(0,Math.round(n*.65))+'\n…\n'+s.slice(-Math.round(n*.35));
  const out=[];let room=9000;
  for(let i=msgs.length-1;i>=0&&room>400;i--){const c=cut(msgs[i].content,i===msgs.length-1?7000:Math.min(2000,room));out.unshift({role:msgs[i].role,content:c});room-=c.length}
  while(out.length&&out[0].role!=='user')out.shift();
  return out;
}
async function localRun(cfg,msgs,onText,json){
  const eng=await engine(cfg.size);
  const req={messages:[{role:'system',content:SYSTEM+' Keep answers short.'},...fitLocal(msgs)],stream:true,max_tokens:1200,temperature:json?0.2:0.6};
  // no response_format here: WebLLM 0.2.89's json_object grammar fails to start ("Cannot pass non-string to std::string");
  // sample.json already asks for bare JSON, parses it leniently and retries once.
  let acc='';const chunks=await eng.chat.completions.create(req);
  for await(const c of chunks){const t=c&&c.choices&&c.choices[0]&&c.choices[0].delta&&c.choices[0].delta.content;if(t){acc+=t;onText&&onText(acc)}}
  return acc;
}

/* ---------- the sample interface app.js uses ---------- */
function makeSample(cfg,key){
  const run=async(input,opts,json)=>{
    opts=opts||{};const msgs=turns(input);if(!msgs.length)throw err('Nothing to send.');
    const imgs=cfg.p==='local'?[]:(Array.isArray(opts.images)?opts.images.filter(b=>b instanceof Blob).slice(0,10):[]);
    const onText=typeof opts.onText==='function'?t=>{try{opts.onText({text:t})}catch(e){}}:null;
    if(cfg.p==='claude')return claudeRun(cfg,key,msgs,imgs,onText);
    if(cfg.p==='openai')return openaiRun(cfg,key,msgs,imgs,onText,json);
    return localRun(cfg,msgs,onText,json);
  };
  const sample=async(input,opts)=>({text:await run(input,opts,false)});
  sample.json=async(prompt,opts)=>{
    const p=String(prompt)+'\n\nReply with only the JSON object: no other text, no code fences.';
    for(let i=0;i<2;i++){const v=parseJson(await run(p,Object.assign({},opts,{onText:null}),true));if(v&&typeof v==='object')return v}
    throw err("The tutor's answer came back in the wrong shape. Try again"+(cfg.p==='local'?' (the free tutor is small, so a key-based AI does this better).':'.'));
  };
  sample.limits=async()=>({images:cfg.p==='local'?0:6});
  return sample;
}

/* ---------- read aloud: the browser's own voices, on-device ones only ---------- */
function makeTts(){
  if(!('speechSynthesis' in window)||typeof SpeechSynthesisUtterance!=='function')return null;
  const hs=new Set(),emit=s=>hs.forEach(h=>{try{h({state:s})}catch(e){}});
  const voice=()=>{const vs=speechSynthesis.getVoices().filter(v=>v.localService);return vs.find(v=>/^en(-|_|$)/i.test(v.lang)&&v.default)||vs.find(v=>/^en/i.test(v.lang))||vs[0]||null};
  return {
    speak(t){return new Promise(res=>{speechSynthesis.cancel();const v=voice();if(!v){emit('idle');return res()}
      const u=new SpeechSynthesisUtterance(String(t).slice(0,4000));u.voice=v;u.onstart=()=>emit('speaking');u.onend=u.onerror=()=>{emit('idle');res()};speechSynthesis.speak(u)})},
    stop(){speechSynthesis.cancel();emit('idle')},
    onState(h){hs.add(h);return()=>hs.delete(h)}
  };
}

/* ---------- small status toast (download progress for the free tutor) ---------- */
function toast(text){
  const el=document.createElement('div');el.className='aitoast';el.setAttribute('role','status');el.textContent=text;document.body.appendChild(el);
  return {set(t){el.textContent=t},done(){el.remove()}};
}

/* ---------- Tutor settings dialog ---------- */
function ui(){
  const cfg=store.get(),live=cfg&&PROVIDERS[cfg.p]&&(cfg.p==='local'||store.key());
  const btn=document.createElement('button');btn.type='button';btn.className='aibtn';btn.id='aiopen';
  btn.textContent=live?('AI tutor: '+PROVIDERS[cfg.p].name):'Connect a tutor';
  const pg=document.querySelector('.top .pg');if(pg)pg.appendChild(btn);
  const ab=document.getElementById('about'),abgo=document.getElementById('abgo');
  if(ab&&abgo){abgo.onclick=()=>{ab.hidden=false};document.getElementById('abx').onclick=()=>{ab.hidden=true}}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){const a=document.getElementById('ai');if(a)a.hidden=true;if(ab)ab.hidden=true}});
  const ov=document.getElementById('ai');if(!ov)return;
  const $=s=>ov.querySelector(s),key=$('#aikey'),sel=$('#aimodel'),msg=$('#aimsg');
  const pick=()=>(ov.querySelector('input[name=aip]:checked')||{}).value||'claude';
  function show(){
    const p=pick(),isLocal=p==='local';
    $('#aikeyw').hidden=isLocal;$('#ailocalw').hidden=!isLocal;
    if(!isLocal){const P=PROVIDERS[p];$('#aikeyl').textContent=`Your ${P.name} API key (${P.keyHint})`;const a=$('#aiget');a.href=P.keyUrl;a.textContent=`Get a ${P.name} key`;
      $('#aiagetxt').textContent=P.age;const tl=$('#aiterms');tl.href=P.terms;tl.textContent=`Read ${P.name}'s terms`;$('#aiage').checked=false}
    msg.textContent='';
  }
  function fillModels(ids,want){
    sel.textContent='';for(const id of ids){const o=document.createElement('option');o.value=id;o.textContent=id;sel.appendChild(o)}
    if(ids.includes(want))sel.value=want;sel.disabled=!ids.length;$('#aisave').disabled=!ids.length;
  }
  btn.onclick=()=>{
    const c=store.get();
    if(c){const r=ov.querySelector(`input[name=aip][value="${c.p}"]`);if(r)r.checked=true;$('#airem').checked=c.remember!==false;
      if(c.p==='local'){const s=ov.querySelector(`input[name=aisize][value="${c.size==='better'?'better':'small'}"]`);if(s)s.checked=true}
      else{key.value=store.key();fillModels(c.model?[c.model]:[],c.model)}}
    else{fillModels([],'');key.value=''}
    show();$('#aiforget').hidden=!c;ov.hidden=false;
  };
  ov.addEventListener('change',e=>{if(e.target.name==='aip'){fillModels([],'');show()}});
  key.addEventListener('input',()=>fillModels([],''));
  $('#aix').onclick=()=>{ov.hidden=true};
  $('#aicheck').onclick=async()=>{
    const p=pick(),k=key.value.trim();if(!k){msg.textContent='Paste your key first.';return}
    if(k.length>300||/\s/.test(k)){msg.textContent="That doesn't look like an API key.";return}
    msg.textContent='Checking your key…';$('#aicheck').disabled=true;
    try{
      const ids=p==='claude'?await claudeModels(k):await openaiModels(k);
      if(!ids.length)throw err('Your key works, but no chat models came back for it.');
      const prev=store.get(),want=prev&&prev.p===p&&prev.model?prev.model:(p==='claude'?CLAUDE_DEFAULT:'');
      fillModels(ids,want);msg.textContent='Your key works. Pick a model, then Save.';
    }catch(e){msg.textContent=e&&e.userMessage||'Checking the key failed.'}
    $('#aicheck').disabled=false;
  };
  $('#aisave').onclick=()=>{
    const p=pick();if(p==='local')return;
    const k=key.value.trim();if(!k||!sel.value){msg.textContent='Check your key and pick a model first.';return}
    if(!$('#aiage').checked){msg.textContent='Tick the box to confirm your age and that you agree to the terms.';return}
    store.save({p,model:sel.value,remember:$('#airem').checked},k);location.reload();
  };
  $('#ailocalgo').onclick=async()=>{
    const size=(ov.querySelector('input[name=aisize]:checked')||{}).value==='better'?'better':'small';
    try{await localModelId(size)}catch(e){msg.textContent=e.userMessage;return}
    store.save({p:'local',size,remember:true},'');location.reload();
  };
  $('#aiforget').onclick=async()=>{
    const c=store.get();store.clear();
    if(c&&c.p==='local'){try{const w=await import('./vendor/webllm/web-llm.mjs');for(const s of Object.values(LOCAL))for(const id of s.ids)await w.deleteModelAllInfoInCache(id).catch(()=>{})}catch(e){}}
    location.reload();
  };
}

window.claude={use:async name=>{
  if(name==='tts')return makeTts();
  if(name!=='sample')return null; // no accounts, no cloud storage, no microphone: everything stays in this browser
  const cfg=store.get();if(!cfg||!PROVIDERS[cfg.p])return null;
  if(cfg.p==='local')return makeSample(cfg,'');
  const k=store.key();return k?makeSample(cfg,k):null;
}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ui);else ui();
})();
