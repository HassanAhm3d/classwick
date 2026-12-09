/* Classwick (public site): the start page and the on-device sign-in.
   - First visit: a start page explains what Classwick is and lets the visitor pick a subject.
     Picking one just clicks that subject's tab, so app.js does the real switching.
   - "Sign-in" means a first name remembered in this browser. There's no password and no server, so nobody
     else (including whoever runs the site) ever sees it. Coming back greets them by name.
   - Sign out erases everything Classwick saved in this browser, for shared computers. */
(function(){
'use strict';
const FLAG='classwick-welcomed',ME='classwick-me';
// everything Classwick keeps in this browser (app data, start page, name, tutor choice and key)
const ALL_KEYS=['my-math-class-v1',FLAG,ME,'classwick-ai','classwick-ai-key'];
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const cleanName=s=>String(s||'').replace(/[\u0000-\u001f\u007f<>]/g,'').replace(/\s+/g,' ').trim().slice(0,40);
const myName=()=>{try{const v=JSON.parse(ls.get(ME)||'null');return v&&typeof v.name==='string'?cleanName(v.name):''}catch(e){return ''}};
const $=id=>document.getElementById(id);

function ui(){
  const w=$('welcome');if(!w)return;

  // real lesson counts from the built-in lessons
  const tpl=$('lessons');
  if(tpl){const n={};tpl.content.querySelectorAll('section').forEach(s=>{const c=s.dataset.course||'math';n[c]=(n[c]||0)+1});
    w.querySelectorAll('small[data-n]').forEach(el=>{const k=n[el.dataset.n];if(k)el.textContent=k+' lessons'})}

  // header: greeting, Start page, Sign out
  const pg=document.querySelector('.top .pg');
  const who=$('who');
  function greet(){const nm=myName();if(who){if(nm){who.textContent=`Hi, ${nm}. Welcome back!`;who.hidden=false}else{who.textContent='';who.hidden=true}}}
  const mk=(id,text,fn)=>{const b=document.createElement('button');b.type='button';b.className='aibtn';b.id=id;b.textContent=text;b.onclick=fn;if(pg)pg.appendChild(b);return b};
  mk('welopen','Start page',()=>show());
  mk('soopen','Sign out',()=>{$('somsg').textContent='';$('signout').hidden=false;$('sogo').focus()});
  greet();

  let back=null;
  function show(){
    back=document.activeElement;const nm=myName();
    $('welsign').hidden=!!nm;$('welback').hidden=!nm;$('welwho').textContent=nm;
    w.hidden=false;document.body.classList.add('welon');w.scrollTop=0;
    const f=nm?w.querySelector('.welc'):$('welname');if(f)f.focus({preventScroll:true});
  }
  function hide(){w.hidden=true;document.body.classList.remove('welon');ls.set(FLAG,'1');if(back&&back.focus)try{back.focus()}catch(e){}}
  function choose(c){
    const nm=cleanName($('welname').value);
    if(nm&&!myName())ls.set(ME,JSON.stringify({name:nm}));
    greet();hide();window.scrollTo(0,0);
    if(c==='own'){
      const add=$('addcls');
      if(add&&add.offsetParent)add.click();                 // a tutor is connected: open "Add a class"
      else{const t=$('aiopen');if(t)t.click()}               // no tutor yet: connect one first
      return;
    }
    const tab=document.querySelector(`#tabs button[data-c="${c}"]`);if(tab)tab.click();
  }
  w.addEventListener('click',e=>{const b=e.target.closest('.welc');if(b)choose(b.dataset.c)});
  $('welname').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const f=w.querySelector('.welc');if(f)f.focus()}});
  $('welabout').onclick=()=>{const a=$('about');if(a)a.hidden=false};
  $('welout').onclick=()=>{$('somsg').textContent='';$('signout').hidden=false;$('sogo').focus()};

  // sign out = erase this browser's copy
  const so=$('signout');
  $('sox').onclick=()=>{so.hidden=true};
  $('sobk').onclick=()=>{const b=$('bkdl');if(b){b.click();$('somsg').textContent='Your backup is downloading. Keep the file somewhere safe, then sign out.'}};
  $('sogo').onclick=()=>{
    for(const k of ALL_KEYS){try{localStorage.removeItem(k)}catch(e){}}
    try{sessionStorage.removeItem('classwick-ai-key')}catch(e){}
    location.reload();
  };
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(!so.hidden)so.hidden=true;   // the start page itself stays until a subject is picked
  });

  if(ls.get(FLAG)!=='1')show();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ui);else ui();
})();
