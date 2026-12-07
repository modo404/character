/* 캐릭터 서랍 · 로그 저장소 (logs.js)
   캐릭터 서랍(index.html)이 로그 탭을 처음 열 때(또는 첫 화면을 그린 뒤 한가할 때) 불러와요.
   index.html의 도구($, esc, sheet, toast, st, store, byId, titleOf …)를 그대로 써요.

   저장 자리
   - 목록 정보(제목·날짜·태그·메모·연결·구절): localStorage  KEY+'.logs'
   - 본문(긴 글):                           IndexedDB 'characterDrawerLogs' (이 기기)
   - 로그인하면 Firestore와 주고받아요:
       users/{uid}/logs/{id}         {m: 목록 정보 JSON, updated, deleted}
       users/{uid}/logbody/{id~n}    {t: 본문 조각(25만 자씩), updated}
     목록은 실시간으로 받고, 본문은 그 로그를 열 때만 받아요. */
(()=>{'use strict';
const LKEY=KEY+'.logs',LUI=KEY+'.logs.ui',LSK=KEY+'.logs.sync',PART=250000;
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const fmtD=s=>s?s.replace(/-/g,'.'):'';
const okDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)?s:'';
const normQ=q=>({id:str(q.id)||uid(),k:Number.isFinite(+q.k)?+q.k:-1,t:str(q.t).slice(0,1200),at:+q.at||Date.now()});
function normM(m){m=m||{};return {id:str(m.id)||uid(),title:str(m.title).slice(0,200),date:okDate(str(m.date)),
  tags:[...new Set(arr(m.tags).map(str).filter(Boolean))].slice(0,30),memo:str(m.memo).slice(0,4000),
  refs:[...new Set(arr(m.refs).map(str).filter(Boolean))],quotes:arr(m.quotes).filter(q=>q&&q.t).map(normQ),
  pre:m.pre==null?undefined:str(m.pre).slice(0,200),len:+m.len||0,parts:+m.parts||0,bupd:+m.bupd||0,created:+m.created||Date.now(),updated:+m.updated||Date.now()}}

let L=[];try{L=arr(JSON.parse(localStorage.getItem(LKEY)||'[]')).map(normM)}catch(e){}
let U={sort:'date',ls:'pre',lv:'list',ref:'',tag:'',notr:false};try{Object.assign(U,JSON.parse(localStorage.getItem(LUI)||'{}'))}catch(e){}
/* 보기 설정 (이 기기에 저장) */
const LOOK0={fs:'m',lh:'m',gap:'m',sw:'m',nar:'mute',dlg:'face',wc:'off',trs:'s',q:'keep',trp:'none',sep:'colon'};
const LOOKS=[['#','모양'],
  ['fs','글자 크기',[['s','작게'],['m','보통'],['l','크게']]],
  ['lh','줄 간격',[['s','좁게'],['m','보통'],['l','넓게']]],
  ['gap','문단 사이',[['s','좁게'],['m','보통'],['l','넓게']]],
  ['sw','나레이션↔대사',[['s','좁게'],['m','보통'],['l','넓게']]],
  ['nar','나레이션',[['mute','회색'],['ital','회색 기울임'],['ink','검정']]],
  ['dlg','대사',[['face','얼굴+이름'],['name','이름 위'],['inline','이름: 대사']]],
  ['wc','이름 색',[['off','검정'],['on','캐릭터 색']]],
  ['trs','번역',[['s','작게'],['m','본문 크기'],['hide','숨기기']]],
  ['#','부호'],
  ['q','대사 따옴표',[['keep','"그대로"'],['none','없애기'],['curly','“ ”'],['kagi','「 」'],['dkagi','『 』']]],
  ['trp','번역 괄호',[['none','없애기'],['paren','( )']]],
  ['sep','이름 뒤',[['colon','이름:'],['space','이름'],['bar','이름 |']]]];
U.look=Object.assign({},LOOK0,U.look||{});if(U.notr){U.look.trs='hide';delete U.notr}
const FS={s:13,m:14,l:15.5},LH={s:1.6,m:1.8,l:2.05},GAP={s:0,m:6,l:14},SW={s:6,m:18,l:30};
const QW={none:['',''],curly:['“','”'],kagi:['「','」'],dkagi:['『','』']};
const qx=t=>{const w=QW[U.look.q];return w?str(t).replace(/["“”]([^"“”\n]*)["“”]/g,(_,x)=>w[0]+x+w[1]):str(t)};
const trx=t=>U.look.trp==='paren'?'('+t+')':t;
function lookAttr(){const k=U.look;return `class="lgin lk-nar-${k.nar} lk-dlg-${k.dlg} lk-wc-${k.wc} lk-tr-${k.trs} lk-sep-${k.sep}" style="--lfs:${FS[k.fs]||14}px;--llh:${LH[k.lh]||1.8};--lgap:${GAP[k.gap]??6}px;--lsw:${SW[k.sw]??18}px"`}
let S={uid:'',dirty:{},bdirty:{},gone:{},parts:{},up:{}};try{Object.assign(S,JSON.parse(localStorage.getItem(LSK)||'{}'))}catch(e){}
const saveU=()=>{try{localStorage.setItem(LUI,JSON.stringify(U))}catch(e){}};
const saveS=()=>{try{localStorage.setItem(LSK,JSON.stringify(S))}catch(e){}};
const saveL=()=>{try{localStorage.setItem(LKEY,JSON.stringify(L))}catch(e){toast('저장 공간이 꽉 찼어요')}};
const byLog=id=>L.find(x=>x.id===id);
function touch(m){m.updated=Date.now();S.dirty[m.id]=1;saveL();saveS();syncSoon()}

/* ---------- 본문 (IndexedDB) ---------- */
const MEM=new Map();
const idb=(()=>{let p=null;
  const open=()=>p||(p=new Promise((res,rej)=>{try{const r=indexedDB.open('characterDrawerLogs',1);r.onupgradeneeded=()=>r.result.createObjectStore('b');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}}));
  const run=(mode,fn)=>open().then(db=>new Promise((res,rej)=>{const t=db.transaction('b',mode),q=fn(t.objectStore('b'));t.oncomplete=()=>res(q.result);t.onerror=()=>rej(t.error)}));
  return {get:k=>MEM.has(k)?Promise.resolve(MEM.get(k)):run('readonly',s=>s.get(k)).then(v=>{if(v)MEM.set(k,v);return v}).catch(()=>undefined),
    set:(k,v)=>{MEM.set(k,v);return run('readwrite',s=>s.put(v,k)).catch(()=>{})},
    del:k=>{MEM.delete(k);return run('readwrite',s=>s.delete(k)).catch(()=>{})}}})();
async function localBody(id){const r=await idb.get(id);return r?str(r.t):null}
// null = 이 기기에도 없고 받아 올 수도 없음
async function getBody(m){const r=await idb.get(m.id);if(r&&(!m.bupd||r.upd>=m.bupd))return str(r.t);
  if(CUR&&fdb&&m.parts){try{const ds=await Promise.all(Array.from({length:m.parts},(_,n)=>udoc('logbody',m.id+'~'+n).get()));
      if(ds.every(d=>d.exists)){const t=ds.map(d=>str(d.data().t)).join('');idb.set(m.id,{t,upd:m.bupd});if(m.pre===undefined){m.pre=mkPre(t);saveL()}return t}}catch(e){console.warn(e)}}
  if(r)return str(r.t);return m.len||m.parts?null:''}
function setBody(m,t){const upd=Date.now();idb.set(m.id,{t,upd});m.bupd=upd;m.len=t.length;m.pre=mkPre(t);S.bdirty[m.id]=1}
// 목록 미리보기용 첫 줄 (대사면 '이름: 대사')
function mkPre(t){const b=parse(str(t).slice(0,4000)).find(x=>x.t!=='hr');return b?((b.t==='d'?b.who+': ':'')+b.txt).replace(/\*+/g,'').replace(/\s+/g,' ').trim().slice(0,200):''}
let preBusy=false;
async function backfillPre(){if(preBusy)return;const need=L.filter(m=>m.pre===undefined&&(m.len||m.parts));if(!need.length)return;preBusy=true;let ch=false;
  for(const m of need){const t=await localBody(m.id);if(t!=null){m.pre=mkPre(t);ch=true}else m.pre=undefined}
  preBusy=false;if(ch){saveL();if(st.kind==='log'&&!V)render()}}

/* ---------- 동기화 ---------- */
let unsub=null,sT=0,sBusy=false,sAgain=false;
function auth(u){if(unsub){try{unsub()}catch(e){}unsub=null}if(!u||!fdb)return;
  if(S.uid!==u.uid){S={uid:u.uid,dirty:{},bdirty:{},gone:{},parts:{},up:{}};L.forEach(m=>{S.dirty[m.id]=1;S.bdirty[m.id]=1});saveS()}
  let first=true;
  unsub=fdb.collection('users').doc(u.uid).collection('logs').onSnapshot(snap=>{let ch=false;
    snap.docChanges().forEach(c=>{if(c.type==='removed')return;const d=c.doc.data()||{},id=c.doc.id,k=L.findIndex(x=>x.id===id),loc=L[k];
      if(d.deleted){if(loc&&!(S.dirty[id]&&loc.updated>d.updated)){if(V&&V.id===id){closeLog(true)}L.splice(k,1);idb.del(id);ch=true}delete S.up[id];return}
      S.up[id]=1;if(loc&&loc.updated>=d.updated)return;if(V&&V.edit&&V.id===id)return;
      let m;try{m=normM(JSON.parse(d.m))}catch(e){return}
      if(k>=0)L[k]=m;else L.push(m);delete S.dirty[id];delete S.bdirty[id];S.parts[id]=m.parts;ch=true});
    if(ch){saveL();saveS();refresh()}
    if(first){first=false;syncNow()}},
    e=>{console.warn(e);if(e.code==='permission-denied')toast('로그를 계정에 저장할 권한이 없어요 (Firestore 규칙 확인)')})}
function syncSoon(){if(!CUR)return;clearTimeout(sT);sT=setTimeout(syncNow,1500)}
async function syncNow(){if(!CUR||!fdb)return;if(sBusy){sAgain=true;return}sBusy=true;
  try{
    for(const id of Object.keys(S.gone)){const n=S.gone[id]||1;
      await udoc('logs',id).set({m:'',deleted:true,updated:Date.now()});
      for(let i=0;i<n;i++)await udoc('logbody',id+'~'+i).delete().catch(()=>{});
      delete S.gone[id];delete S.parts[id];saveS()}
    for(const id of Object.keys(S.dirty)){const m=byLog(id);if(!m){delete S.dirty[id];continue}
      if(S.bdirty[id]){const bu=m.bupd,t=await localBody(id);
        if(t!=null){const ps=[];for(let i=0;i===0||i<t.length;i+=PART)ps.push(t.slice(i,i+PART));
          for(let n=0;n<ps.length;n++)await udoc('logbody',id+'~'+n).set({t:ps[n],updated:bu});
          for(let n=ps.length;n<(S.parts[id]||0);n++)await udoc('logbody',id+'~'+n).delete().catch(()=>{});
          m.parts=ps.length;S.parts[id]=ps.length}
        if(m.bupd===bu)delete S.bdirty[id]}
      const up=m.updated;await udoc('logs',id).set({m:JSON.stringify(m),updated:up,deleted:false});S.up[id]=1;
      const now=byLog(id);if(now&&now.updated===up)delete S.dirty[id];saveS();saveL()}
  }catch(e){console.warn(e);if(e&&e.code==='permission-denied')toast('로그를 계정에 저장할 권한이 없어요 (Firestore 규칙 확인)')}
  sBusy=false;if(sAgain){sAgain=false;syncSoon()}}
window.addEventListener('online',syncSoon);
function delLog(id){const k=L.findIndex(x=>x.id===id);if(k<0)return;L.splice(k,1);idb.del(id);delete S.dirty[id];delete S.bdirty[id];
  if(S.up[id]||S.parts[id])S.gone[id]=S.parts[id]||1;delete S.up[id];saveL();saveS();syncSoon()}

/* ---------- 로그 글 나누기 ----------
   *나레이션*  /  이름 | "대사"<br><sub>(번역)</sub>  형식을 알아서 나눠요. 그 밖의 줄은 문단 그대로. */
function decodeEnt(t){return t.replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&')}
function parse(raw){
  let t=str(raw).replace(/\r\n?/g,'\n').replace(/<br\s*\/?>/gi,'\n');
  t=t.replace(/<sub>([\s\S]*?)<\/?sub>/gi,(_,x)=>'\n\u0001'+x.replace(/\s*\n\s*/g,' ').trim()+'\n');
  t=decodeEnt(t.replace(/<\/?[a-z][^>]*>/gi,''));
  const B=[];
  for(let line of t.split('\n')){line=line.trim();if(!line)continue;
    if(line[0]==='\u0001'){let tr=line.slice(1).trim();const pm=tr.match(/^\(([\s\S]*)\)$/);if(pm)tr=pm[1].trim();if(!tr)continue;
      const p=B[B.length-1];if(p&&p.t!=='hr'){p.tr=p.tr?p.tr+'\n'+tr:tr}else B.push({t:'p',txt:tr});continue}
    if(/^(-{3,}|\*{3,}|_{3,}|={3,})$/.test(line)){B.push({t:'hr'});continue}
    const dm=line[0]!=='*'&&line.match(/^([^|｜*"“”「」『』]{1,40}?)\s*[|｜]\s*(.+)$/);
    if(dm){B.push({t:'d',who:dm[1].replace(/\*\*/g,'').trim(),txt:dm[2].trim()});continue}
    if(line.length>2&&line[0]==='*'&&line[1]!=='*'&&line.endsWith('*')&&!line.slice(1,-1).includes('*')){B.push({t:'n',txt:line.slice(1,-1).trim()});continue}
    B.push({t:'p',txt:line})}
  return B}
const plain=b=>!b||b.t==='hr'?'':((b.t==='d'?b.who+': ':'')+b.txt+(b.tr?'\n'+b.tr:'')).replace(/\*+/g,'');
const cleanText=B=>B.map(b=>b.t==='hr'?'---':b.t==='d'?`${b.who}: ${b.txt}${b.tr?'\n'+b.tr:''}`:b.t==='n'?b.txt+(b.tr?'\n'+b.tr:''):b.txt+(b.tr?'\n'+b.tr:'')).join('\n\n');
const inl=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\*([^*\n]+?)\*/g,'<span class="ni">$1</span>').replace(/~~(.+?)~~/g,'<s>$1</s>');

/* ---------- 캐릭터 연결 ---------- */
const nz=s=>str(s).replace(/\s+/g,'').toLowerCase();
function related(id){const it=byId(id);const s=new Set([id]);if(it&&it.kind==='char')store.items.forEach(p=>{if(p.kind==='pair'&&p.members.some(m=>m.ref===id))s.add(p.id)});return s}
const linked=(m,id)=>{const s=related(id);return m.refs.some(r=>s.has(r))};
function countFor(id){return L.filter(m=>linked(m,id)).length}
function speakerFn(m){const mine=[];m.refs.forEach(r=>{const it=byId(r);if(!it)return;if(it.kind==='char')mine.push(it);else it.members.forEach(x=>{const c=x.ref&&byId(x.ref);if(c)mine.push(c)})});
  const all=store.items.filter(i=>i.kind==='char'),cache=new Map();
  return who=>{const w=nz(who);if(!w)return null;if(cache.has(w))return cache.get(w);
    let c=mine.find(x=>nz(x.name)===w)||all.find(x=>nz(x.name)===w)||(w.length>1&&mine.find(x=>{const n=nz(x.name);return n.length>1&&(n.includes(w)||w.includes(n))}))||null;
    cache.set(w,c);return c}}
function av(i,s){const f=face(i);return `<i class="lav" style="width:${s}px;height:${s}px;${f?'':paint(cardCol(i))}">${f?`<img src="${esc(f)}" alt="" loading="lazy">`:ini(titleOf(i))}</i>`}

/* ---------- 화면 준비 ---------- */
let ready=false,V=null,bT=0;
const CSS=`
.lgrid{display:block!important;padding:0 16px 120px}
.lrow{display:flex;gap:12px;align-items:flex-start;width:100%;border:0;background:none;text-align:left;padding:12px 0;border-bottom:1px solid var(--line)}
.lavs{display:flex;flex:none;min-width:34px;padding-top:2px}
.lav{display:grid;place-items:center;flex:none;border-radius:50%;overflow:hidden;font-style:normal;font-size:11px;font-weight:600;line-height:1}
.lavs .lav{border:2px solid var(--bg)}.lavs .lav+.lav{margin-left:-11px}
.lav img{width:100%;height:100%;object-fit:cover}
.hideimg .lav img{visibility:hidden}
.ltx{flex:1;display:flex;flex-direction:column;gap:3px}
.ltx b{font-size:15px;line-height:1.4}
.ltx small{font-size:12px;color:var(--mute);line-height:1.5}
.ltx .lmemo{color:var(--ink);opacity:.8;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-wrap}
.lpv{align-items:center;gap:12px;padding:11px 0;border-bottom:0}
.lbig{position:relative;width:46px;height:46px;flex:none;display:grid;place-items:center}
.lbig.two .lav{position:absolute}.lbig.two .lav:first-child{left:0;top:0}.lbig.two .lav:last-child{right:0;bottom:0;border:2px solid var(--bg)}
.lt1{display:flex;align-items:baseline;gap:8px;min-width:0}.lt1 b{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lt1 small{flex:none;font-size:11px}
.ltx{min-width:0}
.lpre1{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px!important}
.lnum{gap:14px;padding:13px 0}
.lno{width:22px;flex:none;font-size:13px;color:var(--mute);font-variant-numeric:tabular-nums;padding-top:1px}
.lpre2{font-size:13px!important;line-height:1.65!important;color:var(--ink)!important;opacity:.72;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.lgrp{margin-bottom:22px}
.lgh{display:flex;align-items:center;gap:10px;padding:4px 0 6px;border-bottom:1px solid var(--line)}
.lgh b{font-size:14px}.lgh small{font-size:12px;color:var(--mute)}
.lgh .lavs{min-width:0}
.qcard{display:block;width:100%;border:0;background:var(--soft);border-radius:12px;padding:12px 14px;text-align:left;margin:0 0 10px}
.qcard p{margin:0;font-size:14px;line-height:1.75;white-space:pre-wrap}
.qcard small{display:block;margin-top:6px;font-size:12px;color:var(--mute)}
#lg{position:fixed;inset:0;z-index:9;background:var(--bg);overflow:auto;display:none;overscroll-behavior:contain}
#lg.open{display:block}
.lgin{max-width:720px;margin:0 auto;padding-bottom:150px;min-height:100%;--nar:light-dark(#5e5e5e,#a6a6a6)}
.lgbar{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:6px;padding:8px 10px;background:color-mix(in srgb,var(--bg) 92%,transparent);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.lgbar .sp{flex:1}
.lgbtn{height:36px;padding:0 15px;border-radius:18px;border:1px solid var(--line);background:none;font-size:13px;font-weight:600}
.lgbtn.pri{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.lsv{font-size:11px;color:var(--mute);white-space:nowrap}
.lghd{padding:4px 24px 18px;border-bottom:1px solid var(--line)}
.lgt{margin:0;font-size:19px;line-height:1.4;font-weight:700;letter-spacing:-.01em;overflow-wrap:anywhere}
.lgm{display:flex;flex-wrap:wrap;align-items:center;gap:2px 8px;margin-top:6px;font-size:12px;color:var(--mute)}
.lgm .lnk{font-size:12px;color:var(--ink)}
.lgtags{margin:4px 0 0;font-size:12px;color:var(--mute)}
.lgmemo{margin:12px 0 0;font-size:13px;line-height:1.7;white-space:pre-wrap;background:var(--soft);border-radius:10px;padding:10px 12px}
.lgbody{padding:16px 24px 0;font-size:var(--lfs,14px);line-height:var(--llh,1.8)}
.lgbody .none{padding:40px 0;text-align:center;color:var(--mute);font-size:13px}
.ln{position:relative;margin:0 -10px;padding:5px 10px;border-radius:10px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.ln+.ln{margin-top:var(--lgap,6px)}
.ln p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
.ln.n p,.ln .ni{color:var(--nar)}
.ln.d{display:flex;gap:10px;align-items:flex-start}
.ln.d>div{flex:1}
.ln.d>.lav{margin-top:3px}
.ln .who{display:block;font-size:12px;font-weight:700;line-height:1.5}
.ln .tr{margin-top:0;font-size:calc(var(--lfs,14px) - 1.5px);line-height:calc(var(--lfs,14px) * var(--llh,1.8));color:var(--mute)}
.ln.lsw{margin-top:var(--lsw,18px)}
.lk-tr-m .ln .tr{font-size:inherit;line-height:inherit}
.lk-tr-hide .ln .tr{display:none}
.lk-nar-ital .ln.n p,.lk-nar-ital .ln .ni{font-style:italic}
.lk-nar-ink .ln.n p,.lk-nar-ink .ln .ni{color:var(--ink)}
.lk-dlg-name .ln .who{margin-bottom:5px}
.lk-dlg-name .ln.d>.lav,.lk-dlg-inline .ln.d>.lav{display:none}
.lk-dlg-inline .ln.d .who{display:inline;font-size:inherit;line-height:inherit;margin-right:.45em}
.lk-dlg-inline.lk-sep-colon .ln.d .who::after{content:':'}
.lk-dlg-inline.lk-sep-bar .ln.d .who::after{content:'  |';white-space:pre;font-weight:400;color:var(--mute)}
.lk-dlg-inline .ln.d>div>p:not(.tr){display:inline}
.lk-wc-on .ln .who{color:color-mix(in srgb,var(--wc,var(--ink)) 80%,var(--ink))}
.lkrow{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--line);font-size:14px}
.lkrow:last-child{border-bottom:0}
.lkrow .seg{margin-left:auto;flex-wrap:wrap;justify-content:flex-end}
.lkrow>span{flex:none}
.lkh{font-size:12px;color:var(--mute);font-weight:700;margin:14px 0 2px}
.lktop{position:sticky;top:-18px;z-index:2;margin:-18px -18px 0;padding:18px 18px 10px;background:var(--bg);border-bottom:1px solid var(--line)}
.lktop h2{margin-bottom:10px}
.lkpv{border:1px solid var(--line);border-radius:12px;max-height:32vh;overflow:auto}
.lkpv .lgin{min-height:0;padding:0}.lkpv .lgbody{padding:12px 16px}
.ln.q{background:var(--soft)}
.ln.q::after{content:'';position:absolute;right:9px;top:12px;width:5px;height:5px;border-radius:50%;background:var(--ink)}
.ln.sel{box-shadow:inset 0 0 0 1px var(--ink)}
.lhr{border:0;border-top:1px solid var(--line);margin:20px 0}
.lgpre{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.7 ui-monospace,Menlo,monospace}
#lg .tabs[hidden]{display:none}
.lged textarea,.lged input{display:block;width:100%;border:0;background:none;padding:0;resize:none;outline:none;overflow:hidden;color:var(--ink);font:inherit}
.lged textarea.lgt{font-size:19px;font-weight:700;line-height:1.4}
.lged .lgm{margin-top:8px}
.lref{display:inline-flex;align-items:center;gap:5px;color:var(--ink)}
.lref .x{width:20px;height:20px;font-size:14px}
.lpick{border:0;background:var(--soft);border-radius:999px;height:26px;padding:0 10px;font-size:12px;color:var(--ink);font-weight:600}
.lsug{margin-top:6px;font-size:12px;color:var(--mute);display:flex;flex-wrap:wrap;gap:2px 10px;align-items:center}
.lsug:empty{display:none}
.ladd{border:0;background:none;padding:0;font-size:12px;color:var(--ink);text-decoration:underline;text-underline-offset:3px}
.lged textarea.lgmemo{background:var(--soft);margin-top:12px;padding:10px 12px;border-radius:10px;font-size:13px;line-height:1.7}
.lged .lgmemo:placeholder-shown{background:none;padding-left:0;padding-right:0}
.lgtool{display:flex;align-items:center;gap:14px;font-size:12px;color:var(--mute);margin:0 0 8px}
.lgtool .sp{flex:1}
.lgtool .ladd{color:var(--mute)}
.lged textarea.lgraw{font-size:14px;line-height:1.8;min-height:40vh}
.lgtail{margin:28px 0 0;padding-top:12px;border-top:1px solid var(--line);font-size:12px;color:var(--mute)}
.lged input.lgtags{font-size:12px;color:var(--ink)}
.lpk .ck{gap:10px}.lpk .ck small{margin-left:auto;color:var(--mute);font-size:12px}
@media(min-width:800px){.lghd,.lgbody{padding-left:40px;padding-right:40px}}
`;
function ensureUI(){if(ready)return;ready=true;
  const s=document.createElement('style');s.textContent=CSS;document.head.appendChild(s);
  const g=document.createElement('section');g.id='lg';g.setAttribute('aria-label','로그');document.body.appendChild(g);
  document.addEventListener('click',onClick);
  document.addEventListener('change',e=>{if(e.target.id==='lsort'){U.sort=e.target.value;saveU();render()}if(e.target.id==='lstyle'){U.ls=e.target.value;saveU();render()}});
  g.addEventListener('input',onInput);
  window.addEventListener('pagehide',flushBody);document.addEventListener('visibilitychange',()=>{if(document.hidden)flushBody()});}

/* ---------- 목록 ---------- */
function visible(){const q=str(st.q).toLowerCase();
  return L.filter(m=>(!U.ref||linked(m,U.ref))&&(!U.tag||m.tags.includes(U.tag))&&(!q||[m.title,m.memo,...m.tags,...m.refs.map(r=>{const i=byId(r);return i?titleOf(i):''}),...m.quotes.map(x=>x.t)].join(' ').toLowerCase().includes(q)))
    .sort((a,b)=>U.sort==='name'?(a.title||'~').localeCompare(b.title||'~','ko'):U.sort==='upd'?b.updated-a.updated:b.created-a.created)}
const gkey=m=>m.refs.filter(r=>byId(r)).sort().join('+');
function bigAv(its){if(!its.length)return `<span class="lbig"><i class="lav" style="width:44px;height:44px;${paint('')}">·</i></span>`;
  if(its.length===1)return `<span class="lbig">${av(its[0],44)}</span>`;
  return `<span class="lbig two">${av(its[0],32)}${av(its[1],32)}</span>`}
function rowHtml(m,no){const its=m.refs.map(byId).filter(Boolean),tit=esc(m.title||'제목 없는 로그'),q=m.quotes.length?`구절 ${m.quotes.length}`:'';
  const line=m.pre?esc(qx(m.pre)):m.memo?esc(m.memo):m.tags.length?esc(m.tags.map(t=>'#'+t).join(' ')):'';
  if(U.ls==='num'){const meta=[its.map(i=>titleOf(i)||'이름 없음').join(' · '),m.tags.map(t=>'#'+t).join(' '),q].filter(Boolean).join(' · ');
    return `<button class="lrow lnum" data-log="${esc(m.id)}"><span class="lno">${String(no).padStart(2,'0')}</span><span class="ltx"><b>${tit}</b>${m.pre||m.memo?`<small class="lpre2">${esc(qx(m.pre||m.memo))}</small>`:''}${meta?`<small>${esc(meta)}</small>`:''}</span></button>`}
  return `<button class="lrow lpv" data-log="${esc(m.id)}">${bigAv(its)}<span class="ltx"><span class="lt1"><b>${tit}</b>${q?`<small>${q}</small>`:''}</span>${line?`<small class="lpre1">${line}</small>`:''}</span></button>`}
function listHtml(list){
  if(U.sort!=='group'){const asc=list.slice().sort((a,b)=>a.created-b.created),no=new Map(asc.map((m,i)=>[m.id,i+1]));return list.map(m=>rowHtml(m,no.get(m.id))).join('')}
  const G=new Map();list.forEach(m=>{const k=gkey(m);if(!G.has(k))G.set(k,[]);G.get(k).push(m)});
  const keys=[...G.keys()].sort((a,b)=>!a?1:!b?-1:G.get(b).length-G.get(a).length||a.localeCompare(b));
  return keys.map(k=>{const ms=G.get(k).sort((a,b)=>b.created-a.created),its=k?ms[ms.length-1].refs.map(byId).filter(Boolean):[];
    const name=its.length?its.map(i=>titleOf(i)||'이름 없음').join(' × '):'연결 없음',n=ms.length;
    return `<section class="lgrp"><div class="lgh"><span class="lavs">${its.slice(0,3).map(i=>av(i,26)).join('')}</span><b>${esc(name)}</b><small>${n}</small></div>${ms.map((m,i)=>rowHtml(m,n-i)).join('')}</section>`}).join('')}
function render(){ensureUI();
  document.querySelectorAll('#tabbar [data-a=kind]').forEach(x=>x.classList.toggle('on',x.dataset.v==='log'));
  if(U.ref&&!byId(U.ref))U.ref='';const it=U.ref&&byId(U.ref);
  $('#ltitle').textContent=it?(titleOf(it)||'이름 없음')+' · 로그':'로그';
  const fc=(U.ref?1:0)+(U.tag?1:0);$('#fltBtn').classList.toggle('on',!!fc);
  const fb=$('#fbar');fb.hidden=!fc;if(fc)fb.innerHTML=`<span>필터 · ${esc([it&&(titleOf(it)||'이름 없음')+(it.kind==='char'?' (페어 포함)':''),U.tag&&'#'+U.tag].filter(Boolean).join(' · '))}</span><button data-la="fclear">해제</button>`;
  const list=visible(),qv=U.lv==='quote';
  const qs=qv?list.flatMap(m=>m.quotes.slice().sort((a,b)=>a.k-b.k).map(q=>({m,q}))):[];
  $('#r2').innerHTML=`<span>${qv?'구절 '+qs.length:'로그 '+list.length} ·</span><select id="lsort" aria-label="정렬">${[['date','등록순'],['upd','최근 수정순'],['name','제목순'],['group','묶음별']].map(([k,l])=>`<option value="${k}" ${U.sort===k?'selected':''}>${l}</option>`).join('')}</select>${qv?'':`<select id="lstyle" aria-label="목록 모양">${[['pre','미리보기'],['num','회차']].map(([k,l])=>`<option value="${k}" ${U.ls===k?'selected':''}>${l}</option>`).join('')}</select>`}<span class="sp2"></span><div class="seg"><button class="${qv?'':'on'}" data-la="lv" data-v="list">로그</button><button class="${qv?'on':''}" data-la="lv" data-v="quote">구절</button></div>`;
  const g=$('#grid');g.className='grid lgrid';$('#jump').hidden=true;
  if(qv)g.innerHTML=qs.length?qs.map(({m,q})=>`<button class="qcard" data-log="${esc(m.id)}" data-k="${q.k}"><p>${esc(q.t)}</p><small>${esc(m.title||'제목 없는 로그')}</small></button>`).join(''):`<div class="empty">${L.some(m=>m.quotes.length)?'찾는 구절이 없어요.':'아직 모아 둔 구절이 없어요.<br>로그를 읽다가 문단을 누르면 구절로 표시할 수 있어요.'}</div>`;
  else g.innerHTML=list.length?listHtml(list):`<div class="empty">${L.length?'찾는 로그가 없어요.':'아직 로그가 없어요.<br>+ 버튼으로 채팅 로그를 붙여 넣어 보세요.'}</div>`;
  renderDrawer();backfillPre()}
function filterSheet(){const used=[...new Set(L.flatMap(m=>m.refs))].map(byId).filter(Boolean).sort((a,b)=>(titleOf(a)||'').localeCompare(titleOf(b)||'','ko'));
  const tags=[...new Set(L.flatMap(m=>m.tags))].sort((a,b)=>a.localeCompare(b,'ko'));
  const rd=(k,v,label,on)=>`<label class="ck"><input type="radio" name="lf-${k}" data-fr="${k}" value="${esc(v)}" ${on?'checked':''}>${label}</label>`;
  sheet(`<h2>로그 필터</h2><div class="bsub">캐릭터 · 페어</div>${rd('ref','','전체',!U.ref)}${used.map(i=>rd('ref',i.id,esc(titleOf(i)||'이름 없음'),U.ref===i.id)).join('')}${used.length?'':'<p class="hint">아직 캐릭터를 연결한 로그가 없어요.</p>'}
    ${tags.length?`<div class="bsub">태그</div>${rd('tag','','전체',!U.tag)}${tags.map(t=>rd('tag',t,'#'+esc(t),U.tag===t)).join('')}`:''}
    <p class="hint">캐릭터를 고르면 그 캐릭터가 들어간 페어의 로그도 함께 보여요.</p><div class="btns"><button class="btn pri" data-c="no">닫기</button></div>`,
    e=>{if((e.target.closest('[data-c]')||{}).dataset?.c==='no')closeSheet()});
  $('#sheet').onchange=e=>{const r=e.target.closest('[data-fr]');if(!r)return;U[r.dataset.fr]=r.value;saveU();render()}}
function filterBy(id){if(V)closeLog(true);U.ref=id;U.tag='';U.lv='list';saveU();render()}

/* ---------- 로그 한 편 ---------- */
function openLog(id,k,edit){if(!byLog(id))return;ensureUI();V={id,edit:!!edit,tab:'body',sel:-1,raw:false,B:null};
  $('#lg').classList.add('open');document.body.style.overflow='hidden';history.pushState({lg:1},'');
  drawLog().then(()=>{if(k!=null&&k>=0)scrollK(k)})}
function closeLog(fromPop){if(!V)return;if(V.edit)finishEdit(true);V=null;const g=$('#lg');g.classList.remove('open');g.innerHTML='';
  if(!pg)document.body.style.overflow='';if(st.kind==='log')render();if(!fromPop&&history.state&&history.state.lg)history.back()}
function pop(){if(V&&!(history.state&&history.state.lg)){closeLog(true);return true}return false}
function scrollK(k){const el=$(`#lg .ln[data-k="${k}"]`);if(!el)return;el.scrollIntoView({block:'center'});el.classList.add('sel');setTimeout(()=>el.classList.remove('sel'),1400)}
async function drawLog(keep){if(!V)return;const m=byLog(V.id);if(!m){closeLog(true);return}
  if(V.edit)return drawEdit();
  const box=$('#lg'),y=keep?box.scrollTop:0,id=V.id;
  const cached=MEM.get(id);if(cached&&(!m.bupd||cached.upd>=m.bupd))V.B=parse(cached.t);
  paintLog(m);box.scrollTop=y;
  if(!V.B){V.loading=true;const t=await getBody(m);if(!V||V.id!==id||V.edit)return;V.loading=false;V.text=t;V.B=t==null?null:parse(t);V.missing=t==null;paintLog(m);box.scrollTop=y}
  else V.text=cached.t}
function paintLog(m){const box=$('#lg'),its=m.refs.map(byId).filter(Boolean);
  const names=its.map(i=>`<button class="lnk" data-open="${esc(i.id)}">${esc(titleOf(i)||'이름 없음')}</button>`).join('<span>·</span>');
  const qn=m.quotes.length;if(V.tab==='quote'&&!qn)V.tab='body';
  box.innerHTML=`<div ${lookAttr()}><div class="lgbar"><button class="ib" data-la="back" aria-label="뒤로">${IC.back}</button><span class="sp"></span><button class="lgbtn" data-la="edit">편집</button><button class="ib" data-la="more" aria-label="더 보기">${IC.more}</button></div>
  <header class="lghd"><h1 class="lgt">${esc(m.title||'제목 없는 로그')}</h1>${names?`<div class="lgm">${names}</div>`:''}${m.memo?`<p class="lgmemo">${esc(m.memo)}</p>`:''}</header>
  <div class="lgbody" id="lgbody">${bodyHtml(m)}${m.tags.length&&V.tab==='body'?`<p class="lgtail">${esc(m.tags.map(t=>'#'+t).join(' '))}</p>`:''}</div></div>
  ${qn?`<nav class="tabs" id="ltabs" role="tablist"><button role="tab" class="${V.tab==='body'?'on':''}" data-la="tab" data-v="body">본문</button><button role="tab" class="${V.tab==='quote'?'on':''}" data-la="tab" data-v="quote">구절 ${qn}</button></nav>`:''}
  <nav class="tabs" id="lsel" hidden></nav>`;
  markSel()}
function bodyHtml(m){
  if(V.tab==='quote')return m.quotes.slice().sort((a,b)=>a.k-b.k).map(q=>`<button class="qcard" data-la="lq" data-v="${q.k}"><p>${esc(q.t)}</p>${q.k<0?'<small>본문을 고치면서 자리를 잃은 구절이에요</small>':''}</button>`).join('');
  if(!V.B)return `<div class="none">${V.missing?'이 기기에 본문이 없어요. 로그인하고 인터넷에 연결되면 불러와요.':'본문을 불러오는 중…'}</div>`;
  if(!V.B.length)return `<div class="none">본문이 비어 있어요. 편집을 눌러 로그를 붙여 넣어 보세요.</div>`;
  if(V.raw)return `<pre class="lgpre">${esc(V.text||'')}</pre>`;
  const qs=new Set(m.quotes.map(q=>q.k)),sp=speakerFn(m);let prev='';
  return V.B.map((b,k)=>{const g=b.t==='d'?'d':'x',q=(qs.has(k)?' q':'')+(prev&&prev!==g?' lsw':'');
    if(b.t==='hr'){prev='';return '<hr class="lhr">'}prev=g;
    const tr=b.tr?`<p class="tr">${inl(trx(qx(b.tr)))}</p>`:'';
    if(b.t==='d'){const c=sp(b.who),wc=c&&cardCol(c);return `<div class="ln d${q}" data-k="${k}"${wc?` style="--wc:${wc}"`:''}>${c?av(c,26):`<i class="lav" style="width:26px;height:26px;${paint('')}">${ini(b.who)}</i>`}<div><span class="who">${esc(b.who)}</span><p>${inl(qx(b.txt))}</p>${tr}</div></div>`}
    return `<div class="ln${b.t==='n'?' n':''}${q}" data-k="${k}"><p>${inl(qx(b.txt))}</p>${tr}</div>`}).join('')}
function markSel(){if(!V)return;document.querySelectorAll('#lg .ln.sel').forEach(x=>x.classList.remove('sel'));
  const bar=$('#lsel'),tabs=$('#ltabs');if(!bar)return;const m=byLog(V.id);
  if(V.sel<0||!V.B||!V.B[V.sel]){bar.hidden=true;if(tabs)tabs.hidden=false;return}
  const el=$(`#lg .ln[data-k="${V.sel}"]`);el&&el.classList.add('sel');
  const on=m.quotes.some(q=>q.k===V.sel);
  bar.innerHTML=`<button data-la="qtog" class="on">${on?'구절 해제':'구절로 표시'}</button><button data-la="qcopy">복사</button><button data-la="qclose" aria-label="닫기">×</button>`;
  bar.hidden=false;if(tabs)tabs.hidden=true}
const SAMPLE=[{t:'n',txt:'피트 레인에 엔진 소리가 길게 깔렸다.'},{t:'d',who:'이름',txt:'"오늘 랩타임 봤어?"',tr:'Did you see today\'s lap time?'},{t:'p',txt:'*그는 헬멧을 벗으며 웃었다.* "그래도 빨랐잖아."'}];
function lookSheet(){const m=V&&byLog(V.id);
  const pv=()=>{const src=V.edit&&V.text?parse(V.text):V.B,B=src&&src.length?src.slice(0,8):SAMPLE,save=V.B;if(V)V.B=B;const keep={tab:V.tab,raw:V.raw};V.tab='body';V.raw=false;
    const h=`<div ${lookAttr()}><div class="lgbody">${bodyHtml(m||normM({}))}</div></div>`;V.B=save;V.tab=keep.tab;V.raw=keep.raw;return h};
  const rows=()=>LOOKS.map(([k,l,opts])=>k==='#'?`<div class="lkh">${l}</div>`:`<div class="lkrow"><span>${l}</span><div class="seg">${opts.map(([v,t])=>`<button class="${U.look[k]===v?'on':''}" data-ls="${k}" data-v="${v}">${t}</button>`).join('')}</div></div>`).join('');
  const upd=()=>{const box=$('#lkpv');if(box){const y=box.scrollTop;box.innerHTML=pv();box.scrollTop=y}
    document.querySelectorAll('#sheet [data-ls]').forEach(b=>b.classList.toggle('on',U.look[b.dataset.ls]===b.dataset.v))};
  sheet(`<div class="lktop"><h2>보기 설정</h2><div class="lkpv" id="lkpv">${pv()}</div></div>${rows()}<p class="hint">이 기기의 모든 로그에 똑같이 적용돼요. 원문은 그대로 두고 보이는 모양만 바뀌어요.</p><div class="btns"><button class="btn" data-c="reset">처음대로</button><button class="btn pri" data-c="no">닫기</button></div>`,
    e=>{const b=e.target.closest('[data-ls]');if(b){U.look[b.dataset.ls]=b.dataset.v;saveU();apply();upd();return}const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(c==='no')closeSheet();if(c==='reset'){U.look=Object.assign({},LOOK0);saveU();apply();upd()}});
  const apply=()=>{const g=$('#lg .lgin');if(!g||!V||V.edit)return;const y=$('#lg').scrollTop;paintLog(m);$('#lg').scrollTop=y};
}
function moreSheet(){const m=byLog(V.id);
  sheet(`<h2>${esc(m.title||'제목 없는 로그')}</h2><div class="sh-l"><button data-c="look">보기 설정<small>글자 크기·나레이션·대사 모양</small></button><button data-c="raw">${V.raw?'정리해서 보기':'원문 그대로 보기'}</button><button data-c="cpraw">원문 복사</button><button data-c="cpclean">정리된 글 복사<small>이름: 대사</small></button><button data-c="txt">텍스트 파일로 저장</button><button data-c="del" class="warn">로그 지우기</button></div><div class="btns"><button class="btn" data-c="no">닫기</button></div>`,
  async e=>{const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(!c)return;closeSheet();if(!V)return;
    if(c==='look'){lookSheet();return}
    if(c==='raw'){V.raw=!V.raw;V.tab='body';paintLog(m);return}
    if(c==='del'){ask(`‘${esc(m.title||'제목 없는 로그')}’를 지울까요?`,'지우기',()=>{const id=m.id;closeLog();delLog(id);if(st.kind==='log')render();if(pg&&!pg.edit)drawPage(true);toast('지웠어요')},'본문과 구절도 함께 지워지고, 되돌릴 수 없어요.');return}
    const t=V.text!=null?V.text:await getBody(m);if(t==null){toast('본문을 아직 불러오지 못했어요');return}
    if(c==='cpraw')copy(t);
    if(c==='cpclean')copy(cleanText(parse(t)));
    if(c==='txt'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([cleanText(parse(t))],{type:'text/plain;charset=utf-8'}));a.download=(m.title||'로그').replace(/[\\/:*?"<>|#&']/g,' ').trim().slice(0,60)+'.txt';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}})}

/* ---------- 편집 ---------- */
function speakers(B){return [...new Set(B.filter(b=>b.t==='d').map(b=>b.who))]}
function sugHtml(m){if(!V||V.text==null)return '';const all=store.items.filter(i=>i.kind==='char'),have=new Set();
  m.refs.forEach(r=>related(r).forEach(x=>have.add(x)));m.refs.forEach(r=>{const it=byId(r);if(it&&it.kind==='pair')it.members.forEach(x=>x.ref&&have.add(x.ref))});
  const hit=[];speakers(parse(V.text)).forEach(w=>{const c=all.find(x=>nz(x.name)===nz(w));if(c&&!have.has(c.id)&&!hit.includes(c))hit.push(c)});
  return hit.length?`<div class="lsug">대사에 나온 캐릭터${hit.map(c=>`<button class="ladd" data-la="sug" data-v="${esc(c.id)}">+ ${esc(c.name)}</button>`).join('')}</div>`:''}
function refsHtml(m){return m.refs.map(id=>{const it=byId(id);if(!it)return '';return `<span class="lref">${av(it,20)}${esc(titleOf(it)||'이름 없음')}<button class="x" data-la="unref" data-v="${esc(id)}" aria-label="연결 풀기">×</button></span>`}).join('')+`<button class="lpick" data-la="pick">${m.refs.length?'+ 연결':'캐릭터 · 페어 연결 ▾'}</button>`}
function drawRefs(){const m=byLog(V.id),r=$('#lrefs'),s=$('#lsugw');if(r)r.innerHTML=refsHtml(m);if(s)s.innerHTML=sugHtml(m)}
function growT(t){if(!t)return;const box=$('#lg'),y=box.scrollTop;t.style.height='auto';t.style.height=t.scrollHeight+'px';box.scrollTop=y}
async function drawEdit(){const m=byLog(V.id),box=$('#lg'),id=V.id;
  box.innerHTML=`<div class="lgin lged"><div class="lgbar"><button class="ib" data-la="done" aria-label="편집 끝내기">${IC.back}</button><span class="sp"></span><span class="lsv" id="lsv">자동 저장 켜짐</span><button class="lgbtn" data-la="look">모양</button><button class="lgbtn pri" data-la="done">완료</button></div>
  <header class="lghd">
    <textarea class="lgt" data-lf="title" rows="1" maxlength="200" placeholder="제목">${esc(m.title)}</textarea>
    <div class="lgm" id="lrefs">${refsHtml(m)}</div><div class="lsug" id="lsugw"></div>
    <textarea class="lgmemo" data-lf="memo" rows="1" placeholder="메모 (선택)">${esc(m.memo)}</textarea>
  </header>
  <div class="lgbody">
    <div class="lgtool"><span id="lcnt">본문을 불러오는 중…</span><span class="sp"></span><button class="ladd" data-la="paste">붙여넣기</button><button class="ladd" data-la="clearraw">비우기</button></div>
    <textarea class="lgraw" id="lraw" data-lf="body" placeholder="채팅 로그를 그대로 붙여 넣어 주세요.&#10;*나레이션*, 이름 | &quot;대사&quot;, &lt;sub&gt;번역&lt;/sub&gt;은 알아서 나눠 보여 줘요." disabled></textarea>
    <div class="lgtail"><input class="lgtags" data-lf="tags" value="${esc(m.tags.map(t=>'#'+t).join(' '))}" placeholder="#태그  띄어 써서 여러 개" autocomplete="off"></div>
  </div></div>`;
  box.querySelectorAll('header textarea').forEach(growT);
  if(!m.title)setTimeout(()=>{const t=box.querySelector('textarea.lgt');t&&t.focus()},60);
  const t=V.text!=null?V.text:await getBody(m);if(!V||V.id!==id||!V.edit)return;
  const ta=$('#lraw');
  if(t==null){ta.placeholder='이 기기에 본문이 없어요. 로그인하고 인터넷에 연결된 뒤 다시 열어 주세요.';$('#lcnt').textContent='';V.text=null;V.noBody=true;return}
  V.text=t;V.text0=t;ta.value=t;ta.disabled=false;growT(ta);cnt();drawRefs()}
function cnt(){const e=$('#lcnt');if(!e||V.text==null)return;const B=parse(V.text);e.textContent=V.text?`${V.text.length.toLocaleString()}자 · 대사 ${B.filter(b=>b.t==='d').length}개`:'본문'}
function svst(t){const e=$('#lsv');if(e)e.textContent=t}
function onInput(e){if(!V||!V.edit)return;const f=e.target.dataset.lf;if(!f)return;const m=byLog(V.id),v=e.target.value;if(e.target.tagName==='TEXTAREA')growT(e.target);
  if(f==='body'){V.text=v;clearTimeout(bT);svst('저장 중…');bT=setTimeout(commitBody,600);return}
  if(f==='title')m.title=v.slice(0,200);
  if(f==='memo')m.memo=v.slice(0,4000);
  if(f==='tags')m.tags=[...new Set(v.split(/[\s,]+/).map(x=>x.replace(/^#+/,'').trim()).filter(Boolean))].slice(0,30);
  touch(m);svst('자동 저장됨')}
function commitBody(){bT=0;if(!V||V.text==null)return;const m=byLog(V.id);if(!m)return;setBody(m,V.text);touch(m);svst('자동 저장됨');cnt();const s=$('#lsugw');if(s)s.innerHTML=sugHtml(m)}
function flushBody(){if(bT){clearTimeout(bT);commitBody()}}
function remapQuotes(m,B){const P=B.map(plain);m.quotes.forEach(q=>{if(q.k>=0&&P[q.k]===q.t)return;let j=P.indexOf(q.t);if(j<0){const h=q.t.slice(0,30);j=h?P.findIndex(p=>p.startsWith(h)):-1}q.k=j})}
function finishEdit(silent){flushBody();const m=byLog(V.id);if(!m)return;
  if(!m.title.trim()&&!m.memo.trim()&&!m.refs.length&&!m.tags.length&&!V.text&&!V.noBody){delLog(m.id);if(!silent){closeLog();toast('빈 로그라 저장하지 않았어요')}return}
  if(V.text!=null&&V.text!==V.text0&&m.quotes.length){remapQuotes(m,parse(V.text));touch(m)}
  V.edit=false;V.B=V.text!=null?parse(V.text):null;if(!silent)drawLog()}
function pickSheet(){const m=byLog(V.id);
  const items=store.items.slice().sort((a,b)=>a.kind===b.kind?(titleOf(a)||'~').localeCompare(titleOf(b)||'~','ko'):a.kind==='char'?-1:1);
  sheet(`<h2>캐릭터 · 페어 연결</h2>${items.length>6?'<input class="in" id="lpq" placeholder="이름으로 찾기" autocomplete="off">':''}<div class="lpk" style="margin-top:6px">${items.length?items.map(i=>`<label class="ck" data-nm="${esc(nz(titleOf(i)))}"><input type="checkbox" data-ref="${esc(i.id)}" ${m.refs.includes(i.id)?'checked':''}>${av(i,24)}<span>${esc(titleOf(i)||'이름 없음')}</span><small>${i.kind==='pair'?'페어':'캐릭터'}</small></label>`).join(''):'<p class="hint">아직 캐릭터나 페어가 없어요.</p>'}</div><div class="btns"><button class="btn pri" data-c="no">확인</button></div>`,
    e=>{if((e.target.closest('[data-c]')||{}).dataset?.c==='no')closeSheet()});
  const q=$('#lpq');if(q)q.oninput=()=>{const v=nz(q.value);document.querySelectorAll('#sheet .lpk .ck').forEach(l=>{l.style.display=!v||l.dataset.nm.includes(v)?'':'none'})};
  $('#sheet').onchange=e=>{const c=e.target.closest('[data-ref]');if(!c||!V)return;const id=c.dataset.ref;m.refs=m.refs.filter(x=>x!==id);if(c.checked)m.refs.push(id);touch(m);drawRefs()}}

/* ---------- 누르기 ---------- */
function onClick(e){
  const lg=e.target.closest('[data-log]');if(lg){openLog(lg.dataset.log,lg.dataset.k!=null?+lg.dataset.k:null);return}
  const b=e.target.closest('[data-la]');
  if(!b){if(V&&!V.edit&&e.target.closest('#lg')&&!e.target.closest('button,a,input,textarea,select')){const ln=e.target.closest('.ln');
      if(ln&&window.getSelection&&String(getSelection()).length)return; // 글자를 고르는 중이면 그대로
      V.sel=ln&&V.sel!==+ln.dataset.k?+ln.dataset.k:-1;markSel()}
    return}
  const a=b.dataset.la,m=V&&byLog(V.id);
  switch(a){
    case 'fclear':U.ref='';U.tag='';saveU();render();break;
    case 'lv':U.lv=b.dataset.v;saveU();render();break;
    case 'back':closeLog();break;
    case 'edit':V.edit=true;V.sel=-1;V.text0=V.text;drawLog();break;
    case 'done':finishEdit();break;
    case 'more':moreSheet();break;
    case 'look':lookSheet();break;
    case 'tab':V.tab=b.dataset.v;V.sel=-1;paintLog(m);$('#lg').scrollTop=0;break;
    case 'lq':{const k=+b.dataset.v;if(k<0){toast('본문에서 이 구절을 찾지 못했어요');break}V.tab='body';V.sel=-1;paintLog(m);scrollK(k);break}
    case 'qtog':{const k=V.sel,on=m.quotes.findIndex(q=>q.k===k);if(on>=0){m.quotes.splice(on,1);toast('구절 표시를 풀었어요')}else{m.quotes.push(normQ({k,t:plain(V.B[k])}));toast('구절로 표시했어요')}touch(m);V.sel=-1;const y=$('#lg').scrollTop;paintLog(m);$('#lg').scrollTop=y;break}
    case 'qcopy':copy(plain(V.B[V.sel]));break;
    case 'qclose':V.sel=-1;markSel();break;
    case 'pick':pickSheet();break;
    case 'unref':m.refs=m.refs.filter(x=>x!==b.dataset.v);touch(m);drawRefs();break;
    case 'sug':if(!m.refs.includes(b.dataset.v))m.refs.push(b.dataset.v);touch(m);drawRefs();break;
    case 'paste':(async()=>{const ta=$('#lraw');if(!ta||ta.disabled)return;let t='';try{t=await navigator.clipboard.readText()}catch(err){}
      if(!t){ta.focus();toast('길게 눌러 직접 붙여 넣어 주세요');return}
      ta.value=ta.value.trim()?ta.value.replace(/\s+$/,'')+'\n\n'+t:t;ta.dispatchEvent(new Event('input',{bubbles:true}));flushBody();toast('붙여 넣었어요')})();break;
    case 'clearraw':{const ta=$('#lraw');if(!ta||!ta.value)break;ask('본문을 비울까요?','비우기',()=>{ta.value='';ta.dispatchEvent(new Event('input',{bubbles:true}));flushBody()},'제목·메모·연결은 그대로 남아요.');break}
  }}

function newLog(){ensureUI();const m=normM({date:today(),refs:U.ref?[U.ref]:[]});L.unshift(m);saveL();openLog(m.id,null,true);V.text='';V.text0=''}
function refresh(){if(!ready)return;if(V&&!V.edit)drawLog(true);else if(!V&&st.kind==='log')render();if(pg&&!pg.edit)drawPage(true);renderDrawer()}

window.LOGS={render,newLog,filterSheet,filterBy,countFor,count:()=>L.length,pop,auth,open:openLog};
if(CUR)auth(CUR);
if(pg&&!pg.edit)drawPage(true);renderDrawer();
})();
