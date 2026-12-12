/* 모노로그 · 공유와 서재 (pub.js)
   - 주인: 항목별 공개 설정(나만/링크/프로필), 내 서재(주소·소개·꾸미기), 공개본을 Firestore에 올림
   - 손님: ?u=주소(&i=항목) 로 들어오면 공개본만 읽어서 보기 전용으로 보여 줌
   데이터 자리(누구나 읽기, 주인만 쓰기): monoh/{주소}, monou/{uid}, monoi/{uid}_{id}, monoimg/{해시}, monob/{uid}_{id}_{n} */
(function(){
const PART=250000,SKS=['feat','shelf','people','recent','favs','quote'],SNM={feat:'대표 페어',shelf:'책장',people:'사람들',recent:'최근 로그',favs:'즐겨찾기',quote:'한 줄 밑줄'};
const PSK='characterDrawerBlocks.v1.pubsync';
let SP={h:{},img:{}};try{if(!window.PUB)Object.assign(SP,JSON.parse(localStorage.getItem(PSK)||'{}'))}catch(e){}
const saveSP=()=>{try{if(!window.PUB)localStorage.setItem(PSK,JSON.stringify(SP))}catch(e){}};
const P=()=>{const p=store.pub&&typeof store.pub==='object'?store.pub:(store.pub={});p.items=p.items&&typeof p.items==='object'?p.items:{};p.deco=p.deco&&typeof p.deco==='object'?p.deco:{};
  if(!Array.isArray(p.deco.order))p.deco.order=SKS.slice();SKS.forEach(k=>{if(!p.deco.order.includes(k))p.deco.order.push(k)});p.deco.off=p.deco.off||{favs:1,quote:1};if(p.on===undefined)p.on=true;return p};
const io=id=>P().items[id]||(P().items[id]={});
const LG=()=>window.LOGS&&LOGS.allLogs?LOGS:null;
const kindOfId=id=>id.startsWith('s_')?'sr':byId(id)?byId(id).kind:(LG()&&LG().allLogs().some(m=>m.id===id))?'log':'';
const linkOf=id=>{const h=P().h;return h?location.origin+location.pathname+'?u='+encodeURIComponent(h)+(id?'&i='+encodeURIComponent(id):''):''};
function eff(id){const p=P(),o=(p.items[id]||{}).m||'',up=m=>m==='prof'&&!p.on?'link':m;
  if(!id.startsWith('s_')&&byId(id))return up(['link','prof'].includes(o)?o:'');
  if(id.startsWith('s_'))return up(['link','prof'].includes(o)?o:'');
  const L=LG();const m=L&&L.allLogs().find(x=>x.id===id);if(!m)return '';
  if(o==='off')return '';if(o==='link'||o==='prof')return up(o);if(m.r19)return '';
  let best='';L.allSr().filter(x=>x.logs.includes(id)).forEach(x=>{const e=eff(x.id);if(e==='prof')best='prof';else if(e==='link'&&!best)best='link'});return best}
window.pubEff=eff;
/* ---------- 올리기 ---------- */
let sT=0,busy=false,again=false;
function soon(){if(document.getElementById('pubv'))setTimeout(pvRedraw,50);if(window.PUB||window._deleting||!CUR||!P().h)return;clearTimeout(sT);sT=setTimeout(run,4000)}
async function upImgs(imgs){for(const [h,d] of Object.entries(imgs)){if(SP.img[h])continue;if(d.length>900000)continue;await fdb.collection('monoimg').doc(h).set({d,uid:CUR.uid});SP.img[h]=1}}
function itemSnap(id){const it=JSON.parse(JSON.stringify(byId(id))),hide=new Set(io(id).hide||[]);
  it.vers=it.vers.filter(v=>!hide.has(v.id));if(!it.vers.length)return null;it.vers.forEach(v=>{v.tabs=v.tabs.filter(t=>!hide.has(t.id));if(!v.tabs.length)v.tabs=[{id:'t0',name:'기본',blocks:[]}];v.folders=[]});
  it.folders=[];it.wk='';if(it.kind==='pair')it.members=it.members.map(m=>({ref:m.ref,name:memName(m)||''}));return it}
async function run(){if(window.PUB||!CUR||!fdb)return;const p=P();if(!p.h)return;if(busy){again=true;return}busy=true;
  try{if(SP.uid!==CUR.uid){SP={h:{},img:{},n:{},uid:CUR.uid};saveSP()}
    if(SP.hreg!==p.h){const r=fdb.collection('monoh').doc(p.h),d=await r.get();if(d.exists&&d.data().uid!==CUR.uid){toast(`서재 주소 @${p.h}를 다른 사람이 쓰고 있어요. 내 서재에서 주소를 바꿔 주세요`);busy=false;return}if(!d.exists)await r.set({uid:CUR.uid});SP.hreg=p.h;saveSP()}
    const need=Object.keys(p.items).some(id=>!byId(id))||true;if(need)await loadLogs().catch(()=>{});const L=LG();
    const want=new Map();Object.keys(p.items).forEach(id=>{const k=kindOfId(id);if(k&&eff(id))want.set(id,k)});
    if(L)L.allLogs().forEach(m=>{if(!want.has(m.id)&&eff(m.id))want.set(m.id,'log')});
    for(const [id,k] of want){const m=eff(id);let obj=null,body=null,t='';
      if(k==='char'||k==='pair'){obj=itemSnap(id);t=obj&&titleOf(byId(id))}
      else if(k==='sr'){const x=L.pubSr(id);if(!x)continue;x.logs=x.logs.filter(l=>eff(l));x.folders=[];obj=x;t=x.title}
      else if(k==='log'){const d=await L.pubLog(id);if(!d||d.t==null)continue;const o=io(id),mm=d.m;
        obj={id:mm.id,title:mm.title,date:mm.date,tags:mm.tags,refs:mm.refs,r19:mm.r19,right:mm.right,alias:mm.alias,spk:L.spkOf?L.spkOf(id):mm.spk,pre:mm.pre,...(mm.pics&&Object.keys(mm.pics).length?{pics:mm.pics}:{}),memo:o.memo===0?'':mm.memo,quotes:o.ul?mm.quotes:[],len:d.t.length,created:mm.created,updated:mm.updated,bupd:1};{const lk=L.lookOf&&L.lookOf(id);if(lk)obj.lk=lk}body=d.t;t=mm.title}
      if(!obj)continue;const imgs={},j=packJ(obj,imgs),hh=hsh(j+'|'+m+'|'+(body!=null?hsh(body):''));if(SP.h[id]===hh)continue;
      if(j.length>900000){toast(`‘${t||'제목 없음'}’이 너무 커서 공개하지 못했어요`);continue}
      await upImgs(imgs);let n=0;if(body!=null){n=Math.max(1,Math.ceil(body.length/PART));for(let i=0;i<n;i++)await fdb.collection('monob').doc(CUR.uid+'_'+id+'_'+i).set({uid:CUR.uid,t:body.slice(i*PART,(i+1)*PART)})}
      await fdb.collection('monoi').doc(CUR.uid+'_'+id).set({uid:CUR.uid,id,k,m,j,t:String(t||'').slice(0,200),r19:!!obj.r19,n,upd:Date.now()});SP.h[id]=hh;if(n){SP.n=SP.n||{};SP.n[id]=n}saveSP()}
    try{const own=await fdb.collection('monoi').where('uid','==',CUR.uid).get();own.forEach(d=>{const v=d.data();if(v.id&&!want.has(v.id)&&!SP.h[v.id]){SP.h[v.id]='x';SP.n=SP.n||{};SP.n[v.id]=+v.n||0}})}catch(e){console.warn(e)}
    for(const id of Object.keys(SP.h)){if(id==='~prof'||want.has(id))continue;await fdb.collection('monoi').doc(CUR.uid+'_'+id).delete().catch(()=>{});for(let i=0;i<(SP.n&&SP.n[id]||0);i++)await fdb.collection('monob').doc(CUR.uid+'_'+id+'_'+i).delete().catch(()=>{});delete SP.h[id];if(SP.n)delete SP.n[id];saveSP()}
    const prof={h:p.h,name:p.name||'',intro:p.intro||'',on:!!p.on,banner:p.banner||'',deco:p.deco,favs:FAVS().filter(id=>want.has(id)),...(L&&L.lookOf?{look:L.lookOf()}:{})},imgs={},pj=packJ(prof,imgs),ph=hsh(pj);
    if(SP.h['~prof']!==ph){await upImgs(imgs);await fdb.collection('monou').doc(CUR.uid).set({uid:CUR.uid,h:p.h,j:pj,upd:Date.now()});SP.h['~prof']=ph;saveSP()}}
  catch(e){console.warn(e);if(e&&e.code==='permission-denied')toast('공개 저장소 권한이 아직 없어요 (Firestore 규칙 확인)')}
  busy=false;if(again){again=false;soon()}}
async function setHandle(h,cb){h=String(h||'').trim().toLowerCase();if(!/^[a-z0-9_]{3,20}$/.test(h)){toast('영문 소문자·숫자·_ 3~20자로 정해 주세요');return}
  if(!CUR||!fdb){toast('로그인해야 정할 수 있어요');return}const p=P();if(h===p.h){cb&&cb();return}
  try{const r=fdb.collection('monoh').doc(h),d=await r.get();if(d.exists&&d.data().uid!==CUR.uid){toast('이미 누가 쓰는 주소예요');return}
    await r.set({uid:CUR.uid});if(p.h)await fdb.collection('monoh').doc(p.h).delete().catch(()=>{});p.h=h;SP.h={};SP.hreg=h;saveSP();save(true);toast('주소를 정했어요');cb&&cb();soon()}
  catch(e){console.warn(e);toast(e&&e.code==='permission-denied'?'공개 저장소 권한이 아직 없어요 (Firestore 규칙 확인)':'주소를 정하지 못했어요')}}
/* ---------- 주인 화면: 공유 시트 ---------- */
const sw=on=>`<span class="psw ${on?'on':''}"></span>`;
const opt=(v,cur,t,s)=>`<button class="popt ${v===cur?'on':''}" data-pm="${v}"><i></i><span>${t}${s?`<small>${s}</small>`:''}</span></button>`;
function needAcct(){if(!CUR){sheet(`<h2>공유</h2><p class="hint">링크로 공유하거나 서재에 올리려면 먼저 로그인해 주세요.</p><div class="btns"><button class="btn" data-c="no">닫기</button><button class="btn pri" data-c="in">구글로 로그인</button></div>`,e=>{const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(c==='no')closeSheet();if(c==='in'){closeSheet();login()}});return true}
  if(!P().h){sheet(`<h2>공유</h2><p class="hint">공유하려면 먼저 내 서재 주소를 정해 주세요. 링크가 <b>${esc(location.host+location.pathname)}?u=주소</b> 모양이 돼요.</p><div class="btns"><button class="btn" data-c="no">닫기</button><button class="btn pri" data-c="h">주소 정하기</button></div>`,e=>{const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(c==='no')closeSheet();if(c==='h')handleSheet()});return true}return false}
async function share(id){if(needAcct())return;let k=kindOfId(id);if(!k){await loadLogs().catch(()=>{});k=kindOfId(id)}if(!k)return;
  const o=io(id),L=LG();
  const draw=()=>{const m=o.m||'',ef=eff(id),lnk=linkOf(id);let h='';
    if(k==='char'||k==='pair'){const it=byId(id),hide=new Set(o.hide||[]);
      h=`<h2>공유 · ${esc(titleOf(it)||'이름 없음')}</h2>${opt('',m,'나만 보기','다른 사람은 못 봐요')}${opt('link',m,'링크로만','링크를 받은 사람만 볼 수 있어요')}${opt('prof',m,'서재에 공개','내 서재 목록에도 보여요')}
      ${m?it.vers.map((v,vi)=>`<div class="psub">${it.vers.length>1?`<button class="ptg" data-ph="${esc(v.id)}"><span>${esc(v.label)} 버전</span>${sw(!hide.has(v.id))}</button>`:'보여 줄 탭'}</div>${hide.has(v.id)?'':v.tabs.map(t=>`<button class="ptg sm" data-ph="${esc(t.id)}"><span>${esc(t.name)}</span>${hide.has(t.id)?'<em>나만 보기</em>':''}${sw(!hide.has(t.id))}</button>`).join('')}`).join(''):''}`}
    else if(k==='sr'){const x=L.pubSr(id);h=`<h2>공유 · ${esc(x.title||'제목 없는 시리즈')}</h2>${opt('',m,'나만 보기','')}${opt('link',m,'링크로만','')}${opt('prof',m,'서재에 공개','책장에 꽂혀 보여요')}<p class="hint">시리즈를 공개하면 안의 로그도 같이 공개돼요. R18 로그와 따로 ‘나만 보기’로 둔 로그는 빼요.</p>`}
    else{const lm=L.allLogs().find(x=>x.id===id),xs=L.allSr().filter(x=>x.logs.includes(id)),se=xs.map(x=>eff(x.id)).find(Boolean)||'';
      h=`<h2>공유 · ${esc(lm.title||'제목 없는 로그')}</h2>${xs.length?opt('',m,'시리즈 설정 따르기',lm.r19?'R18 로그라 시리즈를 따르지 않고 나만 보기예요':`‘${esc(xs[0].title||'시리즈')}’ — ${se==='prof'?'서재에 공개':se==='link'?'링크로만':'나만 보기'}`):''}${opt(xs.length?'off':'',xs.length?m:(m==='off'?'':m),'나만 보기','')}${opt('link',m,'링크로만','')}${opt('prof',m,'서재에 공개','')}
      <div class="psub">함께 보여 줄 것</div><button class="ptg" data-pf="ul"><span>밑줄</span>${sw(!!o.ul)}</button><button class="ptg" data-pf="memo"><span>메모</span>${sw(o.memo!==0)}</button>
      ${lm.r19?'<p class="pr18"><b>R18</b>R18 로그는 처음엔 늘 ‘나만 보기’예요. 공개하면 보는 사람에게 한 번 확인을 받아요.</p>':''}`}
    h+=ef?`<button class="plink" data-c="cp"><span>${esc(lnk.replace(/^https?:\/\//,''))}</span><b>복사</b></button>`:'';
    h+=`<div class="btns">${k==='log'?'<button class="btn" data-c="txt">텍스트로 보내기</button>':'<button class="btn" data-c="no">닫기</button>'}<button class="btn pri" data-c="${ef?'cp':'no'}">${ef?'링크 복사':'확인'}</button></div>`;
    sheet(h,async e=>{const b=e.target.closest('[data-pm],[data-ph],[data-pf],[data-c]');if(!b)return;
      if(b.dataset.pm!=null){o.m=b.dataset.pm;if(!o.m)delete o.m;if(o.m&&!P().on&&o.m==='prof')toast('서재가 꺼져 있어서 지금은 링크로만 보여요');}
      else if(b.dataset.ph){const hs=new Set(o.hide||[]);hs.has(b.dataset.ph)?hs.delete(b.dataset.ph):hs.add(b.dataset.ph);o.hide=[...hs]}
      else if(b.dataset.pf){const f=b.dataset.pf;if(f==='ul')o.ul=o.ul?0:1;else o.memo=o.memo===0?1:0}
      else{const c=b.dataset.c;if(c==='no'){closeSheet();return}if(c==='cp'){copy(linkOf(id));return}if(c==='txt'){closeSheet();L&&L.textShare&&L.textShare(id);return}}
      save(true);soon();draw()})};draw()}
/* ---------- 한꺼번에 ---------- */
function setMode(id,v){const o=io(id),lg=kindOfId(id)==='log';if(v==='off'&&!lg)v='';if(v)o.m=v;else delete o.m}
async function bulk(ids,done){if(needAcct())return;await loadLogs().catch(()=>{});const lg=ids.every(id=>kindOfId(id)==='log');let v='prof';
  const draw=()=>sheet(`<h2>${ids.length}개 공개 설정</h2>${lg?opt('',v,'시리즈 설정 따르기','시리즈를 공개하면 같이 보여요'):''}${opt(lg?'off':'',v,'나만 보기','다른 사람은 못 봐요')}${opt('link',v,'링크로만','링크를 받은 사람만 볼 수 있어요')}${opt('prof',v,'서재에 공개','내 서재 목록에도 보여요')}
    <p class="hint">${lg?'R18 로그도 여기서 고른 대로 바뀌어요.':'탭별로 숨기는 건 각 페이지 ⋯ → 링크로 공유에서 할 수 있어요.'}</p><div class="btns"><button class="btn" data-c="no">취소</button><button class="btn pri" data-c="ok">${ids.length}개 바꾸기</button></div>`,e=>{
    const b=e.target.closest('[data-pm],[data-c]');if(!b)return;if(b.dataset.pm!=null){v=b.dataset.pm;draw();return}
    if(b.dataset.c==='no'){closeSheet();return}ids.forEach(id=>setMode(id,v));save(true);soon();closeSheet();done&&done();toast(`${ids.length}개를 바꿨어요`)});draw()}
let PK={t:'char',sel:new Set()};
async function pick(){if(needAcct())return;await loadLogs().catch(()=>{});const L=LG();
  const lists={char:store.items.filter(i=>i.kind==='char'&&!isNpc(i)).sort((a,b)=>(titleOf(a)||'~').localeCompare(titleOf(b)||'~','ko')),pair:store.items.filter(i=>i.kind==='pair').sort((a,b)=>b.updated-a.updated),sr:L?L.allSr().slice().sort((a,b)=>b.updated-a.updated):[],log:L?L.allLogs().slice().sort((a,b)=>b.created-a.created):[]};
  const nm=(k,x)=>k==='sr'?(x.title||'제목 없는 시리즈'):k==='log'?(x.title||'제목 없는 로그'):(titleOf(x)||'이름 없음');
  const th=(k,x)=>{if(k==='sr')return `<i style="${x.img?`background:url('${x.img}') center/cover`:'background:'+L.srColor(x)}"></i>`;if(k==='log')return '';const f=face(x);return `<i style="${f?`background:url('${f}') center/cover`:paint(cardCol(x))}"></i>`};
  const sub=(k,x)=>{if(k!=='log')return '';const s=L.allSr().find(y=>y.logs.includes(x.id));return s?`<em>${esc((s.title||'시리즈')+' · '+(s.logs.indexOf(x.id)+1)+'화')}</em>`:''};
  const chip=id=>{const e=eff(id);return `<small class="pk${e==='prof'?' p':e==='link'?' l':''}">${e==='prof'?'서재':e==='link'?'링크':'나만'}</small>`};
  const draw=()=>{const t=PK.t,ls=lists[t],all=ls.length&&ls.every(x=>PK.sel.has(x.id));
    sheet(`<h2>공개할 것 고르기</h2><div class="pkt">${[['char','캐릭터'],['pair','페어'],['sr','시리즈'],['log','로그']].map(([k,l])=>`<button class="${t===k?'on':''}" data-pt2="${k}">${l}<em>${lists[k].length}</em></button>`).join('')}</div>
    <div class="pka"><span>${t==='char'?'상대는 빼고 보여요':t==='sr'?'시리즈를 공개하면 안의 로그도 함께 보여요':t==='log'?'‘나만’이어도 시리즈를 따라 공개될 수 있어요':''}</span>${ls.length?`<button data-pall="1">${all?'선택 해제':'전체 선택'}</button>`:''}</div>
    <div class="pkl">${ls.map(x=>`<label class="pbrow"><input type="checkbox" data-pid="${esc(x.id)}" ${PK.sel.has(x.id)?'checked':''}>${th(t,x)}<span><b>${x.r19?'<i class="r19">R18</i>':''}${esc(nm(t,x))}</b>${sub(t,x)}</span>${chip(x.id)}</label>`).join('')||'<p class="hint" style="text-align:center;padding:30px 0">아직 없어요.</p>'}</div>
    <div class="pkb"><button data-pset="${t==='log'?'off':''}">나만 보기</button><button data-pset="link">링크로만</button><button class="pri" data-pset="prof">서재에 공개</button></div><p class="hint" style="text-align:center;margin-top:8px">${PK.sel.size?PK.sel.size+'개 고름':'바꿀 것을 골라 주세요'}</p>`,e=>{
      const b=e.target.closest('[data-pt2],[data-pall],[data-pset]');if(!b)return;
      if(b.dataset.pt2){PK.t=b.dataset.pt2;PK.sel.clear();draw();return}
      if(b.dataset.pall){ls.forEach(x=>all?PK.sel.delete(x.id):PK.sel.add(x.id));draw();return}
      if(b.dataset.pset!=null){if(!PK.sel.size){toast('먼저 골라 주세요');return}const n=PK.sel.size;PK.sel.forEach(id=>setMode(id,b.dataset.pset));PK.sel.clear();save(true);soon();draw();toast(`${n}개를 바꿨어요`)}});
    const sh=document.getElementById('sheet');sh.onchange=e=>{const c=e.target.closest('[data-pid]');if(!c)return;c.checked?PK.sel.add(c.dataset.pid):PK.sel.delete(c.dataset.pid);const h=sh.querySelector('.pkb+.hint');if(h)h.textContent=PK.sel.size?PK.sel.size+'개 고름':'바꿀 것을 골라 주세요'}};
  PK.sel.clear();draw()}
/* ---------- 주인 화면: 내 서재 ---------- */
function handleSheet(after){const p=P();prompt2('서재 주소 (영문 소문자·숫자·_)',p.h||'',v=>setHandle(v,()=>{(after||profSheet)()}),'예: moda')}
function counts(){const p=P(),L=LG(),c={char:[0,0],pair:[0,0],sr:[0,0],log:[0,0]};
  store.items.forEach(i=>{if(i.kind==='char'&&isNpc(i))return;const k=i.kind;c[k][1]++;if(eff(i.id)==='prof')c[k][0]++});
  if(L){L.allSr().forEach(x=>{c.sr[1]++;if(eff(x.id)==='prof')c.sr[0]++});L.allLogs().forEach(m=>{c.log[1]++;if(eff(m.id)==='prof')c.log[0]++})}return c}
async function profSheet(){if(!CUR){needAcct();return}await loadLogs().catch(()=>{});const p=P();if(!p.h){sheet(`<h2>내 서재</h2><p class="hint">서재 주소를 정하면 캐릭터·페어·로그를 링크로 공유하거나 서재에 모아 보여 줄 수 있어요.</p><div class="sh-l"><button data-c="h">서재 주소 정하기</button><button data-c="acct">계정 · 동기화<small>${esc(CUR.email||'')}</small></button></div>`,e=>{const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(c==='h')handleSheet();if(c==='acct')acctSheet()});return}const c=counts();
  sheet(`<h2>내 서재</h2><div class="pme"><span class="pav">${esc((p.name||p.h||'?').slice(0,1))}</span><span><b>${esc(p.name||'이름 없음')}</b><small>@${esc(p.h)}</small></span><button class="btn" data-c="nm">바꾸기</button></div>
  <button class="pin2" data-c="intro">${p.intro?esc(p.intro):'<span>소개 한 줄 쓰기</span>'}</button>
  <button class="ptg" data-c="on"><span>서재 공개</span>${sw(p.on)}</button>${p.on?'':'<p class="hint">꺼 두면 서재 첫 화면은 닫히고, 링크로 공유한 것만 열려요.</p>'}
  <div class="psub">서재에 공개 중</div><div class="pcnt">${[['캐릭터','char'],['페어','pair'],['시리즈','sr'],['로그','log']].map(([l,k])=>`<span><b>${c[k][0]}</b><small>${l} / ${c[k][1]}</small></span>`).join('')}</div>
  <p class="hint">각 페이지의 ⋯ → 공유, 로그는 아래 공유 버튼에서 고를 수 있어요. 시리즈를 공개하면 안의 로그도 함께 보여요.</p>
  <div class="sh-l"><button data-c="pick">공개할 것 고르기<small>한꺼번에 바꾸기</small></button><button data-c="deco">서재 꾸미기<small>배너 · 보여 줄 칸 · 순서</small></button><button data-c="addr">주소 바꾸기<small>@${esc(p.h)}</small></button><button data-c="acct">계정 · 동기화<small>${esc(CUR.email||'')}</small></button></div>
  <button class="plink" data-c="cp"><span>${esc(linkOf('').replace(/^https?:\/\//,''))}</span><b>복사</b></button>
  <div class="btns"><button class="btn" data-c="no">닫기</button><button class="btn pri" data-c="see">내 서재 보기</button></div>`,e=>{const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(!c)return;
    if(c==='no')closeSheet();if(c==='cp')copy(linkOf(''));if(c==='see'){closeSheet();soon();if(document.getElementById('pubv'))pvRedraw();else preview()}
    if(c==='nm')prompt2('서재 이름',p.name||'',v=>{p.name=v.trim().slice(0,40);save(true);soon();profSheet()},'예: 모도의 서재');
    if(c==='intro')prompt2('소개 한 줄',p.intro||'',v=>{p.intro=v.trim().slice(0,120);save(true);soon();profSheet()},'예: 드림 페어 정리하는 곳');
    if(c==='on'){p.on=!p.on;save(true);soon();profSheet()}if(c==='acct')acctSheet();if(c==='pick')pick();if(c==='addr')handleSheet();if(c==='deco')decoSheet()})}
let bnIn=null;
function decoSheet(){const p=P(),d=p.deco,L=LG(),prs=store.items.filter(i=>i.kind==='pair'&&eff(i.id)),fp=byId(d.feat);
  const fl=featList(d,prs.filter(i=>eff(i.id)==='prof')),arN={'16/9':'가로','1/1':'정사각','4/5':'세로'}[d.featAr||'1/1'];const sub={feat:!prs.length?'공개한 페어 없음':((Array.isArray(d.feats)&&d.feats.length?fl.length+'개':'자동')+' · '+arN),shelf:L?L.allSr().filter(x=>eff(x.id)==='prof').length+'권':'',people:store.items.filter(i=>i.kind==='char'&&!isNpc(i)&&eff(i.id)==='prof').length+'명',recent:'4편',favs:'★ 표시한 것',quote:'밑줄 공개한 로그에서'};
  sheet(`<h2>서재 꾸미기</h2><div class="psub">배너</div><button class="pbn" data-c="bn" style="${p.banner?`background-image:url('${p.banner}')`:''}"><span>${p.banner?'사진 바꾸기':'+ 배너 사진'}</span></button>${p.banner?'<button class="lnk" data-c="bnx" style="font-size:12px;margin-top:4px">배너 빼기</button>':''}
  <div class="psub">보여 줄 칸 · ⋮⋮ 끌어서 순서 바꾸기</div><div id="pdk">${d.order.map(k=>`<div class="pdk" data-k="${k}"><i class="hd" aria-label="끌어서 옮기기">⋮⋮</i><span>${SNM[k]}</span>${k==='feat'?`<button class="lnk" data-c="feat">${esc(sub[k])} ›</button>`:`<small>${esc(sub[k])}</small>`}<button class="pswb" data-c="t" data-k="${k}">${sw(!d.off[k])}</button></div>`).join('')}</div>
  <div class="btns"><button class="btn" data-c="see">미리 보기</button><button class="btn pri" data-c="ok">완료</button></div>`,e=>{const b=e.target.closest('[data-c]');if(!b)return;const c=b.dataset.c;
    if(c==='ok'){closeSheet();soon();if(document.getElementById('pubv'))pvRedraw();return}if(c==='see'){closeSheet();soon();if(document.getElementById('pubv'))pvRedraw();else preview();return}
    if(c==='t'){const k=b.dataset.k;if(d.off[k])delete d.off[k];else d.off[k]=1;save(true);decoSheet()}
    if(c==='bnx'){p.banner='';save(true);decoSheet()}
    if(c==='bn'){if(!bnIn){bnIn=document.createElement('input');bnIn.type='file';bnIn.accept='image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif';bnIn.hidden=true;document.body.appendChild(bnIn)}bnIn.onchange=async()=>{const f=bnIn.files[0];bnIn.value='';if(!f)return;const r=await shrink(f,2000);p.banner=r.img;save(true);decoSheet()};bnIn.click()}
    if(c==='feat')featSheet();});
  dragInit()}
const FAR={'16/9':16/9,'1/1':1,'4/5':4/5};
function featList(d,pr){const ids=Array.isArray(d.feats)&&d.feats.length?d.feats:(d.feat?[d.feat]:[]);const L=ids.map(id=>pr.find(i=>i.id===id)).filter(Boolean);return L.length?L:pr.slice().sort((a,c)=>c.updated-a.updated).slice(0,1)}
function fpOf(d,id){const m=d.fpos&&d.fpos[id];if(m)return m;return d.featPos&&d.featPos.id===id&&(d.featAr||'16/9')==='16/9'?d.featPos:null}
function featPair(){const d=P().deco,prs=store.items.filter(i=>i.kind==='pair'&&eff(i.id)==='prof');return prs.find(i=>i.id===d.feat)||prs.slice().sort((a,b)=>b.updated-a.updated)[0]||null}
function featSheet(){const d=P().deco,prs=store.items.filter(i=>i.kind==='pair'&&eff(i.id)==='prof').sort((a,b)=>b.updated-a.updated);
  let sel=Array.isArray(d.feats)?d.feats.filter(id=>prs.some(p=>p.id===id)):(d.feat&&prs.some(p=>p.id===d.feat)?[d.feat]:[]);const ar=d.featAr||'1/1';
  const draw=()=>sheet(`<h2>대표 페어</h2><p class="hint" style="margin-top:-4px">여러 개 고르면 서재 맨 위에서 옆으로 넘겨 봐요. 고른 순서대로 나와요.</p>
    <div class="lkrow" style="display:flex;align-items:center;justify-content:space-between;margin:6px 0 8px"><span style="font-size:14px">모양</span><div class="seg">${[['16/9','가로'],['1/1','정사각'],['4/5','세로']].map(([v,t])=>`<button class="${(d.featAr||'1/1')===v?'on':''}" data-far="${v}">${t}</button>`).join('')}</div></div>
    <div class="pkl">${prs.map(p=>{const k=sel.indexOf(p.id),f=face(p);return `<div class="pbrow"><input type="checkbox" data-fid="${esc(p.id)}" ${k>=0?'checked':''}>${f?`<i style="background:url('${f}') center/cover"></i>`:`<i style="${paint(cardCol(p))}"></i>`}<span><b>${esc(titleOf(p)||'이름 없음')}</b></span>${k>=0?`${f?`<button class="lnk fpb" data-fps="${esc(p.id)}">모바일 위치</button><button class="lnk fpb" data-fpd="${esc(p.id)}">PC 위치</button>`:''}${k>0?`<button class="lnk fpb" data-fup="${esc(p.id)}" aria-label="앞으로">↑</button>`:''}<small class="pk p">${k+1}</small>`:''}</div>`}).join('')||'<p class="hint" style="text-align:center;padding:24px 0">서재에 공개한 페어가 없어요.</p>'}</div>
    <p class="hint">하나도 고르지 않으면 최근에 고친 페어 하나가 자동으로 나와요.</p><div class="btns"><button class="btn" data-c="auto">모두 풀기</button><button class="btn pri" data-c="ok">완료</button></div>`,e=>{
      let b=e.target.closest('[data-far],[data-fid],[data-fps],[data-fpd],[data-fup],[data-c]');const rw=e.target.closest('.pbrow');if(!b&&rw){b=rw.querySelector('[data-fid]')}if(!b)return;
      if(b.dataset.far){d.featAr=b.dataset.far;save(true);soon();decoRef();return}
      if(b.dataset.fid){const id=b.dataset.fid;sel=sel.includes(id)?sel.filter(x=>x!==id):[...sel,id];d.feats=sel.slice();d.feat='';save(true);soon();decoRef();return}
      if(b.dataset.fup){const id=b.dataset.fup,k=sel.indexOf(id);if(k>0){sel.splice(k,1);sel.splice(k-1,0,id);d.feats=sel.slice();save(true);soon();decoRef()}return}
      if(b.dataset.fps){const p=byId(b.dataset.fps),f=p&&face(p);if(!f)return;const A=FAR[d.featAr||'1/1'];posEdit(f,{title:'모바일 위치 · '+(titleOf(p)||''),fa:A,init:fpOf(d,p.id)},(st2,im,a)=>{d.fpos=d.fpos||{};d.fpos[p.id]={x:st2.x,y:st2.y,z:st2.z,a};save(true);soon();featSheet()});return}
      if(b.dataset.fpd){const p=byId(b.dataset.fpd),f=p&&face(p);if(!f)return;posEdit(f,{title:'PC 위치 · '+(titleOf(p)||''),fa:3,init:(d.fposd||{})[p.id]||fpOf(d,p.id)},(st2,im,a)=>{d.fposd=d.fposd||{};d.fposd[p.id]={x:st2.x,y:st2.y,z:st2.z,a};save(true);soon();featSheet()});return}
      const c=b.dataset.c;if(c==='auto'){d.feats=[];d.feat='';sel=[];save(true);soon();decoRef();return}if(c==='ok')decoSheet()});
  const decoRef=()=>{const y=document.getElementById('sheet').scrollTop;draw();document.getElementById('sheet').scrollTop=y};draw()}
function dragInit(){const box=document.getElementById('pdk');if(!box)return;let T=null;
  box.addEventListener('pointerdown',e=>{const h=e.target.closest('.hd');if(!h)return;e.preventDefault();const row=h.closest('.pdk');T={row,id:e.pointerId,y:e.clientY};row.classList.add('drag');h.setPointerCapture(e.pointerId)});
  box.addEventListener('pointermove',e=>{if(!T||e.pointerId!==T.id)return;const rows=[...box.children],i=rows.indexOf(T.row);const pv=rows[i-1],nx=rows[i+1];
    if(nx&&e.clientY>nx.getBoundingClientRect().top+nx.offsetHeight/2)box.insertBefore(nx,T.row);else if(pv&&e.clientY<pv.getBoundingClientRect().top+pv.offsetHeight/2)box.insertBefore(T.row,pv)});
  const end=e=>{if(!T||e.pointerId!==T.id)return;T.row.classList.remove('drag');T=null;P().deco.order=[...box.children].map(r=>r.dataset.k);save(true);soon()};
  box.addEventListener('pointerup',end);box.addEventListener('pointercancel',end)}
/* ---------- 손님 화면: 서재 ---------- */
const IMC=new Map();
async function unpack(j){const need=new Set();j.replace(/"fbimg:([a-z0-9]+)"/g,(_,h)=>need.add(h));
  await Promise.all([...need].filter(h=>!IMC.has(h)).map(async h=>{try{const d=await fdb.collection('monoimg').doc(h).get();IMC.set(h,d.exists?d.data().d:'')}catch(e){IMC.set(h,'')}}));
  return JSON.parse(j,(k,v)=>typeof v==='string'&&v.startsWith('fbimg:')?(IMC.get(v.slice(6))||''):v)}
let PR=null,PT='home',R18OK=false;
const box=()=>document.getElementById('pub');
function msg(t){const b=box();b.innerHTML=`<div class="pmsg">${t}<a href="${location.pathname}">모노로그 열기</a></div>`}
async function boot(){document.body.classList.add('pub');const b=document.createElement('section');b.id='pub';b.setAttribute('aria-label','서재');document.body.appendChild(b);b.innerHTML='<div class="pmsg">서재를 불러오는 중…</div>';
  for(let i=0;i<40&&!fdb;i++)await new Promise(r=>setTimeout(r,100));
  if(!fdb){msg('서재를 불러오지 못했어요.<br>인터넷 연결을 확인해 주세요.');return}
  try{const h=PUBQ.u,hd=await fdb.collection('monoh').doc(h).get();if(!hd.exists){msg('없는 서재예요.<br>주소를 다시 확인해 주세요.');return}const uid=hd.data().uid;window.PUBUID=uid;
    const [pu,qs,one]=await Promise.all([fdb.collection('monou').doc(uid).get(),fdb.collection('monoi').where('uid','==',uid).where('m','==','prof').get(),PUBQ.i?fdb.collection('monoi').doc(uid+'_'+PUBQ.i).get():null]);
    PR=pu.exists?await unpack(pu.data().j):{h,name:'',intro:'',on:false,deco:{order:SKS,off:{}}};if(!PR.deco)PR.deco={order:SKS,off:{}};PR.deco.order=PR.deco.order||SKS;PR.deco.off=PR.deco.off||{};
    const docs=[];qs.forEach(d=>docs.push(d.data()));if(one&&one.exists&&!docs.some(d=>d.id===PUBQ.i))docs.push(one.data());
    const objs=await Promise.all(docs.map(async d=>({k:d.k,m:d.m,n:d.n,o:await unpack(d.j)})));
    store.items=objs.filter(x=>x.k==='char'||x.k==='pair').map(x=>Object.assign(normItem(x.o),{pubm:x.m}));store.folders=[];store.favs=[];
    const L=await loadLogs();L.pubLook&&L.pubLook(PR.look);L.pubLoad(objs.filter(x=>x.k==='log').map(x=>Object.assign(x.o,{parts:x.n,pubm:x.m})),objs.filter(x=>x.k==='sr').map(x=>Object.assign(x.o,{pubm:x.m})));
    document.title=(PR.name||'@'+h)+' · 모노로그';draw();
    if(PUBQ.i){const id=PUBQ.i;if(byId(id))openPage(id);else if(id.startsWith('s_')&&L.allSr().some(x=>x.id===id))L.openSr(id);else if(L.allLogs().some(m=>m.id===id))openLg(id);else if(!PR.on)msg('비공개이거나 지워진 항목이에요.')}
    else if(!PR.on)msg('지금은 닫혀 있는 서재예요.')}
  catch(e){console.warn(e);msg(e&&e.code==='permission-denied'?'서재를 볼 수 없어요 (권한)':'서재를 불러오지 못했어요.')}}
function openLg(id){const L=LOGS,m=L.allLogs().find(x=>x.id===id);if(!m)return;if(m.r19&&!R18OK){ask('R18 로그예요','볼게요',()=>{R18OK=true;L.openLg(id)},'성인 대상 내용이 들어 있어요. 계속 볼까요?');return}L.openLg(id)}
const listed=x=>x.pubm==='prof';
function pubCtx(){const L=LOGS;return {PR,box:box(),PT,ch:store.items.filter(i=>i.kind==='char'&&listed(i)),pr:store.items.filter(i=>i.kind==='pair'&&listed(i)),ss:L.allSr().filter(listed),srs:L.allSr(),all:L.allLogs(),lg:L.allLogs().filter(listed)}}
function prevCtx(){const L=LOGS,p=P(),on=id=>eff(id)==='prof';
  const lgAll=L.allLogs().filter(m=>eff(m.id)).map(m=>Object.assign({},m,{quotes:io(m.id).ul?m.quotes:[]}));
  const srs=L.allSr().filter(x=>eff(x.id)).map(x=>Object.assign({},x,{logs:x.logs.filter(id=>eff(id))}));
  return {PR:{h:p.h,name:p.name||'',intro:p.intro||'',on:true,banner:p.banner||'',deco:p.deco,favs:FAVS().filter(id=>eff(id))},box:document.querySelector('#pubv .pvin'),PT:PV.t,prev:1,
    ch:store.items.filter(i=>i.kind==='char'&&!isNpc(i)&&on(i.id)),pr:store.items.filter(i=>i.kind==='pair'&&on(i.id)),ss:srs.filter(x=>on(x.id)),srs,all:lgAll,lg:lgAll.filter(m=>on(m.id))}}
function draw(C){C=C||pubCtx();const b=C.box,PR=C.PR,PT=C.PT;if(!b||!PR)return;const L=LOGS,{ch,pr,ss}=C,lg=C.lg.slice().sort((a,c)=>(c.date||'').localeCompare(a.date||'')||c.created-a.created);
  if(!PR.on){return}
  const nm=PR.name||('@'+PR.h),sec=(t,more,h)=>`<div class="psec"><h3>${t}${more?`<button data-pt="${more}">전체 ›</button>`:''}</h3>${h}</div>`;
  const cov=(i,cls)=>{const f=face(i),c=cardCol(i);return `<span class="${cls}" style="${f?'':paint(c)}">${f?`<img src="${esc(f)}" alt="" loading="lazy"${cls==='a'&&window.fpAttr?fpAttr(i):''}>`:`<em>${esc((titleOf(i)||'?').slice(0,1))}</em>`}</span>`};
  const book=x=>`<button class="pbk" data-psr="${esc(x.id)}"><span class="c" style="${x.img?'':'background:'+L.srColor(x)}">${x.img?`<img src="${esc(x.img)}" alt="">`:''}<b>${esc(x.title||'제목 없는 시리즈')}</b></span><small>${esc([L.srKindOf(x),x.logs.length+'화'].filter(Boolean).join(' · '))}</small></button>`;
  const logRow=m=>{const x=C.srs.find(s=>s.logs.includes(m.id));return `<button class="plg" data-plg="${esc(m.id)}"><small>${esc([x&&x.title,x&&(x.logs.indexOf(m.id)+1)+'화',m.date&&m.date.slice(5).replace('-','.')].filter(Boolean).join(' · '))}</small><b>${esc(m.title||'제목 없는 로그')}${m.r19?'<i class="r19">R18</i>':''}</b>${m.pre&&!m.r19?`<p>${esc(m.pre)}</p>`:''}</button>`};
  const card=i=>`<button class="pcd" data-open="${esc(i.id)}">${cov(i,'c')}<b>${esc(titleOf(i)||'이름 없음')}</b>${i.sub?`<small>${esc(i.sub)}</small>`:''}</button>`;
  let body='';
  if(PT==='home'){const S={};
    const fps=featList(PR.deco,pr),AR=FAR[PR.deco.featAr]||1;
    if(fps.length){const sl=fp=>{const ms=fp.members.map(m=>m.ref&&byId(m.ref)).filter(Boolean),q=lg.flatMap(m=>m.refs.includes(fp.id)?m.quotes:[])[0],n=C.all.filter(m=>m.refs.includes(fp.id)).length,f=face(fp),fz=fpOf(PR.deco,fp.id),fzd=(PR.deco.fposd||{})[fp.id]||fz;
        return `<button class="bsl" data-open="${esc(fp.id)}" style="${f?'':`background:linear-gradient(120deg,${cardCol(ms[0]||fp)} 0 50%,${cardCol(ms[1]||fp)} 50% 100%)`}">${f?(fz&&fz.a||fzd&&fzd.a?`${fz&&fz.a?`<img class="fm" src="${esc(f)}" alt="" style="position:absolute;max-width:none;object-fit:fill;${fpCss(fz,fz.a,AR)}">`:`<img class="fm" src="${esc(f)}" alt="">`}${fzd&&fzd.a?`<img class="fd" src="${esc(f)}" alt="" style="position:absolute;max-width:none;object-fit:fill;${fpCss(fzd,fzd.a,3)}">`:`<img class="fd" src="${esc(f)}" alt="">`}`:`<img src="${esc(f)}" alt="">`):`<span class="bini">${fp.members.map(m=>`<em>${esc((memName(m)||'').slice(-2))}</em>`).join('')}</span>`}<span class="btx"><b>${esc(titleOf(fp)||'이름 없음')}</b>${fp.name&&ms.length?`<span class="bnm">${esc(ms.map(x=>titleOf(x)).join(' × '))}</span>`:''}${fp.sub?`<span>${esc(fp.sub)}</span>`:''}</span></button>`};
      S.feat=`<div class="psec pbnr2"><div class="bnc" style="--bar:${AR}">${fps.map(sl).join('')}</div>${fps.length>1?`<div class="bnn">1 / ${fps.length}</div><button class="bar bal" data-bnav="-1" aria-label="이전"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button><button class="bar bar2" data-bnav="1" aria-label="다음"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></button>`:''}</div>`}
    if(ss.length)S.shelf=sec('책장',ss.length>3?'sr':'',`<div class="pshelf">${ss.map(book).join('')}</div>`);
    if(ch.length)S.people=sec('사람들',ch.length>8?'char':'',`<div class="ppl">${ch.slice(0,8).map(i=>`<button data-open="${esc(i.id)}">${cov(i,'a')}<b>${esc(titleOf(i)||'이름 없음')}</b></button>`).join('')}</div>`);
    if(lg.length)S.recent=sec('최근 로그',lg.length>4?'log':'',lg.slice(0,4).map(logRow).join(''));
    const fv=(PR.favs||[]).map(id=>byId(id)||C.srs.find(x=>x.id===id)).filter(Boolean);if(fv.length)S.favs=sec('즐겨찾기','',`<div class="pgr">${fv.map(i=>i.vers?card(i):`<button class="pcd" data-psr="${esc(i.id)}"><span class="c" style="${i.img?'':'background:'+L.srColor(i)}">${i.img?`<img src="${esc(i.img)}" alt="">`:''}</span><b>${esc(i.title||'시리즈')}</b><small>시리즈</small></button>`).join('')}</div>`);
    const qq=lg.flatMap(m=>m.r19?[]:m.quotes.map(q=>({q,m})));if(qq.length){const r=qq[Math.floor(Math.random()*qq.length)];S.quote=sec('한 줄 밑줄','',`<button class="pqt" data-plg="${esc(r.m.id)}"><q>${esc(r.q.t.length>200?r.q.t.slice(0,200)+'…':r.q.t)}</q><small>— ${esc(r.m.title||'로그')}</small></button>`)}
    Object.keys(S).forEach(k=>{if(k!=='feat')S[k]=S[k].replace('<div class="psec">','<div class="psec s-'+k+'">')});if(S.recent)S.recent=S.recent.replace(/(<\/h3>)([\s\S]*)(<\/div>)$/,'$1<div class="plgw">$2</div>$3');
    body=PR.deco.order.filter(k=>!PR.deco.off[k]&&S[k]).map(k=>S[k]).join('')||'<div class="pnone">아직 서재에 꽂힌 게 없어요.</div>'}
  else if(PT==='char')body=ch.length?`<div class="pgr">${ch.map(card).join('')}</div>`:'<div class="pnone">공개한 캐릭터가 없어요.</div>';
  else if(PT==='pair')body=pr.length?`<div class="pgr">${pr.map(card).join('')}</div>`:'<div class="pnone">공개한 페어가 없어요.</div>';
  else if(PT==='sr')body=ss.length?`<div class="pshelf wrap">${ss.map(book).join('')}</div>`:'<div class="pnone">공개한 시리즈가 없어요.</div>';
  else body=lg.length?`<div class="plgs">${lg.map(logRow).join('')}</div>`:'<div class="pnone">공개한 로그가 없어요.</div>';
  const tabs=[['home','서재'],['char','캐릭터',ch.length],['pair','페어',pr.length],['sr','시리즈',ss.length],['log','로그',lg.length]];
  b.innerHTML=`<div class="pin"><div class="pbnr" style="${PR.banner?`background-image:url('${PR.banner}')`:''}"><div class="ptop"><span></span>${C.prev?'':'<button data-pc="cp">링크 복사</button>'}</div></div>
  <div class="phd"><div class="pme2"><span class="pav">${esc(nm.replace('@','').slice(0,1))}</span><h1>${esc(nm)}</h1><small>@${esc(PR.h)} · ${[ch.length&&'캐릭터 '+ch.length,ss.length&&'시리즈 '+ss.length,lg.length&&'로그 '+lg.length].filter(Boolean).join(' · ')}</small>${PR.intro?`<p>${esc(PR.intro)}</p>`:''}</div>
  <nav class="pnv">${tabs.map(([k,l,n])=>`<button class="${PT===k?'on':''}" data-pt="${k}">${l}${n?`<em>${n}</em>`:''}</button>`).join('')}</nav></div>${body}
  <div class="pend">${esc(nm)} · <a href="${location.pathname}">모노로그</a>로 만든 서재</div></div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pt],[data-psr],[data-plg],[data-pc],[data-pv]');if(!b)return;const pv=b.closest('#pubv');if(!pv&&!(window.PUB&&b.closest('#pub')))return;
  if(b.dataset.pv){const a=b.dataset.pv;if(a==='x')history.back();if(a==='cp')copy(linkOf(''));if(a==='deco')decoSheet();if(a==='set')profSheet();return}
  if(b.dataset.pt){if(pv){PV.t=b.dataset.pt;draw(prevCtx());const sc=pv.querySelector('.pvin'),n=sc.querySelector('.pnv');if(n&&sc.scrollTop>n.offsetTop)sc.scrollTop=n.offsetTop;return}PT=b.dataset.pt;draw();const n=box().querySelector('.pnv');if(n&&box().scrollTop>n.offsetTop)box().scrollTop=n.offsetTop;return}
  if(pv&&b.dataset.plg){LOGS.openLg(b.dataset.plg);return}
  if(b.dataset.psr){LOGS.openSr(b.dataset.psr);return}if(b.dataset.plg){openLg(b.dataset.plg);return}if(b.dataset.pc==='cp')copy(location.origin+location.pathname+'?u='+encodeURIComponent(PR.h))});
/* ---------- 모양 ---------- */
const css=document.createElement('style');css.textContent=`
.popt{display:flex;width:100%;gap:12px;align-items:flex-start;padding:12px 2px;border:0;border-bottom:1px solid var(--line);background:none;text-align:left;font-size:15px;color:var(--ink)}
.popt i{width:18px;height:18px;border-radius:50%;border:1.6px solid #bbb;flex:none;margin-top:2px;box-sizing:border-box}.popt.on i{border:5.5px solid var(--ink)}
.popt small{display:block;font-size:12px;color:var(--mute);margin-top:2px}
.psub{font-size:12px;color:var(--mute);margin:18px 0 2px}.psub .ptg{color:var(--ink);font-size:13px;padding:6px 2px}
.ptg{display:flex;width:100%;align-items:center;padding:10px 2px;border:0;border-bottom:1px solid var(--line);background:none;font-size:14.5px;color:var(--ink);text-align:left}.ptg span{flex:1}.ptg em{font-style:normal;font-size:11px;color:var(--mute);margin-right:10px}.ptg.sm{padding-left:10px;font-size:14px}
.psw{flex:none!important;width:38px;height:22px;border-radius:99px;background:#d6d6d6;position:relative;transition:background .15s}.psw:after{content:'';position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;transition:left .15s}.psw.on{background:var(--ink)}.psw.on:after{left:18px}
.plink{display:flex;width:100%;align-items:center;gap:8px;margin-top:16px;border:1px solid var(--line);border-radius:10px;padding:10px 12px;font-size:12.5px;color:var(--mute);background:none;text-align:left}.plink span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.plink b{color:var(--ink);font-size:13px}
.pr18{margin-top:14px;font-size:12px;color:var(--mute);background:var(--soft);border-radius:10px;padding:10px 12px;line-height:1.55}.pr18 b{color:var(--ink);display:inline-block;border:1px solid var(--ink);border-radius:4px;font-size:10px;padding:0 4px;margin-right:4px}
.pme{display:flex;gap:14px;align-items:center;margin:6px 0 4px}.pme>span:nth-child(2){flex:1}.pme b{display:block;font-size:16px}.pme small{font-size:12.5px;color:var(--mute)}.pme .btn{height:32px;font-size:12.5px;flex:none}
.pav{width:52px;height:52px;border-radius:50%;background:#111;color:#fff;display:grid;place-items:center;font-weight:600;font-size:18px;flex:none}
.pin2{display:block;width:100%;text-align:left;border:0;background:none;padding:8px 0 10px;font-size:13.5px;line-height:1.55;color:var(--ink);border-bottom:1px solid var(--line)}.pin2 span{color:var(--mute)}
.pcnt{display:flex;gap:8px;margin:6px 0}.pcnt span{flex:1;background:var(--soft);border-radius:10px;padding:10px 8px;text-align:center}.pcnt b{display:block;font-size:17px}.pcnt small{font-size:11px;color:var(--mute)}
.pbn{display:flex;align-items:flex-end;justify-content:flex-end;width:100%;height:96px;border:0;border-radius:10px;background:linear-gradient(160deg,#2a2a2a,#6a6a6a) center/cover;color:#fff;font-size:12px;padding:8px 10px}.pbn span{background:rgba(0,0,0,.35);border-radius:6px;padding:3px 7px}
.pdk{display:flex;align-items:center;gap:10px;padding:8px 2px;border-bottom:1px solid var(--line);font-size:14.5px;background:var(--bg)}.pdk.drag{box-shadow:0 4px 14px rgba(0,0,0,.15);position:relative;z-index:2}
.pdk .hd{color:#bbb;font-style:normal;letter-spacing:-2px;width:22px;height:30px;display:grid;place-items:center;cursor:grab;touch-action:none}.pdk>span{flex:1}.pdk small{color:var(--mute);font-size:12px}.pdk .lnk{font-size:12px;color:var(--mute);padding:0}
.pswb{border:0;background:none;padding:4px 0 4px 4px;display:flex}
.fbk{display:flex;gap:6px;margin:2px 0 10px}.fbk button{height:32px;padding:0 14px;border-radius:99px;border:1px solid var(--line);background:none;font-size:13px;color:var(--ink)}.fbk button.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.fbta{display:block;width:100%;box-sizing:border-box;min-height:120px;border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:inherit;font-size:14px;resize:vertical;background:var(--bg);color:var(--ink)}
.fbc{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--mute);margin:6px 2px 0}.fbc label{display:flex;gap:6px;align-items:center}
.fbm{margin-top:16px;border-top:1px solid var(--line);padding-top:10px}.fbm h3{font-size:12px;color:var(--mute);font-weight:500;margin:0 0 8px}
.fbi{background:var(--soft);border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.55;margin-bottom:8px}.fbi.rd{opacity:.6}.fbh{display:flex;justify-content:space-between;gap:8px}.fbh b{font-size:12px}.fbh span{font-size:11px;color:var(--mute)}.fbt{white-space:pre-wrap;margin-top:2px}
.fbr{margin-top:8px;padding-top:8px;border-top:1px solid var(--line);white-space:pre-wrap}.fbr b{display:block;font-size:11px;color:var(--mute);font-weight:500}.fbr.no{font-size:11.5px;color:var(--mute)}.fbe{font-size:11px;color:var(--mute);margin-top:4px;word-break:break-all}
.fba{display:flex;gap:6px;justify-content:flex-end;margin-top:8px}.fba button{border:1px solid var(--line);background:var(--bg);border-radius:99px;height:28px;padding:0 11px;font-size:12px;color:var(--ink)}.fba button.pri{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.fbadm{display:block;margin:14px auto 0;font-size:12px;color:var(--mute)}
.pkt{display:flex;gap:16px;border-bottom:1px solid var(--line);margin:0 0 4px}.pkt button{border:0;background:none;padding:0 0 8px;font-size:13.5px;color:var(--mute)}.pkt button.on{color:var(--ink);font-weight:600;box-shadow:inset 0 -2px 0 var(--ink)}.pkt em{font-style:normal;font-size:11px;margin-left:2px}
.pka{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12px;color:var(--mute);margin:8px 0 2px;min-height:20px}.pka button{border:0;background:none;color:var(--ink);font-size:12.5px;padding:0;flex:none}
.pkl{max-height:min(46vh,420px);overflow:auto;overscroll-behavior:contain}
.pbrow{display:flex;align-items:center;gap:10px;padding:9px 2px;border-bottom:1px solid var(--line);font-size:14.5px}.pbrow input{width:18px;height:18px;accent-color:var(--ink);margin:0;flex:none}.pbrow>i{width:30px;height:40px;border-radius:5px;flex:none}.pbrow span{flex:1;min-width:0}.pbrow b{display:block;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pbrow span em{display:block;font-style:normal;font-size:11.5px;color:var(--mute)}
.pbrow .r19{font-style:normal;display:inline-block;border:1px solid var(--ink);border-radius:4px;font-size:9.5px;padding:0 3px;margin-right:5px;vertical-align:2px}
.pbrow small.pk{flex:none;font-size:11px;border-radius:99px;padding:3px 8px;background:var(--soft);color:var(--mute)}.pbrow small.pk.p{background:var(--ink);color:var(--bg)}.pbrow small.pk.l{box-shadow:inset 0 0 0 1px var(--ink);background:none;color:var(--ink)}
.pkb{display:flex;gap:6px;margin-top:12px}.pkb button{flex:1;height:42px;border-radius:10px;border:1px solid var(--line);background:var(--bg);font-size:13px;color:var(--ink)}.pkb button.pri{background:var(--ink);color:var(--bg);border-color:var(--ink)}
body.pub #list,body.pub #tabbar,body.pub #drawer,body.pub #hp,body.pub #selbar,body.pub #tourOv{display:none!important}
body.pub #pg [data-a=edit],body.pub #pg [data-a=charlogs],body.pub #pg [data-a=more],body.pub #pg [data-a=fav],body.pub #pg .addt,body.pub .lfab,body.pub #lg [data-la=more],body.pub #lg [data-la=star],body.pub #lg [data-la=srfav],body.pub #lg .srpp,body.pub #lg .srnew,body.pub #lg .ladd,body.pub #lg .lsra,body.pub #lg [data-la=qtog],body.pub #lg .lsrl [data-la=srpick]{display:none!important}
#pub{position:fixed;inset:0;z-index:5;background:var(--bg);overflow:auto;color:var(--ink)}
:is(#pub,#pubv) .pin{max-width:720px;margin:0 auto;padding-bottom:40px}
:is(#pub,#pubv) .pmsg{text-align:center;color:var(--mute);font-size:14px;line-height:1.7;padding:120px 20px}:is(#pub,#pubv) .pmsg a{display:block;margin-top:16px;color:var(--ink);font-size:13px}
:is(#pub,#pubv) .ppl .a{position:relative;overflow:hidden}:is(#pub,#pubv) .pbrow,#sheet .pbrow{cursor:pointer}
:is(#pub,#pubv) .pbnr{height:190px;background:linear-gradient(160deg,#2a2a2a,#6a6a6a) center/cover}
:is(#pub,#pubv) .ptop{display:flex;justify-content:space-between;padding:12px 14px}:is(#pub,#pubv) .ptop button{border:0;border-radius:99px;background:rgba(0,0,0,.35);color:#fff;font-size:12px;padding:6px 11px}
:is(#pub,#pubv) .pme2{padding:0 20px;margin-top:-38px;position:relative}:is(#pub,#pubv) .pme2 .pav{width:76px;height:76px;border:3px solid var(--bg);font-size:26px}
:is(#pub,#pubv) .pme2 h1{font-size:22px;margin:10px 0 2px}:is(#pub,#pubv) .pme2 small{color:var(--mute);font-size:12.5px}:is(#pub,#pubv) .pme2 p{font-size:14px;line-height:1.7;margin:12px 0 0;white-space:pre-line}
:is(#pub,#pubv) .pnv{display:flex;gap:18px;padding:18px 20px 0;border-bottom:1px solid var(--line);position:sticky;top:0;background:var(--bg);z-index:2;overflow-x:auto;scrollbar-width:none}
:is(#pub,#pubv) .pnv button{border:0;background:none;padding:0 0 10px;font-size:13.5px;color:var(--mute);white-space:nowrap}:is(#pub,#pubv) .pnv button.on{color:var(--ink);font-weight:600;box-shadow:inset 0 -2px 0 var(--ink)}:is(#pub,#pubv) .pnv em{font-style:normal;font-size:11px;margin-left:3px}
:is(#pub,#pubv) .psec h3{font-size:12px;letter-spacing:.14em;color:var(--mute);font-weight:500;margin:30px 20px 12px;display:flex;justify-content:space-between}:is(#pub,#pubv) .psec h3 button{border:0;background:none;letter-spacing:0;color:var(--ink);font-size:12px;padding:0}
:is(#pub,#pubv) .pbnr2{position:relative;margin-top:0}
.pbnr2{position:relative}.bar{position:absolute;top:50%;transform:translateY(-50%);width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.88);color:#111;display:grid;place-items:center;z-index:3;cursor:pointer;box-shadow:0 1px 6px rgba(0,0,0,.18);padding:0}.bal{left:12px}.bar2{right:12px}@media (hover:hover){.bar{opacity:.85}.bar:hover{opacity:1}}
.bar{top:auto;bottom:8px;transform:none;width:30px;height:30px;background:none;box-shadow:none;color:#fff;opacity:1}.bal{left:auto;right:76px}.bar2{right:12px}.pbnr2:has(.bar) .bnn{right:44px!important}
@container (min-width:900px){:is(#pub,#pubv) .bar{top:50%;bottom:auto;transform:translateY(-50%);width:44px;height:44px;background:rgba(255,255,255,.88);color:#111;box-shadow:0 1px 6px rgba(0,0,0,.18)}:is(#pub,#pubv) .bal{left:24px;right:auto}:is(#pub,#pubv) .bar2{right:24px}:is(#pub,#pubv) .pbnr2:has(.bar) .bnn{right:max(40px,calc((100% - 1140px) / 2))!important}}
.bnc{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain}.bnc::-webkit-scrollbar{display:none}
.bsl{flex:none;width:100%;aspect-ratio:var(--bar);position:relative;scroll-snap-align:start;overflow:hidden;color:#fff;border:0;padding:0;text-align:left;background:#222;display:block}
.bsl>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.bsl:after{content:'';position:absolute;inset:0;background:linear-gradient(to bottom,rgba(0,0,0,0) 40%,rgba(0,0,0,.78))}
.bsl .bini{position:absolute;inset:0;display:flex;justify-content:space-between;align-items:center;padding:0 24px;font-size:54px;font-weight:700;color:rgba(255,255,255,.85)}.bsl .bini em{font-style:normal}
.btx .bnm{font-weight:600;opacity:.95}.btx{position:absolute;left:22px;right:90px;bottom:24px;z-index:2;display:block}.btx small{display:block;font-size:11.5px;letter-spacing:.14em;opacity:.75;margin-bottom:8px}.btx b{display:block;font-size:26px;font-weight:700;letter-spacing:-.01em;line-height:1.25}.btx>span{display:block;font-size:13px;opacity:.82;margin-top:6px}.btx q{display:block;quotes:none;font-size:14px;margin-top:12px;opacity:.92;line-height:1.5}
.bnd{position:absolute;left:22px;bottom:15px;z-index:3;display:flex;gap:6px;pointer-events:none}.bnd i{width:6px;height:6px;border-radius:3px;background:rgba(255,255,255,.45);transition:width .2s}.bnd i.on{width:18px;background:#fff}
.bnn{position:absolute;right:20px;bottom:15px;z-index:3;font-size:12px;color:rgba(255,255,255,.85);pointer-events:none}
#sheet .pbrow .fpb{font-size:12px;color:var(--mute);padding:0 4px;flex:none;width:auto;display:inline-block;margin:0;border:0;background:none}
:is(#pub,#pubv) .pft{display:block;width:calc(100% - 40px);margin:0 20px;border:0;padding:0;border-radius:14px;overflow:hidden;background:#111;color:#fff;text-align:left}
:is(#pub,#pubv) .pft .im{display:flex;aspect-ratio:16/9;overflow:hidden;align-items:flex-end;justify-content:space-between;padding:14px;font-size:40px;font-weight:700;position:relative}:is(#pub,#pubv) .pft .im img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}:is(#pub,#pubv) .pft .im em{font-style:normal;color:rgba(255,255,255,.9);position:relative}
:is(#pub,#pubv) .pft .tx{display:block;padding:14px 16px 16px}:is(#pub,#pubv) .pft b{font-size:17px}:is(#pub,#pubv) .pft small{display:block;color:#aaa;font-size:12px;margin-top:4px}:is(#pub,#pubv) .pft q{display:block;font-size:13.5px;line-height:1.6;margin-top:10px;color:#ddd;quotes:none}
:is(#pub,#pubv) .pshelf{display:flex;gap:12px;overflow-x:auto;padding:0 20px 4px;scrollbar-width:none}:is(#pub,#pubv) .pshelf.wrap{flex-wrap:wrap;padding-top:20px}
:is(#pub,#pubv) .pbk{flex:none;width:112px;border:0;background:none;padding:0;text-align:left;color:var(--ink)}:is(#pub,#pubv) .pbk .c{display:flex;height:156px;border-radius:4px 8px 8px 4px;box-shadow:inset 6px 0 0 rgba(0,0,0,.18),0 4px 10px rgba(0,0,0,.12);align-items:flex-end;padding:10px;color:#fff;font-size:14px;font-weight:600;line-height:1.3;position:relative;overflow:hidden}
:is(#pub,#pubv) .pbk .c img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}:is(#pub,#pubv) .pbk .c b{position:relative;text-shadow:0 1px 3px rgba(0,0,0,.4)}:is(#pub,#pubv) .pbk small{display:block;font-size:11px;color:var(--mute);margin-top:6px}
:is(#pub,#pubv) .ppl{display:grid;grid-template-columns:repeat(4,1fr);gap:12px 10px;padding:0 20px}:is(#pub,#pubv) .ppl button{border:0;background:none;padding:0;text-align:center;color:var(--ink)}:is(#pub,#pubv) .ppl .a{display:grid;place-items:center;aspect-ratio:1;border-radius:50%;margin-bottom:6px;overflow:hidden}:is(#pub,#pubv) .ppl img{width:100%;height:100%;object-fit:cover}:is(#pub,#pubv) .ppl em{font-style:normal;color:#fff;font-weight:600;font-size:18px}:is(#pub,#pubv) .ppl b{font-size:12px;font-weight:500}
:is(#pub,#pubv) .plg{display:block;width:calc(100% - 40px);margin:0 20px;padding:16px 0;border:0;border-bottom:1px solid var(--line);background:none;text-align:left;color:var(--ink)}:is(#pub,#pubv) .plg small{font-size:11px;color:var(--mute)}:is(#pub,#pubv) .plg b{display:block;font-size:15px;margin:4px 0 6px}:is(#pub,#pubv) .plg p{font-size:13px;color:var(--mute);line-height:1.6;margin:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
:is(#pub,#pubv) .plg .r19,:is(#pub,#pubv) .r19{font-style:normal;display:inline-block;border:1px solid var(--ink);border-radius:4px;font-size:9.5px;padding:0 3px;margin-left:5px;vertical-align:2px}
:is(#pub,#pubv) .plgs{padding-top:6px}
:is(#pub,#pubv) .pgr{display:grid;grid-template-columns:repeat(3,1fr);gap:14px 10px;padding:16px 20px 0}:is(#pub,#pubv) .psec .pgr{padding-top:0}
:is(#pub,#pubv) .pcd,:is(#pub,#pubv) .ppl button,:is(#pub,#pubv) .pbk{display:flex;flex-direction:column;justify-content:flex-start;align-items:stretch}
:is(#pub,#pubv) .pcd{border:0;background:none;padding:0;text-align:left;color:var(--ink)}:is(#pub,#pubv) .pcd .c{display:grid;place-items:center;aspect-ratio:3/4;border-radius:10px;overflow:hidden}:is(#pub,#pubv) .pcd .c img{width:100%;height:100%;object-fit:cover}:is(#pub,#pubv) .pcd .c em{font-style:normal;color:#fff;font-weight:600;font-size:22px}:is(#pub,#pubv) .pcd b{display:block;font-size:13px;line-height:1.4;margin-top:7px}:is(#pub,#pubv) .pcd small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:11.5px;line-height:1.45;margin-top:2px;color:var(--mute)}
:is(#pub,#pubv) .pqt{display:block;width:calc(100% - 40px);margin:0 20px;border:0;border-left:2px solid var(--ink);background:none;padding:4px 0 4px 14px;text-align:left;color:var(--ink)}:is(#pub,#pubv) .pqt q{display:block;font-size:14px;line-height:1.7;quotes:none;white-space:pre-line}:is(#pub,#pubv) .pqt small{font-size:12px;color:var(--mute)}
:is(#pub,#pubv) .pnone{text-align:center;color:var(--mute);font-size:13px;padding:60px 0}
:is(#pub,#pubv) .pend{text-align:center;color:var(--mute);font-size:11px;padding:34px 0 10px}:is(#pub,#pubv) .pend a{color:inherit}
#pub,#pubv .pvin{container-type:inline-size}
:is(#pub,#pubv) .phd{display:contents}
.bsl .fd{display:none}
@container (min-width:900px){
:is(#pub,#pubv) .pin{max-width:none;display:grid;grid-template-columns:minmax(20px,1fr) repeat(3,minmax(0,380px)) minmax(20px,1fr);grid-auto-flow:row dense;column-gap:0;padding-bottom:40px}
:is(#pub,#pubv) .pin>*{grid-column:2/5;min-width:0}
:is(#pub,#pubv) .pin>.pbnr,:is(#pub,#pubv) .pin>.pbnr2{grid-column:1/-1}
:is(#pub,#pubv) .pin>.pbnr2{order:-2}
:is(#pub,#pubv) .pin:has(>.pbnr2) .pbnr{display:none}
:is(#pub,#pubv) .pbnr{height:220px}
:is(#pub,#pubv) .bsl{aspect-ratio:3/1}.bsl .fm{display:none}.bsl .fd{display:block}
:is(#pub,#pubv) .btx{left:max(40px,calc((100% - 1140px) / 2));right:max(40px,calc((100% - 1140px) / 2));bottom:28px}:is(#pub,#pubv) .btx b{font-size:34px}:is(#pub,#pubv) .btx>span{font-size:14px}:is(#pub,#pubv) .btx q{font-size:15px}
:is(#pub,#pubv) .bnd{left:auto;right:max(40px,calc((100% - 1140px) / 2) + 56px);bottom:33px}:is(#pub,#pubv) .bnn{right:max(40px,calc((100% - 1140px) / 2));bottom:28px}
:is(#pub,#pubv) .phd{display:flex;align-items:center;gap:24px;padding:26px 20px;border-bottom:1px solid var(--line);order:-1}
:is(#pub,#pubv) .pin:not(:has(>.pbnr2)) .phd{order:0}
:is(#pub,#pubv) .pme2{flex:1;margin-top:0;padding:0;display:grid;grid-template-columns:auto 1fr;column-gap:18px;align-items:center;min-width:0}
:is(#pub,#pubv) .pme2 .pav{width:72px;height:72px;border:0;font-size:26px;grid-row:1/4}
:is(#pub,#pubv) .pme2 h1{font-size:22px;margin:0}:is(#pub,#pubv) .pme2 small{font-size:12.5px}:is(#pub,#pubv) .pme2 p{margin:4px 0 0;font-size:14px;line-height:1.55;color:var(--mute)}
:is(#pub,#pubv) .pnv{position:static;border:0;padding:0;gap:22px;flex:none;overflow:visible}:is(#pub,#pubv) .pnv button{padding:0;box-shadow:none}:is(#pub,#pubv) .pnv button.on{box-shadow:none}
:is(#pub,#pubv) .psec h3{margin:40px 20px 16px}
:is(#pub,#pubv) .psec.s-shelf{grid-column:2/4}:is(#pub,#pubv) .psec.s-quote{grid-column:4/5}
:is(#pub,#pubv) .plgw .plg:nth-child(n+4){display:none}
:is(#pub,#pubv) .ppl{grid-template-columns:repeat(8,1fr);gap:20px}
:is(#pub,#pubv) .plgw{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;padding:0 20px}
:is(#pub,#pubv) .plgw .plg,:is(#pub,#pubv) .plgs .plg{margin:0;width:auto;border:1px solid var(--line);border-radius:14px;padding:16px 18px}
:is(#pub,#pubv) .plgs{display:grid;grid-template-columns:repeat(2,1fr);gap:14px;padding:24px 20px 0}
:is(#pub,#pubv) .pgr{grid-template-columns:repeat(6,1fr);gap:20px 16px}
:is(#pub,#pubv) .pend{grid-column:1/-1}
}
#pubv{position:fixed;inset:0;z-index:7;background:var(--bg);display:flex;flex-direction:column;color:var(--ink)}body.pvon .tabbar,body.pvon #selbar{display:none!important}
#pubv .pvb{display:flex;align-items:center;gap:6px;height:52px;padding:0 8px;border-bottom:1px solid var(--line);flex:none}#pubv .pvb b{flex:1;font-size:14px}#pubv .pvb b small{display:block;font-size:11px;color:var(--mute);font-weight:400}
#pubv .pvb button{border:0;background:none;color:var(--ink);height:36px;min-width:36px;padding:0 10px;border-radius:99px;font-size:13px;display:grid;place-items:center}#pubv .pvb button svg{width:20px;height:20px}#pubv .pvb .k{background:var(--soft)}
#pubv .pvin{flex:1;overflow:auto;overscroll-behavior:contain}
@media(min-width:1100px){body.pvon #pubv{left:240px}body.pvon:has(#pg.open) #pubv,body.pvon:has(#lg.open) #pubv{right:var(--pw)}}
@media(min-width:1100px){body.pub #pub{right:var(--pw)}body.pub:not(:has(#pg.open)):not(:has(#lg.open)) #pub{right:0}}`;
document.head.appendChild(css);
/* ---------- 의견 보내기 · 받은 의견(관리자) ---------- */
const tms=v=>v&&v.toMillis?v.toMillis():(+v||0),fmtD=t=>{const d=new Date(t);return (d.getMonth()+1)+'.'+String(d.getDate()).padStart(2,'0')};
let FBK='건의',ADM=null;
async function isAdm(){if(!CUR||!fdb)return false;if(ADM&&ADM.uid===CUR.uid)return ADM.on;try{const d=await fdb.doc('config/admin').get();ADM={uid:CUR.uid,on:d.exists&&d.data().uid===CUR.uid,none:!d.exists}}catch(e){ADM={uid:CUR.uid,on:false,none:false}}return ADM.on}
async function fbMine(){const q=await fdb.collection('feedback').where('uid','==',CUR.uid).get();return q.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>tms(b.at)-tms(a.at))}
async function fb(){if(!CUR){sheet(`<h2>의견 보내기</h2><p class="hint">의견을 보내려면 먼저 로그인해 주세요. 답장도 로그인한 계정으로 와요.</p><div class="btns"><button class="btn" data-c="no">닫기</button><button class="btn pri" data-c="in">구글로 로그인</button></div>`,e=>{const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(c==='no')closeSheet();if(c==='in'){closeSheet();login()}});return}
  const adm=await isAdm();
  sheet(`<h2>의견 보내기</h2><p class="hint" style="margin-top:-4px">불편한 점이나 바라는 기능을 적어 주세요. 답장은 이 화면 아래에서 볼 수 있어요.</p>
  <div class="fbk">${['건의','오류','기타'].map(k=>`<button class="${FBK===k?'on':''}" data-fk="${k}">${k}</button>`).join('')}</div><textarea class="fbta" id="fbTx" maxlength="1000" placeholder="자유롭게 적어 주세요"></textarea>
  <div class="fbc"><label><input type="checkbox" id="fbEnv" checked>기기 정보 같이 보내기</label><span id="fbCnt">0 / 1000</span></div>
  <div class="btns"><button class="btn" data-c="no">닫기</button><button class="btn pri" data-c="send" id="fbGo">보내기</button></div>
  <div class="fbm"><h3>보낸 의견</h3><div id="fbMine"><p class="hint">불러오는 중…</p></div></div>
  ${adm?'<button class="plink" data-c="inbox"><span>관리자 · 받은 의견함</span><b>열기 ›</b></button>':ADM&&ADM.none?'<button class="lnk fbadm" data-c="claim">이 앱 관리자로 등록하기</button>':''}`,async e=>{
    const k=e.target.closest('[data-fk]');if(k){FBK=k.dataset.fk;document.querySelectorAll('[data-fk]').forEach(x=>x.classList.toggle('on',x===k));return}
    const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(c==='no')closeSheet();if(c==='send')fbSend();if(c==='inbox')inbox();
    if(c==='claim')ask('이 앱의 관리자로 등록할까요?','등록',async()=>{try{await fdb.doc('config/admin').set({uid:CUR.uid});ADM=null;toast('관리자로 등록했어요');fb()}catch(err){toast('등록하지 못했어요 (이미 관리자가 있거나 규칙 확인)')}},'한 번 등록하면 다른 사람은 등록할 수 없어요. 받은 의견을 이 계정에서만 볼 수 있어요.')});
  const t=document.getElementById('fbTx');t.oninput=()=>{document.getElementById('fbCnt').textContent=t.value.length+' / 1000'};mineDraw()}
async function mineDraw(){const el=document.getElementById('fbMine');if(!el)return;try{const L=await fbMine();
    el.innerHTML=L.length?L.map(x=>`<div class="fbi"><div class="fbh"><b>${esc(x.kind||'')}</b><span>${x.at?fmtD(tms(x.at)):''}</span></div><div class="fbt">${esc(x.text||'')}</div>${x.reply?`<div class="fbr"><b>답장${x.repliedAt?' · '+fmtD(tms(x.repliedAt)):''}</b>${esc(x.reply)}</div>`:'<div class="fbr no">아직 답장 전이에요</div>'}</div>`).join(''):'<p class="hint">아직 보낸 의견이 없어요.</p>';
    const mx=Math.max(0,...L.map(x=>tms(x.repliedAt)));try{localStorage.setItem('characterDrawerBlocks.v1.fbseen',String(mx))}catch(_){}}
  catch(e){el.innerHTML='<p class="hint">불러오지 못했어요.</p>'}}
async function fbSend(){const t=document.getElementById('fbTx'),tx=t.value.trim();if(!tx){toast('내용을 적어 주세요');return}const g=document.getElementById('fbGo');g.disabled=true;
  const ts=firebase.firestore.FieldValue.serverTimestamp(),p=P(),env=document.getElementById('fbEnv').checked?`${navigator.userAgent.slice(0,200)} · ${innerWidth}x${innerHeight} · ${matchMedia('(display-mode: standalone)').matches?'앱':'브라우저'}`.slice(0,300):'';
  try{const b=fdb.batch();b.set(fdb.collection('feedback').doc(),{uid:CUR.uid,nick:String(p.name||(p.h?'@'+p.h:'')||(CUR.email||'').split('@')[0]).slice(0,40),kind:FBK,text:tx.slice(0,1000),contact:'',env,at:ts,read:false});b.set(fdb.doc('fbt/'+CUR.uid),{last:ts});await b.commit();
    t.value='';document.getElementById('fbCnt').textContent='0 / 1000';g.disabled=false;try{localStorage.setItem('characterDrawerBlocks.v1.fbsent','1')}catch(_){}toast('보냈어요. 고마워요!');mineDraw()}
  catch(e){g.disabled=false;toast(/permission/i.test(String(e&&e.code||e))?'조금 뒤에 다시 보내 주세요 (1분에 한 번 보낼 수 있어요)':'보내지 못했어요. 잠시 뒤 다시 해 주세요')}}
let IBX=[],IRE=null;
async function inbox(){sheet(`<h2>받은 의견 <small id="ibN" style="font-size:12px;color:var(--mute);font-weight:400"></small></h2><div id="ibL"><p class="hint">불러오는 중…</p></div><div class="btns"><button class="btn" data-c="back">뒤로</button></div>`,async e=>{
    const c=(e.target.closest('[data-c]')||{}).dataset?.c;if(c==='back'){fb();return}const b=e.target.closest('[data-fa]');if(!b)return;const id=b.closest('[data-fid]').dataset.fid,x=IBX.find(y=>y.id===id),a=b.dataset.fa;if(!x)return;
    if(a==='re'){IRE=id;ibDraw();setTimeout(()=>{const t=document.getElementById('ibRe');t&&t.focus()},30);return}if(a==='rc'){IRE=null;ibDraw();return}
    try{if(a==='rs'){const r=document.getElementById('ibRe').value.trim();if(!r)return;await fdb.doc('feedback/'+id).update({reply:r.slice(0,1000),repliedAt:firebase.firestore.FieldValue.serverTimestamp(),read:true});x.reply=r;x.read=true;IRE=null;toast('답장을 보냈어요')}
      if(a==='rd'){await fdb.doc('feedback/'+id).update({read:!x.read});x.read=!x.read}
      if(a==='del'){if(!confirm('이 의견을 지울까요?'))return;await fdb.doc('feedback/'+id).delete();IBX=IBX.filter(y=>y.id!==id)}ibDraw()}catch(err){toast('바꾸지 못했어요')}});
  try{const q=await fdb.collection('feedback').orderBy('at','desc').limit(100).get();IBX=q.docs.map(d=>({id:d.id,...d.data()}));ibDraw()}catch(e){const el=document.getElementById('ibL');if(el)el.innerHTML='<p class="hint">불러오지 못했어요. 규칙을 확인해 주세요.</p>'}}
function ibDraw(){const el=document.getElementById('ibL');if(!el)return;const un=IBX.filter(x=>!x.read).length;document.getElementById('ibN').textContent=IBX.length?`${IBX.length}개${un?' · 안 읽음 '+un:''}`:'';
  el.innerHTML=IBX.length?IBX.map(x=>`<div class="fbi${x.read?' rd':''}" data-fid="${esc(x.id)}"><div class="fbh"><b>${esc(x.kind||'')}</b><span>${esc(x.nick||'이름 없음')} · ${x.at?fmtD(tms(x.at)):''}</span></div><div class="fbt">${esc(x.text||'')}</div>${x.env?`<div class="fbe">${esc(x.env)}</div>`:''}
    ${IRE===x.id?`<textarea class="fbta" id="ibRe" maxlength="1000" placeholder="앱 안에서 보낸 사람에게 보여요" style="min-height:80px;margin-top:8px">${esc(x.reply||'')}</textarea><div class="fba"><button data-fa="rc">취소</button><button data-fa="rs" class="pri">답장 보내기</button></div>`:`${x.reply?`<div class="fbr"><b>내 답장</b>${esc(x.reply)}</div>`:''}<div class="fba"><button data-fa="re">${x.reply?'답장 고치기':'답장'}</button><button data-fa="rd">${x.read?'안 읽음으로':'읽음'}</button><button data-fa="del">지우기</button></div>`}</div>`).join(''):'<p class="hint">아직 받은 의견이 없어요.</p>'}
async function fbCheck(){try{if(!CUR||!fdb||!localStorage.getItem('characterDrawerBlocks.v1.fbsent'))return;const L=await fbMine(),seen=+(localStorage.getItem('characterDrawerBlocks.v1.fbseen')||0),n=L.filter(x=>x.reply&&tms(x.repliedAt)>seen).length;if(n)toast(`보낸 의견에 답장이 ${n}개 왔어요 · 서랍 → 의견`)}catch(_){}}
if(!window.PUB)setTimeout(function w(){if(typeof CUR!=='undefined'&&CUR)fbCheck();else if(!w.n||w.n++<10){w.n=w.n||1;setTimeout(w,3000)}},4000);
const PV={t:'home'};
async function preview(){if(!CUR){needAcct();return}const p=P();if(!p.h){profSheet();return}await loadLogs().catch(()=>{});
  let w=document.getElementById('pubv');if(!w){w=document.createElement('section');w.id='pubv';w.setAttribute('aria-label','내 서재 미리 보기');document.body.appendChild(w)}
  w.innerHTML=`<div class="pvb"><button data-pv="x" aria-label="닫기">${IC.back}</button><b>내 서재<small>다른 사람에게 이렇게 보여요</small></b><button class="k" data-pv="set" aria-label="서재 설정">설정</button><button class="k" data-pv="deco">꾸미기</button><button class="k ic" data-pv="cp" aria-label="링크 복사"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/></svg></button></div><div class="pvin"></div>`;
  PV.t='home';document.body.classList.add('pvon');history.pushState({pv:1},'');draw(prevCtx());
  if(!p.on)toast('서재가 꺼져 있어요. 켜면 이렇게 보여요')}
function pvClose(){const w=document.getElementById('pubv');if(w)w.remove();document.body.classList.remove('pvon')}
function pvRedraw(){if(!document.getElementById('pubv'))return;const sc=document.querySelector('#pubv .pvin'),y=sc.scrollTop;draw(prevCtx());sc.scrollTop=y}
window.addEventListener('popstate',()=>{if(window._shSkip)return;if(document.getElementById('pubv')&&!(history.state&&history.state.pv))pvClose()});
document.addEventListener('click',e=>{if(!document.getElementById('pubv'))return;const b=e.target.closest('#drawer [data-a],#tabbar [data-a],#dpan [data-a],[data-a=kind],[data-a=folder],[data-a=favv]');if(!b||b.dataset.a==='libv'||b.closest('#pubv'))return;
  pvClose();if(history.state&&history.state.pv)history.replaceState(null,'')},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-bnav]');if(!b)return;e.preventDefault();e.stopPropagation();const c=b.parentNode.querySelector('.bnc');if(!c)return;const n=c.children.length,w=c.clientWidth,k=Math.round(c.scrollLeft/Math.max(1,w));c.scrollTo({left:((k+ +b.dataset.bnav+n)%n)*w,behavior:'smooth'})},true);
document.addEventListener('scroll',e=>{const c=e.target;if(!c.classList||!c.classList.contains('bnc'))return;const n=c.children.length,k=Math.round(c.scrollLeft/Math.max(1,c.clientWidth));const w=c.parentNode;w.querySelectorAll('.bnd i').forEach((x,i)=>x.classList.toggle('on',i===k));const t=w.querySelector('.bnn');if(t)t.textContent=(k+1)+' / '+n},true);
window.PUBX={fb,preview,pvRedraw,bulk,pick,share,prof:profSheet,soon,run,eff,boot,link:linkOf};
if(window.PUB)boot();
})();
