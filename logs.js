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
const normQ=q=>({id:str(q.id)||uid(),k:Number.isFinite(+q.k)?+q.k:-1,n:Math.max(1,Math.min(200,+q.n||1)),h:str(q.h).slice(0,1200),t:str(q.t).slice(0,4000),at:+q.at||Date.now(),...(/^#[0-9a-f]{6}$/i.test(q.c||'')?{c:q.c}:{}),...(q.y==='hl'||q.y==='fill'?{y:q.y}:{}),...(Number.isFinite(+q.s)&&q.s!==null&&q.s!==undefined&&+q.s>=0?{s:+q.s,e:Math.max(0,+q.e||0)}:{})});
const normPics=o=>Object.fromEntries(Object.entries(o&&typeof o==='object'?o:{}).filter(([k,v])=>/^\d{1,4}$/.test(k)&&typeof v==='string'&&(/^[a-z0-9]{4,40}$/.test(v)||v.startsWith('data:image/'))).slice(0,300));
function normM(m){m=m||{};return {id:str(m.id)||uid(),title:str(m.title).slice(0,200),date:okDate(str(m.date)),
  tags:[...new Set(arr(m.tags).map(str).filter(Boolean))].slice(0,30),memo:str(m.memo).slice(0,4000),
  refs:[...new Set(arr(m.refs).map(str).filter(Boolean))],quotes:arr(m.quotes).filter(q=>q&&q.t).map(normQ),
  pre:m.pre==null?undefined:str(m.pre).slice(0,200),right:str(m.right).slice(0,60),preset:str(m.preset).slice(0,40),alias:Object.fromEntries(Object.entries(m.alias&&typeof m.alias==='object'?m.alias:{}).filter(([a,b])=>a&&b).slice(0,60).map(([a,b])=>[str(a).slice(0,60),str(b).slice(0,60)])),spk:Object.fromEntries(Object.entries(m.spk&&typeof m.spk==='object'?m.spk:{}).filter(([a,b])=>a&&b).slice(0,60).map(([a,b])=>[str(a).slice(0,60),str(b).slice(0,60)])),pics:normPics(m.pics),len:+m.len||0,parts:+m.parts||0,star:!!m.star,r19:!!m.r19,starAt:+m.starAt||0,bupd:+m.bupd||0,created:+m.created||Date.now(),updated:+m.updated||Date.now()}}

let L=[];try{L=arr(JSON.parse(localStorage.getItem(LKEY)||'[]')).map(normM)}catch(e){}
let U={sort:'date',ls:'pre',lv:'list',ref:'',tag:'',notr:false};try{Object.assign(U,JSON.parse(localStorage.getItem(LUI)||'{}'))}catch(e){}
/* 보기 설정 (이 기기에 저장) */
const LOOK0={fv:2,ff:'pret',df:'same',wf:'same',fs:'m',lh:'m',gap:'m',sw:'m',nar:'mute',dt:'sep',dface:'l',dline:'n',oface:'y',bshape:'fill',bpos:'left',wc:'off',trs:'s',q:'keep',trp:'none',sep:'colon',ul:'fill',ulc:''};
/* 서체: [키, 이름, font-family, 불러올 곳(구글 글꼴 이름·굵기 또는 'pret'), 크기 배율] */
const FONTS=[['pret','프리텐다드',"'Pretendard Variable',Pretendard,sans-serif",'pret'],['free','프리젠테이션',"Freesentation,sans-serif",'free'],
  ['kd','KoPub 돋움',"'KoPubWorld Dotum',sans-serif",'kd'],['kb','KoPub 바탕',"'KoPubWorld Batang',serif",'kb'],
  ['noto','본고딕',"'Noto Sans KR',sans-serif",'Noto+Sans+KR:wght@400;700'],['plex','IBM 플렉스',"'IBM Plex Sans KR',sans-serif",'IBM+Plex+Sans+KR:wght@400;700'],
  ['gdd','고운돋움',"'Gowun Dodum',sans-serif",'Gowun+Dodum'],['maru','마루부리',"MaruBuri,serif",'maru'],['gbt','고운바탕',"'Gowun Batang',serif",'Gowun+Batang:wght@400;700'],
  ['nmj','나눔명조',"'Nanum Myeongjo',serif",'Nanum+Myeongjo:wght@400;700'],['nsf','본명조',"'Noto Serif KR',serif",'Noto+Serif+KR:wght@400;700'],
  ['hah','함렛',"Hahmlet,serif",'Hahmlet:wght@400;700']];
const FCAT={pret:'고딕 · 영문이 한글과 잘 붙음 (기본)',free:'고딕 · 단단하고 반듯함',kd:'고딕 · 출판용, 차분함',kb:'명조 · 출판용 책 명조',noto:'고딕 · 가장 무난함',plex:'고딕 · 단정하고 기계적',gdd:'돋움 · 획 끝이 둥글고 부드러움',maru:'명조 뿌리 · 획 대비가 약해 고딕에 가까움',gbt:'명조 · 부드럽고 동글동글함',nmj:'명조 · 전형적인 책 명조',nsf:'명조 · 단단하고 또렷함',hah:'명조 · 획 대비가 커서 멋 부린 느낌'};
const FCOMBO=[['나레이션 고운돋움 + 대사 프리텐다드','gdd','pret'],['나레이션 KoPub 바탕 + 대사 프리텐다드','kb','pret'],['나레이션 KoPub 바탕 + 대사 KoPub 돋움','kb','kd'],['나레이션 나눔명조 + 대사 본고딕','nmj','noto'],['나레이션 고운돋움 + 대사 고운바탕','gdd','gbt']];
const fontOf=k=>FONTS.find(f=>f[0]===k)||FONTS[0];
const FLOAD=new Set();
function fontLink(href){if(FLOAD.has(href))return;FLOAD.add(href);const l=document.createElement('link');l.rel='stylesheet';l.href=href;document.head.appendChild(l)}
const FREE_CSS="@font-face{font-family:Freesentation;font-weight:400;font-display:swap;src:url(https://cdn.jsdelivr.net/gh/projectnoonnu/2404@1.0/Freesentation-4Regular.woff2) format('woff2'),url(https://cdn.jsdelivr.net/gh/projectnoonnu/2404-2@1.0/Freesentation-4Regular.woff2) format('woff2'),url(https://cdn.jsdelivr.net/gh/projectnoonnu/2405-2@1.0/Freesentation-4Regular.woff2) format('woff2')}@font-face{font-family:Freesentation;font-weight:700;font-display:swap;src:url(https://cdn.jsdelivr.net/gh/projectnoonnu/2404@1.0/Freesentation-7Bold.woff2) format('woff2'),url(https://cdn.jsdelivr.net/gh/projectnoonnu/2404-2@1.0/Freesentation-7Bold.woff2) format('woff2'),url(https://cdn.jsdelivr.net/gh/projectnoonnu/2405-2@1.0/Freesentation-7Bold.woff2) format('woff2')}";
function ensureFont(k){const f=fontOf(k)[3];if(!f)return;
  if(f==='free'){if(FLOAD.has('free'))return;FLOAD.add('free');const st=document.createElement('style');st.textContent=FREE_CSS;document.head.appendChild(st);return}
  if(f==='kd'||f==='kb'){fontLink('https://cdn.jsdelivr.net/npm/font-kopubworld@1.0/css/'+(f==='kd'?'dotum':'batang')+'.min.css');return}fontLink(f==='maru'?'https://hangeul.pstatic.net/hangeul_static/css/maru-buri.css':f==='pret'?'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css':'https://fonts.googleapis.com/css2?family='+f+'&display=swap')}
const LOOKS=[['#','서체'],['ff','나레이션',FONTS.map(f=>[f[0],f[1]])],['df','대사',[['same','나레이션과 같게'],...FONTS.map(f=>[f[0],f[1]])]],['wf','이름',[['same','대사와 같게'],...FONTS.map(f=>[f[0],f[1]])]],
  ['#','크기와 간격'],
  ['fs','글자 크기',[['s','작게'],['m','보통'],['l','크게']]],
  ['lh','줄 간격',[['s','좁게'],['m','보통'],['l','넓게']]],
  ['gap','문단 사이',[['s','좁게'],['m','보통'],['l','넓게']]],
  ['sw','나레이션↔대사',[['s','좁게'],['m','보통'],['l','넓게']]],
  ['#','나레이션과 대사'],
  ['nar','나레이션',[['mute','회색'],['ital','회색 기울임'],['ink','검정']]],
  ['dt','대사',[['sep','이름 따로'],['one','한 줄'],['script','대본'],['bub','말풍선']]],
  ['dface','얼굴',[['l','크게'],['s','작게'],['n','없음']],'sep'],
  ['dline','세로선',[['n','없음'],['y','있음']],'sep'],
  ['oface','얼굴',[['y','있음'],['n','없음']],'one'],
  ['sep','이름 뒤',[['colon','이름:'],['space','이름'],['bar','이름 |']],'one'],
  ['bshape','모양',[['fill','채움'],['line','테두리']],'bub'],
  ['bpos','배치',[['left','모두 왼쪽'],['lr','좌우']],'bub'],
  ['wc','이름 색',[['off','검정'],['on','캐릭터 색']]],
  ['#','번역'],
  ['trs','크기',[['s','작게'],['m','본문 크기'],['hide','숨기기']]],
  ['trp','괄호',[['none','없애기'],['paren','( )']]],
  ['#','부호'],
  ['q','따옴표',[['keep','그대로'],['none','없애기'],['curly','“ ”'],['kagi','「 」'],['dkagi','『 』']]]];
{const o=U.look||{};if(o.dlg&&!o.dt){const M={face:['sep','l','n'],mini:['sep','s','n'],name:['sep','n','n'],line:['sep','n','y'],script:['script'],lead:['one','y'],inline:['one','n'],bub:['bub','fill','left'],bubo:['bub','line','left'],bubs:['bub','fill','lr']},v=M[o.dlg]||['sep','l','n'];o.dt=v[0];
  if(v[0]==='sep'){o.dface=v[1];o.dline=v[2]}if(v[0]==='one'){o.oface=v[1];if(o.dlg==='lead')o.sep='space'}if(v[0]==='bub'){o.bshape=v[1];o.bpos=v[2]}delete o.dlg}}
{const o=U.look||{};if(!o.fv&&o.ff){if(o.nf&&o.nf!=='same'){o.df=o.ff;o.ff=o.nf}else o.df='same';delete o.nf;o.fv=2}}
U.look=Object.assign({},LOOK0,U.look||{});if(U.notr){U.look.trs='hide';delete U.notr}
/* 서식 틀: 보기 설정을 통째로 저장해 두고 로그·시리즈마다 골라 써요. '기본'은 U.look(이 기기).
   틀 목록은 계정에도 저장 (logs 모음의 cfg_look 문서). */
const PKEY=KEY+'.logs.presets';let PRE={id:'cfg_look',list:[],updated:0};try{Object.assign(PRE,JSON.parse(localStorage.getItem(PKEY)||'{}'))}catch(e){}
PRE.list=arr(PRE.list).filter(p=>p&&p.id).map(p=>({id:str(p.id),name:str(p.name).slice(0,40)||'틀',look:Object.assign({},LOOK0,p.look||{})}));
const savePRE=()=>{try{localStorage.setItem(PKEY,JSON.stringify(PRE))}catch(e){}};
function touchPRE(){PRE.updated=Date.now();S.dirty.cfg_look=1;savePRE();saveS();syncSoon()}
const preOf=id=>id?PRE.list.find(p=>p.id===id):null;
let LK=U.look;
function seriesPre(m){if(!m)return null;const xs=SR.filter(x=>x.logs.includes(m.id)&&preOf(x.preset)),x=(V&&V.sid&&xs.find(y=>y.id===V.sid))||xs[0];return x?preOf(x.preset):null}
function effPre(m){return (m&&preOf(m.preset))||seriesPre(m)}
let PLOOK=null;
/* 공유받은 로그(서재): 보는 사람이 이 기기에서 모양을 따로 고친 적이 없으면 작성자 모양(로그의 틀 → 작성자 기본)을 따라요 */
const ownLook=()=>Object.keys(LOOK0).some(k=>k!=='fv'&&U.look[k]!==LOOK0[k]);
function useLook(m){if(window.PUB){const a=!ownLook()&&((m&&m.lk)||PLOOK);LK=a?Object.assign({},LOOK0,a):U.look;return}const p=effPre(m);LK=p?p.look:U.look}
const lookOf=id=>{if(id==null)return Object.assign({},U.look);const p=effPre(byLog(id));return p?Object.assign({},p.look):null};
function saveLK(){if(window.PUB){if(LK!==U.look){Object.assign(U.look,LK);LK=U.look}saveU();return}if(LK===U.look)saveU();else touchPRE();window.PUBX&&PUBX.soon()}
const FS={s:13,m:14,l:15.5},LH={s:1.6,m:1.8,l:2.05},GAP={s:0,m:6,l:14},SW={s:6,m:18,l:30};
const QW={none:['',''],curly:['“','”'],kagi:['「','」'],dkagi:['『','』']};
const qx=t=>{const w=QW[LK.q];return w?str(t).replace(/["“”]([^"“”\n]*)["“”]/g,(_,x)=>w[0]+x+w[1]):str(t)};
const trx=t=>LK.trp==='paren'?'('+t+')':t;
function dlgCls(k){if(k.dt==='one')return 'lk-dlg-'+(k.oface==='n'?'inline':'lead');if(k.dt==='script')return 'lk-dlg-script';
  if(k.dt==='bub')return k.bpos==='lr'?('lk-dlg-bubs'+(k.bshape==='line'?' lk-dlg-bubo':'')):(k.bshape==='line'?'lk-dlg-bubo':'lk-dlg-bub');
  const base=k.dface==='s'?'mini':k.dface==='n'?(k.dline==='y'?'line':'name'):'face';return 'lk-dlg-'+base+(k.dline==='y'&&base!=='line'?' lk-ln':'')}
const ULP=[['','회색'],['#cfc4b2','베이지'],['#d6ada0','코랄'],['#c6a9b4','모브'],['#a9b3c1','슬레이트'],['#b8bb9c','올리브']],okHex=c=>/^#[0-9a-f]{6}$/i.test(c||'');
const ulBg=c=>okHex(c)?`light-dark(color-mix(in srgb,${c} 52%,transparent),color-mix(in srgb,${c} 30%,transparent))`:'color-mix(in srgb,var(--ink) 11%,transparent)';
function lookAttr(){const k=LK,bf=fontOf(k.ff),df=k.df==='same'||!k.df?bf:fontOf(k.df),wf=k.wf==='same'||!k.wf?df:fontOf(k.wf);ensureFont(bf[0]);ensureFont(df[0]);ensureFont(wf[0]);return `class="lgin lk-nar-${k.nar} ${dlgCls(k)} lk-wc-${k.wc} lk-tr-${k.trs} lk-sep-${k.sep} lk-ul-${k.ul==='hl'?'hl':'fill'}" style="--ulc:${ulBg(k.ulc)};--lfs:${FS[k.fs]||14}px;--llh:${LH[k.lh]||1.8};--lgap:${GAP[k.gap]??6}px;--lsw:${SW[k.sw]??18}px;--lff:${bf[2].replace(/"/g,"'")};--lfz:${bf[4]||1};--ldf:${df[2]};--ldz:${df[4]||1};--lwf:${wf[2]};--lfw:${/^k[db]$/.test(bf[0])?300:400};--ldw:${/^k[db]$/.test(df[0])?300:400}"`}
let S={uid:'',dirty:{},bdirty:{},gone:{},parts:{},up:{}};try{Object.assign(S,JSON.parse(localStorage.getItem(LSK)||'{}'))}catch(e){}
const saveU=()=>{try{localStorage.setItem(LUI,JSON.stringify(U))}catch(e){}};
const saveS=()=>{try{localStorage.setItem(LSK,JSON.stringify(S))}catch(e){}};
const saveL=()=>{try{localStorage.setItem(LKEY,JSON.stringify(L))}catch(e){toast('저장 공간이 꽉 찼어요')}};
const byLog=id=>L.find(x=>x.id===id);
const GKEY=KEY+'.logs.alias';let GA={id:'cfg_alias',map:{},link:{},updated:0};try{Object.assign(GA,JSON.parse(localStorage.getItem(GKEY)||'{}'))}catch(e){}if(!GA.link||typeof GA.link!=='object')GA.link={};
const saveGA=()=>{try{localStorage.setItem(GKEY,JSON.stringify(GA))}catch(e){}};
function touchGA(){GA.updated=Date.now();S.dirty.cfg_alias=1;saveGA();saveS();syncSoon()}
const dispName=(m,w)=>(m&&m.alias&&m.alias[w])||GA.map[w]||w;
function touch(m){if(window.PUB)return;m.updated=Date.now();S.dirty[m.id]=1;saveL();saveS();syncSoon();window.PUBX&&PUBX.soon()}
/* 시리즈: 로그를 직접 묶은 책. 로그 하나가 여러 시리즈에 들어갈 수 있어요.
   Firestore에서는 같은 logs 모음에 id가 's_'로 시작하는 문서로 저장해요 (규칙을 더 고칠 필요 없음). */
const SKEY=KEY+'.series',isSr=id=>str(id).startsWith('s_');
const SPAL=['#33496b','#2b2b2b','#7d6c4f','#5d6f5c','#7e3434','#4f6688','#6a4f6e','#3f5f63'];
function normSr(x){x=x||{};return {id:isSr(x.id)?str(x.id):'s_'+uid(),title:str(x.title).slice(0,120),memo:str(x.memo).slice(0,2000),
  color:/^#[0-9a-f]{6}$/i.test(str(x.color))?str(x.color):'',refs:[...new Set(arr(x.refs).map(str).filter(Boolean))],folders:[...new Set(arr(x.folders).map(str).filter(Boolean))],
  logs:[...new Set(arr(x.logs).map(str).filter(Boolean))],last:str(x.last),kind:['main','side','custom'].includes(x.kind)?x.kind:'',preset:str(x.preset).slice(0,40),kindTx:str(x.kindTx).slice(0,20),img:/^data:image\//.test(str(x.img))?str(x.img):'',created:+x.created||Date.now(),updated:+x.updated||Date.now()}}
let SR=[];try{SR=arr(JSON.parse(localStorage.getItem(SKEY)||'[]')).map(normSr)}catch(e){}
const saveSR=()=>{try{localStorage.setItem(SKEY,JSON.stringify(SR))}catch(e){toast('저장 공간이 꽉 찼어요')}};
const bySr=id=>SR.find(x=>x.id===id);
function touchSr(x){if(window.PUB)return;x.updated=Date.now();S.dirty[x.id]=1;saveSR();saveS();syncSoon();window.PUBX&&PUBX.soon()}
const srCol=x=>x.color||SPAL[[...x.id].reduce((a,c)=>a+c.charCodeAt(0),0)%SPAL.length];
const srKind=x=>x.kind==='main'?'본편':x.kind==='side'?'외전':x.kind==='custom'?(x.kindTx||''):'';
const KORD={main:0,side:1,custom:2};
const lightC=c=>{const m=/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c||'');if(!m)return false;const [r,g,b]=[1,2,3].map(i=>parseInt(m[i],16));return (0.299*r+0.587*g+0.114*b)>170};
const srLogs=x=>x.logs.filter(id=>byLog(id));const R19='<i class="r19">R18</i>',srR19=x=>x.logs.some(id=>{const m=byLog(id);return m&&m.r19});
const inSeries=id=>SR.some(x=>x.logs.includes(id));
function delSr(id){const k=SR.findIndex(x=>x.id===id);if(k<0)return;SR.splice(k,1);delete S.dirty[id];if(S.up[id])S.gone[id]=1;delete S.up[id];saveSR();saveS();syncSoon()}

/* ---------- 본문 (IndexedDB) ---------- */
const MEM=new Map();
const idb=(()=>{let p=null;
  const open=()=>p||(p=new Promise((res,rej)=>{try{const r=indexedDB.open('characterDrawerLogs',1);r.onupgradeneeded=()=>r.result.createObjectStore('b');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}}));
  const run=(mode,fn)=>open().then(db=>new Promise((res,rej)=>{const t=db.transaction('b',mode),q=fn(t.objectStore('b'));t.oncomplete=()=>res(q.result);t.onerror=()=>rej(t.error)}));
  return {get:k=>MEM.has(k)?Promise.resolve(MEM.get(k)):run('readonly',s=>s.get(k)).then(v=>{if(v)MEM.set(k,v);return v}).catch(()=>undefined),
    set:(k,v)=>{MEM.set(k,v);BIDX.set(k,str(v&&v.t).toLowerCase());return run('readwrite',s=>s.put(v,k)).catch(()=>{})},
    del:k=>{MEM.delete(k);BIDX.delete(k);return run('readwrite',s=>s.delete(k)).catch(()=>{})}}})();
/* 로그 속 사진: 본문에는 [사진 N] 줄만 두고, 사진은 m.pics[N]=해시 → 이 기기(IndexedDB 'img:해시')와 계정(charimg/해시)에 따로 둬요.
   공유 화면에서는 m.pics[N]에 사진 자체(data URL)가 들어 있어요. */
const PICS=new Map(),PICW=new Map();
async function picGet(h){if(PICS.has(h))return PICS.get(h);if(PICW.has(h))return PICW.get(h);
  const p=(async()=>{const r=await idb.get('img:'+h);if(r&&r.d){PICS.set(h,r.d);return r.d}
    if(CUR&&fdb){try{const d=await udoc('charimg',h).get();if(d.exists&&d.data().d){const v=d.data().d;PICS.set(h,v);idb.set('img:'+h,{d:v});return v}}catch(e){console.warn(e)}}
    return ''})();PICW.set(h,p);const v=await p;PICW.delete(h);return v}
function picPut(h,d){PICS.set(h,d);return idb.set('img:'+h,{d})}
async function localBody(id){const r=await idb.get(id);return r?str(r.t):null}
// 검색용 본문 사본(소문자). 처음 검색할 때 이 기기 본문을 한 번 읽어 채우고, 본문을 저장·삭제할 때마다 같이 바꿔요
const BIDX=new Map();let bidxBusy=false;
async function buildBidx(){if(bidxBusy||window.PUB)return;bidxBusy=true;let ch=false;
  for(const m of L.slice()){if(BIDX.has(m.id))continue;const t=await localBody(m.id);if(!BIDX.has(m.id))BIDX.set(m.id,t==null?'':t.toLowerCase());ch=true}
  bidxBusy=false;if(ch&&st.q&&st.kind==='log')render()}
// null = 이 기기에도 없고 받아 올 수도 없음
async function getBody(m){if(window.PUB){if(MEM.has(m.id))return MEM.get(m.id).t;try{const ds=await Promise.all(Array.from({length:m.parts||1},(_,n)=>fdb.collection('monob').doc(PUBUID+'_'+m.id+'_'+n).get()));const t=ds.map(d=>d.exists?str(d.data().t):'').join('');MEM.set(m.id,{t,upd:Date.now()});return t}catch(e){console.warn(e);return null}}
  const r=await idb.get(m.id);if(r&&(!m.bupd||r.upd>=m.bupd))return str(r.t);
  if(CUR&&fdb&&m.parts){try{const ds=await Promise.all(Array.from({length:m.parts},(_,n)=>udoc('logbody',m.id+'~'+n).get()));
      if(ds.every(d=>d.exists)){const t=ds.map(d=>str(d.data().t)).join('');idb.set(m.id,{t,upd:m.bupd});if(m.pre===undefined){m.pre=mkPre(t);saveL()}return t}}catch(e){console.warn(e)}}
  if(r)return str(r.t);return m.len||m.parts?null:''}
function setBody(m,t){const upd=Date.now();idb.set(m.id,{t,upd});m.bupd=upd;m.len=t.length;m.pre=mkPre(t);S.bdirty[m.id]=1}
// 목록 미리보기용 첫 줄 (대사면 '이름: 대사')
function mkPre(t){const b=parse(str(t).slice(0,4000)).find(x=>x.t!=='hr'&&x.t!=='pic');return b?((b.t==='d'?b.who+': ':'')+b.txt).replace(/\*+/g,'').replace(/\s+/g,' ').trim().slice(0,200):''}
let preBusy=false;
async function backfillPre(){if(preBusy)return;const need=L.filter(m=>m.pre===undefined&&(m.len||m.parts));if(!need.length)return;preBusy=true;let ch=false;
  for(const m of need){const t=await localBody(m.id);if(t!=null){m.pre=mkPre(t);ch=true}else m.pre=undefined}
  preBusy=false;if(ch){saveL();if(st.kind==='log'&&!V)render()}}

/* ---------- 동기화 ---------- */
let unsub=null,sT=0,sBusy=false,sAgain=false;
function auth(u){if(unsub){try{unsub()}catch(e){}unsub=null}if(!u||!fdb)return;
  if(S.uid!==u.uid){S={uid:u.uid,dirty:{},bdirty:{},gone:{},parts:{},up:{}};L.forEach(m=>{S.dirty[m.id]=1;S.bdirty[m.id]=1});SR.forEach(x=>{S.dirty[x.id]=1});saveS()}
  let first=true;
  unsub=fdb.collection('users').doc(u.uid).collection('logs').onSnapshot(snap=>{let ch=false;
    snap.docChanges().forEach(c=>{if(c.type==='removed')return;const d=c.doc.data()||{},id=c.doc.id;
      if(id==='cfg_look'){if(!d.deleted&&d.updated>PRE.updated){try{const g=JSON.parse(d.m);PRE={id:'cfg_look',list:arr(g.list).map(p=>({id:str(p.id),name:str(p.name),look:Object.assign({},LOOK0,p.look||{})})),updated:d.updated};savePRE();ch=true}catch(e){}}S.up[id]=1;return}
      if(id==='cfg_alias'){if(!d.deleted&&d.updated>GA.updated){try{const g=JSON.parse(d.m);GA={id:'cfg_alias',map:g.map||{},link:g.link&&typeof g.link==='object'?g.link:{},updated:d.updated};saveGA();ch=true}catch(e){}}S.up[id]=1;return}
      if(isSr(id)){const j=SR.findIndex(x=>x.id===id),lo=SR[j];
        if(d.deleted){if(lo&&!(S.dirty[id]&&lo.updated>d.updated)){SR.splice(j,1);ch=true}delete S.up[id];return}
        S.up[id]=1;if(lo&&lo.updated>=d.updated)return;if(V&&V.edit&&V.sid===id&&V.kind==='s')return;
        let x;try{x=normSr(JSON.parse(d.m))}catch(e){return}if(j>=0)SR[j]=x;else SR.push(x);delete S.dirty[id];ch=true;return}
      const k=L.findIndex(x=>x.id===id),loc=L[k];
      if(d.deleted){if(loc&&!(S.dirty[id]&&loc.updated>d.updated)){if(V&&V.id===id){closeAll(true)}L.splice(k,1);idb.del(id);ch=true}delete S.up[id];return}
      S.up[id]=1;if(loc&&loc.updated>=d.updated)return;if(V&&V.edit&&V.id===id)return;
      let m;try{m=normM(JSON.parse(d.m))}catch(e){return}
      if(k>=0)L[k]=m;else L.push(m);delete S.dirty[id];delete S.bdirty[id];S.parts[id]=m.parts;ch=true});
    if(ch){saveL();saveSR();saveS();refresh()}
    if(first){first=false;syncNow()}},
    e=>{console.warn(e);if(e.code==='permission-denied')toast('로그를 계정에 저장할 권한이 없어요 (Firestore 규칙 확인)')})}
function syncSoon(){if(!CUR||window._deleting)return;clearTimeout(sT);sT=setTimeout(syncNow,1500)}
async function syncNow(){if(!CUR||!fdb||window._deleting)return;if(sBusy){sAgain=true;return}sBusy=true;
  try{
    for(const id of Object.keys(S.gone)){const n=S.gone[id]||1;
      await udoc('logs',id).set({m:'',deleted:true,updated:Date.now()});
      for(let i=0;i<n;i++)await udoc('logbody',id+'~'+i).delete().catch(()=>{});
      delete S.gone[id];delete S.parts[id];saveS()}
    for(const id of Object.keys(S.dirty)){const m=byLog(id)||bySr(id)||(id==='cfg_alias'?GA:id==='cfg_look'?PRE:null);if(!m){delete S.dirty[id];continue}
      if(S.bdirty[id]){const bu=m.bupd,t=await localBody(id);
        if(t!=null){const ps=[];for(let i=0;i===0||i<t.length;i+=PART)ps.push(t.slice(i,i+PART));
          for(let n=0;n<ps.length;n++)await udoc('logbody',id+'~'+n).set({t:ps[n],updated:bu});
          for(let n=ps.length;n<(S.parts[id]||0);n++)await udoc('logbody',id+'~'+n).delete().catch(()=>{});
          m.parts=ps.length;S.parts[id]=ps.length}
        if(m.bupd===bu)delete S.bdirty[id]}
      if(m.pics){S.pimg=S.pimg||{};for(const h of Object.values(m.pics)){if(S.pimg[h]||!/^[a-z0-9]+$/.test(h))continue;const d=await picGet(h);if(d&&d.length<=900000){await udoc('charimg',h).set({d});S.pimg[h]=1;saveS()}}}
      const up=m.updated;await udoc('logs',id).set({m:JSON.stringify(m),updated:up,deleted:false});S.up[id]=1;
      const now=byLog(id)||bySr(id)||(id==='cfg_alias'?GA:id==='cfg_look'?PRE:null);if(now&&now.updated===up)delete S.dirty[id];saveS();saveL();saveSR()}
  }catch(e){console.warn(e);if(e&&e.code==='permission-denied')toast('로그를 계정에 저장할 권한이 없어요 (Firestore 규칙 확인)')}
  sBusy=false;if(sAgain){sAgain=false;syncSoon()}}
window.addEventListener('online',syncSoon);
function delLog(id){const k=L.findIndex(x=>x.id===id);if(k<0)return;SR.forEach(x=>{if(x.logs.includes(id)){x.logs=x.logs.filter(y=>y!==id);touchSr(x)}});L.splice(k,1);idb.del(id);delete S.dirty[id];delete S.bdirty[id];
  if(S.up[id]||S.parts[id])S.gone[id]=S.parts[id]||1;delete S.up[id];saveL();saveS();syncSoon()}

/* ---------- 로그 글 나누기 ----------
   *나레이션*  /  이름 | "대사"<br><sub>(번역)</sub>  형식을 알아서 나눠요. 그 밖의 줄은 문단 그대로. */
function decodeEnt(t){return t.replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&')}
/* 플랫폼 명령어·JSX 빼기, HTML 덩어리는 안전하게 걸러서 보여 주기 */
const HB='div|table|details|blockquote|section|center|figure|ul|ol|aside|article|header|footer|pre|dl';
const HOK=new Set('div span p b i u s em strong small sub sup br hr blockquote ul ol li table thead tbody tfoot tr td th caption img a details summary center figure figcaption section article aside header footer pre code mark font h1 h2 h3 h4 h5 h6 dl dt dd ruby rt rp del ins abbr q cite'.split(' '));
const HDROP=new Set('script style iframe object embed form input button textarea select link meta svg math video audio canvas frame frameset noscript template base'.split(' '));
function cleanCss(v){return str(v).split(';').map(x=>x.trim()).filter(x=>{if(!x||!x.includes(':'))return false;const [k,...r]=x.split(':'),key=k.trim().toLowerCase(),val=r.join(':').toLowerCase();
  if(/url\s*\(|expression|javascript:|@import|behavior|binding/.test(val))return false;if(/^(position|z-index|inset|top|left|right|bottom|cursor|pointer-events|content)$/.test(key))return false;if(key==='display'&&/fixed/.test(val))return false;return true}).join(';')}
function cleanHtml(h){let doc;try{doc=new DOMParser().parseFromString('<div>'+h+'</div>','text/html')}catch(e){return {html:esc(h),txt:h}}const root=doc.body.firstChild;
  const walk=el=>{[...el.childNodes].forEach(n=>{if(n.nodeType===8){n.remove();return}if(n.nodeType!==1)return;const tg=n.tagName.toLowerCase();
    if(HDROP.has(tg)){n.remove();return}if(!HOK.has(tg)){walk(n);n.replaceWith(...n.childNodes);return}
    [...n.attributes].forEach(a=>{const k=a.name.toLowerCase(),v=a.value;
      if(k==='style'){const c=cleanCss(v);c?n.setAttribute('style',c):n.removeAttribute('style');return}
      if(['align','colspan','rowspan','width','height','alt','title','color','size','open','valign','span'].includes(k))return;
      if(k==='src'&&tg==='img'&&/^(https:\/\/|data:image\/)/i.test(v.trim()))return;
      if(k==='href'&&tg==='a'&&/^https?:\/\//i.test(v.trim())){n.setAttribute('target','_blank');n.setAttribute('rel','noopener noreferrer');return}
      n.removeAttribute(a.name)});
    if(tg==='img'){if(!n.getAttribute('src')){n.remove();return}n.setAttribute('loading','lazy');n.setAttribute('referrerpolicy','no-referrer')}
    walk(n)})};
  walk(root);return {html:root.innerHTML,txt:(root.textContent||'').replace(/\s+\n/g,'\n').replace(/[ \t]+/g,' ').trim()}}
function stripCmd(t){return t
  .replace(/`{1,3}\s*!\[[^\]\n]*\]\([^)\n]*\)\s*`{1,3}/g,'')
  .replace(/!\[[^\]\n]*\]\([^)\s]*\)/g,'')
  .replace(/\{\{?\s*[a-z_]+\s*::[^{}\n]*\}\}?/gi,'')
  .replace(/<([A-Z][\w.]*)\b[^>]*\/>/g,'')
  .replace(/<([A-Z][\w.]*)\b[^>]*>[\s\S]*?<\/\1\s*>/g,'')
  .replace(/<\/?[A-Z][\w.]*\b[^>]*>/g,'')
  .replace(/<(style|script)\b[\s\S]*?<\/\1\s*>/gi,'')}
function pullHtml(t,H){const re=new RegExp('(^|\\n)[ \\t]*<('+HB+')\\b','gi');let out='',i=0,m;
  while((m=re.exec(t))){const st=m.index+m[1].length,tag=m[2].toLowerCase();let d=0,j=st;const tr=new RegExp('<(/?)'+tag+'\\b[^>]*>','gi');tr.lastIndex=st;let mm,end=-1;
    while((mm=tr.exec(t))){if(mm[1])d--;else if(!/\/>$/.test(mm[0]))d++;if(d<=0){end=mm.index+mm[0].length;break}}
    if(end<0)end=t.length;out+=t.slice(i,st)+'\n\u0004'+H.length+'\u0004\n';H.push(t.slice(st,end));i=end;re.lastIndex=end}
  out+=t.slice(i);return out.replace(/(^|\n)[ \t]*(<img\b[^>]*>)[ \t]*(?=\n|$)/gi,(_,a,im)=>{H.push(im);return a+'\u0004'+(H.length-1)+'\u0004'})}
const PICRE=/^\[사진\s*(\d{1,4})(\s*작게)?\s*(?:[|｜]\s*([^\]]*))?\]$/;
function parse(raw){
  const H=[];let t=pullHtml(stripCmd(str(raw).replace(/\r\n?/g,'\n')),H).replace(/<br\s*\/?>/gi,'\n');
  t=t.replace(/<sub>([\s\S]*?)<\/?sub>/gi,(_,x)=>'\n\u0001'+x.replace(/\s*\n\s*/g,' ').trim()+'\n');
  t=decodeEnt(t.replace(/<\/?[a-z][^>]*>/gi,''));
  const B=[],LS=t.split('\n').map(x=>x.trim()),NR=new Map();
  /* *문단1 (빈 줄) 문단2* 처럼 여러 문단에 걸친 나레이션: 여는 줄과 닫는 줄 사이 문단을 모두 나레이션으로 */
  const dlg=x=>x[0]!=='*'&&/^([^|｜*"“”「」『』]{1,40}?)\s*[|｜]\s*(.+)$/.test(x);
  for(let i=0;i<LS.length;i++){const a=LS[i];if(!(a.length>1&&a[0]==='*'&&a[1]!=='*'&&!a.slice(1).includes('*')))continue;
    for(let j=i+1,k=0;j<LS.length&&k<40;j++){const x=LS[j];if(!x||x[0]==='\u0001')continue;k++;
      if(x.length>1&&x.endsWith('*')&&x[x.length-2]!=='*'&&!x.slice(0,-1).includes('*')){for(let y=i;y<=j;y++)NR.set(y,y===i?1:y===j?2:3);i=j;break}
      if(x.includes('*')||x[0]==='\u0004'||/^(-{3,}|_{3,}|={3,})$/.test(x)||dlg(x))break}}
  for(let li=0;li<LS.length;li++){let line=LS[li];if(!line)continue;
    {const pm=line.match(PICRE);if(pm){const cap=str(pm[3]).trim();B.push({t:'pic',n:+pm[1],sm:!!pm[2],cap,txt:cap});continue}}
    {const hm=line.match(/^\u0004(\d+)\u0004$/);if(hm){const c=cleanHtml(H[+hm[1]]||'');if(c.html.trim())B.push({t:'h',html:c.html,txt:c.txt});continue}}
    if(line[0]==='\u0001'){let tr=line.slice(1).trim();const pm=tr.match(/^\(([\s\S]*)\)$/);if(pm)tr=pm[1].trim();if(!tr)continue;
      const p=B[B.length-1];if(p&&p.t!=='hr'){p.tr=p.tr?p.tr+'\n'+tr:tr}else B.push({t:'p',txt:tr});continue}
    if(NR.has(li)){const r=NR.get(li),x=(r===1?line.slice(1):r===2?line.slice(0,-1):line).trim();if(x)B.push({t:'n',txt:x});continue}
    if(/^(-{3,}|\*{3,}|_{3,}|={3,})$/.test(line)){B.push({t:'hr'});continue}
    const dm=line[0]!=='*'&&line.match(/^([^|｜*"“”「」『』]{1,40}?)\s*[|｜]\s*(.+)$/);
    if(dm){B.push({t:'d',who:dm[1].replace(/\*\*/g,'').trim(),txt:dm[2].trim()});continue}
    if(line.length>2&&line[0]==='*'&&line[1]!=='*'&&line.endsWith('*')&&!line.slice(1,-1).includes('*')){B.push({t:'n',txt:line.slice(1,-1).trim()});continue}
    B.push({t:'p',txt:line})}
  return B}
const plain=b=>!b||b.t==='hr'?'':((b.t==='d'?b.who+': ':'')+b.txt+(b.tr?'\n'+b.tr:'')).replace(/\*+/g,'');
const cleanText=B=>B.map(b=>b.t==='hr'?'---':b.t==='d'?`${b.who}: ${b.txt}${b.tr?'\n'+b.tr:''}`:b.t==='n'?b.txt+(b.tr?'\n'+b.tr:''):b.txt+(b.tr?'\n'+b.tr:'')).join('\n\n');
const dq=t=>str(t).replace(/(["“][^"“”\n]*["”])/g,'\u0002$1\u0003');
const inl=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\*([^*\n]+?)\*/g,'<span class="ni">$1</span>').replace(/~~(.+?)~~/g,'<s>$1</s>');

/* ---------- 캐릭터 연결 ---------- */
const nz=s=>str(s).replace(/\s+/g,'').toLowerCase();
function related(id){const it=byId(id);const s=new Set([id]);if(it&&it.kind==='char')store.items.forEach(p=>{if(p.kind==='pair'&&p.members.some(m=>m.ref===id))s.add(p.id)});return s}
const linked=(m,id)=>{const s=related(id);return m.refs.some(r=>s.has(r))};
function countFor(id){return L.filter(m=>linked(m,id)).length}
function speakerFn(m){const mine=[];m.refs.forEach(r=>{const it=byId(r);if(!it)return;if(it.kind==='char')mine.push(it);else it.members.forEach(x=>{const c=x.ref&&byId(x.ref);if(c)mine.push(c)})});
  const all=store.items.filter(i=>i.kind==='char'),cache=new Map();
  return who=>{const w=nz(who);if(!w)return null;if(cache.has(w))return cache.get(w);
    const fx=id=>{const x=id&&byId(id);return x&&x.kind==='char'?x:null};
    let c=fx((m.spk||{})[w])||fx(GA.link[w])||mine.find(x=>nz(x.name)===w)||all.find(x=>nz(x.name)===w)||(w.length>1&&mine.find(x=>{const n=nz(x.name);return n.length>1&&(n.includes(w)||w.includes(n))}))||null;
    if(!c&&w.length>1){const h=all.filter(x=>nameKeys(x.name).has(w));if(h.length===1)c=h[0]}
    cache.set(w,c);return c}}
const people=its=>[...new Map(its.flatMap(i=>i.kind==='pair'&&!face(i)?i.members.map(m=>m.ref&&byId(m.ref)).filter(Boolean):[i]).map(i=>[i.id,i])).values()];
function av(i,s){const f=face(i);return `<i class="lav" style="width:${s}px;height:${s}px;${f?'':paint(cardCol(i))}">${f?`<img src="${esc(f)}" alt="" loading="lazy"${window.fpAttr?fpAttr(i):''}>`:''}</i>`}

/* ---------- 화면 준비 ---------- */
let ready=false,V=null,VS=[],bT=0;
const CSS=`
.srq{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;padding:4px 2px 12px;font-size:13px;color:var(--mute)}.srq .lnk{font-size:13px;color:var(--ink);font-weight:600}
.lgrid{display:block!important;padding:0 16px 120px}
.wrow{display:flex;align-items:center;gap:10px;width:100%;border:0;border-bottom:1px solid var(--line);background:none;padding:8px 2px;font:inherit;color:var(--ink);text-align:left}.wrow span{display:flex;flex-direction:column;flex:1;min-width:0}.wrow b{font-weight:500;font-size:14.5px}.wrow small{font-size:11.5px;color:var(--mute)}.wrow em{font-style:normal;font-size:11.5px;color:var(--mute);flex:none}.wls{max-height:46vh;overflow:auto}
button.lav.lqm{width:26px;height:26px;border:1.5px dashed var(--mute);background:none;color:var(--mute);font:600 13px/1 inherit;display:inline-flex;align-items:center;justify-content:center;padding:0;flex:none;border-radius:50%;cursor:pointer}
#lprev .ln[data-la]{cursor:pointer}
.lrow{display:flex;gap:12px;align-items:flex-start;width:100%;border:0;background:none;text-align:left;padding:8px 0;border-bottom:1px solid var(--line)}
.lavs{display:flex;flex:none;min-width:34px;padding-top:2px}
.lav{display:grid;place-items:center;flex:none;position:relative;border-radius:50%;overflow:hidden;font-style:normal;font-size:11px;font-weight:600;line-height:1}
.lavs .lav{border:2px solid var(--bg)}.lavs .lav+.lav{margin-left:-11px}
.lav img{width:100%;height:100%;object-fit:cover}
.hideimg .lav img{visibility:hidden}
.ltx{flex:1;display:flex;flex-direction:column;gap:1px}
.ltx b{font-size:14px;line-height:1.4}
.ltx small{font-size:12px;color:var(--mute);line-height:1.4}
.ltx .lmemo{color:var(--ink);opacity:.8;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-wrap}
.lpv{align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--line);position:relative}.lpv .rib{left:auto;right:2px;top:-2px;width:16px;height:22px;padding-top:4px}.lpv .rib svg{width:9px;height:9px}.lpv.bk .ltx{padding-right:24px}
.spine{position:relative}.spine .rib{left:auto;right:5px;top:-9px;width:12px;height:22px;padding:0;clip-path:polygon(0 0,100% 0,100% 100%,50% 80%,0 100%)}.spine:has(.rib){overflow:visible}
.lbig{position:relative;width:40px;height:40px;flex:none;display:grid;place-items:center}
.lbig.two .lav{position:absolute}.lbig.two .lav:first-child{left:0;top:0}.lbig.two .lav:last-child{right:0;bottom:0;border:2px solid var(--bg)}
.lt1{display:flex;align-items:baseline;gap:8px;min-width:0}.lt1 b{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lt1 small{flex:none;font-size:11px}
.ltx{min-width:0}
.lpre1{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px!important}
.lnum{gap:14px;padding:8px 0}
.lno{width:22px;flex:none;font-size:13px;color:var(--mute);font-variant-numeric:tabular-nums;padding-top:1px}
.lpre2{font-size:13px!important;line-height:1.65!important;color:var(--ink)!important;opacity:.72;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.lgrp{margin-bottom:22px}
.lgh{display:flex;align-items:center;gap:10px;padding:4px 0 6px;border-bottom:1px solid var(--line)}
.lgh b{font-size:14px}.lgh small{font-size:12px;color:var(--mute)}.lgh b{flex:none;max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lgh .shs{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px}
.lgh .lavs{min-width:0}
.shelf{margin-bottom:24px}
.shh{display:flex;align-items:center;gap:8px;width:100%;border:0;background:none;padding:4px 0 10px;text-align:left;color:var(--ink)}
.shh b{font-size:13px}.shh small{font-size:12px;color:var(--mute)}.shh .sp{flex:1}.shh .car{font-size:11px;color:var(--mute)}
.shh .lavs{min-width:0}.shh b{flex:none;max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.shh .shs{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px}
.shv{padding:4px 0 6px}.shr{display:flex;flex-wrap:nowrap;gap:12px;align-items:flex-end;margin-bottom:22px}.shc{display:flex;flex-direction:column;flex:none;min-width:0}.shb{display:flex;align-items:flex-end;padding:0 4px}.shb .spine{border-radius:2px 2px 0 0;box-shadow:inset -1px 0 0 rgba(0,0,0,.22),inset 1px 0 0 rgba(255,255,255,.08)}.shl{display:flex;align-items:center;gap:6px;height:24px;border:0;border-radius:2px;background:#1f1f1f;color:#eee;padding:0 8px;font-family:inherit;font-size:10.5px;white-space:nowrap;overflow:hidden;text-align:left}.shl .sbn{overflow:hidden;text-overflow:ellipsis;min-width:0}.shc .shl{max-width:100%}.shc.nar .sbn{display:none}.sfa{display:inline-flex;flex:none}.sfa .lav{margin-right:-4px;border:1px solid #1f1f1f}.sfa .lav:last-child{margin-right:0}.shrow{display:flex;align-items:flex-end;gap:5px;padding:0 4px;border-bottom:1px solid color-mix(in srgb,var(--ink) 22%,transparent);margin-bottom:14px}
.spine{flex:none;border:0;border-radius:3px 3px 1px 1px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:10px 0 7px;color:#fff;overflow:hidden}
.spine .spt{flex:1;writing-mode:vertical-rl;font-size:12px;font-weight:700;letter-spacing:.05em;line-height:1;max-height:calc(100% - 44px);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.spine small{font-size:10px;opacity:.75}
.nosr{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;border:0;background:none;padding:6px 0 14px;font-size:12px;color:var(--mute)}
.nosr small{font-size:12px;color:var(--ink);font-weight:600}
.srhd{display:flex;gap:16px;align-items:flex-start}
.srv{position:relative}.srhero{position:relative;height:300px;margin-top:-56px;color:#fff;display:flex;align-items:flex-end;overflow:hidden;background:#555}.srhero>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.srhero::before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.28),rgba(0,0,0,0) 32%,rgba(0,0,0,.62));z-index:1}.srhero.lt{color:#141414}.srhero.lt::before{background:linear-gradient(180deg,rgba(255,255,255,0),rgba(255,255,255,.25))}
.srht{position:relative;z-index:2;padding:0 26px 24px;width:100%;box-sizing:border-box}.srht small{font-size:11.5px;letter-spacing:.14em;opacity:.82}.srht h1.lgt{font-size:30px;font-weight:800;letter-spacing:-.02em;line-height:1.2;margin:6px 0 10px;color:inherit}
.srhp{display:flex;align-items:center;flex-wrap:wrap;gap:6px;font-size:13.5px}.srhp button{border:0;background:none;color:inherit;padding:0;font:inherit}.srhp em{font-style:normal;opacity:.7}.srha{display:flex;margin-right:4px}.srha .av,.srha>*{box-shadow:0 0 0 1.5px rgba(255,255,255,.85);border-radius:50%;margin-right:-7px}.srha>*:last-child{margin-right:0}
.srhp .srpp{opacity:.75;font-size:12px;margin-left:6px;text-decoration:underline;text-underline-offset:3px}
.srv .lgbar.vb.ov{background:transparent!important;box-shadow:none!important;border-color:transparent!important;color:#fff}.srv .lgbar.vb.ov .ib{color:#fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))}.srv .lgbar.vb.ov .lbt{opacity:0}
.srv:has(.srhero.lt) .lgbar.vb.ov .ib{color:#141414;filter:none}
.ldt{opacity:.65;flex:none}.lpre1.lpd{display:flex!important;gap:4px;min-width:0}.lpd .lpx{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
@media(min-width:800px){.srhero{height:340px}.srht{padding:0 40px 28px}.srht h1.lgt{font-size:34px}}
.srcov{width:84px;aspect-ratio:3/4;border-radius:6px;flex:none;overflow:hidden;border:0;padding:0;position:relative;display:block}
.srcov img{width:100%;height:100%;object-fit:cover;display:block}
button.srcov{cursor:pointer}.srcp{position:absolute;inset:auto 0 6px;text-align:center;font-size:11px;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.4)}
.srhd.nob{border-bottom:0;padding-bottom:6px}
.lgbar.vb{transition:box-shadow .2s;gap:0;padding-left:calc(max(0px,(100vw - 720px) / 2) + 16px);padding-right:calc(max(0px,(100vw - 720px) / 2) + 20px)}.lgbar.vb .ib{width:34px}.lgbar.vb.sc{box-shadow:0 8px 14px -10px rgba(0,0,0,.28)}
.lbt{min-width:0;display:flex;flex-direction:column;align-items:center;opacity:0;pointer-events:none;transition:opacity .18s;padding:0 4px}
.lbt b{max-width:100%;font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lbs{display:flex;align-items:center;gap:2px;max-width:100%;margin-top:1px}.lbs button{border:0;background:none;padding:0 4px;font-size:11px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.lbs button[aria-label]{font-size:14px;line-height:1;color:var(--ink);flex:none;padding:0 8px}.lbs i{width:28px;flex:none}
.lgbar.vb.tt .lbt{pointer-events:auto}
.lgbar.vb.tt .lbt{opacity:1}
.srv .lghd,.srv .srintro,.srv .lgbody,.srv .sract{padding-left:26px;padding-right:26px}.srv .srsort{margin-left:26px;margin-right:26px}.srv .lghd{padding-top:18px}.srv .srintro{padding-top:20px}
@media(min-width:800px){.srv .lghd,.srv .srintro,.srv .lgbody,.srv .sract{padding-left:40px;padding-right:40px}.srv .srsort{margin-left:40px;margin-right:40px}}
.srhd.srhe{border-bottom:0;padding-bottom:4px;align-items:center}
.srmeta{padding:6px 24px 22px;border-bottom:1px solid var(--line)}
.srmeta .lbl{display:block;font-size:12px;color:var(--mute);margin:16px 0 0}
@media(min-width:800px){.srmeta,.srintro{padding-left:40px;padding-right:40px}.srsort{margin-left:40px;margin-right:40px}}
.srintro{padding:14px 24px 0}.srintro .srmemo{margin:0}
.srmemo.cl{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.srmore{border:0;background:none;padding:4px 0 0;font-size:12px;color:var(--mute)}
.srsort{display:flex;align-items:center;gap:6px;margin:16px 24px 0;padding:7px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);font-size:12px;color:var(--mute)}
.srsort .sp{flex:1}.srsort button{border:0;background:none;padding:0;font-size:12px;color:var(--mute)}.srsort button.on{color:var(--ink);font-weight:600}
.exm .lgbody{position:relative;z-index:0}
.exm .ln{cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.exm .ln.q{background:none}.ln.q::after,.ln.qpl::after{display:none!important}
.ln.q::before{display:none!important}
.ulcs{display:flex;gap:9px;align-items:center;flex-wrap:wrap;justify-content:flex-end}.ulc{width:24px;height:24px;border-radius:50%;border:0;padding:0;flex:none}.ulc.on{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--ink)}.ulc.add{background:none;border:1.5px dashed var(--mute);color:var(--mute);font-size:14px;line-height:1;width:22px;height:22px}.ulrm{display:block;margin:2px 0 6px auto;font-size:12px;color:var(--mute)}
.lgin .qp.qy-hl{background:linear-gradient(transparent 50%,var(--ulc) 50%,var(--ulc) 94%,transparent 94%)!important;border-radius:0!important;padding:1px 0!important}
.lgin .qp.qy-fill{background:var(--ulc)!important;border-radius:3px!important;padding:1px 1px!important}
.qdot{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px;vertical-align:-1px;box-shadow:0 0 0 1.5px rgba(255,255,255,.55)}
.lulp{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(20px + var(--sb,0px) + 54px);z-index:13;display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:999px;background:var(--bg);box-shadow:0 6px 18px rgba(0,0,0,.18);max-width:calc(100vw - 24px);overflow-x:auto;scrollbar-width:none}
.lulp .seg{flex:none;margin:0 2px 0 0}.lulp .seg button{white-space:nowrap}.lulp .ulc{width:22px;height:22px}
#lg:has(#lsel[hidden]) .lulp{display:none}
@media(min-width:1100px){html body #lg .lulp{left:calc(100vw - var(--pw) / 2)}}
.lk-ul-hl .qp{background:linear-gradient(transparent 50%,var(--ulc) 50%,var(--ulc) 94%,transparent 94%)!important;border-radius:0!important;padding:1px 0!important}
.qp{background:var(--ulc,color-mix(in srgb,var(--ink) 11%,transparent));border-radius:3px;box-decoration-break:clone;-webkit-box-decoration-break:clone;padding:1px 1px}.ln.qpl::after{content:'';position:absolute;right:9px;top:12px;width:5px;height:5px;border-radius:50%;background:var(--ink)}
.lgbody{position:relative;z-index:0}
.ln.sel::before,.exm .ln.xs::before{content:'';position:absolute;left:0;right:0;top:calc(-1 * var(--xt,0px));bottom:calc(-1 * var(--xb,0px));background:color-mix(in srgb,var(--ink) 8%,var(--bg));z-index:-1}
.ln.sel.xs-t::before,.exm .ln.xs-t::before{border-top-left-radius:10px;border-top-right-radius:10px}
.ln.sel.xs-b::before,.exm .ln.xs-b::before{border-bottom-left-radius:10px;border-bottom-right-radius:10px}
.exm .ln.xa{box-shadow:inset 0 0 0 1.5px var(--ink)}
.lpill{position:fixed;left:50%;bottom:calc(16px + var(--sb));transform:translateX(-50%);z-index:12;width:min(440px,calc(100% - 24px));box-sizing:border-box;display:flex;align-items:center;padding:4px 6px;border-radius:999px;background:#111;color:#fff;box-shadow:0 6px 18px rgba(0,0,0,.2)}
.lpill[hidden],.lpill[hidden]~.lfab,#lg.exm .lfab{display:none}
.lpill button{flex:1;height:42px;border:0;background:none;color:#fff;display:flex;align-items:center;justify-content:center;gap:3px;font-size:13px;padding:0;white-space:nowrap}
.lpill button.ch{flex:1.4}.lpill button.dis{color:#5f5f5f}.lpill i{width:1px;height:22px;background:#333;flex:none}.lepill .lsw{flex:1.7;display:flex;gap:2px;background:#262626;border-radius:999px;padding:3px;margin-right:4px}.lepill .lsw button{height:36px;border-radius:999px;color:#aaa;font-size:13px}.lepill .lsw button.on{background:#fff;color:#111;font-weight:600}.lepill>button{gap:5px}
.lfab{position:fixed;right:14px;bottom:calc(80px + var(--sb));z-index:12;width:52px;height:52px;border-radius:50%;border:0;background:#111;color:#fff;display:grid;place-items:center;box-shadow:0 6px 18px rgba(0,0,0,.22)}
#lg .lgin:has(+.lpill) .lgbody{padding-bottom:110px}
.tdim{position:fixed;inset:0;z-index:20;background:rgba(0,0,0,.38)}
.ltoc{position:fixed;top:0;right:0;bottom:0;z-index:21;width:86%;max-width:380px;background:var(--bg);color:var(--ink);display:flex;flex-direction:column;animation:tocin .18s ease-out}
@keyframes tocin{from{transform:translateX(30px);opacity:.4}}
.ltoc .tph{display:flex;align-items:center;height:52px;padding:4px 6px 0 18px}.ltoc .tph span{flex:1;font-size:12px;color:var(--mute)}.ltoc .tph button{width:40px;height:40px;border:0;background:none;color:var(--ink);display:grid;place-items:center}
.ltoc .tsh{display:flex;gap:14px;padding:4px 18px 16px;border-bottom:1px solid var(--line)}
.ltoc .tsh .srcov{width:62px;height:84px;flex:none;border-radius:6px;overflow:hidden;margin:0}.ltoc .tsh .srcov img{width:100%;height:100%;object-fit:cover}
.ltoc .tsh b{display:block;font-size:17px;margin:2px 0 4px}.ltoc .tsh small{display:block;font-size:12px;color:var(--mute);line-height:1.5}
.ltoc .tsh p{font-size:12.5px;margin:6px 0 0;line-height:1.5;opacity:.8;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line}
.ltoc .tsh .lnk{margin-top:8px;padding:0;font-size:13px}
.ltoc .tpt{display:flex;gap:16px;padding:12px 18px 0;border-bottom:1px solid var(--line)}.ltoc .tpt button{border:0;background:none;padding:0 0 8px;font-size:13px;color:var(--mute)}.ltoc .tpt button.on{color:var(--ink);font-weight:600;box-shadow:inset 0 -2px 0 var(--ink)}
.ltoc .tls{flex:1;overflow:auto;overscroll-behavior:contain;padding:4px 0}
.ltoc .tr{display:flex;width:100%;gap:12px;align-items:baseline;padding:11px 18px;border:0;background:none;text-align:left;font-size:14px;color:var(--ink)}.ltoc .tr em{font-style:normal;font-size:12px;color:var(--mute);width:20px;flex:none}.ltoc .tr span{flex:1;min-width:0}
.ltoc .tr.cur{background:var(--soft);font-weight:600}.ltoc .tr small{font-size:11px;color:var(--mute);font-weight:400;flex:none}
.ltoc .tq{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--line);background:none;padding:12px 18px;color:var(--ink)}.ltoc .tq p{margin:0;font-size:13.5px;line-height:1.6;white-space:pre-line}.ltoc .tq small{display:block;font-size:11px;color:var(--mute);margin-top:4px}
#r2 .ib.svt{width:32px;height:32px;flex:none}
.lfig{margin:20px 0}.ltop{display:flex;gap:6px;align-items:center;margin:2px 0 18px}.lhrow{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:12px}.lhrow .lgm{margin:0;display:contents}.lchip{border:1px solid var(--line);background:none;border-radius:999px;height:26px;padding:0 10px;font-size:12px;color:var(--mute);white-space:nowrap}.lchip.on{background:var(--ink);border-color:var(--ink);color:var(--bg);font-weight:600}.lchip.on2{color:var(--ink);font-weight:500}.lsug1{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-top:8px}.lsug1::-webkit-scrollbar{display:none}.lsug1 em{font-style:normal;flex:none}.seg.lpsz{margin:12px 0 0;display:flex}.seg.lpsz button{flex:1;height:34px;font-size:13px}.lfi img{display:block;width:100%;height:auto;border-radius:10px;cursor:zoom-in}.lfig.sm .lfi{width:62%;margin:0 auto}.lfph{display:grid;place-items:center;height:140px;border-radius:10px;background:var(--soft);color:var(--mute);font-size:12px}.lfig figcaption{margin-top:7px;font-size:12px;color:var(--mute);text-align:center;line-height:1.5}
.ln.lh{padding-top:6px;padding-bottom:6px}.lhtml{overflow-x:auto;max-width:100%;font-size:.92em;line-height:1.5;white-space:normal}.lhtml img{max-width:100%;height:auto}.lhtml table{border-collapse:collapse;max-width:100%}.lhtml td,.lhtml th{padding:2px 6px}.lhtml p{margin:.3em 0}.lhtml a{color:inherit;text-decoration:underline}
.ltoc .tsw{display:flex;gap:6px;padding:10px 18px 4px}.ltoc .tsw button{font-size:12px;padding:5px 11px;border-radius:99px;border:1px solid var(--line);background:none;color:var(--mute)}.ltoc .tsw button.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.ltoc .tep{display:flex;justify-content:space-between;font-size:11.5px;color:var(--mute);padding:14px 18px 2px}.ltoc .tep em{font-style:normal}
.ltoc .tnone{text-align:center;color:var(--mute);font-size:13px;line-height:1.6;padding:40px 0}
.ltoc .tft{border-top:1px solid var(--line);padding:12px 18px calc(14px + var(--sb));display:flex;gap:8px}.ltoc .tft button{flex:1;height:40px;border-radius:10px;border:1px solid var(--line);background:var(--bg);font-size:13px;color:var(--ink)}
@media(min-width:1100px){html body #lg .lpill{left:calc(100vw - var(--pw) / 2)}html body #lg .tdim{left:auto;width:var(--pw)}}
.lxfab{position:fixed;left:50%;bottom:calc(22px + var(--sb));transform:translateX(-50%);z-index:12;border:0;border-radius:20px;background:var(--ink);color:var(--bg);font-size:13px;padding:9px 16px;box-shadow:0 4px 14px rgba(0,0,0,.18)}
.lxfab[hidden]{display:none}
.exm .lgbody{padding-bottom:150px}
.lxbar{position:fixed;left:0;right:0;bottom:0;z-index:5;background:var(--bg);border-top:1px solid var(--line);padding:10px 16px calc(12px + var(--sb));display:flex;flex-direction:column;gap:8px}
.lxt{display:flex;align-items:center;gap:10px;font-size:13px}.lxn{flex:1}
.lxx,.lxc{border:0;background:none;padding:2px 4px;font-size:14px;color:var(--mute)}.lxc{font-size:12px}
.lxb{display:flex;align-items:center;gap:8px}.lxb .seg{margin-left:0}.lxb .seg button{height:30px;padding:0 10px;font-size:12px}
.lxh{font-size:11px;color:var(--mute);flex:1;min-width:0}
.lxb .lgbtn{margin-left:auto;height:34px;padding:0 14px}.lxb .lgbtn:disabled{opacity:.4}
.lxopts{margin-top:10px}.lxrow{display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid var(--line);font-size:13px}.lxrow:last-child{border-bottom:0}.lxrow>span{flex:none;width:52px;color:var(--mute);font-size:12px}.lxrow>div{display:flex;flex-wrap:wrap;gap:4px 12px}.lxrow button{border:0;background:none;padding:2px 0;font-size:13px;color:var(--mute)}.lxrow button.on{color:var(--ink);font-weight:600;text-decoration:underline;text-underline-offset:4px}
.lxopt{display:flex;justify-content:center;gap:18px;margin-top:12px}.lxopt button{border:0;background:none;padding:2px 0;font-size:13px;color:var(--mute)}.lxopt button.on{color:var(--ink);font-weight:600;text-decoration:underline;text-underline-offset:4px}
.lxst{display:flex;align-items:center;gap:14px!important}.lxst button{width:28px;height:28px;border:1px solid var(--line)!important;border-radius:50%;font-size:15px!important;color:var(--ink)!important;text-decoration:none!important;display:grid;place-items:center;padding:0!important}.lxst b{font-size:13px;min-width:26px;text-align:center;font-variant-numeric:tabular-nums}
.lxopts .lxrow{gap:8px;padding:6px 0;font-size:12.5px}.lxopts .lxrow>span{width:34px;font-size:11.5px;white-space:nowrap}
.lxopts .lxrow>div{gap:2px 9px!important;flex-wrap:nowrap!important;overflow-x:auto;scrollbar-width:none}.lxopts .lxrow>div::-webkit-scrollbar{display:none}
.lxopts .lxrow button{font-size:12.5px;white-space:nowrap}
.lxopts .lxst{gap:6px!important}.lxopts .lxst button{width:24px;height:24px;font-size:13px!important}.lxopts .lxst b{font-size:12.5px;min-width:22px}
.lxopts .lxsel{padding:3px 4px;font-size:12px;border-radius:7px;max-width:none}
.lxtx .in{height:34px!important;font-size:12.5px!important}
.lx2{gap:10px!important}.lx2>div{flex:1;min-width:0;display:flex;align-items:center;gap:10px}.lx2>div>span{flex:none;color:var(--mute);font-size:11.5px;width:auto;white-space:nowrap}.lx2>div>div{display:flex;gap:4px 10px}.lx2 .lxsel{flex:1;min-width:0}.lx2 .lxst{gap:8px!important}
.lxsel{border:1px solid var(--line);border-radius:8px;padding:5px 8px;font-size:13px;background:none;color:var(--ink);max-width:200px}
.lxtx{display:flex;gap:6px;margin-top:8px}.lxtx .in{height:36px;font-size:13px;flex:1;min-width:0}
.lxpv{width:100%;border-radius:10px;border:1px solid var(--line);display:block}
.lav.lpic{cursor:zoom-in}
.bmsw{display:flex;gap:16px;margin:2px 0 8px;border-bottom:1px solid var(--line);column-span:all}.bmsw button{border:0;background:none;padding:8px 0;font-size:13px;color:var(--mute);border-bottom:1.5px solid transparent;margin-bottom:-1px}.bmsw button.on{color:var(--ink);font-weight:600;border-bottom-color:var(--ink)}.bmsw em{font-style:normal;font-size:11px;color:var(--mute);font-weight:400}
.bmrow .ltx b{font-size:14px}.bmst{flex:none;color:var(--ink);font-size:13px}
.lstar{font-size:18px;color:var(--mute)}.lstar.act{color:var(--ink)}
.srtx{flex:1;min-width:0}
.srmemo{margin:8px 0 0;font-size:13px;line-height:1.6;opacity:.8;white-space:pre-wrap}
.sract{display:flex;gap:8px;padding:12px 24px calc(14px + var(--sb));position:sticky;bottom:0;background:color-mix(in srgb,var(--bg) 94%,transparent)}.sract .lgbtn{flex:1;height:42px;border-radius:21px;font-size:14px}
.srls .lrow{position:relative}.rdot{width:6px;height:6px;border-radius:50%;background:var(--ink);flex:none;margin-top:8px}
.srpal{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.srcu{width:24px;height:24px;border-radius:50%;position:relative;overflow:hidden;background:conic-gradient(#e0605a,#e7b84c,#6ab27a,#4f8fd6,#9a6ad6,#e0605a);cursor:pointer}
.srcu.on{box-shadow:0 0 0 2px var(--bg),0 0 0 3.5px var(--ink)}
.srcu input{position:absolute;inset:0;opacity:0;width:100%;height:100%;border:0;padding:0;cursor:pointer}
.srhx{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:12px;color:var(--mute)}.lged .srhx input{width:96px;border:1px solid var(--line);border-radius:8px;padding:4px 8px;font-size:13px;overflow:visible}
.srkd{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px}.srkd .seg{margin-left:0}.srkd .seg button{height:26px;padding:0 10px;font-size:12px}
#lg .lgm .srpp{color:var(--mute);font-weight:400;font-size:12px;margin-left:6px}.sprl{display:flex;flex-direction:column}.spr{display:flex;align-items:center;gap:10px;border:0;border-bottom:1px solid var(--line);background:none;padding:9px 2px;text-align:left;font-family:inherit;color:var(--ink)}.spr .sprn{flex:1;min-width:0;display:flex;flex-direction:column}.spr b{font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.spr small{font-size:12px;color:var(--mute)}.spr.on b{font-weight:700}.spr i{font-style:normal}.fsec{margin:10px 0 2px}.fsh{font-size:12px;color:var(--mute);margin:0 0 6px}.fstr{display:flex;gap:10px;overflow-x:auto;padding:4px 2px 6px;scrollbar-width:none}.fstr::-webkit-scrollbar,.ftg::-webkit-scrollbar{display:none}.fgi{flex:none;width:62px;display:flex;flex-direction:column;align-items:center;gap:5px;border:0;background:none;font-family:inherit;font-size:11.5px;color:var(--ink);padding:0;min-width:0}.fgi>span:last-child{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fga{height:40px;width:40px;border-radius:50%;display:flex;align-items:center;justify-content:center}.fga .lav+.lav{margin-left:-10px}.fgi.on .fga{box-shadow:0 0 0 2px var(--bg),0 0 0 3.5px var(--ink)}.fgi.on>span:last-child{font-weight:700}.ftg{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:2px}.ftg button{flex:none;border:1px solid var(--line);background:none;border-radius:14px;padding:4px 10px;font-family:inherit;font-size:12.5px;color:var(--ink)}.ftg button.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}.srnew{display:block;width:100%;border:0;border-bottom:1px solid var(--line);background:none;padding:14px 0;text-align:left;font-family:inherit;font-size:14px;color:var(--mute)}.svt{margin-right:2px}.bkl{display:flex;flex-direction:column}.bkr{display:flex;align-items:stretch;gap:14px;border:0;border-bottom:1px solid var(--line);background:none;padding:12px 0;text-align:left;font-family:inherit;color:var(--ink);width:100%}.bkc{width:70px;aspect-ratio:3/4;border-radius:3px;overflow:hidden;flex:none;display:flex;align-items:flex-start;justify-content:center;box-shadow:inset -3px 0 0 rgba(0,0,0,.12)}.bkc img{width:100%;height:100%;object-fit:cover}.bkt{color:#fff;font-size:9px;font-weight:700;padding:7px 5px 0;line-height:1.25;text-align:center;word-break:keep-all}.bkx{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;justify-content:space-between;padding:2px 0}.bkx b{font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bkx small{font-size:12px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bkx .bkk{font-size:10.5px;line-height:1.2}.bkp{display:block;height:2px;background:var(--line);margin-top:4px;width:160px;max-width:100%}.bkp i{display:block;height:100%;background:var(--ink)}.bkgo{font-size:12px;color:var(--ink);flex:none;font-weight:500;align-self:center}.bkx{padding-top:2px}.lgsr{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;border:0;background:none;padding:6px 0 0;margin-top:6px;font:inherit;font-size:12px;color:var(--mute);text-align:left}.r19{display:inline-flex;align-items:center;justify-content:center;font-style:normal;font-size:9.5px;font-weight:800;line-height:1;height:15px;min-width:19px;padding:0 3px;border-radius:3px;background:var(--ink);color:var(--bg);margin-right:6px;vertical-align:2px;flex:none;letter-spacing:-.02em}.lt1 .r19{align-self:center;margin:0}.lt1 b{flex:0 1 auto!important}.lt1 small{margin-left:auto}.sp19{font-size:8.5px;font-weight:800;line-height:1;border:1px solid currentColor;border-radius:2px;padding:2px 2px;margin:4px 0 3px;opacity:.9}
.lgsr b{font-weight:500;color:var(--ink)}.lgsr b.no{font-weight:400;color:var(--mute);text-decoration:underline;text-underline-offset:3px}.lgsr i{font-style:normal}.lged input.srkt{width:120px;border:1px solid var(--line);border-radius:8px;padding:4px 8px;font-size:13px}
.srkind{font-size:12px;color:var(--mute);margin-bottom:3px}
.spine .spk{font-size:9px;opacity:.85;padding-bottom:3px;margin-bottom:4px;border-bottom:1px solid currentColor;max-width:80%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.srpal button{width:24px;height:24px;border-radius:50%;border:0;padding:0}
.srpal button.on{box-shadow:0 0 0 2px var(--bg),0 0 0 3.5px var(--ink)}
.srow{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line);background:var(--bg);transition:transform .15s}
.srow.drag{transition:none;position:relative;z-index:2;box-shadow:0 6px 16px rgba(0,0,0,.12)}
.srow .srt{flex:1;min-width:0;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.srx{width:26px;height:26px;border:0;border-radius:50%;background:var(--soft);color:var(--mute);font-size:15px;padding:0;flex:none}
.hdl{display:grid;place-items:center;width:36px;height:36px;color:var(--mute);touch-action:none;cursor:grab;flex:none}
.lsrl{display:flex;flex-wrap:wrap;gap:2px 12px;flex:1;min-width:0}
.lsrrow{display:flex;align-items:center;gap:10px;margin-bottom:16px}
.ltr{display:flex;align-items:flex-start;gap:10px}.ltr .lgt{flex:1;min-width:0}.ltr .lfc{padding-top:5px}
.lfc{display:flex;flex:none}.lfc button{border:0;background:none;padding:0;display:flex}.lfc button+button{margin-left:-6px}.lfc button+button .lav{box-shadow:0 0 0 1.5px var(--bg)}
.lgsub{margin:3px 0 0;font-size:14px;line-height:1.55;color:var(--mute);white-space:pre-wrap;overflow-wrap:anywhere}
.lsrl .lnk{font-size:12px;display:inline-flex;align-items:center;gap:6px;color:var(--ink)}
.lsrl i{width:8px;height:12px;border-radius:1px;display:inline-block}.lsrl span{color:var(--mute)}
.lsrnav{display:flex;gap:10px;margin:30px 0 0}
.lsrnav>*{flex:1}
.lsrnav button{display:flex;flex-direction:column;justify-content:center;min-height:54px;border:1px solid var(--line);border-radius:12px;background:none;text-align:left;padding:6px 14px;color:var(--ink)}
.lsrnav button.nx{background:var(--ink);color:var(--bg);border-color:var(--ink);align-items:flex-end;text-align:right}
.lsrnav button.end{background:none;color:var(--ink);border-color:var(--line)}
.lsrnav small{font-size:11px;opacity:.7}.lsrnav b{font-size:13px;line-height:1.4}
.srsw{width:10px;height:16px;border-radius:2px;flex:none;display:inline-block}
.qcard{display:block;width:100%;border:0;background:var(--soft);border-radius:12px;padding:12px 14px;text-align:left;margin:0 0 10px}
.qcard p{margin:0;font-size:14px;line-height:1.75;white-space:pre-wrap}
.qcard small{display:block;margin-top:6px;font-size:12px;color:var(--mute)}
#lg{position:fixed;inset:0;z-index:9;background:var(--bg);overflow:auto;display:none;overscroll-behavior:contain}
#lg.open{display:block}
#lg,#sheet{scrollbar-gutter:stable both-edges}
.lgbody .ln p{text-align:justify;text-justify:inter-character}.lgbody .ln p.lat{text-align:left;text-justify:auto}
.lgin{max-width:720px;margin:0 auto;padding-top:52px;padding-bottom:150px;min-height:100%;--nar:light-dark(#5e5e5e,#a6a6a6)}
.lgbar{position:fixed;top:0;left:0;right:0;z-index:3;display:flex;align-items:center;gap:6px;padding:6px max(2px,calc((100vw - 720px) / 2));min-height:52px;box-sizing:border-box;background:color-mix(in srgb,var(--bg) 92%,transparent);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.lgbar .sp{flex:1}
.lgbtn{height:36px;padding:0 15px;border-radius:18px;border:1px solid var(--line);background:none;font-size:13px;font-weight:600}
.lgbtn.pri{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.lsv{font-size:11px;color:var(--mute);white-space:nowrap}
.lghd{padding:22px 24px 22px;border-bottom:1px solid var(--line)}
.lgt{margin:0;font-size:19px;line-height:1.4;font-weight:700;letter-spacing:-.01em;overflow-wrap:anywhere}
.lgm{display:flex;flex-wrap:wrap;align-items:center;gap:2px 8px;margin-top:6px;font-size:12px;color:var(--mute)}
.lgm .lnk{font-size:12px;color:var(--ink)}
.lgtags{margin:4px 0 0;font-size:12px;color:var(--mute)}
.lgmemo{margin:12px 0 0;font-size:13px;line-height:1.7;white-space:pre-wrap;background:var(--soft);border-radius:10px;padding:10px 12px}
.lgbody{padding:22px 24px 0;font-size:calc(var(--lfs,14px) * var(--lfz,1));line-height:var(--llh,1.8);font-family:var(--lff,inherit)}
.lgbody .ln .who{font-family:var(--lwf,inherit)}
.lgbody{font-weight:var(--lfw,400)}.lgbody .ln.d .dt p,.lgbody .ln .qt{font-family:var(--ldf,inherit);font-weight:var(--ldw,400)}.lgbody b,.lgbody strong{font-weight:700}.lgbody .ln.d .dt>p:not(.tr){font-size:calc(var(--lfs,14px) * var(--ldz,1))}
.lkfr{display:flex;gap:6px;overflow-x:auto;padding:2px 0 4px;margin-left:auto;max-width:72%;scrollbar-width:none}
.lkfr::-webkit-scrollbar{display:none}
.lkfr button{flex:none;height:32px;padding:0 12px;border:1px solid var(--line);border-radius:999px;background:none;font-size:14px;color:var(--ink);white-space:nowrap}
.lkfr button.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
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
.lk-dlg-name .ln.d>.lav,.lk-dlg-inline .ln.d>.lav,.lk-dlg-line .ln.d>.lav,.lk-dlg-script .ln.d>.lav{display:none}
.lk-dlg-inline .ln.d .who{display:inline;font-size:inherit;line-height:inherit;margin-right:.45em}
.lk-dlg-inline.lk-sep-colon .ln.d .who::after,.lk-dlg-lead.lk-sep-colon .ln.d .who::after{content:':'}
.lk-dlg-inline.lk-sep-bar .ln.d .who::after,.lk-dlg-lead.lk-sep-bar .ln.d .who::after{content:'  |';white-space:pre;font-weight:400;color:var(--mute)}
.lk-dlg-inline .ln.d .dt,.lk-dlg-lead .ln.d .dt{display:inline}
.lk-dlg-inline .ln.d .dt>p:not(.tr),.lk-dlg-lead .ln.d .dt>p:not(.tr){display:inline}
.lk-dlg-lead .ln.d .who{display:inline;font-size:inherit;line-height:inherit;margin-right:.5em}
.lk-dlg-script .ln.d .dw{display:grid;grid-template-columns:3.8em minmax(0,1fr);column-gap:10px;align-items:baseline}
.lk-dlg-script .ln.d .who{font-size:13px;font-weight:600;line-height:inherit;color:var(--wc,var(--mute));overflow-wrap:anywhere}
.lk-dlg-line .ln.d .who{font-size:12px;font-weight:600;color:var(--wc,var(--mute));margin-bottom:3px}
.lk-dlg-line .ln.d .dt{padding-left:12px;border-left:2px solid var(--wc,var(--mute))}
.lk-ln .ln.d .dt{padding-left:12px;border-left:2px solid var(--wc,var(--mute))}.lk-ln .ln.d .who{color:var(--wc,var(--mute))}.lk-dlg-mini.lk-ln .ln.d .dt{margin-left:8px;padding-left:12px}
.lk-dlg-mini .ln.d{display:block}.lk-dlg-mini .ln.d .dw{display:contents}
.lk-dlg-mini .ln.d>.lav{display:inline-grid;width:18px!important;height:18px!important;font-size:9px;vertical-align:-3px;margin:0}
.lk-dlg-mini .ln.d .who{display:inline;font-size:13px;font-weight:600;margin-left:6px}
.lk-dlg-mini .ln.d .dt{padding-left:24px;margin-top:2px}.lk-dlg-mini .ln.d .dt>p:not(.tr){font-weight:500}
.lk-dlg-bub .ln.d .dt,.lk-dlg-bubo .ln.d .dt,.lk-dlg-bubs .ln.d .dt{display:inline-block;max-width:100%;padding:8px 12px;border-radius:4px 14px 14px 14px;margin-top:3px;background:var(--soft)}
.lk-dlg-bubo .ln.d .dt{background:none;border:1px solid color-mix(in srgb,var(--wc,var(--mute)) 35%,transparent)}
.lk-dlg-bubs .ln.d.rt{flex-direction:row-reverse}.lk-dlg-bubs .ln.d.rt .dw{display:flex;flex-direction:column;align-items:flex-end}.lk-dlg-bubs .ln.d.rt .dt{border-radius:14px 4px 14px 14px}
.lk-dlg-bub .ln.d,.lk-dlg-bubo .ln.d,.lk-dlg-bubs .ln.d{margin-top:calc(var(--lgap,6px) + 4px)}
.lk-dlg-bub .ln.q,.lk-dlg-bubo .ln.q,.lk-dlg-bubs .ln.q{background:none}.lk-dlg-bub 
.lk-wc-on .ln .who{color:color-mix(in srgb,var(--wc,var(--ink)) 80%,var(--ink))}
.lkrow{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--line);font-size:14px}
.lkrow:last-child{border-bottom:0}
.lkrow .seg{margin-left:auto;flex-wrap:wrap;justify-content:flex-end}
.lkrow>span{flex:none}
.lkrow[hidden]{display:none}
.lkpre{cursor:pointer}.lkpre .pdot{width:16px;height:16px;border-radius:50%;border:1.5px solid color-mix(in srgb,var(--ink) 35%,transparent);flex:none}.lkpre.on .pdot{border:5px solid var(--ink)}
.lkpre .pnm{flex:1;display:flex;flex-direction:column}.lkpre small{font-size:12px;color:var(--mute)}.lkpre .pmo{width:32px;height:32px}
.srpre{display:flex;align-items:center;gap:10px;margin-top:10px;font-size:12px;color:var(--mute)}.srpre select{border:1px solid var(--line);border-radius:8px;padding:4px 8px;font-size:13px;background:none;color:var(--ink)}.lkrow.sub>span{padding-left:12px;color:var(--mute);font-size:13px}
.lkh{display:flex;align-items:center;justify-content:space-between;font-size:12px;color:var(--mute);font-weight:700;margin:20px 2px 0}
.lkgrp{background:var(--soft);border-radius:12px;padding:2px 12px;margin-top:8px}
.lkgrp .lkrow{border-color:color-mix(in srgb,var(--ink) 8%,transparent)}
.lkh .ladd{font-weight:400}
.spc{margin:8px 0 18px}.spch{display:flex;align-items:center;gap:10px;margin-bottom:8px}.spch>span{flex:1;min-width:0;display:flex;flex-direction:column}.spch b{font-size:14px}.spch small{font-size:12px;color:var(--mute)}.spch .lgbtn{height:32px;padding:0 12px;font-size:12px;flex:none}
.spv{max-height:none}
.lktop{position:sticky;top:-18px;z-index:2;margin:-18px -18px 0;padding:18px 18px 10px;background:var(--bg);border-bottom:1px solid var(--line)}
.lktop h2{margin-bottom:10px}
.lkpv{border:1px solid var(--line);border-radius:12px;max-height:32vh;overflow:auto}
.lkpv .lgin{min-height:0;padding:0}.lkpv .lgbar{display:none}.lkpv .lgbody{padding:12px 16px}

.ln.q::after{content:'';position:absolute;right:9px;top:12px;width:5px;height:5px;border-radius:50%;background:var(--ink)}
.ln.q{background:none}
.ln.q:not(.sel)::before{content:'';position:absolute;left:0;right:0;top:calc(-1 * var(--qt,0px));bottom:calc(-1 * var(--qb,0px));background:var(--ulc,var(--soft));z-index:-1}
.ln.q.qs:not(.sel)::before{border-top-left-radius:10px;border-top-right-radius:10px}.ln.q.qe:not(.sel)::before{border-bottom-left-radius:10px;border-bottom-right-radius:10px}
.ln.q:not(.qs)::after{display:none}
.lk-dlg-bub .ln.q::before,.lk-dlg-bubo .ln.q::before,.lk-dlg-bubs .ln.q::before{display:none}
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
.lsug:empty{display:none}.srrec{font-style:normal;font-size:11px;font-weight:700;padding:1px 6px;border-radius:99px;background:var(--ink);color:var(--bg);margin-left:6px;vertical-align:1px}.lsugw{display:flex;flex-direction:column;gap:2px}.lsugw:empty{display:none}
.ladd{border:0;background:none;padding:0;font-size:12px;color:var(--ink);font-weight:600}
.lged textarea.lgmemo{background:var(--soft);margin-top:12px;padding:10px 12px;border-radius:10px;font-size:13px;line-height:1.7}
.lged textarea.lgsub{font-size:14px;line-height:1.55;color:var(--mute);margin-top:3px}
.lged .lgmemo:placeholder-shown{background:none;padding-left:0;padding-right:0}
@media(max-width:420px){.lcd{display:none}}#lcnt{flex:0 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lgtool .ladd{flex:none;white-space:nowrap}.lgtool{display:flex;align-items:center;gap:10px;font-size:12px;color:var(--mute);margin:0 0 8px}
.lgtool .sp{flex:1}
.lgtool .ladd{color:var(--mute)}
.lgtool .lev{flex:none}.lgtool .lev button{height:26px;padding:0 10px;font-size:12px}
button.who{border:0;background:none;padding:0;color:inherit;text-align:left;cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px}
#lprev{min-height:30vh}
.lged textarea.lgraw{font-size:14px;line-height:1.8;min-height:40vh}
.lgtail{margin:30px 0 0;padding-top:14px;padding-bottom:70px;border-top:1px solid var(--line);font-size:12px;color:var(--mute)}.lgtg{margin:0 0 16px}.lgtail>.lgnx:first-child{margin-top:4px}
.lgnx{display:block;width:100%;text-align:left;border:0;margin:0;padding:16px 18px;border-radius:14px;background:var(--soft);color:var(--ink);font:inherit}.lgnx small{display:block;font-size:11.5px;color:var(--mute)}.lgnx b{display:block;font-size:17px;font-weight:700;margin:4px 0 0}.lgnx span{display:block;font-size:13px;color:var(--mute);line-height:1.5;margin-top:5px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.lgnx.last b{font-size:15px}
.lgsf{display:flex;align-items:center;justify-content:space-between;margin-top:10px;font-size:12.5px;color:var(--mute)}.lgsf button{border:0;background:none;color:var(--ink);font:inherit;padding:6px 0}
.lged input.lgtags{font-size:12px;color:var(--ink)}
.lpk .ck{gap:10px}.lpk .ck small{margin-left:auto;color:var(--mute);font-size:12px}
.lghd,.lgbody{padding-left:16px;padding-right:16px}
.lghd{position:relative;border-bottom:0}.lghd::after{content:'';position:absolute;left:16px;right:16px;bottom:0;border-bottom:1px solid var(--line)}
.srhd.nob::after,.srhd.srhe::after,.lkpv .lghd::after{display:none}
.lgin:not(.lged):not(.srv) .lghd,.lgin:not(.lged):not(.srv) .lgbody{padding-left:30px;padding-right:30px}.lgin:not(.lged):not(.srv) .lghd::after{left:30px;right:30px}
@media(min-width:800px){.lghd,.lgbody{padding-left:28px;padding-right:28px}.lghd::after{left:28px;right:28px}.lgin:not(.lged):not(.srv) .lghd,.lgin:not(.lged):not(.srv) .lgbody{padding-left:48px;padding-right:48px}.lgin:not(.lged):not(.srv) .lghd::after{left:48px;right:48px}}
.lged .lchip,.lged .lref,.lged .lpick,.lged .lsug1 .ladd{display:inline-flex;align-items:center;gap:5px;flex:none;height:28px;padding:0 11px;border:1px solid var(--line);border-radius:999px;background:none;font:inherit;font-size:12.5px;font-weight:400;color:var(--ink);white-space:nowrap;box-sizing:border-box}.lged .lchip.on{background:var(--ink);border-color:var(--ink);color:var(--bg);font-weight:600}.lged .lchip.on2{font-weight:400}.lged .lref{padding:0 4px 0 4px}.lged .lref .x{width:20px;height:20px;font-size:13px;color:var(--mute)}.lged .lpick,.lged .lsug1 .ladd{color:var(--mute)}.lged .lsug1 .ladd{border-style:dashed}.lged .lsug1{gap:6px;margin-top:8px;align-items:center;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.lged .lsug1 em{font-size:12px;color:var(--mute);margin-right:2px}.lged .lhrow{gap:6px}
.lged .lghd,.lged .lgbody{padding-left:26px;padding-right:26px}.lged .lghd::after{left:26px;right:26px}@media(min-width:800px){.lged .lghd,.lged .lgbody{padding-left:40px;padding-right:40px}.lged .lghd::after{left:40px;right:40px}}
#lg .wbtn{display:none}@media(min-width:1100px){#lg .wbtn{display:inline-flex}}
`;
function ensureUI(){if(ready)return;ready=true;
  const s=document.createElement('style');s.textContent=CSS;document.head.appendChild(s);
  const g=document.createElement('section');g.id='lg';g.setAttribute('aria-label','로그');document.body.appendChild(g);
  document.addEventListener('click',onClick);
  document.addEventListener('change',e=>{if(e.target.id==='lsort'){U.sort=e.target.value;saveU();render()}if(e.target.id==='lstyle'){U.ls=e.target.value;saveU();render()}if(e.target.id==='lshelf'){U.shelf=e.target.value;saveU();render()}});
  g.addEventListener('input',onInput);g.addEventListener('pointerdown',dragStart);g.addEventListener('scroll',barMark,{passive:true});
  window.addEventListener('pagehide',flushBody);document.addEventListener('visibilitychange',()=>{if(document.hidden)flushBody()});}

/* ---------- 목록 ---------- */
function visible(){const q=str(st.q).toLowerCase();if(q&&!bidxBusy&&!window.PUB&&L.some(m=>!BIDX.has(m.id)))buildBidx();
  return L.filter(m=>(!U.nos||!inSeries(m.id))&&(!U.ref||linked(m,U.ref))&&(!U.tag||m.tags.includes(U.tag))&&(!st.folder||inFold(m.refs,st.folder))&&(!U.h19||!m.r19)&&(!q||[m.title,m.memo,...m.tags,...m.refs.map(r=>{const i=byId(r);return i?titleOf(i):''}),...m.quotes.map(x=>x.t),m.pre||'',BIDX.get(m.id)||''].join(' ').toLowerCase().includes(q)))
    .sort((a,b)=>U.sort==='name'?(a.title||'~').localeCompare(b.title||'~','ko'):U.sort==='upd'?b.updated-a.updated:b.created-a.created)}
function pairInfo(refs){const its=refs.map(byId).filter(Boolean),vp=viaPair(refs),pr=its.find(i=>i.kind==='pair'),cs=its.filter(i=>i.kind!=='pair'&&!vp.has(i.id)),nm=i=>i.name||'이름 없음';
  const key=[...(pr?[pr.id]:[]),...cs.map(i=>i.id).sort()].join('+');
  if(pr){const mem=pr.members.map(mm=>{const c=mm.ref&&byId(mm.ref);return c?c.name:mm.name}).filter(Boolean).join(' × ');return {key,its,lab:pr.name||mem||'이름 없음',sub:[pr.name?mem:'',...cs.map(nm)].filter(Boolean).join(' · ')}}
  return {key,its,lab:cs.length?cs.map(nm).join(' × '):'연결 없음',sub:''}}
const gkey=m=>pairInfo(m.refs).key;
function bigAv(its){its=people(its);if(!its.length)return `<span class="lbig"><i class="lav" style="width:38px;height:38px;${paint('')}"></i></span>`;
  if(its.length===1)return `<span class="lbig">${av(its[0],38)}</span>`;
  return `<span class="lbig two">${av(its[0],28)}${av(its[1],28)}</span>`}
function rowHtml(m,no){const vp=viaPair(m.refs),its=m.refs.filter(r=>!vp.has(r)).map(byId).filter(Boolean),tit=esc(m.title||'제목 없는 로그'),q='';
  const line=m.memo?esc(m.memo):m.pre?esc(qx(m.pre)):m.tags.length?esc(m.tags.map(t=>'#'+t).join(' ')):'';
  if(false){const meta=[its.map(i=>titleOf(i)||'이름 없음').join(' · '),m.tags.map(t=>'#'+t).join(' '),q].filter(Boolean).join(' · ');
    return `<button class="lrow lnum" data-log="${esc(m.id)}"><span class="lno">${String(no).padStart(2,'0')}</span><span class="ltx"><b>${tit}</b>${m.pre||m.memo?`<small class="lpre2">${esc(qx(m.pre||m.memo))}</small>`:''}${meta?`<small>${esc(meta)}</small>`:''}</span></button>`}
  return `<button class="lrow lpv${m.star?' bk':''}" data-log="${esc(m.id)}">${bigAv(its)}<span class="ltx"><span class="lt1"><b>${tit}</b>${m.r19?R19:''}${q?`<small>${q}</small>`:''}</span>${line?`<small class="lpre1">${line}</small>`:''}</span>${m.star?RIBH:''}</button>`}
function listHtml(list){
  if(U.sort!=='group'){const asc=list.slice().sort((a,b)=>a.created-b.created),no=new Map(asc.map((m,i)=>[m.id,i+1]));return list.map(m=>rowHtml(m,no.get(m.id))).join('')}
  const G=new Map();list.forEach(m=>{const k=gkey(m);if(!G.has(k))G.set(k,[]);G.get(k).push(m)});
  const keys=[...G.keys()].sort((a,b)=>!a?1:!b?-1:G.get(b).length-G.get(a).length||a.localeCompare(b));
  return keys.map(k=>{const ms=G.get(k).sort((a,b)=>b.created-a.created),P=k?pairInfo(ms[ms.length-1].refs):{its:[],lab:'연결 없음',sub:''},its=P.its,n=ms.length;
    return `<section class="lgrp"><div class="lgh"><span class="lavs">${its.slice(0,3).map(i=>av(i,26)).join('')}</span><b>${esc(P.lab)}</b>${P.sub?`<small class="shs">${esc(P.sub)}</small>`:''}<small>${n}</small></div>${ms.map((m,i)=>rowHtml(m,n-i)).join('')}</section>`}).join('')}
function selMark(){if(typeof selOn==='undefined'||!selOn)return;$('#ltitle').textContent='여러 개 선택';window.selUpd&&selUpd()}
function render(){ensureUI();LK=U.look;
  document.querySelectorAll('#tabbar [data-a=kind]').forEach(x=>x.classList.toggle('on',x.dataset.v==='log'));
  if(U.ref&&!byId(U.ref))U.ref='';const it=U.ref&&byId(U.ref);
  const fo=st.folder&&store.folders.find(f=>f.id===st.folder);$('#ltitle').textContent=it?(titleOf(it)||'이름 없음')+' · 로그':fo?fo.name+' · 로그':'로그';
  const sv=U.lv==='series',nos=U.nos&&!sv&&U.lv!=='quote';
  if(st.folder&&!store.folders.some(f=>f.id===st.folder))st.folder='';const fc=(U.h19&&!sv?1:0)+(U.ref?1:0)+(U.tag&&!sv?1:0)+(nos?1:0);$('#fltBtn').classList.toggle('on',!!fc);
  const fb=$('#fbar');fb.hidden=!fc;if(fc)fb.innerHTML=`<span>필터 · ${esc([it&&(titleOf(it)||'이름 없음')+(it.kind==='char'?' (페어 포함)':''),!sv&&U.tag&&'#'+U.tag,nos&&'시리즈 밖 로그',U.h19&&!sv&&'R18 숨김'].filter(Boolean).join(' · '))}</span><button data-la="fclear">해제</button>`;
  const seg=`<div class="seg"><button class="${U.lv==='list'||!U.lv?'on':''}" data-la="lv" data-v="list">로그</button><button class="${sv?'on':''}" data-la="lv" data-v="series">시리즈</button><button class="${U.lv==='quote'?'on':''}" data-la="lv" data-v="quote">북마크</button></div>`;
  if(sv){const xs=SR.filter(x=>(!U.ref||x.refs.some(r=>related(U.ref).has(r)))&&(!st.folder||x.folders.includes(st.folder)||inFold(x.refs,st.folder))&&(!st.q||[x.title,x.memo].join(' ').toLowerCase().includes(str(st.q).toLowerCase())));
    const SL=U.sv==='list';
    $('#r2').innerHTML=`<button class="ib svt" data-la="sview" aria-label="${SL?'서가로 보기':'목록으로 보기'}" title="${SL?'서가로 보기':'목록으로 보기'}">${SL?IC_SH:IC_LS}</button>${SL?'':`<select id="lshelf" aria-label="선반 묶기">${[['pair','페어별'],['folder','폴더별'],['one','한 선반']].map(([k,l])=>`<option value="${k}" ${(U.shelf||'pair')===k?'selected':''}>${l}</option>`).join('')}</select>`}<span class="sp2"></span>${seg}`;
    const g=$('#grid');g.className='grid lgrid';$('#jump').hidden=true;
    // 시리즈 보기 검색은 시리즈 이름·소개만 봐서, 로그 쪽 검색으로 가는 길을 같이 보여 줘요
    const sq=st.q?`<div class="srq"><span>시리즈 이름·소개에서 찾은 결과예요</span><button class="lnk" data-la="lv" data-v="list">로그에서 ‘${esc(st.q)}’ 찾기 ›</button></div>`:'';
    g.innerHTML=sq+(SL?srLib(xs):shelfHtml(xs));renderDrawer();selMark();return}
  const list=visible(),qv=U.lv==='quote';
  const qs=qv?list.flatMap(m=>m.quotes.slice().sort((a,b)=>a.k-b.k).map(q=>({m,q}))):[];
  $('#r2').innerHTML=`<select id="lsort" aria-label="정렬">${[['date','등록순'],['upd','최근 수정순'],['name','제목순'],['group','페어별']].map(([k,l])=>`<option value="${k}" ${U.sort===k?'selected':''}>${l}</option>`).join('')}</select><span class="sp2"></span>${seg}`;
  const g=$('#grid');g.className='grid lgrid';$('#jump').hidden=true;
  if(qv){const hl=U.bm==='hl',st=list.filter(m=>m.star).sort((a,b)=>(b.starAt||b.updated)-(a.starAt||a.updated));
    const sw=`<div class="bmsw"><button class="${hl?'':'on'}" data-la="bm" data-v="">북마크한 로그 <em>${L.filter(m=>m.star).length}</em></button><button class="${hl?'on':''}" data-la="bm" data-v="hl">밑줄 <em>${L.reduce((a,m)=>a+m.quotes.length,0)}</em></button></div>`;
    if(hl)g.innerHTML=sw+(qs.length?qs.map(({m,q})=>`<button class="qcard" data-log="${esc(m.id)}" data-k="${q.k}"><p>${esc(q.t)}</p><small>${esc(m.title||'제목 없는 로그')}</small></button>`).join(''):`<div class="empty">${L.some(m=>m.quotes.length)?'찾는 밑줄이 없어요.':'아직 밑줄이 없어요.<br>로그를 읽다가 글자를 골라 밑줄을 그을 수 있어요.'+HLK('log')}</div>`);
    else g.innerHTML=sw+(st.length?st.map(m=>{const P=pairInfo(m.refs),x=SR.find(z=>z.logs.includes(m.id));return `<button class="lrow bmrow" data-log="${esc(m.id)}"><span class="ltx"><b>${esc(m.title||'제목 없는 로그')}</b><small>${esc([m.refs.length?P.lab:'',x?`${x.title||'제목 없는 시리즈'} · ${srLogs(x).indexOf(m.id)+1}화`:''].filter(Boolean).join(' · '))}</small></span><span class="bmst" aria-hidden="true">★</span></button>`}).join(''):`<div class="empty">${L.some(m=>m.star)?'찾는 로그가 없어요.':'아직 북마크한 로그가 없어요.<br>로그 위쪽 ☆나 ⋯ 메뉴에서 북마크할 수 있어요.'+HLK('log')}</div>`)}
  else g.innerHTML=list.length?listHtml(list):`<div class="empty">${L.length?'찾는 로그가 없어요.':'아직 로그가 없어요.<br>'+ADDBY('+ 버튼으로')+' 채팅 로그를 붙여 넣어 보세요.'+HLK('log')}</div>`;
  renderDrawer();backfillPre();selMark()}
function shelfHtml(xs){
  if(!xs.length)return `<div class="empty">${SR.length?'찾는 시리즈가 없어요.':'아직 시리즈가 없어요.<br>'+ADDBY('+ 버튼으로')+' 시리즈를 만들고 로그를 꽂아 보세요.'+HLK('log')}</div>${nosRow()}`;
  const mode=U.shelf||'pair',G=new Map(),add=(k,lab,its,x,sub)=>{if(!G.has(k))G.set(k,{lab,its,xs:[],sub:sub||''});G.get(k).xs.push(x)};
  xs.forEach(x=>{const its=x.refs.map(byId).filter(Boolean);
    if(mode==='one')add('*','모든 시리즈',[],x);
    else if(mode==='folder'){const fs=[...new Set([...x.folders,...(window.refsFolds?refsFolds(x.refs):[])])].map(f=>store.folders.find(y=>y.id===f)).filter(Boolean);
      if(fs.length)fs.forEach(f=>add('f:'+f.id,f.name,[],x));else add('f:','폴더 없음',[],x)}
    else{const vp=viaPair(x.refs),pr=its.find(i=>i.kind==='pair'),cs=its.filter(i=>i.kind!=='pair'&&!vp.has(i.id)),nm=i=>i.name||'이름 없음';
      const k=[...(pr?[pr.id]:[]),...cs.map(i=>i.id).sort()].join('+');
      if(pr){const mem=pr.members.map(mm=>{const c=mm.ref&&byId(mm.ref);return c?c.name:mm.name}).filter(Boolean).join(' × ');
        add('p:'+k,pr.name||mem||'이름 없음',its,x,[pr.name?mem:'',...cs.map(nm)].filter(Boolean).join(' · '))}
      else add('p:'+k,cs.length?cs.map(nm).join(' × '):'연결 없음',its,x)}});
  const W=Math.max(200,(($('#grid')||{}).clientWidth||358)-8);
  const keys=[...G.keys()].sort((a,b)=>/:$/.test(a)?1:/:$/.test(b)?-1:Math.max(...G.get(b).xs.map(x=>x.updated))-Math.max(...G.get(a).xs.map(x=>x.updated)));
  const grp=keys.map(k=>{const g=G.get(k),pr=g.its.find(i=>i.kind==='pair');return {k,lab:g.lab,pr,pp:people(g.its).slice(0,2),its:g.xs.slice().sort((a,b)=>(KORD[a.kind]??3)-(KORD[b.kind]??3)||a.created-b.created).map(x=>{const n=srLogs(x).length;return {x,n,sw:28+Math.min(n,16)*1.2}})}});
  const GW=12+16,WW=W-8;let rows=[],row=[],w=0;
  grp.forEach(g=>{const tot=GW+g.its.reduce((a,it)=>a+it.sw,0);if(row.length&&w+tot>WW&&tot<=WW){rows.push(row);row=[];w=0}let cur=null;
    g.its.forEach(it=>{if(!cur){if(row.length&&w+GW+it.sw>WW){rows.push(row);row=[];w=0}cur={g,its:[]};w+=GW}else if(w+it.sw>WW){row.push(cur);rows.push(row);row=[];w=GW;cur={g,its:[]}}cur.its.push(it);w+=it.sw});if(cur)row.push(cur)});if(row.length)rows.push(row);
  const sp=({x,n,sw})=>`<button class="spine" data-sr="${esc(x.id)}" style="width:${sw}px;height:${(srKind(x)?132:116)+Math.min(n,24)*2.2}px;background:${srCol(x)}${lightC(srCol(x))?';color:#141414':''}" aria-label="${esc((srKind(x)?srKind(x)+' ':'')+(x.title||'제목 없는 시리즈')+' '+n+'화')}">${srKind(x)?`<span class="spk">${esc(srKind(x))}</span>`:''}<span class="spt">${esc(x.title||'제목 없음')}</span>${srR19(x)?'<span class="sp19">R18</span>':''}<small>${n}</small>${isFav(x.id)?'<i class="rib"></i>':''}</button>`;
  const lab=g=>`<span class="sfa">${g.pp.map(i=>av(i,13)).join('')}</span><span class="sbn">${esc(g.lab)}</span>`;
  return `<div class="shv">${rows.map(r=>`<div class="shr">${r.map(c=>{const bw=c.its.reduce((a,it)=>a+it.sw,0)+8;return `<div class="shc${bw<84?' nar':''}" style="width:${bw}px"><div class="shb">${c.its.map(sp).join('')}</div>${c.g.pr?`<button class="shl" data-open="${esc(c.g.pr.id)}" title="${esc(c.g.lab)}">${lab(c.g)}</button>`:`<span class="shl" title="${esc(c.g.lab)}">${lab(c.g)}</span>`}</div>`}).join('')}</div>`).join('')}</div>`+nosRow()}
const IC_LS='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',IC_SH='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4v15M10 4v15M15 6l3.5 13M3 20h18"/></svg>';
function srLib(xs){const X=xs.slice().sort((a,b)=>b.updated-a.updated);if(!X.length)return nosRow();
  const cov=x=>`<span class="bkc" style="${x.img?'':`background:${srCol(x)}`}">${x.img?`<img src="${esc(x.img)}" alt="">`:`<span class="bkt" style="${lightC(srCol(x))?'color:#141414':''}">${esc(x.title||'')}</span>`}</span>`;
  const pl=x=>{const it=x.refs.map(byId).filter(Boolean),pr=it.find(i=>i.kind==='pair');return pr?(pr.name||people([pr]).map(c=>c.name).join(' × ')):people(it).map(c=>c.name).join(' × ')};
  return `<div class="bkl">${X.map(x=>{const ls=srLogs(x),li=ls.indexOf(x.last),pc=ls.length?Math.round((li+1)/ls.length*100):0;return `<button class="bkr" data-sr="${esc(x.id)}">${cov(x)}<span class="bkx">${srKind(x)?`<small class="bkk">${esc(srKind(x))}</small>`:''}<b>${srR19(x)?R19:''}${esc(x.title||'제목 없는 시리즈')}</b>${(()=>{const fd=[...new Set([...x.folders,...(window.refsFolds?refsFolds(x.refs):[])])].map(id=>(store.folders.find(f=>f.id===id)||{}).name).filter(Boolean).join(', '),t=[fd,pl(x)].filter(Boolean).join(' · ');return t?`<small>${esc(t)}</small>`:''})()}<small class="bkm">총 ${ls.length}화${li<0&&ls.length?' · 안 읽음':''}</small>${li>=0?`<i class="bkp"><i style="width:${pc}%"></i></i>`:''}</span><span class="bkgo">${li>=0&&li<ls.length-1?`${li+2}화 ›`:li<0&&ls.length?'1화 ›':li>=0?'다 읽음':''}</span></button>`}).join('')}</div>`+nosRow()}
function nosRow(){const n=L.filter(m=>!inSeries(m.id)).length;return n?`<button class="nosr" data-la="nos"><span>시리즈에 넣지 않은 로그</span><small>${n}편 보기 ›</small></button>`:''}
function filterSheet(){const used=[...new Set(L.flatMap(m=>m.refs))].map(byId).filter(Boolean);
  const cnt=i=>L.filter(m=>m.refs.includes(i.id)||(i.kind!=='pair'&&m.refs.some(r=>{const p=byId(r);return p&&p.kind==='pair'&&p.members.some(mm=>mm.ref===i.id)}))).length;
  const ord=X=>X.map(i=>[i,cnt(i)]).sort((a,b)=>b[1]-a[1]||(titleOf(a[0])||'').localeCompare(titleOf(b[0])||'','ko')).map(x=>x[0]);
  const prs=ord(used.filter(i=>i.kind==='pair'));
  const chs=ord([...new Set([...used.filter(i=>i.kind!=='pair').map(i=>i.id),...prs.flatMap(p=>p.members.map(mm=>mm.ref).filter(Boolean))])].map(byId).filter(Boolean));
  const fds=store.folders.filter(f=>L.some(m=>inFold(m.refs,f.id))||SR.some(x=>x.folders.includes(f.id)));
  const tc=new Map();L.forEach(m=>m.tags.forEach(t=>tc.set(t,(tc.get(t)||0)+1)));const tags=[...tc.keys()].sort((a,b)=>tc.get(b)-tc.get(a)||a.localeCompare(b,'ko'));
  const fi=i=>`<button class="fgi ${U.ref===i.id?'on':''}" data-fset="${esc(i.id)}"><span class="fga">${people([i]).slice(0,2).map(c=>av(c,i.kind==='pair'?26:34)).join('')}</span><span>${esc(titleOf(i)||'이름 없음')}</span></button>`;
  const sec=(t,h)=>`<div class="fsec"><div class="fsh">${t}</div>${h}</div>`;
  const draw=()=>{const sc=[...document.querySelectorAll('#sheet .fstr,#sheet .ftg')].map(x=>x.scrollLeft);
    sheet(`<h2>로그 필터</h2>${fds.length?sec('폴더',`<div class="ftg">${fds.map(f=>`<button class="${st.folder===f.id?'on':''}" data-ffold="${esc(f.id)}">${esc(f.name)}</button>`).join('')}</div>`):''}${prs.length?sec('페어',`<div class="fstr">${prs.map(fi).join('')}</div>`):''}${chs.length?sec('캐릭터',`<div class="fstr">${chs.map(fi).join('')}</div>`):''}${tags.length?sec('태그',`<div class="ftg">${tags.map(t=>`<button class="${U.tag===t?'on':''}" data-ftag="${esc(t)}">#${esc(t)}</button>`).join('')}</div>`):''}${sec('R18',`<div class="ftg"><button class="${U.h19?'on':''}" data-f19="1">R18 숨기기</button></div>`)}${!fds.length&&!prs.length&&!chs.length&&!tags.length?'<p class="hint">아직 캐릭터나 태그를 연결한 로그가 없어요.</p>':'<p class="hint">캐릭터를 고르면 그 캐릭터가 들어간 페어의 로그도 함께 보여요.</p>'}<div class="btns"><button class="btn" data-c="clr">전체 보기</button><button class="btn pri" data-c="no">닫기</button></div>`,e=>{
      if(e.target.closest('[data-f19]')){U.h19=!U.h19;saveU();render();draw();return}const fo=e.target.closest('[data-ffold]'),f=e.target.closest('[data-fset]'),t=e.target.closest('[data-ftag]'),c=(e.target.closest('[data-c]')||{}).dataset?.c;
      if(fo){st.folder=st.folder===fo.dataset.ffold?'':fo.dataset.ffold}else if(f){U.ref=U.ref===f.dataset.fset?'':f.dataset.fset}else if(t){U.tag=U.tag===t.dataset.ftag?'':t.dataset.ftag}else if(c==='clr'){U.ref='';U.tag=''}else if(c==='no'){closeSheet();return}else return;
      saveU();render();draw()});
    [...document.querySelectorAll('#sheet .fstr,#sheet .ftg')].forEach((x,i)=>{if(sc[i])x.scrollLeft=sc[i]})};
  draw()}
function inFold(refs,f){return (window.refsFolds?refsFolds(refs):[]).includes(f)}
function filterBy(id){if(V)closeAll(true);U.ref=id;U.tag='';U.lv='list';saveU();render()}

/* ---------- 로그 한 편 ---------- */
function showLg(){ensureUI();$('#lg').classList.add('open');document.body.style.overflow='hidden'}
function hideLg(){const g=$('#lg');g.classList.remove('open');g.innerHTML='';if(!pg)document.body.style.overflow='';if(st.kind==='log')render()}
function finishV(silent){if(!V||!V.edit)return;if(V.kind==='s')finishSrEdit(silent);else finishEdit(silent)}
function pushView(v){showLg();if(V){finishV(true);V.y=$('#lg').scrollTop;VS.push(V)}V=v;history.pushState({lg:VS.length+1},'')}
function drawV(keep){if(!V)return;return V.kind==='s'?drawSeries(keep):drawLog(keep)}
function goBack(){if(history.state&&history.state.lg)history.back();else closeAll()}
function closeAll(fromPop){if(!V)return;finishV(true);const d=VS.length+1;V=null;VS=[];hideLg();window.markCur&&markCur();if(!fromPop&&history.state&&history.state.lg)history.go(-Math.min(d,+history.state.lg||1))}
const closeLog=closeAll;
function pop(){const d=(history.state&&+history.state.lg)||0;let cur=V?VS.length+1:0;if(cur<=d)return false;
  while(V&&cur>d){finishV(true);V=VS.pop()||null;cur--}
  if(!V){hideLg();return true}
  const y=V.y||0;Promise.resolve(drawV()).then(()=>{$('#lg').scrollTop=y});return true}
function autoSid(id){const top=V&&V.kind==='s'?V.sid:'';if(top&&bySr(top)&&bySr(top).logs.includes(id))return top;const xs=SR.filter(x=>x.logs.includes(id));return xs.length===1?xs[0].id:''}
function markRead(sid,id){const x=sid&&bySr(sid);if(x&&x.last!==id){x.last=id;touchSr(x)}}
function openLog(id,k,edit,sid){if(window.closePageForPane&&matchMedia('(min-width:1100px)').matches)closePageForPane();if(!byLog(id))return;sid=sid||autoSid(id);pushView({id,sid,edit:!!edit,tab:'body',sel:-1,raw:false,B:null});markRead(sid,id);
  drawLog().then(()=>{if(k!=null&&k>=0)scrollK(k)})}
function swapLog(id){if(!byLog(id)||!V)return;finishV(true);V={id,sid:V.sid,edit:false,tab:'body',sel:-1,raw:false,B:null,toc:null};markRead(V.sid,id);drawLog().then(()=>{$('#lg').scrollTop=0})}
function openSeries(sid,edit){if(!bySr(sid))return;pushView({kind:'s',sid,edit:!!edit});drawSeries()}
function scrollK(k){const el=$(`#lg .ln[data-k="${k}"]`);if(!el)return;el.scrollIntoView({block:'center'});el.classList.add('sel');setTimeout(()=>el.classList.remove('sel'),1400)}
async function drawLog(keep){if(!V||V.kind==='s')return;const m=byLog(V.id);if(!m){closeAll(true);return}
  if(V.edit)return drawEdit();
  const box=$('#lg'),y=keep?box.scrollTop:0,id=V.id;
  const cached=MEM.get(id);if(cached&&(!m.bupd||cached.upd>=m.bupd))V.B=parse(cached.t);
  paintLog(m);box.scrollTop=y;
  if(!V.B){V.loading=true;const t=await getBody(m);if(!V||V.id!==id||V.edit)return;V.loading=false;V.text=t;V.B=t==null?null:parse(t);V.missing=t==null;paintLog(m);box.scrollTop=y}
  else V.text=cached.t}
function paintLog(m){useLook(m);const box=$('#lg'),its=m.refs.map(byId).filter(Boolean);
  const ps=people(its),faces=ps.length?`<span class="lfc">${ps.slice(0,4).map(i=>`<button data-open="${esc(i.id)}" aria-label="${esc(titleOf(i)||'이름 없음')}">${av(i,20)}</button>`).join('')}</span>`:'';
  const sl=srLine(m);
  V.tab='body';
  box.innerHTML=`<div ${lookAttr()}><div class="lgbar vb"><button class="ib" data-la="back" aria-label="뒤로">${IC.back}</button><span class="sp"></span><button class="ib lkb" data-la="look" aria-label="보기 설정">가</button><button class="ib" data-la="toc" aria-label="목차와 밑줄">${LI.menu}</button></div>
  <header class="lghd">${sl?`<div class="lsrrow">${sl}${faces}</div><h1 class="lgt">${esc(m.title||'제목 없는 로그')}</h1>`:`<div class="ltr"><h1 class="lgt">${esc(m.title||'제목 없는 로그')}</h1>${faces}</div>`}${m.memo?`<p class="lgsub">${esc(m.memo)}</p>`:''}</header>
  <div class="lgbody" id="lgbody">${bodyHtml(m)}${V.tab==='body'?endHtml(m):''}</div></div>
  ${pillHtml(m)}${tocHtml(m)}
  <nav class="tabs" id="lsel" hidden></nav>${V.ex?'<nav class="lxbar" id="lxbar"></nav>':''}`;
  box.classList.toggle('exm',!!V.ex);if(V.tab==='body'&&!V.raw)paintQP(m);qMark();requestAnimationFrame(barMark);window.markCur&&markCur();if(V.ex){const t=$('#lpill');if(t)t.hidden=true;exMark()}else markSel()}
function qMark(){document.querySelectorAll('#lg .ln.q').forEach(el=>{const pv=el.previousElementSibling,nx=el.nextElementSibling,pOn=pv&&pv.classList.contains('q'),nOn=nx&&nx.classList.contains('q'),r=el.getBoundingClientRect();
  el.classList.toggle('qs',!pOn);el.classList.toggle('qe',!nOn);el.style.setProperty('--qt',pOn?Math.max(0,(r.top-pv.getBoundingClientRect().bottom)/2+.5)+'px':'0px');el.style.setProperty('--qb',nOn?Math.max(0,(nx.getBoundingClientRect().top-r.bottom)/2+.5)+'px':'0px')})}
/* 끌어서 범위 고르기: 휴대폰은 길게 누른 채, PC는 마우스로 */
(function(){let T=null;window._lgDrag=0;
  const ok=()=>V&&V.kind!=='s'&&!V.edit&&V.tab!=='quote'&&!V.raw&&V.B&&V.B.length;
  const lnAt=(x,y)=>{const el=document.elementFromPoint(x,y),ln=el&&el.closest&&el.closest('#lgbody .ln');return ln?+ln.dataset.k:null};
  const put=(a,k)=>{const lo=Math.min(a,k),hi=Math.max(a,k),S=new Set();for(let i=lo;i<=hi;i++)if(V.B[i]&&V.B[i].t!=='hr')S.add(i);
    if(V.ex){V.ex.set=S;V.ex.anc=a;exMark()}else if(S.size){V.ss=S;V.sel=k;V.sa=a;markSel()}};
  let sc=0,sy=0;const roll=()=>{if(!T||!T.on||!sy){sc=0;return}const b=$('#lg');if(b)b.scrollTop+=sy;const k=lnAt(T.lx,T.ly);if(k!=null)put(T.a,k);sc=requestAnimationFrame(roll)};
  document.addEventListener('pointerdown',e=>{T=null;if(true)return;const ln=e.target.closest&&e.target.closest('#lgbody .ln');if(!ln||e.target.closest('button,a,.lpic,input,textarea,select'))return;
    T={id:e.pointerId,a:+ln.dataset.k,x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,on:false,touch:e.pointerType!=='mouse'};
    if(T.touch){const t=T;t.tm=setTimeout(()=>{if(T===t){t.on=true;try{navigator.vibrate&&navigator.vibrate(12)}catch(_){}put(t.a,t.a)}},380)}});
  document.addEventListener('pointermove',e=>{if(!T||e.pointerId!==T.id)return;const d=Math.hypot(e.clientX-T.x,e.clientY-T.y);T.lx=e.clientX;T.ly=e.clientY;
    if(!T.on){if(T.touch){if(d>8){clearTimeout(T.tm);T=null}return}if(d<6)return;const k=lnAt(e.clientX,e.clientY);if(k==null||k===T.a)return;T.on=true;getSelection&&getSelection().removeAllRanges()}
    e.preventDefault();const k=lnAt(e.clientX,e.clientY);if(k!=null)put(T.a,k);
    const b=$('#lg');if(b){const r=b.getBoundingClientRect();sy=e.clientY<r.top+70?-10:e.clientY>r.bottom-90?10:0;if(sy&&!sc)sc=requestAnimationFrame(roll)}});
  const end=e=>{if(!T||(e&&e.pointerId!==T.id))return;clearTimeout(T.tm);if(T.on)window._lgDrag=Date.now();T=null;sy=0};
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
  document.addEventListener('touchmove',e=>{if(T&&T.on)e.preventDefault()},{passive:false});
  document.addEventListener('selectstart',e=>{if(T&&T.on)e.preventDefault()})})();
/* ---------- 이미지로 발췌 ---------- */
const LSV=(p,w)=>`<svg viewBox="0 0 24 24" width="${w||22}" height="${w||22}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const LI={menu:LSV('<path d="M4 7h16M4 12h16M4 17h16"/>'),prev:LSV('<path d="M15 5l-7 7 7 7"/>',20),next:LSV('<path d="M9 5l7 7-7 7"/>',20),
  bm:LSV('<path d="M7 3.5h10a1 1 0 011 1V20.5l-6-4-6 4V4.5a1 1 0 011-1z"/>',21),bmOn:'<svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M7 3.5h10a1 1 0 011 1V20.5l-6-4-6 4V4.5a1 1 0 011-1z"/></svg>',
  share:LSV('<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v6.5A1.5 1.5 0 006.5 20h11a1.5 1.5 0 001.5-1.5V12"/>',21),
  more:LSV('<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>',21),
  pen:LSV('<path d="M15.5 4.5l4 4L8 20H4v-4z"/>',22),x:LSV('<path d="M6 6l12 12M18 6L6 18"/>')};
function endHtml(m){const x=V.sid&&bySr(V.sid),ls=x?srLogs(x):[],i=ls.indexOf(m.id),nx=i>=0&&i<ls.length-1?byLog(ls[i+1]):null;
  const tg=m.tags.length?`<p class="lgtg">${esc(m.tags.map(t=>'#'+t).join(' '))}</p>`:'';if(!tg&&!(x&&i>=0))return '';
  const card=nx?`<button class="lgnx" data-la="sgo" data-v="${esc(nx.id)}"><small>다음 화 · ${String(i+2).padStart(2,'0')}</small><b>${nx.r19?R19:''}${esc(nx.title||'제목 없는 로그')}</b>${nx.memo||nx.pre?`<span>${esc(nx.memo||qx(nx.pre))}</span>`:''}</button>`:(x&&i>=0?`<div class="lgnx last"><small>마지막 화예요</small><b>${esc(x.title||'제목 없는 시리즈')}</b></div>`:'');
  const foot=x&&i>=0?`<div class="lgsf"><span>${esc(x.title||'제목 없는 시리즈')} · ${ls.length}화 중 ${i+1}화</span><button data-sr="${esc(x.id)}">목록 ›</button></div>`:'';
  return `<div class="lgtail">${tg}${card}${foot}</div>`}
function pillHtml(m){const x=V.sid&&bySr(V.sid),ls=x?srLogs(x):[],i=ls.indexOf(m.id),pv=i>0?ls[i-1]:'',nx=i>=0&&i<ls.length-1?ls[i+1]:'';
  return `<nav class="lpill" id="lpill"><button class="ch${pv?'':' dis'}" ${pv?`data-la="sgo" data-v="${esc(pv)}"`:'disabled'} aria-label="이전 화">${LI.prev}${pv?`${i}화`:'이전'}</button><i></i>
  <button data-la="star" aria-label="${m.star?'북마크 빼기':'북마크'}" aria-pressed="${!!m.star}">${m.star?LI.bmOn:LI.bm}</button><button data-la="lshare" aria-label="공유">${LI.share}</button><button data-la="more" aria-label="더 보기">${LI.more}</button><i></i>
  <button class="ch${nx?'':' dis'}" ${nx?`data-la="sgo" data-v="${esc(nx)}"`:'disabled'} aria-label="다음 화">${nx?`${i+2}화`:'다음'}${LI.next}</button></nav>
  <button class="lfab" data-la="ledit" aria-label="편집">${LI.pen}</button>`}
function tocHtml(m){if(!V.toc)return '';const x=V.sid&&bySr(V.sid)||SR.find(y=>y.logs.includes(m.id)),qs=m.quotes.slice().sort((a,b)=>a.k-b.k),t=x&&V.toc!=='ul'?'toc':'ul';
  const head=x?`<div class="tsh">${srCov(x)}<div><small>${esc(srKind(x)||'시리즈')}</small><b>${esc(x.title||'제목 없는 시리즈')}</b><small>${esc([people(x.refs.map(byId).filter(Boolean)).map(i=>titleOf(i)||'이름 없음').join(' · '),srLogs(x).length+'화'].filter(Boolean).join(' · '))}</small>${x.memo?`<p>${esc(x.memo)}</p>`:''}</div></div>`:`<div class="tsh none"><div><b>${esc(m.title||'제목 없는 로그')}</b><small>시리즈에 넣지 않은 로그예요</small><button class="lnk" data-la="srpick">시리즈에 넣기 ›</button></div></div>`;
  const ls=x?srLogs(x):[];
  const body=t==='toc'?ls.map((id,i)=>{const l=byLog(id);return `<button class="tr${id===m.id?' cur':''}" data-la="tocgo" data-v="${esc(id)}"><em>${String(i+1).padStart(2,'0')}</em><span>${l&&l.r19?R19:''}${esc((l&&l.title)||'제목 없는 로그')}</span>${id===m.id?'<small>읽는 중</small>':''}</button>`}).join('')
    :(()=>{const qb=(q,lid)=>`<button class="tq" data-la="tocq" data-v="${q.k}"${lid?` data-l="${esc(lid)}"`:''}><p>${esc(q.t)}</p>${q.k<0?'<small>본문을 고치면서 자리를 잃은 밑줄이에요</small>':''}</button>`;
      const all=x&&V.tocs==='sr',srn=x?ls.reduce((a,id)=>a+((byLog(id)||{}).quotes||[]).length,0):0;
      const sw=x?`<div class="tsw"><button class="${all?'':'on'}" data-la="tocqs" data-v="ep">이 화 ${qs.length}</button><button class="${all?'on':''}" data-la="tocqs" data-v="sr">시리즈 전체 ${srn}</button></div>`:'';
      if(all){const h=ls.map((id,i)=>{const l=byLog(id),q2=l?l.quotes.slice().sort((a,b)=>a.k-b.k):[];if(!q2.length)return '';return `<div class="tep"><span>${String(i+1).padStart(2,'0')} · ${esc((l&&l.title)||'제목 없는 로그')}</span>${id===m.id?'<em>읽는 중</em>':''}</div>`+q2.map(q=>qb(q,id===m.id?'':id)).join('')}).join('');return sw+(h||'<p class="tnone">이 시리즈엔 아직 밑줄이 없어요.</p>')}
      return sw+(qs.length?qs.map(q=>qb(q,'')).join(''):'<p class="tnone">아직 밑줄이 없어요.<br>글자를 골라 밑줄을 그어 보세요.</p>')})();
  return `<div class="tdim" data-la="tocx"></div><aside class="ltoc" aria-label="목차와 밑줄"><div class="tph"><span>${x?'시리즈':'로그'}</span><button data-la="tocx" aria-label="닫기">${LI.x}</button></div>${head}
  <div class="tpt">${x?`<button class="${t==='toc'?'on':''}" data-la="toct" data-v="toc">목차 ${ls.length}</button>`:''}<button class="${t==='ul'?'on':''}" data-la="toct" data-v="ul">밑줄${x&&V.tocs==='sr'?'':' '+qs.length}</button></div><div class="tls">${body}</div>
  ${x?`<div class="tft"><button data-la="opensr" data-v="${esc(x.id)}">시리즈 페이지</button><button data-la="tocgo" data-v="${esc(ls[0]||'')}">1화부터</button></div>`:''}</aside>`}
function barTitle(m){const t=`<b>${esc(m.title||'제목 없는 로그')}</b>`;const x=V.sid&&bySr(V.sid);if(!x)return t;const ls=srLogs(x),i=ls.indexOf(m.id);if(i<0)return t;
  const pv=ls[i-1],nx=ls[i+1];
  return t+`<span class="lbs">${pv?`<button data-la="sgo" data-v="${esc(pv)}" aria-label="이전 화">‹</button>`:'<i></i>'}<button data-la="opensr" data-v="${esc(x.id)}">${esc(x.title||'제목 없는 시리즈')} · ${i+1}화</button>${nx?`<button data-la="sgo" data-v="${esc(nx)}" aria-label="다음 화">›</button>`:'<i></i>'}</span>`}
function barMark(){const g=$('#lg'),bar=g&&g.querySelector('.lgbar.vb');if(!bar)return;const hr=g.querySelector('.srhero');bar.classList.toggle('ov',!!hr&&g.scrollTop<hr.offsetHeight-60);bar.classList.toggle('sc',g.scrollTop>2);const h=g.querySelector('.lghd .lgt');bar.classList.toggle('tt',!!h&&h.getBoundingClientRect().bottom<bar.getBoundingClientRect().bottom+4)}
function exStart(ks,quiet){const m=byLog(V.id);if(!V.B||!V.B.length){toast('발췌할 본문이 없어요');return}const y=$('#lg').scrollTop;V.sel=-1;V.ss=null;V.sr=false;V.tab='body';V.raw=false;V.ex={set:new Set(ks||[]),range:false,a:-1};paintLog(m);$('#lg').scrollTop=y;if(!quiet)toast('발췌할 줄을 눌러 고르세요')}
/* 글자를 끌어 고른 뒤 '발췌' */
function exReady(){return V&&V.kind!=='s'&&!V.edit&&V.tab!=='quote'&&!V.raw&&V.B&&V.B.length}
/* 한 줄의 글자 위치는 원문 뒤에 번역 줄을 이어 붙여 셉니다. 번역 일부만 골라도 그 부분에만 밑줄이 가요. */
/* 영어(로마자)가 한글보다 많은 문단은 양쪽 정렬 대신 왼쪽 정렬 */
const latP=t=>{t=String(t||'');const a=(t.match(/[A-Za-zÀ-ɏ]/g)||[]).length,h=(t.match(/[\uac00-\ud7a3\u3131-\u318e]/g)||[]).length;return a>h?' lat':''};
const latC=t=>latP(t)?' class="lat"':'';
const qRoot=ln=>ln&&(ln.querySelector('.dt>p:not(.tr)')||ln.querySelector(':scope>p:not(.tr)'));
const qRoots=ln=>{const r=qRoot(ln);if(!r)return [];const t=r.parentNode.querySelector(':scope>p.tr');return t?[r,t]:[r]};
const qIn=(ln,node)=>qRoots(ln).some(r=>r.contains(node));
const qLen=ln=>qRoots(ln).reduce((a,r)=>a+r.textContent.length,0);
function qOff(ln,node,off){let base=0;for(const root of qRoots(ln)){if(root.contains(node)){const r=document.createRange();r.selectNodeContents(root);try{r.setEnd(node,off)}catch(e){return null}return base+r.toString().length}base+=root.textContent.length}return null}
function paintQP(m){const box=$('#lgbody');if(!box||!m)return;m.quotes.forEach(q=>{if(q.k<0)return;const full=q.s==null;for(let k=q.k;k<q.k+(q.n||1);k++){const ln=box.querySelector(`.ln[data-k="${k}"]`),roots=qRoots(ln);if(!roots.length)continue;
  const L=full?roots[0].textContent.length:qLen(ln),a=!full&&k===q.k?Math.min(q.s,L):0,z=!full&&k===q.k+(q.n||1)-1?Math.min(q.e,L):L;if(z<=a)continue;
  const parts=[];let pos=0;roots.forEach(root=>{const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let t;while((t=w.nextNode())){const n=t.nodeValue.length,s0=Math.max(a,pos),e0=Math.min(z,pos+n);if(e0>s0)parts.push([t,s0-pos,e0-pos]);pos+=n}});
  parts.forEach(([t,x,y])=>{const r=document.createRange();r.setStart(t,x);r.setEnd(t,y);const sp=document.createElement('span');sp.className='qp'+(q.y?' qy-'+q.y:'');sp.dataset.q=q.id;if(q.c)sp.style.setProperty('--ulc',ulBg(q.c));try{r.surroundContents(sp)}catch(e){}})}})}
let nsT=0;
document.addEventListener('selectionchange',()=>{const sel=getSelection();clearTimeout(nsT);
  const ok=exReady()&&!V.ex&&sel&&!sel.isCollapsed&&sel.rangeCount&&$('#lgbody')&&$('#lgbody').contains(sel.getRangeAt(0).commonAncestorContainer);
  if(!ok){if(V&&V.ns&&!V.ns.tap)nsT=setTimeout(()=>{const s2=getSelection();if(V&&V.ns&&!V.ns.tap&&(!s2||s2.isCollapsed)){V.ns=null;markSel()}},450);return}
  const rg=sel.getRangeAt(0),lns=[...document.querySelectorAll('#lgbody .ln')].filter(el=>rg.intersectsNode(el));if(!lns.length)return;
  const ks=lns.map(el=>+el.dataset.k),l0=lns[0],l1=lns[lns.length-1];
  let s0=qIn(l0,rg.startContainer)?qOff(l0,rg.startContainer,rg.startOffset):0,e0=qIn(l1,rg.endContainer)?qOff(l1,rg.endContainer,rg.endOffset):qLen(l1);
  if(s0==null)s0=0;if(e0==null)e0=qLen(l1);
  V.ns={ks,s:s0,e:e0,t:rg.toString().trim()};V.ss=new Set(ks);V.sel=ks[ks.length-1];V.sa=ks[0];markSel()});
document.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('#lsel,#lulp')&&V&&V.ns)e.preventDefault()},true);
function exEnd(){const y=$('#lg').scrollTop;V.ex=null;paintLog(byLog(V.id));$('#lg').scrollTop=y}
function exMark(){const x=V.ex;if(!x)return;runMark(x.set,'xs');document.querySelectorAll('#lg .ln').forEach(el=>el.classList.toggle('xa',x.a===+el.dataset.k));
  const bar=$('#lxbar');if(!bar)return;const n=x.set.size;
  bar.innerHTML=`<div class="lxt"><button class="lxx" data-la="exend" aria-label="발췌 그만두기">✕</button><span class="lxn">${n?n+'줄 고름':'줄을 눌러 고르세요'}</span>${n?'<button class="lxc" data-la="exclr">비우기</button>':''}</div>
  <div class="lxb"><span class="lxh">처음과 끝 줄을 누르면 그 사이가 모두 골라져요</span><button class="lgbtn pri" data-la="exmake" ${n?'':'disabled'}>이미지 만들기</button></div>`}
function exTap(k){const x=V.ex;if(!x.set.size)x.anc=k;x.set=rangeTap(x.set,k,x.anc);exMark()}
const plainH=h=>{const d=document.createElement('div');d.innerHTML=h;return d.textContent.replace(/[\u0002\u0003]/g,'')};
function exWrap(c,t,w){const out=[];str(t).split('\n').forEach(par=>{let line='';const toks=par.match(/\S+\s*|\s+/g)||[''];
  for(const tk of toks){if(c.measureText(line+tk).width<=w){line+=tk;continue}
    if(line.trim()){out.push(line.trimEnd());line=''}
    if(c.measureText(tk).width<=w){line=tk.trimStart();continue}
    for(const ch of tk){if(c.measureText(line+ch).width>w){out.push(line);line=''}line+=ch}}
  out.push(line.trimEnd())});return out}
async function exCardText(dark){const m=byLog(V.id),ks=[...V.ex.set].sort((a,b)=>a-b).slice(0,80);
  try{await document.fonts.ready}catch(e){}
  const ff=getComputedStyle($('#lgbody')||document.body).fontFamily||'sans-serif';
  const W=1080,P=96,TW=W-P*2,col=dark?{bg:'#161616',ink:'#efefef',mu:'#9a9a9a',ln:'#2c2c2c'}:{bg:'#faf9f5',ink:'#1b1b1b',mu:'#707070',ln:'#e2e0d8'};
  const cv=document.createElement('canvas'),c=cv.getContext('2d');
  const F={nm:`600 32px ${ff}`,tx:`400 40px ${ff}`,tr:`400 30px ${ff}`,ft:`400 26px ${ff}`};
  const items=ks.map(k=>{const b=V.B[k];if(b.t==='hr')return {hr:1};
    const txt=b.t==='d'?plainH(inl(qx(b.txt))):plainH(inl(qx(dq(b.txt))));
    return {nm:b.t==='d'?dispName(m,b.who):'',txt,n:b.t!=='d',tr:b.tr?plainH(inl(trx(qx(b.tr)))):''}});
  const lay=[];let y=P;
  items.forEach((it,i)=>{if(i)y+=it.hr?20:(items[i-1].n===it.n&&!it.nm?18:34);
    if(it.hr){lay.push({hr:1,y});y+=24;return}
    if(it.nm){c.font=F.nm;lay.push({f:F.nm,c:'mu',t:it.nm,y:y+32});y+=52}
    c.font=F.tx;exWrap(c,it.txt,TW).forEach(l=>{lay.push({f:F.tx,c:'ink',t:l,y:y+41});y+=70});
    if(it.tr){c.font=F.tr;y+=4;exWrap(c,it.tr,TW).forEach(l=>{lay.push({f:F.tr,c:'mu',t:l,y:y+31});y+=52})}});
  const x=V.sid&&bySr(V.sid)||SR.find(s=>s.logs.includes(m.id)),foot=x?`${x.title||'제목 없는 시리즈'} · ${srLogs(x).indexOf(m.id)+1}화 ${m.title||''}`:(m.title||'');
  y+=56;const fy=y;y+=70;
  cv.width=W;cv.height=Math.max(y,P*2+200);
  c.fillStyle=col.bg;c.fillRect(0,0,W,cv.height);c.textBaseline='alphabetic';
  lay.forEach(L=>{if(L.hr){c.fillStyle=col.ln;c.fillRect(W/2-40,L.y+10,80,2);return}c.font=L.f;c.fillStyle=col[L.c];c.fillText(L.t,P,L.y)});
  c.fillStyle=col.ln;c.fillRect(P,fy,TW,2);c.font=F.ft;c.fillStyle=col.mu;
  let ft=foot;while(ft&&c.measureText(ft).width>TW-220)ft=ft.slice(0,-2)+'…';c.fillText(ft,P,fy+48);
  c.textAlign='right';c.fillText('모노로그',W-P,fy+48);c.textAlign='left';
  return cv}
/* 화면 그대로(대사 모양·서체·얼굴 포함) 그림으로: SVG foreignObject */
const FCSS=new Map(),FDATA=new Map();
async function cssText(href){if(FCSS.has(href))return FCSS.get(href);const p=fetch(href).then(r=>r.ok?r.text():'').then(async t=>{
    const im=[...t.matchAll(/@import\s+(?:url\()?["']?([^"')\s;]+)["']?\)?[^;]*;/g)].map(m=>new URL(m[1],href).href);
    const subs=await Promise.all(im.map(cssText));return subs.join('\n')+'\n'+t.replace(/@import[^;]+;/g,'').replace(/url\((["']?)(?!data:)([^"')]+)\1\)/g,(_,q,u)=>`url("${new URL(u,href).href}")`)}).catch(()=>'');
  FCSS.set(href,p);return p}
function inRange(ur,cps){if(!ur)return true;return ur.split(',').some(r=>{r=r.trim().replace(/^U\+/i,'');let a,b;if(r.includes('?')){a=parseInt(r.replace(/\?/g,'0'),16);b=parseInt(r.replace(/\?/g,'F'),16)}else{const [x,y]=r.split('-');a=parseInt(x,16);b=y?parseInt(y.replace(/^U\+/i,''),16):a}return cps.some(c=>c>=a&&c<=b)})}
async function toData(u){if(FDATA.has(u))return FDATA.get(u);const p=fetch(u).then(r=>r.ok?r.blob():null).then(b=>b?new Promise(res=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=()=>res('');f.readAsDataURL(b)}):'').catch(()=>'');FDATA.set(u,p);return p}
async function embedFonts(text,fams){const cps=[...new Set([...text].map(c=>c.codePointAt(0)))];
  const srcs=[...[...document.querySelectorAll('style')].map(x=>Promise.resolve(x.textContent.replace(/url\((["']?)(?!data:)([^"')]+)\1\)/g,(_,q,u)=>`url("${new URL(u,location.href).href}")`))),...[...document.querySelectorAll('link[rel=stylesheet]')].map(l=>cssText(l.href))];
  const all=(await Promise.all(srcs)).join('\n'),faces=all.match(/@font-face\s*{[^}]*}/g)||[],out=[];
  await Promise.all(faces.map(async f=>{const fm=(f.match(/font-family\s*:\s*([^;]+)/i)||[])[1];if(!fm)return;const fam=fm.trim().replace(/["']/g,'').toLowerCase();if(!fams.has(fam))return;
    if(!inRange((f.match(/unicode-range\s*:\s*([^;]+)/i)||[])[1],cps))return;
    const u=(f.match(/url\("([^"]+)"\)/)||f.match(/url\(([^)]+)\)/)||[])[1];if(!u)return;const d=u.startsWith('data:')?u:await toData(u);if(!d)return;
    out.push(f.replace(/src\s*:[^;}]+;?/i,`src:url("${d}");`))}));return out.join('\n')}
const EXO_D={th:'lt',dt:'',ft:1,lhv:0,gpv:'',ff:'',fsv:0};
function exOpt(){return Object.assign({},EXO_D,U.exo||{})}
async function exCard(o,src,meta){const m=src?null:byLog(V.id),ks=src?[]:[...V.ex.set].sort((a,b)=>a-b).slice(0,80);
  const RAW=!!o.raw,lb=$('#lgbody'),LR=RAW&&lb?lb.getBoundingClientRect():null,LCS=LR?getComputedStyle(lb):null,GR=LR?$('#lg').getBoundingClientRect():null,RP=LR?Math.max(0,Math.round(LR.left+parseFloat(LCS.paddingLeft)-GR.left)):0,W=LR?Math.round(GR.width):380,RPR=LR?Math.max(0,Math.round(GR.right-(LR.right-parseFloat(LCS.paddingRight)))):0,SC=RAW?Math.max(2,devicePixelRatio||1):1080/W,dark=o.th==='dk',RBG=RAW?(getComputedStyle(lb.closest('[class]')||document.body).getPropertyValue('--bg').trim()||getComputedStyle(document.body).backgroundColor):'';
  const oLK=LK;LK=Object.assign({},LK,o.dt?{dt:o.dt}:{},o.ff?{ff:o.ff,df:'same',wf:'same'}:{});const attr=lookAttr();LK=oLK;
  const x=!src&&(V.sid&&bySr(V.sid)||SR.find(s=>s.logs.includes(m.id))),foot=src?esc(src.foot||''):x?`${esc(x.title||'제목 없는 시리즈')} · ${srLogs(x).indexOf(m.id)+1}화`:esc(m.title||'');
  const th=RAW?`--bg:${RBG}`:dark?'--bg:#161616;--ink:#efefef;--mute:#9a9a9a;--line:#2c2c2c;--soft:#222;--nar:#a6a6a6;color-scheme:dark':'--bg:#faf9f5;--ink:#1b1b1b;--mute:#707070;--line:#e2e0d8;--soft:#efede6;--nar:#5e5e5e;color-scheme:light';
  const host=document.createElement('div');host.style.cssText=`position:fixed;left:-20000px;top:0;width:${W}px;pointer-events:none`;
  const g0=GAP[LK.gap]??6,LHX=(o.fsv?`--lfs:${o.fsv}px;`:'')+(o.lhv?`--llh:${o.lhv};`:'')+(o.gpv!=null&&o.gpv!==''?`--lgap:${o.gpv}px;--lsw:${Math.max(o.gpv,(SW[LK.sw]??18)+(o.gpv-g0))}px;`:'');
  host.innerHTML=`<div ${attr.replace(/style="([^"]*)"/,(_,a)=>`style="${a};${LHX}"`).replace('style="',`style="${th};background:var(--bg);color:var(--ink);width:${W}px;min-height:0;max-width:none;margin:0;padding:${RAW?`16px ${RPR}px 16px ${RP}px`:`30px 26px ${o.ft?18:30}px`};box-sizing:border-box;font-family:${getComputedStyle(document.body).fontFamily.replace(/"/g,"'")};`)}><div class="lgbody" style="padding:0">${src?src.lines:ks.map(k=>{const el=$(`#lgbody .ln[data-k="${k}"]`);if(!el)return '';const c=el.cloneNode(true);c.classList.remove('sel','xs','xs-t','xs-b','xa','q','qs','qe','qpl');c.removeAttribute('style');if(el.style.getPropertyValue('--wc'))c.style.setProperty('--wc',el.style.getPropertyValue('--wc'));return c.outerHTML}).join('')}</div>${o.ft?`<div style="display:flex;gap:10px;margin-top:22px;padding-top:9px;border-top:1px solid var(--line);font-size:10.5px;color:var(--mute);font-family:inherit"><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${meta?esc(meta.a):''}</span><span style="flex:none;max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${meta?esc(meta.b):'모노로그'}</span></div>`:''}</div>`;
  document.body.appendChild(host);const root=host.firstElementChild;const f0=root.querySelector('.lgbody .ln');if(f0)f0.classList.remove('lsw');
  root.querySelectorAll('.lpic').forEach(b=>{b.classList.remove('lpic');b.removeAttribute('data-pic');b.removeAttribute('role')});
  try{await document.fonts.ready}catch(e){}
  const H=Math.ceil(root.getBoundingClientRect().height),fams=new Set();
  [root,...root.querySelectorAll('*')].forEach(el=>getComputedStyle(el).fontFamily.split(',').forEach(f=>fams.add(f.trim().replace(/["']/g,'').toLowerCase())));
  const css=[...document.querySelectorAll('style')].map(x=>x.textContent).join('\n').replace(/@font-face\s*{[^}]*}/g,'');
  const fonts=await embedFonts(root.textContent,fams);
  root.style.height=H+'px';root.style.boxSizing='border-box';const xml=new XMLSerializer().serializeToString(root);host.remove();
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${W}px"><style><![CDATA[${css.replace(/]]>/g,'')}]]></style><style><![CDATA[${fonts.replace(/]]>/g,'')}]]></style>${xml}</div></foreignObject></svg>`;
  const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await img.decode();
  const cv=document.createElement('canvas');cv.width=Math.round(W*SC);cv.height=Math.round(H*SC);const c=cv.getContext('2d');c.fillStyle=RAW?(RBG||'#fff'):dark?'#161616':'#faf9f5';c.fillRect(0,0,cv.width,cv.height);c.scale(SC,SC);c.drawImage(img,0,0,W,H);cv.toDataURL();return cv}
async function exSave(cv,base){const dt=new Date(),p2=n=>String(n).padStart(2,'0'),stamp=`${dt.getFullYear()}${p2(dt.getMonth()+1)}${p2(dt.getDate())}_${p2(dt.getHours())}${p2(dt.getMinutes())}${p2(dt.getSeconds())}`;
  const name=(base+' 발췌 '+stamp).replace(/×/g,'x').replace(/[\\/:*?"<>|#&'()]/g,' ').replace(/\s+/g,' ').trim().slice(0,80)+'.png';
  const blob=await new Promise(r=>cv.toBlob(r,'image/png'));const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},800);toast('저장했어요')}
async function quickEx(ks){const m=byLog(V.id);if(!m)return;toast('이미지 만드는 중…');const keep=V.ex;V.ex={set:new Set(ks)};let cv=null;
  const o=Object.assign({},EXO_D,{raw:1,ft:0}),meta={a:exWho(m,ks.map(k=>V.B[k])),b:U.exb!=null?U.exb:'모노로그'};
  try{cv=await exCard(o,null,meta)}catch(e){console.error(e);try{cv=await exCardText(false)}catch(e2){}}finally{V.ex=keep}
  if(!cv){toast('이미지를 만들지 못했어요');return}V.sel=-1;markSel();await exSave(cv,m.title||'로그')}
function exWho(m,B){const its=m?m.refs.map(byId).filter(Boolean):[];const pr=its.find(i=>i.kind==='pair');
  if(pr)return pr.name||pr.members.map(x=>{const c=x.ref&&byId(x.ref);return c?c.name:x.name}).filter(Boolean).join(' × ');
  const cs=its.filter(i=>i.kind==='char').map(i=>i.name);if(cs.length)return cs.join(' × ');
  return [...new Set((B||[]).filter(b=>b.t==='d').map(b=>b.who))].slice(0,3).join(' × ')}
async function exMake(src,back){let o=exOpt(),cv=null;
  const meta={a:src?(src.who||''):exWho(byLog(V.id),[...V.ex.set].map(k=>V.B[k])),b:U.exb!=null?U.exb:'모노로그'};
  const opt=(k,l,vs)=>`<div class="lxrow"><span>${l}</span><div>${vs.map(([v,t])=>`<button class="${String(o[k])===String(v)?'on':''}" data-xo="${k}" data-v="${v}">${t}</button>`).join('')}</div></div>`;
  const show=async()=>{let url='';try{cv=await exCard(o,src,meta)}catch(e){console.error(e);if(src){toast('이미지를 만들지 못했어요 ('+(e&&e.message||e)+')');return}cv=await exCardText(o.th==='dk');toast('이 기기에서는 간단한 모양으로만 만들 수 있어요 ('+String(e&&e.message||e).slice(0,40)+')')}url=cv.toDataURL('image/png');
    sheet(`<h2>발췌 이미지</h2><img class="lxpv" src="${url}" alt="발췌 미리보기"><div class="lxopts">${opt('dt','대사',[['','로그와 같게'],['sep','이름 따로'],['one','한 줄'],['script','대본'],['bub','말풍선']])}<div class="lxrow lx2"><div><span>글자</span><div class="lxst"><button data-fs="-1" aria-label="글자 줄이기">−</button><b>${o.fsv||FS[LK.fs]||14}</b><button data-fs="1" aria-label="글자 키우기">+</button></div></div><div><span>서체</span><select class="lxsel" id="xF"><option value="">로그와 같게</option>${FONTS.map(f=>`<option value="${f[0]}" ${o.ff===f[0]?'selected':''}>${f[1]}</option>`).join('')}</select></div></div><div class="lxrow lx2"><div><span>줄 간격</span><div class="lxst"><button data-lh="-1" aria-label="줄 간격 줄이기">−</button><b>${(o.lhv||LH[LK.lh]||1.8).toFixed(1)}</b><button data-lh="1" aria-label="줄 간격 늘리기">+</button></div></div><div><span>문단 간격</span><div class="lxst"><button data-gp="-1" aria-label="문단 간격 줄이기">−</button><b>${o.gpv!==''&&o.gpv!=null?o.gpv:(GAP[LK.gap]??6)}</b><button data-gp="1" aria-label="문단 간격 늘리기">+</button></div></div></div><div class="lxrow lx2"><div><span>배경</span><div>${[['lt','밝게'],['dk','어둡게']].map(([v,t])=>`<button class="${o.th===v?'on':''}" data-xo="th" data-v="${v}">${t}</button>`).join('')}</div></div><div><span>아래 줄</span><div>${[[1,'넣기'],[0,'빼기']].map(([v,t])=>`<button class="${String(o.ft)===String(v)?'on':''}" data-xo="ft" data-v="${v}">${t}</button>`).join('')}</div></div></div>${o.ft?`<div class="lxtx"><input class="in" id="xA" value="${esc(meta.a)}" placeholder="왼쪽" maxlength="80"><input class="in" id="xB" value="${esc(meta.b)}" placeholder="오른쪽" maxlength="80"></div>`:''}</div><div class="btns">${back?'<button class="btn" data-c="back">글 고치기</button>':''}${navigator.canShare?'<button class="btn" data-c="share">공유</button>':''}<button class="btn pri" data-c="save">저장</button></div>`,async e=>{
      const fb=e.target.closest('[data-fs]');if(fb){const cur=o.fsv||FS[LK.fs]||14;o.fsv=Math.min(24,Math.max(10,Math.round(cur)+(+fb.dataset.fs)));U.exo=o;saveU();const sh=$('#sheet'),y=sh.scrollTop;await show();$('#sheet').scrollTop=y;return}
      const gb=e.target.closest('[data-gp]');if(gb){const cur=o.gpv!==''&&o.gpv!=null?+o.gpv:(GAP[LK.gap]??6);o.gpv=Math.min(40,Math.max(0,cur+(+gb.dataset.gp)*2));U.exo=o;saveU();const sh=$('#sheet'),y=sh.scrollTop;await show();$('#sheet').scrollTop=y;return}
      const lb=e.target.closest('[data-lh]');if(lb){const cur=o.lhv||LH[LK.lh]||1.8;o.lhv=Math.round(Math.min(3,Math.max(1.2,cur+(+lb.dataset.lh)*0.1))*10)/10;U.exo=o;saveU();const sh=$('#sheet'),y=sh.scrollTop;await show();$('#sheet').scrollTop=y;return}
      const xo=e.target.closest('[data-xo]');if(xo){const k=xo.dataset.xo,v=xo.dataset.v;o[k]=k==='ft'?+v:v;U.exo=o;saveU();const sh=$('#sheet'),y=sh.scrollTop;await show();$('#sheet').scrollTop=y;return}
      const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(!c)return;if(c==='back'){back();return}
      const dt=new Date(),p2=n=>String(n).padStart(2,'0'),stamp=`${dt.getFullYear()}${p2(dt.getMonth()+1)}${p2(dt.getDate())}_${p2(dt.getHours())}${p2(dt.getMinutes())}${p2(dt.getSeconds())}`;
      const name=((src?(meta.a||'발췌'):(byLog(V.id).title||'로그'))+' 발췌 '+stamp).replace(/×/g,'x').replace(/[\\/:*?"<>|#&'()]/g,' ').replace(/\s+/g,' ').trim().slice(0,80)+'.png';
      const blob=await new Promise(r=>cv.toBlob(r,'image/png'));
      if(c==='share'){try{const f=new File([blob],name,{type:'image/png'});if(navigator.canShare({files:[f]})){await navigator.share({files:[f]});return}}catch(err){if(err&&err.name==='AbortError')return}toast('이 화면에서는 공유가 안 돼요. 저장을 눌러 주세요');return}
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},800);toast('저장했어요')});
    {const fs=$('#xF');if(fs)fs.onchange=async()=>{o.ff=fs.value;U.exo=o;saveU();const sh=$('#sheet'),y=sh.scrollTop;await show();$('#sheet').scrollTop=y}}
    ['xA','xB'].forEach(id=>{const el=$('#'+id);if(el)el.onchange=async()=>{const k=id==='xA'?'a':'b';meta[k]=el.value.trim();if(k==='b'){U.exb=meta.b;saveU()}const sh=$('#sheet'),y=sh.scrollTop;await show();$('#sheet').scrollTop=y}})};
  toast('이미지 만드는 중…');show()}
function srLine(m){const xs=SR.filter(x=>x.logs.includes(m.id));if(!xs.length)return V&&!V.edit?'<div class="lsrl"><button class="lnk lsra" data-la="srpick">시리즈에 넣기</button></div>':'';
  return `<div class="lsrl">${xs.map(x=>{const ls=srLogs(x),n=ls.indexOf(m.id)+1;return `<button class="lnk" data-la="opensr" data-v="${esc(x.id)}"><i style="background:${srCol(x)}"></i>${esc(x.title||'제목 없는 시리즈')}<span> · ${n}화</span></button>`}).join('')}${V&&!V.edit?'<button class="lnk lsra" data-la="srpick" aria-label="시리즈 고르기">＋</button>':''}</div>`}
function srNav(m){const x=V.sid&&bySr(V.sid);if(!x)return '';const ls=srLogs(x),i=ls.indexOf(m.id);if(i<0)return '';
  const pv=byLog(ls[i-1]),nx=byLog(ls[i+1]);if(!pv&&!nx)return '';
  return `<div class="lsrnav">${pv?`<button data-la="sgo" data-v="${esc(pv.id)}"><small>← ${i}화</small><b>${esc(pv.title||'제목 없는 로그')}</b></button>`:'<span></span>'}${nx?`<button class="nx" data-la="sgo" data-v="${esc(nx.id)}"><small>${i+2}화 →</small><b>${esc(nx.title||'제목 없는 로그')}</b></button>`:`<button class="nx end" data-la="opensr" data-v="${esc(x.id)}"><small>마지막 화</small><b>목차로</b></button>`}</div>`}
/* [사진 N] 한 장. 아직 못 꺼낸 사진은 자리만 두고, 꺼내 오면 그 자리에 채워요 */
function picSrc(m,n){const v=m&&m.pics&&m.pics[n];if(!v)return {miss:true};if(v.startsWith('data:'))return {src:v};const d=PICS.get(v);if(d)return {src:d};if(d==='')return {miss:true};return {h:v}}
function picHtml(m,b,k){const r=picSrc(m,b.n);
  if(r.h)picGet(r.h).then(d=>document.querySelectorAll(`[data-ph="${r.h}"] .lfi`).forEach(x=>{x.innerHTML=d?`<img src="${d}" alt="">`:'<span class="lfph">사진을 불러오지 못했어요</span>';x.closest('figure').removeAttribute('data-ph')}));
  return `<figure class="lfig${b.sm?' sm':''}" data-k="${k}" data-lpic="${b.n}"${r.h?` data-ph="${r.h}"`:''}><div class="lfi">${r.src?`<img src="${r.src}" alt="">`:`<span class="lfph">${r.miss?`사진을 찾지 못했어요`:'사진 불러오는 중…'}</span>`}</div>${b.cap?`<figcaption>${inl(b.cap)}</figcaption>`:''}</figure>`}
function bodyHtml(m){
  if(V.tab==='quote')return m.quotes.slice().sort((a,b)=>a.k-b.k).map(q=>`<button class="qcard" data-la="lq" data-v="${q.k}"><p>${esc(q.t)}</p>${q.k<0?'<small>본문을 고치면서 자리를 잃은 밑줄이에요</small>':''}</button>`).join('');
  if(!V.B)return `<div class="none">${V.missing?'이 기기에 본문이 없어요. 로그인하고 인터넷에 연결되면 불러와요.':'본문을 불러오는 중…'}</div>`;
  if(!V.B.length)return `<div class="none">본문이 비어 있어요. 연필 버튼을 눌러 로그를 붙여 넣어 보세요.</div>`;
  if(V.raw)return `<pre class="lgpre">${esc(V.text||'')}</pre>`;
  const qps=new Set(m.quotes.flatMap(q=>q.k<0||q.s==null?[]:Array.from({length:q.n||1},(_,i)=>q.k+i))),qs=new Set(m.quotes.flatMap(q=>q.k<0||q.s!=null?[]:Array.from({length:q.n||1},(_,i)=>q.k+i))),sp=V.sample?(w=>SAMPLE_P[w]||null):speakerFn(m);let prev='';
  const bubs=LK.dt==='bub'&&LK.bpos==='lr',rightW=bubs?(V.sample?'서윤':(m.right||speakers(V.B)[1]||'')):'';
  return V.B.map((b,k)=>{const g=b.t==='d'?'d':'x',q=(qs.has(k)?' q':qps.has(k)?' qpl':'')+(prev&&prev!==g?' lsw':'');
    if(b.t==='hr'){prev='';return '<hr class="lhr">'}
    if(b.t==='h'){prev='';return `<div class="ln lh" data-k="${k}"><div class="lhtml">${b.html}</div></div>`}
    if(b.t==='pic'){prev='';return picHtml(m,b,k)}prev=g;
    const tr=b.tr?`<p class="tr${latP(b.tr)}">${inl(trx(qx(b.tr)))}</p>`:'';
    if(b.t==='d'){const nm=V.sample?b.who:dispName(m,b.who),c=sp(b.who)||(nm!==b.who?sp(nm):null),wc=c&&cardCol(c),rt=bubs&&b.who===rightW?' rt':'';return `<div class="ln d${q}${rt}" data-k="${k}"${wc?` style="--wc:${wc}"`:''}>${c?(!V.edit&&!V.sample&&window.hasPics&&hasPics(c.id)?av(c,26).replace('<i class="lav"',`<i class="lav lpic" data-pic="${esc(c.id)}" role="button" aria-label="${esc(nm)} 사진 보기"`):av(c,26)):V.edit&&V.ev==='view'?`<button class="lav lqm" data-la="who" data-v="${esc(b.who)}" aria-label="누구인지 고르기">?</button>`:`<i class="lav" style="width:26px;height:26px;${paint('')}"></i>`}<div class="dw">${V.edit&&V.ev==='view'?`<button class="who ren" data-la="who" data-v="${esc(b.who)}">${esc(nm)}</button>`:`<span class="who">${esc(nm)}</span>`}<div class="dt"><p${latC(b.txt)}>${inl(qx(b.txt))}</p>${tr}</div></div></div>`}
    if(V.edit&&V.ev==='view'&&b.t==='p'&&/^["“「『]/.test(b.txt))return `<div class="ln d lnp${q}" data-k="${k}" data-la="lspk" data-v="${k}"><button class="lav lqm" data-la="lspk" data-v="${k}" aria-label="말한 사람 고르기">?</button><div class="dw"><div class="dt"><p${latC(b.txt)}>${inl(qx(b.txt))}</p>${tr}</div></div></div>`;
    return `<div class="ln${b.t==='n'?' n':''}${q}" data-k="${k}"${V.edit&&V.ev==='view'&&b.t==='p'?` data-la="lspk" data-v="${k}"`:''}><p${latC(b.txt)}>${inl(qx(dq(b.txt))).replace(/\u0002/g,'<span class="qt">').replace(/\u0003/g,'</span>')}</p>${tr}</div>`}).join('')}
function runMark(set,cls){const els=[...document.querySelectorAll('#lg .ln')];
  els.forEach(el=>{el.classList.toggle(cls,set.has(+el.dataset.k));el.style.removeProperty('--xt');el.style.removeProperty('--xb');el.classList.remove('xs-t','xs-b')});
  els.forEach(el=>{if(!el.classList.contains(cls))return;const pv=el.previousElementSibling,nx=el.nextElementSibling,pOn=pv&&pv.classList.contains(cls),nOn=nx&&nx.classList.contains(cls),r=el.getBoundingClientRect();
    if(pOn)el.style.setProperty('--xt',Math.max(0,(r.top-pv.getBoundingClientRect().bottom)/2+.5)+'px');else el.classList.add('xs-t');
    if(nOn)el.style.setProperty('--xb',Math.max(0,(nx.getBoundingClientRect().top-r.bottom)/2+.5)+'px');else el.classList.add('xs-b')})}
const ulq=()=>{const q=U.ulq||{};return {y:q.y==='hl'||q.y==='fill'?q.y:(LK.ul==='hl'?'hl':'fill'),c:okHex(q.c)?q.c:(q.c===''?'':(okHex(LK.ulc)?LK.ulc:''))}};
const qSw=c=>okHex(c)?c:'color-mix(in srgb,var(--ink) 22%,var(--bg))';
function qTarget(m){if(!V||!m)return [];if(V.ns){const h=nsHit(m);return h?[h]:[]}const ks=selKeys();return m.quotes.filter(q=>q.k>=0&&q.s==null&&ks.some(k=>k>=q.k&&k<q.k+(q.n||1)))}
function ulPop(m,cur,has){let p=$('#lulp');if(!p){p=document.createElement('div');p.id='lulp';p.className='lulp';$('#lg').appendChild(p)}
  const cs=ULP.map(x=>x[0]).concat((U.ulx||[]).filter(okHex));const y=cur.y||(LK.ul==='hl'?'hl':'fill');
  p.innerHTML=`<div class="seg">${[['fill','칠'],['hl','형광펜']].map(([v,t])=>`<button class="${y===v?'on':''}" data-la="ulqy" data-v="${v}">${t}</button>`).join('')}</div>${cs.map(c=>`<button class="ulc${(cur.c||'')===c?' on':''}" data-la="ulqc" data-v="${c}" style="background:${qSw(c)}" aria-label="밑줄 색"></button>`).join('')}`;p.dataset.has=has?'1':''}
function markSel(){if(!V)return;
  const bar=$('#lsel'),tabs=$('#lpill');if(!bar)return;const m=byLog(V.id);
  if(V.sel<0||!V.B||!V.ss||!V.ss.size){V.sel=-1;V.ss=null;V.sr=false;runMark(new Set(),'sel');bar.hidden=true;if(tabs)tabs.hidden=false;const pp=$('#lulp');if(pp)pp.remove();return}
  runMark(V.ns?new Set():V.ss,'sel');
  const qs=new Set(m.quotes.flatMap(q=>q.k<0||q.s!=null?[]:Array.from({length:q.n||1},(_,i)=>q.k+i))),on=[...V.ss].every(k=>qs.has(k));
  const onP=V.ns&&nsHit(m);const tg=qTarget(m),cur=tg.length?{y:tg[0].y||'',c:tg[0].c||''}:ulq();
  bar.innerHTML=`<button data-la="qtog" class="on"><span class="qdot" style="background:${qSw(cur.c)}"></span>${(V.ns?onP:on)?'밑줄 지우기':'밑줄'}</button><button data-la="qcopy">복사</button>${window.PUB||!window.addQuoteBlock?'':'<button data-la="qpage">페이지에 넣기</button>'}<button data-la="qex">발췌</button><button data-la="qclose" aria-label="닫기">×</button>`;
  bar.hidden=false;if(tabs)tabs.hidden=true;ulPop(m,cur,tg.length)}
function nsHit(m){const n=V.ns;if(!n)return null;const a=n.ks[0],z=n.ks[n.ks.length-1];return m.quotes.find(q=>q.k>=0&&q.s!=null&&q.k<=a&&q.k+(q.n||1)-1>=z&&(q.k<a||q.s<=n.s)&&(q.k+(q.n||1)-1>z||q.e>=n.e))||null}
function rangeTap(set,k,anc){const ks=[...set].sort((a,b)=>a-b);if(!ks.length)return new Set([k]);let lo=ks[0],hi=ks[ks.length-1];
  if(k<lo)lo=k;else if(k>hi)hi=k;else if(lo===hi)return new Set();else if(k===lo)lo++;else if(k===hi)hi--;else{if(anc!=null&&anc<=lo)hi=k;else lo=k}
  const S=new Set();for(let i=lo;i<=hi;i++)if(V.B[i]&&V.B[i].t!=='hr')S.add(i);return S}
const selKeys=()=>[...(V.ss||[])].sort((a,b)=>a-b);
function selRuns(){const ks=selKeys(),out=[];ks.forEach(k=>{const r=out[out.length-1];if(r&&k===r[r.length-1]+1)r.push(k);else out.push([k])});return out}
const SAMPLE=[{t:'n',txt:'창밖으로 빗소리가 낮게 깔렸다. 서윤은 식은 커피잔을 두 손으로 감싼 채 문 쪽을 바라봤다.'},{t:'d',who:'도현',txt:'"아직 안 갔네. 기다린 거야?"',tr:'You\'re still here. Were you waiting?'},{t:'d',who:'서윤',txt:'"응. 우산 없잖아, 너."',tr:'Yeah. You don\'t have an umbrella.'},{t:'p',txt:'*도현은 젖은 머리를 털며 웃었다.* "그럼 같이 쓰고 가자."'},{t:'n',txt:'둘은 한동안 말없이 빗소리만 들었다.'}];
const SAMPLE_P={'도현':{id:'_s1',kind:'char',name:'도현',color:'#4f6688'},'서윤':{id:'_s2',kind:'char',name:'서윤',color:'#8a5a44'}};
function pvHtml(m,n){const B=SAMPLE.slice(0,n),save=V.B;V.sample=1;V.B=B;const keep={tab:V.tab,raw:V.raw};V.tab='body';V.raw=false;
  const h=`<div ${lookAttr()}><div class="lgbody">${bodyHtml(normM({}))}</div></div>`;V.B=save;V.sample=0;V.tab=keep.tab;V.raw=keep.raw;return h}
function applyLook(){if(V&&V.edit&&V.kind!=='s'&&V.ev==='view'){drawPrev();return}if(!V||V.edit||V.kind==='s'||!$('#lg .lgin'))return;const y=$('#lg').scrollTop;paintLog(byLog(V.id));$('#lg').scrollTop=y}
function specSheet(){const m=byLog(V.id);FONTS.forEach(f=>ensureFont(f[0]));
  const card=(lab,sub,ff,df)=>{const o=LK;LK=Object.assign({},o,{ff,df});const h=pvHtml(m,4);LK=o;const on=o.ff===ff&&o.df===df;
    return `<div class="spc"><div class="spch"><span><b>${lab}</b>${sub?`<small>${sub}</small>`:''}</span><button class="${on?'lgbtn pri':'lgbtn'}" data-sp="${ff}|${df}">${on?'쓰는 중':'이 서체로'}</button></div><div class="lkpv spv">${h}</div></div>`};
  sheet(`<h2>서체 견본</h2><p class="hint" style="margin-top:0">같은 예시 장면을 서체마다 똑같이 보여 줘요. 처음 열 때는 서체를 받아오느라 잠깐 기본 서체로 보일 수 있어요.</p>
    <div class="lkh">한 서체로</div>${FONTS.map(f=>card(f[1],FCAT[f[0]],f[0],'same')).join('')}
    <div class="lkh">나레이션 + 대사 다른 서체</div>${FCOMBO.map(([l,a,b])=>card(l,'',a,b)).join('')}
    <div class="btns"><button class="btn pri" data-c="back">보기 설정으로</button></div>`,
    e=>{const b=e.target.closest('[data-sp]');if(b){const [ff,df]=b.dataset.sp.split('|');LK.ff=ff;LK.df=df;saveLK();applyLook();lookSheet();$('#sheet').scrollTop=0;toast('서체를 바꿨어요');return}
      if((e.target.closest('[data-c]')||{}).dataset?.c==='back')lookSheet()})}
function lookSheet(){const m=V&&byLog(V.id);if(m)useLook(m);
  const pv=()=>pvHtml(m,8);
  const sp=m&&seriesPre(m),cur=m&&preOf(m.preset),canPick=!!(m&&V.edit);
  const preRow=(id,name,sub,on)=>`<div class="lkrow lkpre${on?' on':''}"${canPick?` data-pre="${id}"`:''}><i class="pdot"></i><span class="pnm">${esc(name)}${sub?`<small>${esc(sub)}</small>`:''}</span>${id&&id!=='-'?`<button class="ib pmo" data-pmo="${id}" aria-label="틀 메뉴">${IC.more}</button>`:''}</div>`;
  const preHtml=()=>`<div class="lkh">서식 틀<button class="ladd" data-c="newpre">+ 지금 설정을 새 틀로</button></div><div class="lkgrp">${
    canPick?preRow('-',sp?'시리즈 틀 따르기':'기본 따르기',sp?sp.name:(LK===U.look?'지금 고치는 설정':''),!cur)+PRE.list.map(p=>preRow(p.id,p.name,'',cur&&cur.id===p.id)).join('')
    :preRow('-',effPre(m)?effPre(m).name:'기본',(effPre(m)?'이 로그가 쓰는 틀':'틀을 안 고른 로그')+' · 편집 화면에서 바꿀 수 있어요',true)}</div>`;
  FONTS.forEach(f=>ensureFont(f[0]));
  const fam=v=>v==='same'?'inherit':fontOf(v)[2];
  const rows=()=>{let h='',open=false;LOOKS.forEach(([k,l,opts,w])=>{if(k==='#'){if(open)h+='</div>';h+=`<div class="lkh">${l}${l==='서체'?'<button class="ladd" data-c="spec">서체 견본 한눈에 보기</button>':''}</div><div class="lkgrp">`;open=true}else h+=row1(k,l,opts,w)});return h+(open?'</div>':'')};
  const row1=(k,l,opts,w)=>(k==='ff'||k==='df'||k==='wf')?`<div class="lkrow"><span>${l}</span><div class="lkfr">${opts.map(([v,t])=>`<button class="${LK[k]===v?'on':''}" data-ls="${k}" data-v="${v}"${k==='dlg'?'':` style="font-family:${fam(v)}"`}>${t}</button>`).join('')}</div></div>`:`<div class="lkrow${w?' sub':''}"${w?` data-when="${w}"${LK.dt===w?'':' hidden'}`:''}><span>${l}</span><div class="seg">${opts.map(([v,t])=>`<button class="${LK[k]===v?'on':''}" data-ls="${k}" data-v="${v}">${t}</button>`).join('')}</div></div>`;
  const upd=()=>{const box=$('#lkpv');if(box){const y=box.scrollTop;box.innerHTML=pv();box.scrollTop=y}
    document.querySelectorAll('#sheet [data-ls]').forEach(b=>b.classList.toggle('on',LK[b.dataset.ls]===b.dataset.v));
    document.querySelectorAll('#sheet [data-when]').forEach(r=>{r.hidden=LK.dt!==r.dataset.when})};
  const rightRow=m&&V&&V.B&&LK.dt==='bub'&&LK.bpos==='lr'&&speakers(V.B).length>1?`<div class="lkh">말풍선</div><div class="lkgrp"><button class="lkrow lkright" data-c="right"><span>오른쪽 말풍선 인물</span><small>${esc(m.right||speakers(V.B)[1]||'')} ›</small></button></div>`:'';
  const ulx=(U.ulx||[]).filter(okHex),ulRow=`<div class="lkh">밑줄</div><div class="lkgrp"><div class="lkrow"><span>모양</span><div class="seg">${[['fill','칠'],['hl','형광펜']].map(([v,t])=>`<button class="${(LK.ul||'fill')===v?'on':''}" data-ls="ul" data-v="${v}">${t}</button>`).join('')}</div></div><div class="lkrow"><span>색</span><div class="ulcs">${ULP.concat(ulx.map(c=>[c,'내 색'])).map(([c,n])=>`<button class="ulc${(LK.ulc||'')===c?' on':''}" data-ls="ulc" data-v="${c}" aria-label="${n}" title="${n}" style="background:${c||'color-mix(in srgb,var(--ink) 16%,var(--bg))'}"></button>`).join('')}<button class="ulc add" data-c="uladd" aria-label="내 색 추가">+</button></div></div>${ulx.includes(LK.ulc)?'<button class="lnk ulrm" data-c="ulrm">이 색 팔레트에서 빼기</button>':''}</div>`;
  sheet(`<div class="lktop"><h2>보기 설정</h2><div class="lkpv" id="lkpv">${pv()}</div></div>${ulRow}${rightRow}${window.PUB?'':preHtml()}${rows()}<p class="hint">${window.PUB?(LK===U.look?'이 기기에서 고친 내 설정으로 보여요. ‘처음대로’를 누르면 작성자가 정한 모양으로 돌아가요.':'작성자가 정한 모양으로 보여요. 여기서 바꾸면 이 기기의 내 설정이 되어 공유받은 로그에 모두 적용돼요.'):LK===U.look?'기본 틀을 고치고 있어요. 다른 틀을 안 고른 로그에 모두 적용돼요.':'지금 고르신 틀을 고치고 있어요. 이 틀을 쓰는 로그에 모두 적용돼요.'} 원문은 그대로 두고 보이는 모양만 바뀌어요.</p><div class="btns"><button class="btn" data-c="reset">처음대로</button><button class="btn pri" data-c="no">닫기</button></div>`,
    e=>{const b=e.target.closest('[data-ls]');if(b){LK[b.dataset.ls]=b.dataset.v;saveLK();apply();upd();return}
      const pm=e.target.closest('[data-pmo]');if(pm){preMenu(pm.dataset.pmo);return}
      const pr=e.target.closest('[data-pre]');if(pr&&m){m.preset=pr.dataset.pre==='-'?'':pr.dataset.pre;touch(m);apply();lookSheet();return}
      const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(c==='spec'){specSheet();return}
      if(c==='uladd'){const inp=document.createElement('input');inp.type='color';inp.value=okHex(LK.ulc)?LK.ulc:'#c6a9b4';inp.style.cssText='position:fixed;left:50%;bottom:40px;opacity:0;width:1px;height:1px';document.body.appendChild(inp);inp.onchange=()=>{const v=inp.value;inp.remove();if(!okHex(v))return;U.ulx=[...new Set([...(U.ulx||[]),v])].slice(-8);saveU();LK.ulc=v;saveLK();apply();const y=$('#sheet').scrollTop;lookSheet();$('#sheet').scrollTop=y};inp.click();return}
      if(c==='ulrm'){U.ulx=(U.ulx||[]).filter(x=>x!==LK.ulc);saveU();LK.ulc='';saveLK();apply();const y=$('#sheet').scrollTop;lookSheet();$('#sheet').scrollTop=y;return}if(c==='right'&&m){rightSheet(m);return}if(c==='no')closeSheet();
      if(c==='newpre'){prompt2('새 서식 틀 이름','',v=>{const p={id:'p_'+uid(),name:(v||'').trim().slice(0,40)||'새 틀',look:Object.assign({},LK)};PRE.list.push(p);touchPRE();if(m&&V.edit){m.preset=p.id;touch(m)}apply();lookSheet();$('#sheet').scrollTop=0;toast('새 틀을 만들었어요')});return}
      if(c==='reset'){for(const k of Object.keys(LK))delete LK[k];Object.assign(LK,LOOK0);saveLK();if(window.PUB){useLook(m);const y=$('#sheet').scrollTop;apply();lookSheet();$('#sheet').scrollTop=y;return}apply();upd()}});
  document.querySelectorAll('#sheet .lkfr').forEach(r=>{const b=r.querySelector('.on');if(b)r.scrollLeft=b.offsetLeft-r.offsetLeft-12});
  const apply=applyLook;
}
function preMenu(id){const p=preOf(id);if(!p)return;
  sheet(`<h2>${esc(p.name)}</h2><div class="sh-l"><button data-c="ren">이름 바꾸기</button><button data-c="dup">복제</button><button data-c="del" class="warn">지우기<small>이 틀을 쓰던 로그·시리즈는 기본으로 돌아가요</small></button></div><div class="btns"><button class="btn" data-c="no">닫기</button></div>`,
    e=>{const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(!c)return;
      if(c==='no'){lookSheet();return}
      if(c==='ren'){prompt2('틀 이름',p.name,v=>{p.name=(v||'').trim().slice(0,40)||p.name;touchPRE();lookSheet()});return}
      if(c==='dup'){PRE.list.push({id:'p_'+uid(),name:(p.name+' 복사').slice(0,40),look:Object.assign({},p.look)});touchPRE();lookSheet();return}
      if(c==='del'){ask(`‘${esc(p.name)}’ 틀을 지울까요?`,'지우기',()=>{PRE.list=PRE.list.filter(x=>x.id!==id);touchPRE();applyLook();lookSheet()},'이 틀을 쓰던 로그와 시리즈는 기본 틀로 보여요.')}})}
function rightSheet(m){const ws=speakers(V.B||[]),cur=m.right||ws[1]||'';
  sheet(`<h2>오른쪽 말풍선 인물</h2><div class="lpk">${ws.map(w=>`<label class="ck"><input type="radio" name="rw" data-rw="${esc(w)}" ${w===cur?'checked':''}><span>${esc(w)}</span></label>`).join('')}</div><p class="hint">'말풍선 좌우' 모양에서 이 인물의 대사가 오른쪽에 와요. 이 로그에만 적용돼요.</p><div class="btns"><button class="btn pri" data-c="no">확인</button></div>`,
    e=>{if((e.target.closest('[data-c]')||{}).dataset?.c==='no')closeSheet()});
  $('#sheet').onchange=e=>{const r=e.target.closest('[data-rw]');if(!r)return;m.right=r.dataset.rw;touch(m);applyLook()}}
async function lShare(m){if(window.PUB){copy(location.origin+location.pathname+'?u='+encodeURIComponent(PUBQ.u)+'&i='+encodeURIComponent(m.id));return}if(window.PUBX){PUBX.share(m.id);return}textShare(m)}
async function textShare(m){const t=V.text!=null?V.text:await getBody(m);if(t==null){toast('본문을 아직 불러오지 못했어요');return}const body=(m.title?m.title+'\n\n':'')+cleanText(parse(t));
  if(navigator.share){try{await navigator.share({title:m.title||'로그',text:body});return}catch(e){if(e&&e.name==='AbortError')return}}copy(body)}
function moreSheet(){const m=byLog(V.id);
  sheet(`<div class="sh-l sm"><button data-c="txt">텍스트로 저장</button><button data-c="del" class="warn">지우기</button></div><div class="btns"><button class="btn" data-c="no">닫기</button></div>`,
  async e=>{const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(!c)return;closeSheet();if(!V)return;
    if(c==='edit'){V.edit=true;V.ev='raw';V.sel=-1;V.text0=V.text;drawLog();return}
    if(c==='ex'){exStart();return}
    if(c==='look'){lookSheet();return}
    if(c==='right'){rightSheet(m);return}
    if(c==='series'){srPickSheet(m);return}
    if(c==='raw'){V.raw=!V.raw;V.tab='body';paintLog(m);return}
    if(c==='del'){ask(`‘${esc(m.title||'제목 없는 로그')}’를 지울까요?`,'지우기',()=>{const id=m.id;closeAll();delLog(id);if(st.kind==='log')render();if(pg&&!pg.edit)drawPage(true);toast('지웠어요')},'본문과 밑줄도 함께 지워지고, 되돌릴 수 없어요.');return}
    const t=V.text!=null?V.text:await getBody(m);if(t==null){toast('본문을 아직 불러오지 못했어요');return}
    if(c==='cpraw')copy(t);
    if(c==='cpclean')copy(cleanText(parse(t)));
    if(c==='txt'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([cleanText(parse(t))],{type:'text/plain;charset=utf-8'}));a.download=(m.title||'로그').replace(/[\\/:*?"<>|#&']/g,' ').trim().slice(0,60)+'.txt';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}})}

/* ---------- 편집 ---------- */
function speakers(B){return [...new Set(B.filter(b=>b.t==='d').map(b=>b.who))]}
function nameKeys(n){const k=new Set(),f=nz(n);if(!f)return k;k.add(f);const t=String(n).trim().split(/\s+/).filter(x=>x.length>=2);if(t.length>1)t.forEach(x=>k.add(nz(x)));
  if(t.length===1&&/^[가-힣]{3,4}$/.test(t[0]))k.add(nz(t[0].slice(1)));return k}
function srSugRow(m){if(SR.some(x=>x.logs.includes(m.id)))return '';const ms=srMatch(m).slice(0,3);return ms.length?`<div class="lsug">이 시리즈에 넣을까요${ms.map(x=>`<button class="ladd" data-la="sugsr" data-v="${esc(x.id)}">+ ${esc(x.title||'제목 없는 시리즈')}</button>`).join('')}</div>`:''}
function sugHtml(m){if(!V||V.kind==='s')return '';if(V.text==null)return srSugRow(m);const all=store.items.filter(i=>i.kind==='char'),have=new Set();
  m.refs.forEach(r=>related(r).forEach(x=>have.add(x)));m.refs.forEach(r=>{const it=byId(r);if(it&&it.kind==='pair')it.members.forEach(x=>x.ref&&have.add(x.ref))});
  const hit=[],seen=new Set(),spf=speakerFn(m);
  speakers(parse(V.text)).forEach(w=>{const c=spf(w);if(c){seen.add(c.id);if(!have.has(c.id)&&!hit.includes(c))hit.push(c)}});
  const inLog=new Set([...seen,...[...have].filter(x=>{const it=byId(x);return it&&it.kind==='char'})]);
  const prs=store.items.filter(p=>p.kind==='pair'&&!m.refs.includes(p.id)&&p.members.filter(x=>x.ref).length>=2&&p.members.every(x=>!x.ref||inLog.has(x.ref)));
  const ch=hit.filter(c=>!c.npc),np=hit.filter(c=>c.npc);
  const btn=(it,t)=>`<button class="ladd" data-la="sug" data-v="${esc(it.id)}">+ ${esc(t)}</button>`;
  const bs=[...ch.map(c=>btn(c,c.name)),...np.map(c=>btn(c,c.name)),...prs.map(p=>btn(p,titleOf(p)||'페어'))];
  if(!SR.some(x=>x.logs.includes(m.id)))srMatch(m).slice(0,2).forEach(x=>bs.push(`<button class="ladd" data-la="sugsr" data-v="${esc(x.id)}">+ ${esc(x.title||'제목 없는 시리즈')} 시리즈</button>`));
  return bs.length?`<div class="lsug lsug1"><em>추천</em>${bs.join('')}</div>`:''}
function refsHtml(m){const vp=viaPair(m.refs);return m.refs.filter(id=>!vp.has(id)).map(id=>{const it=byId(id);if(!it)return '';return `<span class="lref">${people([it]).slice(0,2).map(i=>av(i,20)).join('')}${esc(titleOf(it)||'이름 없음')}<button class="x" data-la="unref" data-v="${esc(id)}" aria-label="연결 풀기">×</button></span>`}).join('')+`<button class="lpick" data-la="pick">${m.refs.length?'+ 연결':'캐릭터 · 페어 연결 ▾'}</button>`}
const curObj=()=>V&&(V.kind==='s'?bySr(V.sid):byLog(V.id));
const touchCur=o=>V.kind==='s'?touchSr(o):touch(o);
function drawRefs(){const m=curObj(),r=$('#lrefs'),s=$('#lsugw');if(r)r.innerHTML=refsHtml(m);if(s)s.innerHTML=sugHtml(m)}
function growT(t){if(!t)return;const box=$('#lg'),y=box.scrollTop;t.style.height='auto';t.style.height=t.scrollHeight+'px';box.scrollTop=y}
async function drawEdit(){const m=byLog(V.id),box=$('#lg'),id=V.id;
  box.innerHTML=`<div class="lgin lged"><div class="lgbar"><button class="ib" data-la="done" aria-label="편집 끝내기">${IC.back}</button><span class="sp"></span><span class="lsv" id="lsv">자동 저장 켜짐</span><button class="ib wbtn" onclick="toggleWide()" aria-label="편집 화면 넓게 보기" title="편집 화면 넓게 보기"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button><button class="lgbtn" data-la="look">모양</button><button class="lgbtn pri" data-la="done">완료</button></div>
  <header class="lghd">
    <div class="ltop"><div id="lgsr">${srEdLine(m)}</div><div id="lg19">${r19Line(m)}</div></div>
    <textarea class="lgt" data-lf="title" rows="1" maxlength="200" placeholder="제목">${esc(m.title)}</textarea>
    <textarea class="lgsub" data-lf="memo" rows="1" placeholder="부제목 (선택)">${esc(m.memo)}</textarea>
    <div class="lhrow"><div class="lgm" id="lrefs">${refsHtml(m)}</div></div><div id="lsugw" class="lsugw">${sugHtml(m)}</div>
  </header>
  <div class="lgbody">
    <div class="lgtool"><span id="lcnt">본문을 불러오는 중…</span><span class="sp"></span><button class="ladd" data-la="clearraw">비우기</button></div>
    <textarea class="lgraw" id="lraw" data-lf="body" placeholder="채팅 로그를 그대로 붙여 넣어 주세요.&#10;*나레이션*, 이름 | &quot;대사&quot;, &lt;sub&gt;번역&lt;/sub&gt;은 알아서 나눠 보여 줘요." disabled></textarea><div id="lprev" hidden></div>
    <div class="lgtail"><input class="lgtags" data-lf="tags" value="${esc(m.tags.map(t=>'#'+t).join(' '))}" placeholder="#태그  띄어 써서 여러 개" autocomplete="off"></div>
  </div></div><nav class="lpill lepill"><span class="lev lsw"><button class="on" data-la="ev" data-v="raw">원문</button><button data-la="ev" data-v="view">보기</button></span><i></i><button data-la="picadd">${LSV('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',19)}사진</button><i></i><button data-la="paste">${LSV('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/>',19)}붙여넣기</button></nav>`;
  placePill();
  box.querySelectorAll('header textarea').forEach(growT);
  if(!m.title)setTimeout(()=>{const t=box.querySelector('textarea.lgt');t&&t.focus()},60);
  const t=V.text!=null?V.text:await getBody(m);if(!V||V.id!==id||!V.edit)return;
  const ta=$('#lraw');
  if(t==null){ta.placeholder='이 기기에 본문이 없어요. 로그인하고 인터넷에 연결된 뒤 다시 열어 주세요.';$('#lcnt').textContent='';V.text=null;V.noBody=true;return}
  V.text=t;V.text0=t;ta.value=t;ta.disabled=false;growT(ta);cnt();drawRefs()}
function cnt(){const e=$('#lcnt');if(!e||V.text==null)return;const B=parse(V.text);e.innerHTML=V.text?`${V.text.length.toLocaleString()}자<span class="lcd"> · 대사 ${B.filter(b=>b.t==='d').length}개</span>`:'본문'}
function svst(t){const e=$('#lsv');if(e)e.textContent=t}
function onInput(e){if(!V||!V.edit)return;if(V.kind==='s'&&e.target.dataset.spre){const x=bySr(V.sid);x.preset=e.target.value;touchSr(x);svst('자동 저장됨');return}if(V.kind==='s'){const x0=bySr(V.sid),c=e.target.dataset.sc?e.target.value:e.target.dataset.shx?e.target.value.trim():'';
    if(c){if(/^#[0-9a-f]{6}$/i.test(c)){x0.color=c.toLowerCase();touchSr(x0);const cv=$('#lg .srcov');if(cv)cv.style.background=c;if(e.target.dataset.sc){clearTimeout(V.cT);V.cT=setTimeout(()=>drawSeries(true),400)}else{const p=$('#lg [data-sc]');if(p)p.value=c}}return}
    const f=e.target.dataset.sf;if(!f)return;const x=bySr(V.sid);if(e.target.tagName==='TEXTAREA')growT(e.target);x[f]=e.target.value.slice(0,f==='title'?120:f==='kindTx'?20:2000);touchSr(x);svst('자동 저장됨');return}const f=e.target.dataset.lf;if(!f)return;const m=byLog(V.id),v=e.target.value;if(e.target.tagName==='TEXTAREA')growT(e.target);
  if(f==='body'){V.text=v;clearTimeout(bT);svst('저장 중…');bT=setTimeout(commitBody,600);return}
  if(f==='title')m.title=v.slice(0,200);
  if(f==='memo')m.memo=v.slice(0,4000);
  if(f==='tags')m.tags=[...new Set(v.split(/[\s,]+/).map(x=>x.replace(/^#+/,'').trim()).filter(Boolean))].slice(0,30);
  touch(m);svst('자동 저장됨')}
function drawPrev(){const m=byLog(V.id),box=$('#lprev');if(!box)return;useLook(m);const save=V.B,keep={tab:V.tab,raw:V.raw};V.B=parse(V.text||'');V.tab='body';V.raw=false;
  box.innerHTML=V.B.length?`<div ${lookAttr()} style="padding:0"><div class="lgbody" style="padding:0">${bodyHtml(m)}</div></div>`:'<p class="hint">본문이 비어 있어요.</p>';V.B=save;V.tab=keep.tab;V.raw=keep.raw}
function setEv(v){if(!V||!V.edit)return;flushBody();V.ev=v;const ta=$('#lraw'),pv=$('#lprev');if(!ta||!pv)return;ta.style.display=v==='view'?'none':'';pv.hidden=v!=='view';document.querySelectorAll('#lg .lgtool [data-la=clearraw]').forEach(x=>x.style.display=v==='view'?'none':'');
  document.querySelectorAll('#lg .lev button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));const c=$('#lcnt');
  if(v==='view'){drawPrev();if(c)c.textContent='이름이나 ?를 눌러 누구인지 고르기'}else{cnt();growT(ta)}}
/* 아래 바는 키보드가 올라오면 키보드 바로 위에 붙어요 */
function placePill(){const p=$('#lg .lepill'),vv=window.visualViewport;if(!p||!vv)return;const kb=innerHeight-(vv.offsetTop+vv.height);p.style.bottom=kb>80?(kb+8)+'px':''}
document.addEventListener('focusin',e=>{if(e.target&&e.target.id==='lraw'&&V)V.typed=true});
if(window.visualViewport){visualViewport.addEventListener('resize',placePill);visualViewport.addEventListener('scroll',placePill)}
/* 사진 넣기: 원문이면 커서 자리에, 보기면 맨 끝에 [사진 N] 줄을 넣어요 */
let picIn=null;
function picAdd(){if(!V||!V.edit||V.text==null){toast('본문을 불러온 뒤에 넣을 수 있어요');return}const ta=$('#lraw');
  const at=V.ev!=='view'&&ta&&V.typed?ta.selectionStart:-1;
  if(!picIn){picIn=document.createElement('input');picIn.type='file';picIn.accept='image/*';picIn.multiple=true;picIn.hidden=true;document.body.appendChild(picIn)}
  picIn.value='';picIn.onchange=async()=>{const fs=[...picIn.files];if(!fs.length||!V||!V.edit)return;const m=byLog(V.id);if(!m)return;flushBody();toast('사진 넣는 중…');
    const lines=[];m.pics=m.pics||{};for(const f of fs){try{const r=await galShrink(f),h=hsh(r.img);await picPut(h,r.img);const n=Math.max(0,...Object.keys(m.pics).map(Number),...[...(V.text||'').matchAll(/\[사진\s*(\d{1,4})/g)].map(x=>+x[1]))+1;m.pics[n]=h;lines.push('[사진 '+n+']')}catch(e){console.warn(e)}}
    if(!lines.length){toast('사진을 읽지 못했어요');return}
    let t=V.text||'',ins=lines.join('\n\n');
    if(at<0||at>t.length){t=t.replace(/\s+$/,'');t=t?t+'\n\n'+ins+'\n':ins+'\n'}
    else{const a=t.slice(0,at),b=t.slice(at);t=a+(a&&!a.endsWith('\n')?'\n\n':a&&!a.endsWith('\n\n')?'\n':'')+ins+(b.startsWith('\n')?'\n':'\n\n')+b.replace(/^\n/,'')}
    V.text=t;if(ta){ta.value=t;growT(ta)}commitBody();if(V.ev==='view')drawPrev();toast(lines.length>1?`사진 ${lines.length}장을 넣었어요`:'사진을 넣었어요')};
  picIn.click()}
/* 보기에서 사진을 누르면: 설명·크기·빼기 */
function picLineRe(n){return new RegExp('^[ \\t]*\\[사진\\s*'+n+'(\\s*작게)?\\s*(?:[|｜]\\s*([^\\]\\n]*))?\\][ \\t]*$','m')}
function picSheet(n){const m=byLog(V.id);if(!m||V.text==null)return;const re=picLineRe(n),hit=V.text.match(re);if(!hit)return;let sm=!!hit[1],cap=str(hit[2]).trim();
  const put=line=>{V.text=line==null?V.text.replace(new RegExp(re.source+'\\n?','m'),''):V.text.replace(re,line);const ta=$('#lraw');if(ta){ta.value=V.text;growT(ta)}commitBody();drawPrev()};
  const line=()=>'[사진 '+n+(sm?' 작게':'')+(cap?' | '+cap.replace(/[\]\n]/g,' '):'')+']';
  const draw=()=>sheet(`<h2>사진 ${n}</h2><input class="in" id="lpcap" value="${esc(cap)}" placeholder="사진 설명 (선택, 사진 아래에 작게 나와요)" maxlength="200"><div class="seg lpsz"><button class="${sm?'':'on'}" data-c="big">크게</button><button class="${sm?'on':''}" data-c="sm">작게</button></div><div class="btns"><button class="btn" data-c="del">빼기</button><button class="btn pri" data-c="ok">완료</button></div>`,e=>{const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(!c)return;
    if(c==='big'||c==='sm'){cap=$('#lpcap').value.trim();sm=c==='sm';put(line());draw();return}
    if(c==='del'){closeSheet();put(null);toast('사진을 뺐어요');return}
    if(c==='ok'){cap=$('#lpcap').value.trim();put(line());closeSheet()}});
  draw()}
/* 읽기 화면에서 사진을 누르면 크게 */
function picView(fig){const imgs=[...document.querySelectorAll('#lg .lfig .lfi img')];const me=fig.querySelector('.lfi img');if(!me||!window.viewer)return;const i=imgs.indexOf(me);
  viewer({imgs:imgs.map(x=>({img:x.src,cap:(x.closest('figure').querySelector('figcaption')||{}).textContent||''}))},Math.max(0,i))}
const josa=(w,a,b)=>{const c=str(w).trim().slice(-1).charCodeAt(0);return c>=0xAC00&&c<=0xD7A3&&(c-0xAC00)%28?a:b};
const itemName=it=>it.kind==='pair'?(it.name||it.members.map(x=>(x.ref&&byId(x.ref)||{}).name||x.name).filter(Boolean).join(' × ')):it.name;
function charRows(w,cur,m){const its=store.items.filter(i=>i.kind==='char'),mine=new Set();
  m.refs.forEach(r=>{const it=byId(r);if(!it)return;if(it.kind==='char')mine.add(it.id);else it.members.forEach(x=>x.ref&&mine.add(x.ref))});
  const q=w?nz(w):'',near=q?its.filter(c=>[...nameKeys(c.name)].some(x=>x.length>1&&(x.includes(q)||q.includes(x)))):[];
  const lin=its.filter(c=>mine.has(c.id)&&!near.includes(c)),rest=its.filter(c=>!mine.has(c.id)&&!near.includes(c));
  const row=c=>`<button class="wrow" data-wc="${esc(c.id)}">${av(c,30)}<span><b>${esc(c.name)}</b>${c.npc?'<small>NPC</small>':''}</span>${c.id===cur?'<em>연결됨</em>':''}</button>`;
  const grp=(t,a)=>a.length?`<div class="lkh">${t}</div>${a.map(row).join('')}`:'';
  return its.length?`<div class="wls">${grp('이름이 비슷해요',near)}${grp('이 로그에 연결된 캐릭터',lin)}${grp(near.length||lin.length?'다른 캐릭터':'캐릭터',rest)}</div>`:'<p class="hint">아직 등록한 캐릭터가 없어요.</p>'}
function whoSheet(w){const m=byLog(V.id);if(!m)return;const key=nz(w);let scope=m.spk&&m.spk[key]?'log':'all';
  const cur=(m.spk||{})[key]||GA.link[key]||'',sp=speakerFn(m)(w),auto=!cur&&sp?sp.id:'';
  sheet(`<h2>‘${esc(w)}’${josa(w,'은','는')} 누구인가요?</h2>${auto?`<p class="hint" style="margin-top:0">지금은 ‘${esc(sp.name)}’${josa(sp.name,'으로','로')} 알아서 연결돼 있어요.</p>`:''}
    <div class="seg" style="margin:4px 0 6px;width:max-content"><button class="${scope==='all'?'on':''}" data-ws="all">모든 로그</button><button class="${scope==='log'?'on':''}" data-ws="log">이 로그만</button></div>
    ${charRows(w,cur||auto,m)}
    <p class="hint">고르면 이 이름으로 나오는 대사에 그 캐릭터 얼굴이 붙어요. 이름표는 그대로예요.</p>
    <div class="btns">${cur?'<button class="btn" data-c="un">연결 풀기</button>':''}<button class="btn" data-c="ren">이름 표기 바꾸기</button><button class="btn" data-c="no">닫기</button></div>`,
    e=>{const r=e.target.closest('[data-ws]');if(r){scope=r.dataset.ws;document.querySelectorAll('#sheet [data-ws]').forEach(x=>x.classList.toggle('on',x===r));return}
      const c=(e.target.closest('[data-c]')||{}).dataset?.c;
      if(c==='no'){closeSheet();return}
      if(c==='ren'){closeSheet();setTimeout(()=>renameSheet(w),60);return}
      if(c==='un'){if(m.spk&&m.spk[key]){delete m.spk[key];touch(m)}else{delete GA.link[key];touchGA()}closeSheet();drawPrev();drawRefs();toast('연결을 풀었어요');return}
      const p=e.target.closest('[data-wc]');if(!p)return;const id=p.dataset.wc,ch=byId(id);if(!ch)return;
      if(scope==='log'){m.spk=m.spk||{};m.spk[key]=id;touch(m)}else{GA.link[key]=id;touchGA();if(m.spk&&m.spk[key]){delete m.spk[key];touch(m)}}
      closeSheet();drawPrev();drawRefs();toast(`${ch.name}${josa(ch.name,'과','와')} 연결했어요`)})}
function lineSpeaker(k,name){const raw=V.text||'',B=parse(raw),b=B[k];if(!b||b.t!=='p')return false;
  let n=0;for(let i=0;i<k;i++)if(B[i].t==='p'&&B[i].txt===b.txt)n++;
  const ls=raw.split('\n');let hit=-1;for(let i=0;i<ls.length;i++){if(ls[i].trim()===b.txt){if(!n){hit=i;break}n--}}
  if(hit<0)return false;ls[hit]=ls[hit].match(/^\s*/)[0]+name+' | '+ls[hit].trim();V.text=ls.join('\n');const ta=$('#lraw');if(ta)ta.value=V.text;if(bT)clearTimeout(bT);commitBody();return true}
function lineSheet(k){const m=byLog(V.id);if(!m||V.text==null)return;const b=parse(V.text)[k];if(!b||b.t!=='p')return;
  sheet(`<h2>누가 말했나요?</h2><p class="hint" style="margin-top:0">${esc(b.txt.length>80?b.txt.slice(0,80)+'…':b.txt)}</p>${charRows('','',m)}
    <p class="hint">원문 이 줄 앞에 ‘이름 | ’을 붙여서 대사로 바꿔요.</p><div class="btns"><button class="btn" data-c="no">닫기</button></div>`,
    e=>{if((e.target.closest('[data-c]')||{}).dataset?.c==='no'){closeSheet();return}
      const p=e.target.closest('[data-wc]');if(!p)return;const ch=byId(p.dataset.wc);if(!ch)return;closeSheet();
      if(lineSpeaker(k,ch.name)){drawPrev();toast(`${ch.name}의 대사로 바꿨어요`)}else toast('원문에서 이 줄을 찾지 못했어요. 원문 탭에서 줄 앞에 ‘이름 | ’을 붙여 주세요')})}
function pageSheet(m){const its=[],seen=new Set(),add=it=>{if(it&&!seen.has(it.id)){seen.add(it.id);its.push(it)}};
  m.refs.forEach(r=>{const it=byId(r);if(!it)return;add(it);if(it.kind==='pair')it.members.forEach(x=>x.ref&&add(byId(x.ref)))});
  if(!its.length){toast('먼저 이 로그에 캐릭터나 페어를 연결해 주세요');return}
  const ks=V.ns?V.ns.ks.slice():selKeys(),bs=ks.map(i=>V.B[i]).filter(b=>b&&b.t!=='hr'&&b.t!=='h');if(!bs.length)return;
  let txt,who='';const one=bs.length&&bs.every(b=>b.t==='d')&&new Set(bs.map(b=>b.who)).size===1;
  if(V.ns){txt=V.ns.t;if(ks.length===1&&bs[0].t==='d')who=dispName(m,bs[0].who)}
  else if(one){who=dispName(m,bs[0].who);txt=bs.map(b=>b.txt).join('\n')}
  else txt=bs.map(b=>b.t==='d'?dispName(m,b.who)+': '+b.txt:b.txt).join('\n');
  txt=txt.replace(/\*\*?([^*\n]+?)\*\*?/g,'$1');
  sheet(`<h2>어느 페이지에 넣을까요?</h2><p class="hint" style="margin-top:0">${esc(txt.length>80?txt.slice(0,80)+'…':txt)}</p><div class="wls">${its.map(it=>`<button class="wrow" data-pg="${esc(it.id)}">${it.kind==='pair'&&!face(it)?`<span style="display:inline-flex;width:30px;flex:none">${people([it]).slice(0,2).map((x,j)=>`<span style="margin-left:${j?-10:0}px">${av(x,20)}</span>`).join('')}</span>`:av(it,30)}<span><b>${esc(itemName(it))}</b><small>${it.kind==='pair'?'페어':it.npc?'NPC':'캐릭터'}</small></span></button>`).join('')}</div>
    <p class="hint">고른 페이지 첫 탭 맨 아래에 인용 블록으로 들어가고, 누르면 이 로그로 돌아와요.</p><div class="btns"><button class="btn" data-c="no">닫기</button></div>`,
    e=>{if((e.target.closest('[data-c]')||{}).dataset?.c==='no'){closeSheet();return}
      const p=e.target.closest('[data-pg]');if(!p)return;const it=byId(p.dataset.pg);if(!it)return;
      const ok=window.addQuoteBlock&&addQuoteBlock(it.id,{txt,who:it.kind==='pair'||(who&&who!==it.name)?who:'',ctx:'',s:'bar',lg:m.id,lk:ks[0],lt:m.title||''});
      closeSheet();if(ok){if(V.ns){V.ns=null;try{getSelection().removeAllRanges()}catch(_){}}V.sel=-1;markSel();toast(`‘${itemName(it)}’ 페이지에 넣었어요`)}else toast('페이지에 넣지 못했어요')})}
function renameSheet(w){const m=byLog(V.id);let scope=m.alias&&m.alias[w]?'log':GA.map[w]?'all':'log';
  const cur=()=>scope==='log'?(m.alias&&m.alias[w])||'':GA.map[w]||'';
  sheet(`<h2>이름 표기</h2><div style="display:flex;align-items:center;gap:10px"><span style="color:var(--mute);flex:none">${esc(w)} →</span><input class="in" id="lren" value="${esc(cur())}" placeholder="${esc(w)}" maxlength="60" autocomplete="off" style="flex:1"></div>
    <div class="seg" style="margin-top:12px;width:max-content"><button class="${scope==='log'?'on':''}" data-rs="log">이 로그만</button><button class="${scope==='all'?'on':''}" data-rs="all">모든 로그</button></div>
    <p class="hint">대사 이름표만 바뀌고, 원문과 나레이션 속 이름은 그대로예요. 비우면 원래 이름으로 돌아가요.</p><div class="btns"><button class="btn" data-c="no">취소</button><button class="btn pri" data-c="ok">확인</button></div>`,
    e=>{const r=e.target.closest('[data-rs]');if(r){scope=r.dataset.rs;document.querySelectorAll('#sheet [data-rs]').forEach(x=>x.classList.toggle('on',x===r));$('#lren').value=cur();return}
      const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(c==='no')closeSheet();
      if(c==='ok'){const v=$('#lren').value.trim(),same=!v||v===w;
        if(scope==='log'){m.alias=m.alias||{};if(same)delete m.alias[w];else m.alias[w]=v;touch(m)}
        else{if(same)delete GA.map[w];else GA.map[w]=v;touchGA();if(m.alias&&m.alias[w]){delete m.alias[w];touch(m)}}
        closeSheet();drawPrev();toast(same?'원래 이름으로 돌렸어요':'이름 표기를 바꿨어요')}});
  setTimeout(()=>{const i=$('#lren');i&&i.focus()},60)}
function commitBody(){bT=0;if(!V||V.text==null)return;const m=byLog(V.id);if(!m)return;setBody(m,V.text);touch(m);svst('자동 저장됨');cnt();const s=$('#lsugw');if(s)s.innerHTML=sugHtml(m)}
function flushBody(){if(bT){clearTimeout(bT);commitBody()}}
function remapQuotes(m,B){const P=B.map(plain);m.quotes.forEach(q=>{const key=q.h||q.t;if(q.k>=0&&P[q.k]===key)return;let j=P.indexOf(key);if(j<0){const h=key.slice(0,30);j=h?P.findIndex(p=>p.startsWith(h)):-1}q.k=j})}
function finishEdit(silent){flushBody();const m=byLog(V.id);if(!m)return;
  if(!m.title.trim()&&!m.memo.trim()&&!m.refs.length&&!m.tags.length&&!V.text&&!V.noBody){delLog(m.id);if(!silent){goBack();toast('빈 로그라 저장하지 않았어요')}return}
  if(V.text!=null&&V.text!==V.text0&&m.quotes.length){remapQuotes(m,parse(V.text));touch(m)}
  V.edit=false;V.B=V.text!=null?parse(V.text):null;if(!silent)drawLog()}
const viaPair=refs=>{const s=new Set();refs.forEach(r=>{const it=byId(r);if(it&&it.kind==='pair')it.members.forEach(x=>x.ref&&s.add(x.ref))});return s};
function cleanRefs(o){const vp=viaPair(o.refs);o.refs=o.refs.filter(r=>!vp.has(r))}
function pickSheet(){const m=curObj();
  const items=store.items.slice().sort((a,b)=>a.kind===b.kind?(titleOf(a)||'~').localeCompare(titleOf(b)||'~','ko'):a.kind==='char'?-1:1);
  sheet(`<h2>캐릭터 · 페어 연결</h2>${items.length>6?'<input class="in" id="lpq" placeholder="이름으로 찾기" autocomplete="off">':''}<div class="lpk" style="margin-top:6px">${items.length?items.map(i=>`<label class="ck" data-nm="${esc(nz(titleOf(i)))}"><input type="checkbox" data-ref="${esc(i.id)}" ${m.refs.includes(i.id)?'checked':''}>${people([i]).slice(0,2).map(x=>av(x,24)).join('')}<span>${esc(titleOf(i)||'이름 없음')}</span><small>${i.kind==='pair'?'페어':'캐릭터'}</small></label>`).join(''):'<p class="hint">아직 캐릭터나 페어가 없어요.</p>'}</div><div class="btns"><button class="btn pri" data-c="no">확인</button></div>`,
    e=>{if((e.target.closest('[data-c]')||{}).dataset?.c==='no')closeSheet()});
  const q=$('#lpq');if(q)q.oninput=()=>{const v=nz(q.value);document.querySelectorAll('#sheet .lpk .ck').forEach(l=>{l.style.display=!v||l.dataset.nm.includes(v)?'':'none'})};
  const sync=()=>{const vp=viaPair(m.refs);document.querySelectorAll('#sheet [data-ref]').forEach(c=>{const on=vp.has(c.dataset.ref);c.disabled=on;if(on)c.checked=true;else c.checked=m.refs.includes(c.dataset.ref);
    const sm=c.parentElement.querySelector('small');const it=byId(c.dataset.ref);if(sm&&it)sm.textContent=on?'페어로 연결됨':(it.kind==='pair'?'페어':'캐릭터');c.parentElement.style.opacity=on?'.6':''})};
  sync();
  $('#sheet').onchange=e=>{const c=e.target.closest('[data-ref]');if(!c||!V||c.disabled)return;const id=c.dataset.ref;m.refs=m.refs.filter(x=>x!==id);if(c.checked)m.refs.push(id);cleanRefs(m);touchCur(m);drawRefs();sync()}}

/* ---------- 시리즈 한 권 ---------- */
function srNames(x){return people(x.refs.map(byId).filter(Boolean)).map(i=>`<button class="lnk" data-open="${esc(i.id)}">${esc(titleOf(i)||'이름 없음')}</button>`).join('<span>·</span>')}
function srCov(x,ed){const st=x.img?'':`background:${srCol(x)}`,in_=x.img?`<img src="${esc(x.img)}" alt="">`:'';return ed?`<button class="srcov" data-la="srimg" style="${st}" aria-label="표지 사진">${in_}${x.img?'':'<span class="srcp">+ 사진</span>'}</button>`:`<div class="srcov" style="${st}">${in_}</div>`}
function drawSeries(keep){const x=bySr(V.sid),box=$('#lg');if(!x){closeAll(true);return}const y=keep?box.scrollTop:0;
  if(V.edit){drawSrEdit();box.scrollTop=y;return}
  const ls=srLogs(x),q=ls.reduce((a,id)=>a+byLog(id).quotes.length,0),li=ls.indexOf(x.last),nm=srNames(x),desc=!!U.srdesc;
  const long=x.memo&&(x.memo.length>110||x.memo.split('\n').length>3);
  const order=ls.map((id,i)=>[id,i]);if(desc)order.reverse();
  box.innerHTML=`<div class="lgin srv"><div class="lgbar vb"><button class="ib" data-la="back" aria-label="뒤로">${IC.back}</button><span class="sp lbt"><b>${esc(x.title||'제목 없는 시리즈')}</b></span>${window.FAVI?`<button class="ib srfav" data-la="srfav" aria-label="${isFav(x.id)?'즐겨찾기 빼기':'즐겨찾기'}" aria-pressed="${isFav(x.id)}">${FAVI(isFav(x.id),21)}</button>`:''}<button class="ib" data-la="more" aria-label="더 보기">${IC.more}</button></div>
  ${(()=>{const pp=people(x.refs.map(byId).filter(Boolean)),lt=!x.img&&lightC(srCol(x));return `<header class="srhero${lt?' lt':''}" style="${x.img?'':`background:${srCol(x)}`}">${x.img?`<img src="${esc(x.img)}" alt="">`:''}<div class="srht"><small>${esc([srKind(x),ls.length+'화'].filter(Boolean).join(' · '))}</small><h1 class="lgt">${esc(x.title||'제목 없는 시리즈')}</h1><div class="srhp">${pp.length?`<span class="srha">${pp.slice(0,2).map(i=>av(i,24)).join('')}</span>${pp.map(i=>`<button data-open="${esc(i.id)}">${esc(titleOf(i)||'이름 없음')}</button>`).join('<em>×</em>')}`:''}<button class="srpp" data-la="srpair">${pp.length?'바꾸기':'+ 페어 연결'}</button></div></div></header>`})()}
  ${x.memo?`<div class="srintro"><p class="srmemo ${long&&!V.mx?'cl':''}">${esc(x.memo)}</p>${long?`<button class="srmore" data-la="memox">${V.mx?'접기':'더 보기'}</button>`:''}</div>`:''}
  ${ls.length?`<div class="srsort"><span>총 ${ls.length}화</span><span class="sp"></span><button class="${desc?'':'on'}" data-la="srord" data-v="">1화부터</button><span>·</span><button class="${desc?'on':''}" data-la="srord" data-v="1">최신화부터</button></div>`:''}
  <div class="lgbody srls">${ls.length?order.map(([id,i])=>{const m=byLog(id);return `<button class="lrow lnum" data-log="${esc(id)}" data-sid="${esc(x.id)}"><span class="lno">${String(i+1).padStart(2,'0')}</span><span class="ltx"><b>${m.r19?R19:''}${esc(m.title||'제목 없는 로그')}</b>${m.memo||m.pre||m.date?`<small class="lpre1 lpd"><span class="lpx">${esc(m.memo?m.memo:qx(m.pre||''))}</span>${m.date?`<span class="ldt">${m.memo||m.pre?'· ':''}${esc(m.date.slice(5).replace('-','.'))}</span>`:''}</small>`:''}</span>${id===x.last?'<span class="rdot" aria-label="마지막으로 읽은 화"></span>':''}</button>`}).join('')+`<button class="srnew" data-la="srnew">+ 새 회차 쓰기</button>`:`<div class="none">아직 꽂힌 로그가 없어요.<br><button class="ladd" data-la="srnew" style="margin-top:10px">+ 새 회차 쓰기</button> <button class="ladd" data-la="sradd" style="margin-top:10px">+ 있는 로그 넣기</button></div>`}</div>
  ${ls.length?`<div class="sract">${li>0?`<button class="lgbtn pri" data-la="srread" data-v="last">이어 보기 · ${li+1}화</button><button class="lgbtn" data-la="srread" data-v="first">1화부터</button>`:`<button class="lgbtn pri" data-la="srread" data-v="first">1화부터 보기</button>`}</div>`:''}</div>`;
  box.scrollTop=y;requestAnimationFrame(barMark)}
function drawSrEdit(){const x=bySr(V.sid),box=$('#lg'),ls=srLogs(x);
  box.innerHTML=`<div class="lgin lged"><div class="lgbar"><button class="ib" data-la="done" aria-label="편집 끝내기">${IC.back}</button><span class="sp"></span><span class="lsv" id="lsv">자동 저장 켜짐</span><button class="lgbtn pri" data-la="done">완료</button></div>
  <header class="lghd srhd srhe">${srCov(x,1)}<div class="srtx">
    <textarea class="lgt" data-sf="title" rows="1" maxlength="120" placeholder="시리즈 제목">${esc(x.title)}</textarea>
    <div class="srkd"><span class="seg">${[['main','본편'],['side','외전'],['custom','직접 입력']].map(([k,l])=>`<button class="${x.kind===k?'on':''}" data-la="srkind" data-v="${k}">${l}</button>`).join('')}</span>${x.kind==='custom'?`<input class="srkt" data-sf="kindTx" value="${esc(x.kindTx)}" placeholder="IF 루트" maxlength="20" autocomplete="off">`:''}</div></div></header><div class="srmeta"><span class="lbl">책 색</span>
    <div class="srpal">${SPAL.map(c=>`<button data-la="srcol" data-v="${c}" style="background:${c}" class="${srCol(x)===c?'on':''}" aria-label="표지 색 ${c}"></button>`).join('')}<label class="srcu ${SPAL.includes(srCol(x))?'':'on'}" aria-label="책 색 직접 고르기"><input type="color" data-sc="1" value="${srCol(x)}"></label></div>
    ${SPAL.includes(srCol(x))?'':`<div class="srhx"><span>색 코드</span><input data-shx="1" value="${srCol(x)}" maxlength="7" autocomplete="off"></div>`}
    <div class="srpre"><span>서식 틀</span><select data-spre="1"><option value="">기본</option>${PRE.list.map(p=>`<option value="${esc(p.id)}" ${x.preset===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>
    <div class="lgm" id="lrefs">${refsHtml(x)}</div>
    <textarea class="lgmemo" data-sf="memo" rows="1" placeholder="소개글 (선택) · 작품 소개처럼 길게 써도 돼요">${esc(x.memo)}</textarea></div>
  <div class="lgbody"><div class="lgtool"><span>${ls.length?'≡ 를 끌어서 순서 바꾸기':'로그를 넣어 주세요'}</span><span class="sp"></span><button class="ladd" data-la="sradd">+ 로그 넣기</button></div>
  <div id="srows">${ls.map((id,i)=>{const m=byLog(id);return `<div class="srow"><button class="srx" data-la="srrm" data-v="${esc(id)}" aria-label="시리즈에서 빼기">×</button><span class="lno">${String(i+1).padStart(2,'0')}</span><span class="srt">${esc(m.title||'제목 없는 로그')}</span><span class="hdl" aria-label="끌어서 순서 바꾸기" role="img"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 9h14M5 15h14"/></svg></span></div>`}).join('')}</div></div></div>`;
  box.querySelectorAll('header textarea,.srmeta textarea').forEach(growT);if(!x.title)setTimeout(()=>{const t=box.querySelector('textarea.lgt');t&&t.focus()},60)}
function finishSrEdit(silent){const x=bySr(V.sid);if(!x)return;
  if(!x.title.trim()&&!x.memo.trim()&&!x.logs.length&&!x.refs.length){delSr(x.id);if(!silent){goBack();toast('빈 시리즈라 저장하지 않았어요')}return}
  V.edit=false;if(!silent)drawSeries()}
function dragStart(e){const h=e.target.closest('.hdl');if(!h||!V||V.kind!=='s'||!V.edit)return;e.preventDefault();
  const row=h.closest('.srow'),rows=[...$('#srows').querySelectorAll('.srow')],from=rows.indexOf(row),H=row.offsetHeight,y0=e.clientY;let to=from;
  row.classList.add('drag');try{h.setPointerCapture(e.pointerId)}catch(err){}
  const mv=ev=>{const dy=ev.clientY-y0;row.style.transform=`translateY(${dy}px)`;to=Math.max(0,Math.min(rows.length-1,from+Math.round(dy/H)));
    rows.forEach((r,i)=>{if(r===row)return;const sh=from<to&&i>from&&i<=to?-H:from>to&&i<from&&i>=to?H:0;r.style.transform=sh?`translateY(${sh}px)`:''})};
  const up=()=>{h.removeEventListener('pointermove',mv);h.removeEventListener('pointerup',up);h.removeEventListener('pointercancel',up);
    const x=bySr(V.sid);if(to!==from){const ls=srLogs(x),[it]=ls.splice(from,1);ls.splice(to,0,it);x.logs=ls.concat(x.logs.filter(id=>!byLog(id)));touchSr(x)}drawSeries(true)};
  h.addEventListener('pointermove',mv);h.addEventListener('pointerup',up);h.addEventListener('pointercancel',up)}
function srAddSheet(){const x=bySr(V.sid),rel=new Set(x.refs.flatMap(r=>[...related(r)]));
  const ls=L.slice().sort((a,b)=>(b.refs.some(r=>rel.has(r))-a.refs.some(r=>rel.has(r)))||b.created-a.created);
  sheet(`<h2>로그 넣기</h2>${ls.length>6?'<input class="in" id="lpq" placeholder="제목으로 찾기" autocomplete="off">':''}<div class="lpk" style="margin-top:6px">${ls.length?ls.map(m=>`<label class="ck" data-nm="${esc(nz(m.title))}"><input type="checkbox" data-addlog="${esc(m.id)}" ${x.logs.includes(m.id)?'checked':''}><span>${esc(m.title||'제목 없는 로그')}</span><small>${esc(m.refs.map(byId).filter(Boolean).map(i=>titleOf(i)).join(' · '))}</small></label>`).join(''):'<p class="hint">아직 로그가 없어요.</p>'}</div><p class="hint">체크한 순서대로 뒤에 붙어요. 순서는 편집에서 끌어서 바꿀 수 있어요.</p><div class="btns"><button class="btn pri" data-c="no">확인</button></div>`,
    e=>{if((e.target.closest('[data-c]')||{}).dataset?.c==='no'){closeSheet();drawSeries(true)}});
  const q=$('#lpq');if(q)q.oninput=()=>{const v=nz(q.value);document.querySelectorAll('#sheet .lpk .ck').forEach(l=>{l.style.display=!v||l.dataset.nm.includes(v)?'':'none'})};
  $('#sheet').onchange=e=>{const c=e.target.closest('[data-addlog]');if(!c)return;const id=c.dataset.addlog;x.logs=x.logs.filter(y=>y!==id);if(c.checked)x.logs.push(id);touchSr(x)}}
function r19Line(m){return `<button class="lchip${m.r19?' on':''}" data-la="r19">R18</button>`}
/* 시리즈 ↔ 페어·인물 서로 이어 주기 */
function srInherit(m,x){let ch=false;x.refs.forEach(r=>{if(byId(r)&&!m.refs.includes(r)){m.refs.push(r);ch=true}});if(ch){cleanRefs(m);touch(m)}return ch}
function srMatch(m){const mine=new Set();m.refs.forEach(r=>{related(r).forEach(x=>mine.add(x));const it=byId(r);if(it&&it.kind==='pair')it.members.forEach(y=>y.ref&&mine.add(y.ref))});
  if(!mine.size)return [];return SR.filter(x=>!x.logs.includes(m.id)&&x.refs.some(r=>{if(mine.has(r))return true;const it=byId(r);return it&&it.kind==='pair'&&m.refs.includes(r)})).map(x=>{let sc=0;x.refs.forEach(r=>{const it=byId(r);if(m.refs.includes(r))sc+=it&&it.kind==='pair'?3:2;else if(mine.has(r))sc+=1});return [x,sc]}).sort((a,b)=>b[1]-a[1]||b[0].updated-a[0].updated).map(a=>a[0])}
function srEdLine(m){const xs=SR.filter(x=>x.logs.includes(m.id));return `<button class="lchip${xs.length?' on2':''}" data-la="srpick">${xs.length?xs.map(x=>`${esc(x.title||'제목 없는 시리즈')} ${srLogs(x).indexOf(m.id)+1}화`).join(' · '):'시리즈 ▾'}</button>`}
function srPickSheet(m){const MT=srMatch(m),ORD=[...SR.filter(x=>x.logs.includes(m.id)),...MT,...SR.filter(x=>!x.logs.includes(m.id)&&!MT.includes(x))];const draw=()=>sheet(`<h2>시리즈에 넣기</h2><div class="lpk">${SR.length?ORD.map(x=>`<label class="ck"><input type="checkbox" data-insr="${esc(x.id)}" ${x.logs.includes(m.id)?'checked':''}><i class="srsw" style="background:${srCol(x)}"></i><span>${esc(x.title||'제목 없는 시리즈')}${MT.includes(x)?' <em class="srrec">추천</em>':''}</span><small>${srLogs(x).length}화</small></label>`).join(''):'<p class="hint">아직 시리즈가 없어요.</p>'}</div><p class="hint">한 로그를 여러 시리즈에 넣을 수 있어요. 새로 넣으면 맨 뒤 화로 붙어요.</p><div class="btns"><button class="btn" data-c="new">새 시리즈</button><button class="btn pri" data-c="no">확인</button></div>`,
    e=>{const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(c==='no'){closeSheet();if(V&&V.id===m.id){if(V.edit){const el=$('#lgsr');if(el)el.innerHTML=srEdLine(m)}else paintLog(m)}}
      if(c==='new'){if(V&&V.edit){prompt2('새 시리즈 이름','',v=>{const x=normSr({refs:m.refs.slice(),logs:[m.id],title:(v||'').trim().slice(0,80)});SR.unshift(x);touchSr(x);const el=$('#lgsr');if(el)el.innerHTML=srEdLine(m);srPickSheet(m)});return}const x=normSr({refs:m.refs.slice(),logs:[m.id],title:''});SR.unshift(x);touchSr(x);closeSheet();openSeries(x.id,true)}});
  draw();$('#sheet').onchange=e=>{const c=e.target.closest('[data-insr]');if(!c)return;const x=bySr(c.dataset.insr);x.logs=x.logs.filter(y=>y!==m.id);if(c.checked){x.logs.push(m.id);if(srInherit(m,x)&&V&&V.id===m.id&&V.edit)drawRefs()}touchSr(x)}}
function srMore(){const x=bySr(V.sid);
  sheet(`<div class="sh-l sm"><button data-c="link">링크로 공유</button><button data-c="edit">편집</button><button data-c="del" class="warn">지우기</button></div><div class="btns"><button class="btn" data-c="no">닫기</button></div>`,
    e=>{const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(!c)return;closeSheet();if(c==='link'){window.PUBX&&PUBX.share(x.id);return}if(c==='edit'){V.edit=true;drawSeries();return}if(c==='del')ask(`‘${esc(x.title||'제목 없는 시리즈')}’ 시리즈를 지울까요?`,'지우기',()=>{goBack();delSr(x.id);toast('지웠어요')},'안에 든 로그는 지워지지 않고 그대로 남아요.')})}
let srIn=null;
function srPick(x){if(!srIn){srIn=document.createElement('input');srIn.type='file';srIn.accept='image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif';srIn.hidden=true;document.body.appendChild(srIn)}
  srIn.value='';srIn.onchange=async()=>{const f=srIn.files[0];if(!f)return;if(window.pickCrop){pickCrop(f,{fa:3/4,w:360,q:.8,title:'표지 위치'},d=>{x.img=d;touchSr(x);drawSeries(true)});return}try{const u=URL.createObjectURL(f),im=await new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=u});
    const W=360,H=480,cv=document.createElement('canvas');cv.width=W;cv.height=H;let sw=im.width,sh=im.width*4/3;if(sh>im.height){sh=im.height;sw=im.height*3/4}
    (window.hq?hq(cv.getContext('2d')):cv.getContext('2d')).drawImage(im,(im.width-sw)/2,(im.height-sh)/2,sw,sh,0,0,W,H);URL.revokeObjectURL(u);x.img=window.encImg?encImg(cv,.84):cv.toDataURL('image/jpeg',.84);touchSr(x);drawSeries(true)}catch(e){toast('이미지를 읽지 못했어요')}};srIn.click()}
function newSeries(){ensureUI();const x=normSr({refs:U.ref?[U.ref]:[],folders:st.folder?[st.folder]:[]});SR.unshift(x);saveSR();openSeries(x.id,true)}

/* ---------- 누르기 ---------- */
function onClick(e){
  const fp=e.target.closest('#lg [data-pic]');if(fp&&window.showPics){showPics(fp.dataset.pic);return}
  const fg=e.target.closest('#lg figure[data-lpic]');if(fg&&V){if(V.edit){if(V.ev==='view')picSheet(+fg.dataset.lpic)}else picView(fg);return}
  const WD=matchMedia('(min-width:1100px)').matches,inG=x=>x.closest('#grid');
  const sp=e.target.closest('[data-sr]');if(sp){if(WD&&inG(sp)&&V&&V.kind==='s'&&V.sid===sp.dataset.sr){closeAll();return}openSeries(sp.dataset.sr);return}
  const lg=e.target.closest('[data-log]');if(lg){if(WD&&inG(lg)&&V&&V.kind!=='s'&&V.id===lg.dataset.log){closeAll();return}openLog(lg.dataset.log,lg.dataset.k!=null?+lg.dataset.k:null,false,lg.dataset.sid||'');return}
  const b=e.target.closest('[data-la]');
  if(!b&&Date.now()-(window._lgDrag||0)<450)return;
  if(!b){if(V&&V.kind!=='s'&&!V.edit&&e.target.closest('#lg')&&!e.target.closest('button,a,input,textarea,select')){const ln=e.target.closest('.ln');
      if(V.ex){if(ln)exTap(+ln.dataset.k);return}
      if(V.ns&&V.ns.tap&&!e.target.closest('#lgbody .qp[data-q]')){V.ns=null;V.sel=-1;markSel();return}
      {const qp=e.target.closest('#lgbody .qp[data-q]');if(qp&&!(window.getSelection&&String(getSelection()).length)){const m0=byLog(V.id),q=m0&&m0.quotes.find(x=>x.id===qp.dataset.q);if(q){const ks=Array.from({length:q.n||1},(_,i)=>q.k+i);
        if(q.s!=null){V.ns={ks,s:q.s,e:q.e,t:q.t,tap:1};V.ss=new Set(ks);V.sel=ks[ks.length-1];V.sa=ks[0]}else{V.ns=null;V.ss=new Set(ks);V.sel=ks[ks.length-1];V.sa=ks[0]}markSel();return}}}
      if(ln&&window.getSelection&&String(getSelection()).length)return; // 글자를 고르는 중이면 그대로
      if(!ln){V.sel=-1;markSel();return}const k=+ln.dataset.k;
      if(V.sel<0||!V.ss){V.ss=new Set([k]);V.sel=k;V.sa=k}else{V.ss=rangeTap(V.ss,k,V.sa);V.sel=V.ss.size?k:-1}
      markSel()}
    return}
  const a=b.dataset.la,m=V&&byLog(V.id);
  switch(a){
    case 'fclear':U.ref='';U.tag='';U.h19=0;U.fold='';U.nos=0;saveU();render();break;
    case 'lv':U.lv=b.dataset.v;saveU();if(typeof selOn!=='undefined'&&selOn){SEL.clear();window.selUpd&&selUpd()}render();break;
    case 'back':goBack();break;
    case 'qex':{const ks=V.ns?V.ns.ks.slice():selKeys();if(V.ns){V.ns=null;getSelection().removeAllRanges()}if(!ks.length)break;
      sheet(`<div class="sh-l sm"><button data-c="quick">바로 저장</button><button data-c="edit">꾸며서 저장</button></div>`,e=>{const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(!c)return;closeSheet();if(!V)return;
        if(c==='quick')quickEx(ks);else{exStart(ks,true);V.ex.anc=ks[0]}});break}
    case 'exend':exEnd();break;
    case 'exclr':V.ex.set.clear();V.ex.a=-1;exMark();break;
    case 'exmode':V.ex.range=!!b.dataset.v;V.ex.a=-1;exMark();break;
    case 'exmake':exMake();break;
    case 'bm':U.bm=b.dataset.v;saveU();render();break;
    case 'star':{const m=byLog(V.id);m.star=!m.star;m.starAt=Date.now();touch(m);paintLog(m);toast(m.star?'북마크했어요':'북마크를 뺐어요');break}
    case 'memox':V.mx=!V.mx;drawSeries(true);break;
    case 'sview':U.sv=U.sv==='list'?'':'list';saveU();render();break;
    case 'srord':U.srdesc=!!b.dataset.v;saveU();drawSeries(true);break;
    case 'srimg':{const x=bySr(V.sid);if(!x)break;if(x.img){sheet(`<h2>표지 사진</h2><div class="sh-l"><button data-c="ch">사진 바꾸기</button><button data-c="rm" class="warn">사진 빼고 색으로</button></div>`,e2=>{const c=(e2.target.closest('[data-c]')||{}).dataset?.c;if(!c)return;closeSheet();if(c==='ch')srPick(x);if(c==='rm'){x.img='';touchSr(x);drawSeries(true)}});break}srPick(x);break}
    case 'edit':if(V.kind==='s'){V.edit=true;drawSeries();break}V.edit=true;V.ev='raw';V.sel=-1;V.text0=V.text;drawLog();break;
    case 'done':if(V.kind==='s'){finishSrEdit();break}finishEdit();break;
    case 'more':if(V.kind==='s'){srMore();break}moreSheet();break;
    case 'opensr':if(V&&V.kind==='s'&&V.sid===b.dataset.v)break;{const i=VS.findIndex(x=>x.kind==='s'&&x.sid===b.dataset.v);if(i>=0){history.go(-(VS.length-i));break}}openSeries(b.dataset.v);break;
    case 'sgo':swapLog(b.dataset.v);break;
    case 'srfav':{if(!V||V.kind!=='s')break;const on=togFav(V.sid);b.innerHTML=FAVI(on,21);b.setAttribute('aria-pressed',on);toast(on?'즐겨찾기에 넣었어요':'즐겨찾기에서 뺐어요');break}
    case 'toc':V.toc=V.toc?null:'toc';{const y=$('#lg').scrollTop;paintLog(m);$('#lg').scrollTop=y}break;
    case 'toct':V.toc=b.dataset.v;{const y=$('#lg').scrollTop;paintLog(m);$('#lg').scrollTop=y}break;
    case 'tocx':V.toc=null;{const y=$('#lg').scrollTop;paintLog(m);$('#lg').scrollTop=y}break;
    case 'tocgo':V.toc=null;if(b.dataset.v&&b.dataset.v!==V.id){if(!V.sid){const x=SR.find(y=>y.logs.includes(b.dataset.v));if(x)V.sid=x.id}swapLog(b.dataset.v)}else{const y=$('#lg').scrollTop;paintLog(m);$('#lg').scrollTop=y}break;
    case 'tocqs':V.tocs=b.dataset.v;{const sc=$('#lg .ltoc .tls'),y=sc?sc.scrollTop:0,g=$('#lg').scrollTop;paintLog(m);$('#lg').scrollTop=g}break;
    case 'tocq':if(b.dataset.l){const k=+b.dataset.v,id=b.dataset.l;if(k<0){toast('본문에서 이 밑줄을 찾지 못했어요');break}const keep=V.tocs;V.toc=null;swapLog(id);if(V)V.tocs=keep;let n=0;const go=()=>{if(V&&V.id===id&&V.B&&$(`#lg .ln[data-k="${k}"]`)){scrollK(k);return}if(++n<40)setTimeout(go,80)};setTimeout(go,80);break}
    {const k=+b.dataset.v;V.toc=null;const y=$('#lg').scrollTop;paintLog(m);$('#lg').scrollTop=y;if(k<0){toast('본문에서 이 밑줄을 찾지 못했어요');break}scrollK(k);break}
    case 'ledit':V.toc=null;V.edit=true;V.ev='raw';V.sel=-1;V.text0=V.text;drawLog();break;
    case 'lshare':lShare(m);break;
    case 'shut':U.shut=U.shut||{};if(U.shut[b.dataset.v])delete U.shut[b.dataset.v];else U.shut[b.dataset.v]=1;saveU();render();break;
    case 'nos':U.lv='list';U.nos=1;saveU();render();break;
    case 'srread':{const x=bySr(V.sid),ls=srLogs(x);if(!ls.length)break;openLog(b.dataset.v==='last'&&ls.includes(x.last)?x.last:ls[0],null,false,x.id);break}
    case 'srcol':{const x=bySr(V.sid);x.color=b.dataset.v;touchSr(x);drawSeries(true);break}
    case 'srkind':{const x=bySr(V.sid);x.kind=x.kind===b.dataset.v?'':b.dataset.v;touchSr(x);drawSeries(true);if(x.kind==='custom')setTimeout(()=>{const i=$('#lg .srkt');i&&i.focus()},50);break}
    case 'srrm':{const x=bySr(V.sid);x.logs=x.logs.filter(y=>y!==b.dataset.v);touchSr(x);drawSeries(true);break}
    case 'sradd':srAddSheet();break;
    case 'look':lookSheet();break;
    case 'srpick':if(m)srPickSheet(m);break;
    case 'r19':if(m){m.r19=!m.r19;touch(m);const el=$('#lg19');if(el)el.innerHTML=r19Line(m)}break;
    case 'srnew':{const x=V&&V.sid&&bySr(V.sid);if(!x)break;const nm=normM({date:today(),refs:x.refs.slice()});L.unshift(nm);saveL();x.logs.push(nm.id);touchSr(x);openLog(nm.id,null,true,x.id);V.text='';V.text0='';break}
    case 'srpair':{const x=V&&V.sid&&bySr(V.sid);if(x)srPairSheet(x);break}
    case 'ev':setEv(b.dataset.v);break;
    case 'ren':renameSheet(b.dataset.v);break;
    case 'who':if(V.edit)whoSheet(b.dataset.v);break;
    case 'lspk':if(V.edit)lineSheet(+b.dataset.v);break;
    case 'qpage':pageSheet(m);break;
    case 'tab':V.tab=b.dataset.v;V.sel=-1;paintLog(m);$('#lg').scrollTop=0;break;
    case 'lq':{const k=+b.dataset.v;if(k<0){toast('본문에서 이 밑줄을 찾지 못했어요');break}V.tab='body';V.sel=-1;paintLog(m);scrollK(k);break}
    case 'ulqy':case 'ulqc':{const tg=qTarget(m),k=a==='ulqy'?'y':'c',v=b.dataset.v;
      if(tg.length){tg.forEach(q=>{q[k]=v;if(!q.c)delete q.c});touch(m);const keep={ns:V.ns,ss:V.ss,sel:V.sel,sa:V.sa},y=$('#lg').scrollTop;paintLog(m);$('#lg').scrollTop=y;Object.assign(V,keep);markSel();toast('밑줄 색을 바꿨어요');break}
      U.ulq=Object.assign(ulq(),{[k]:v});saveU();markSel();break}
    case 'qtog':if(V.ns){const n=V.ns,h=nsHit(m);if(h){m.quotes=m.quotes.filter(q=>q!==h);toast('밑줄을 지웠어요')}else{m.quotes.push(normQ(Object.assign({k:n.ks[0],n:n.ks.length,s:n.s,e:n.e,h:plain(V.B[n.ks[0]]),t:n.t},ulq())));toast('밑줄을 그었어요')}touch(m);V.ns=null;V.sel=-1;V.ss=null;getSelection().removeAllRanges();const y=$('#lg').scrollTop;paintLog(m);$('#lg').scrollTop=y;break}{const ks=selKeys(),inQ=q=>q.k>=0&&ks.some(k=>k>=q.k&&k<q.k+(q.n||1));
      const qs=new Set(m.quotes.flatMap(q=>q.k<0||q.s!=null?[]:Array.from({length:q.n||1},(_,i)=>q.k+i)));
      if(ks.every(k=>qs.has(k))){m.quotes=m.quotes.filter(q=>!inQ(q));toast('밑줄을 지웠어요')}
      else{m.quotes=m.quotes.filter(q=>!inQ(q));selRuns().forEach(r=>m.quotes.push(normQ(Object.assign({k:r[0],n:r.length,h:plain(V.B[r[0]]),t:r.map(i=>plain(V.B[i])).join('\n')},ulq()))));toast('밑줄을 그었어요')}
      touch(m);V.sel=-1;const y=$('#lg').scrollTop;paintLog(m);$('#lg').scrollTop=y;break}
    case 'qcopy':if(V.ns){copy(V.ns.t);break}copy(selKeys().map(i=>plain(V.B[i])).join('\n'));break;
    case 'qrange':V.sr=!V.sr;markSel();if(V.sr)toast('끝 줄을 누르세요');break;
    case 'qclose':if(V.ns){V.ns=null;getSelection().removeAllRanges()}V.sel=-1;markSel();break;
    case 'pick':pickSheet();break;
    case 'unref':{const o=curObj();o.refs=o.refs.filter(x=>x!==b.dataset.v);touchCur(o);drawRefs();break}
    case 'sug':if(!m.refs.includes(b.dataset.v))m.refs.push(b.dataset.v);cleanRefs(m);touch(m);drawRefs();break;
    case 'sugsr':{const x=bySr(b.dataset.v);if(!x)break;if(!x.logs.includes(m.id))x.logs.push(m.id);srInherit(m,x);touchSr(x);touch(m);drawRefs();const el=$('#lgsr');if(el)el.innerHTML=srEdLine(m);toast(`‘${x.title||'시리즈'}’ ${srLogs(x).indexOf(m.id)+1}화로 넣었어요`);break}
    case 'paste':(async()=>{const ta=$('#lraw');if(!ta||ta.disabled)return;let t='';try{t=await navigator.clipboard.readText()}catch(err){}
      if(!t){ta.focus();toast('길게 눌러 직접 붙여 넣어 주세요');return}
      ta.value=ta.value.trim()?ta.value.replace(/\s+$/,'')+'\n\n'+t:t;ta.dispatchEvent(new Event('input',{bubbles:true}));flushBody();if(V.ev==='view')drawPrev();toast('붙여 넣었어요')})();break;
    case 'picadd':picAdd();break;
    case 'clearraw':{const ta=$('#lraw');if(!ta||!ta.value)break;ask('본문을 비울까요?','비우기',()=>{ta.value='';ta.dispatchEvent(new Event('input',{bubbles:true}));flushBody()},'제목·메모·연결은 그대로 남아요.');break}
  }}

function newLog(t){ensureUI();const m=normM({date:today(),refs:U.ref?[U.ref]:[]});L.unshift(m);saveL();openLog(m.id,null,true);V.text='';V.text0='';if(typeof t==='string'&&t){let n=0;const fill=()=>{const ta=$('#lraw');if(ta&&!ta.disabled){ta.value=t;ta.dispatchEvent(new Event('input',{bubbles:true}));return}if(++n<40)setTimeout(fill,50)};fill()}}
function refresh(){if(!ready)return;if(V&&!V.edit)drawV(true);else if(!V&&st.kind==='log')render();if(pg&&!pg.edit)drawPage(true);renderDrawer()}

function listFor(id){const rel=related(id),dd=t=>{const d=new Date(t);return String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0')};
  return {logs:L.filter(m=>linked(m,id)).sort((a,b)=>b.created-a.created).map(m=>({id:m.id,title:m.title,d:m.created?dd(m.created):''})),
    series:SR.filter(x=>x.refs.some(r=>rel.has(r))).map(x=>({id:x.id,title:x.title,n:x.logs.length}))}}
function rowMenu(id){const m=byLog(id);if(!m)return;
  sheet(`<h2>${esc(m.title||'제목 없는 로그')}</h2><div class="sh-l"><button data-c="star">${m.star?'북마크 빼기':'북마크'}</button><button data-c="pair">페어 연결<small>${esc(srPairLab(m)||'없음')}</small></button><button data-c="series">시리즈에 넣기</button><button data-c="r19">${m.r19?'R18 해제':'R18 표시'}</button><button data-c="del" class="warn">로그 지우기</button></div>`,e=>{const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(!c)return;if(c==='star'){m.star=!m.star;m.starAt=Date.now();touch(m);closeSheet();render();toast(m.star?'북마크했어요':'북마크를 뺐어요');return}
    if(c==='r19'){m.r19=!m.r19;touch(m);closeSheet();render();return}if(c==='pair'){srPairSheet(m,1);return}if(c==='series'){srPickSheet(m);return}
    if(c==='del'){closeSheet();ask(`‘${esc(m.title||'제목 없는 로그')}’를 지울까요?`,'지우기',()=>{delLog(id);render();toast('지웠어요')},'본문과 밑줄도 함께 지워지고, 되돌릴 수 없어요.')}})}
function srFoldSheet(x){
  const auto=window.refsFolds?refsFolds(x.refs):[];
  sheet(`<h2>‘${esc(x.title||'제목 없는 시리즈')}’ 폴더</h2>${store.folders.map(f=>`<label class="ck"><input type="checkbox" data-f="${esc(f.id)}" ${x.folders.includes(f.id)?'checked':''}>${esc(f.name)}${auto.includes(f.id)?'<small style="color:var(--mute);margin-left:6px">연결된 인물로 이미 들어 있음</small>':''}</label>`).join('')||'<p class="hint">아직 폴더가 없어요.</p>'}<p class="hint">연결된 페어·캐릭터의 폴더에는 저절로 들어가요. 여기서 고른 폴더는 거기에 더해져요.</p><div class="btns"><button class="btn pri" data-c="ok">완료</button></div>`,e=>{if((e.target.closest('[data-c]')||{}).dataset?.c==='ok'){closeSheet();render()}});
  $('#sheet').onchange=e=>{const c=e.target.closest('[data-f]');if(!c)return;const id=c.dataset.f;x.folders=c.checked?[...new Set([...x.folders,id])]:x.folders.filter(y=>y!==id);touchSr(x)}}
function srPairLab(x){const pr=x.refs.map(byId).find(i=>i&&i.kind==='pair');if(!pr)return '';return pr.name||pr.members.map(mm=>{const c=mm.ref&&byId(mm.ref);return c?c.name:mm.name}).filter(Boolean).join(' × ')}
function srPairSheet(x,isLog,done){const xs=Array.isArray(x)?x:[x];x=xs[0];const prs=store.items.filter(i=>i.kind==='pair').sort((a,b)=>(b.updated||0)-(a.updated||0)),cur=xs.length>1?'':(x.refs.map(byId).find(i=>i&&i.kind==='pair')||{}).id||'';
  const lab=p=>p.name||p.members.map(mm=>{const c=mm.ref&&byId(mm.ref);return c?c.name:mm.name}).filter(Boolean).join(' × ')||'이름 없는 페어';
  const row=p=>`<button class="spr${p.id===cur?' on':''}" data-pr="${esc(p.id)}"><span class="lavs">${people([p]).slice(0,2).map(i=>av(i,22)).join('')}</span><span class="sprn"><b>${esc(lab(p))}</b>${p.name?`<small>${esc(p.members.map(mm=>{const c=mm.ref&&byId(mm.ref);return c?c.name:mm.name}).filter(Boolean).join(' × '))}</small>`:''}</span>${p.id===cur?'<i>✓</i>':''}</button>`;
  sheet(`<h2>페어 연결</h2>${prs.length>8?'<input class="in" id="sprq" placeholder="이름으로 찾기" autocomplete="off" style="margin-bottom:6px">':''}<div class="sprl" id="sprl">${prs.map(row).join('')||'<p class="hint">아직 페어가 없어요.</p>'}</div><div class="btns">${cur?'<button class="btn" data-c="none">연결 빼기</button>':''}<button class="btn" data-c="no">닫기</button></div>`,e=>{
    const b=e.target.closest('[data-pr]'),c=(e.target.closest('[data-c]')||{}).dataset?.c;if(c==='no'){closeSheet();return}
    if(!b&&c!=='none')return;const id=b?b.dataset.pr:'',p=id&&byId(id);
    xs.forEach(x=>{x.refs=x.refs.filter(r=>{const it=byId(r);return !it||it.kind!=='pair'});if(p){const mem=new Set(p.members.map(mm=>mm.ref).filter(Boolean));x.refs=[p.id,...x.refs.filter(r=>!mem.has(r))]}
    if(isLog)touch(x);else touchSr(x)});closeSheet();if(done){done();toast(p?`${xs.length}편을 ‘${lab(p)}’에 연결했어요`:'연결을 뺐어요');return}if(!isLog&&V&&V.kind==='s'&&V.sid===x.id&&!V.edit)drawSeries(true);else render();toast(p?`‘${lab(p)}’에 연결했어요`:'연결을 뺐어요')});
  const q=$('#sprq');if(q)q.oninput=()=>{const k=q.value.trim().toLowerCase();$('#sprl').innerHTML=prs.filter(p=>!k||(lab(p)+' '+allText(p)).toLowerCase().includes(k)).map(row).join('')}}
function srMenu(sid){const x=bySr(sid);if(!x)return;
  sheet(`<h2>${esc(x.title||'제목 없는 시리즈')}</h2><div class="sh-l"><button data-c="fav">${isFav(sid)?'즐겨찾기 빼기':'즐겨찾기'}</button><button data-c="pair">페어 연결<small>${esc((x.refs.map(byId).find(i=>i&&i.kind==='pair')||{}).name||srPairLab(x)||'없음')}</small></button><button data-c="fold">폴더 지정<small>${esc(x.folders.map(id=>(store.folders.find(f=>f.id===id)||{}).name).filter(Boolean).join(', ')||'없음')}</small></button><button data-c="edit">편집</button><button data-c="del" class="warn">시리즈 지우기</button></div>`,e=>{const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(!c)return;closeSheet();
    if(c==='fav'){const on=togFav(sid);closeSheet();render();toast(on?'즐겨찾기했어요':'즐겨찾기를 뺐어요');return}if(c==='open')openSeries(sid);if(c==='edit')openSeries(sid,true);if(c==='pair'){srPairSheet(x);return}if(c==='fold'){srFoldSheet(x);return}
    if(c==='del')ask(`‘${esc(x.title||'제목 없는 시리즈')}’ 시리즈를 지울까요?`,'지우기',()=>{delSr(sid);render();toast('지웠어요')},'안에 든 로그는 지워지지 않고 그대로 남아요.')})}
function miniEx(pre){ensureUI();if(typeof pre==='string'&&pre.trim()){U.mini={t:pre,f:''};saveU()}const D=U.mini||{t:'',f:''};
  sheet(`<h2>발췌기</h2><p class="hint" style="margin-top:-4px">로그에 저장하지 않고, 붙여 넣은 글로 바로 발췌 이미지를 만들어요. 로그처럼 <b>*나레이션*</b>, <b>이름 | 대사</b>, &lt;br&gt;, &lt;sub&gt;번역&lt;/sub&gt;을 알아서 나눠 그려요.</p>
    <textarea class="ta" id="mxT" style="min-height:220px;font-size:14px;line-height:1.7" placeholder="1992년 12월 28일 오후 두 시, 런던 캠든 타운.&#10;조 | &quot;애인이세요?&quot;&#10;에드리언은 대답 대신 웃었다.">${esc(D.t)}</textarea>
    <div class="btns"><button class="btn" data-c="clr">비우기</button><button class="btn pri" data-c="go">이미지 만들기</button></div>`,e=>{
    const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(!c)return;const t=$('#mxT').value,f='';U.mini={t,f};saveU();
    if(c==='clr'){$('#mxT').value='';U.mini={t:'',f};saveU();$('#mxT').focus();return}
    if(c==='go'){const B=parse(t);if(!B.length){toast('글을 넣어 주세요');return}
      const names=new Set(B.filter(b=>b.t==='d').map(b=>b.who));const refs=store.items.filter(i=>i.kind==='char'&&names.has(i.name)).map(i=>i.id);
      const m=normM({id:'_mini',refs}),oV=V,oLK=LK;LK=U.look;V={id:'_mini',B,tab:'body',edit:false,sample:false,raw:false,sid:''};let lines='';
      try{lines=bodyHtml(m)}finally{V=oV;LK=oLK}
      exMake({lines,foot:f,who:exWho(m,B)},miniEx)}});
  setTimeout(()=>{const ta=$('#mxT');if(ta&&!ta.value)ta.focus()},80)}
function homeData(){const lg=[...L].sort((a,b)=>(b.updated||b.created)-(a.updated||a.created)).slice(0,4).map(m=>{const x=SR.find(s=>s.logs.includes(m.id));return {id:m.id,title:m.title||'제목 없는 로그',sub:x?`${x.title||'시리즈'} · ${srLogs(x).indexOf(m.id)+1}화`:(m.date||'')}});
  const qs=L.flatMap(m=>m.quotes.filter(q=>q.t).map(q=>({id:m.id,k:q.k,t:q.t,title:m.title})));const q=qs.length?qs[Math.floor(Math.random()*qs.length)]:null;return {logs:lg,quote:q}}
function bulkSr(ids,done){const ms=ids.map(byLog).filter(Boolean).sort((a,b)=>a.created-b.created);if(!ms.length)return;
  sheet(`<h2>${ms.length}편을 시리즈에 넣기</h2><div class="sh-l">${SR.map(x=>`<button data-s="${esc(x.id)}"><i class="srsw" style="background:${srCol(x)}"></i>${esc(x.title||'제목 없는 시리즈')}<small>${srLogs(x).length}화</small></button>`).join('')||'<p class="hint">아직 시리즈가 없어요.</p>'}</div><p class="hint">고른 순서와 상관없이 등록한 순서대로 맨 뒤에 붙어요.</p><div class="btns"><button class="btn" data-c="no">취소</button><button class="btn pri" data-c="new">새 시리즈로 묶기</button></div>`,e=>{
    const b=e.target.closest('[data-s]'),c=(e.target.closest('[data-c]')||{}).dataset?.c;if(c==='no'){closeSheet();return}
    if(c==='new'){const refs=[...new Set(ms.flatMap(m=>m.refs))],x=normSr({refs:refs.filter(r=>{const it=byId(r);return it&&it.kind==='pair'}).slice(0,1).concat(refs.filter(r=>{const it=byId(r);return it&&it.kind!=='pair'})).slice(0,6),folders:st.folder?[st.folder]:[]});x.logs=ms.map(m=>m.id);SR.unshift(x);saveSR();touchSr(x);closeSheet();done&&done();openSeries(x.id,true);return}
    if(!b)return;const x=bySr(b.dataset.s);ms.forEach(m=>{if(!x.logs.includes(m.id))x.logs.push(m.id);srInherit(m,x)});touchSr(x);closeSheet();done&&done();render();toast(`‘${x.title||'시리즈'}’에 넣었어요`)})}
window.LOGS={quotesFor:id=>L.filter(m=>linked(m,id)).flatMap(m=>m.quotes.filter(q=>q.k>=0).sort((a,b)=>a.k-b.k).map(q=>{let txt=q.t,who='';if((q.n||1)===1&&q.s==null){const x=/^([^:\n]{1,30}): ([\s\S]+)$/.exec(q.t);if(x){who=dispName(m,x[1]);txt=x[2]}}return {lg:m.id,lk:q.k,lt:m.title||'',txt,who}})),logTitle:id=>{const m=byLog(id);return m?(m.title||'제목 없는 로그'):null},spkOf:id=>{const m=byLog(id);return Object.assign({},GA.link||{},m&&m.spk||{})},isSrView:()=>U.lv==='series',srBulkPair:(ids,done)=>{const xs=ids.map(bySr).filter(Boolean);if(xs.length)srPairSheet(xs,false,()=>{done&&done();render()})},delSrs:ids=>{ids.forEach(id=>delSr(id));render()},bulkSr,bulkPair:(ids,done)=>{const ms=ids.map(byLog).filter(Boolean);if(ms.length)srPairSheet(ms,true,()=>{done&&done();render()})},delLogs:ids=>{ids.forEach(id=>delLog(id));render()},allLogs:()=>L,allSr:()=>SR,pubSr:id=>{const x=bySr(id);return x?JSON.parse(JSON.stringify(x)):null},pubLog:async id=>{const m=byLog(id);if(!m)return null;const mm=JSON.parse(JSON.stringify(m));if(mm.pics)for(const k of Object.keys(mm.pics)){const v=mm.pics[k];if(v.startsWith('data:'))continue;const d=await picGet(v);if(d)mm.pics[k]=d;else delete mm.pics[k]}return {m:mm,t:await getBody(m)}},
  lookOf,pubLook:o=>{PLOOK=o&&typeof o==='object'?o:null},pubLoad:(ls,ss)=>{L.length=0;ls.forEach(m=>L.push(Object.assign(normM(m),{parts:+m.parts||1,len:+m.len||0,pubm:m.pubm,lk:m.lk&&typeof m.lk==='object'?m.lk:null})));SR.length=0;ss.forEach(x=>SR.push(Object.assign(normSr(x),{pubm:x.pubm})))},
  srColor:x=>srCol(x),srKindOf:x=>srKind(x),textShare:id=>{const m=byLog(id);if(m)textShare(m)},srInfo:id=>{const x=bySr(id);if(!x)return null;return {id:x.id,title:x.title||'제목 없는 시리즈',sub:[srKind(x),srLogs(x).length+'화'].filter(Boolean).join(' · '),col:srCol(x),img:x.img}},homeData,newLogText:t=>newLog(t),curId:()=>V&&!V.kind?V.id:(V&&V.kind==='s'?'s:'+V.sid:''),miniEx,rowMenu,srMenu,listFor,openLg:id=>{ensureUI();openLog(id)},openSr:sid=>{ensureUI();openSeries(sid)},render,newLog:()=>st.kind==='log'&&U.lv==='series'?newSeries():newLog(),newSeries,filterSheet,filterBy,countFor,count:()=>L.length,foldCount:f=>f?L.filter(m=>inFold(m.refs,f)).length:L.length,pop,auth,open:openLog};
if(CUR)auth(CUR);
if(pg&&!pg.edit)drawPage(true);renderDrawer();
})();
