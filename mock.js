/* 시안 전용 (mockup2 브랜치에만). 주소 뒤 ?seed=1 → 예시 데이터, ?mk=키:값,키:값 → 시안 켜기 */
(()=>{const q=new URLSearchParams(location.search);
const MK=JSON.parse(sessionStorage.getItem('mk')||'{}');
if(q.has('mk')){const v=q.get('mk');if(v==='off'){for(const k in MK)delete MK[k]}else v.split(',').forEach(p=>{const[a,b]=p.split(':');MK[a]=b})}
sessionStorage.setItem('mk',JSON.stringify(MK));window.MK=MK;
const KEY='characterDrawerBlocks.v1';
if(q.get('seed')==='1'&&!localStorage.getItem('mockSeeded3')){
  const d=JSON.parse(localStorage.getItem(KEY)||'{"items":[]}'),its=d.items||[];
  const nm=i=>i.name||(i.vers&&i.vers[0]&&i.vers[0].name)||'';
  const ch=n=>its.find(i=>i.kind!=='pair'&&nm(i)===n);const dh=ch('도현'),le=ch('레온');
  const pr=its.find(i=>i.kind==='pair'&&(i.members||[]).some(m=>dh&&m.ref===dh.id));
  const refs=pr?[pr.id]:[];const now=Date.now(),id=()=>Math.random().toString(36).slice(2,10)+now.toString(36);
  const B=[
   ['1화 · 첫 손님','2026-11-02',`*문 닫기 직전의 서점, 종이 냄새.*\n레온 | 아직 열려 있어요?\n도현 | 십 분 남았어요. 찾는 책 있으면 빨리.\n레온 | 비 그칠 때까지만 있어도 돼요?\n도현 | …책 사는 척이라도 하세요.`],
   ['2화 · 우산','2026-11-09',`*다음 날 저녁, 카운터 옆에 검은 우산이 세워져 있다.*\n도현 | 우산 두고 갔더라.\n레온 | 아, 그거 일부러 둔 건데.\n도현 | 일부러? 왜.\n레온 | 다시 올 핑계 하나쯤은 있어야죠.`],
   ['3화 · 비 온 뒤','2026-11-16',`*비가 그친 골목, 웅덩이마다 간판 불빛이 번진다.*\n도현이 | 오늘은 안 두고 가네.\n레온 씨 | 오늘은 핑계 말고 그냥 왔어요.\n"그럼 다음엔 뭘 두고 갈 건데."\n그는 대답 대신 웃었다.\n"글쎄요. 이번엔 직접 가지러 올게요."\n현이 | 그 말, 기억해 둘게.`],
   ['4화 · 마감','2026-11-23',`*셔터 내리는 소리.*\n레온 | 같이 걸을래요?\n도현 | 방향 반대잖아.\n레온 | 그러니까요.`]];
  const L=JSON.parse(localStorage.getItem(KEY+'.logs')||'[]'),ids=[];const bodies=[];
  B.forEach(([t,dt,body],n)=>{const lid=id()+n;ids.push(lid);const unl=n===2;L.unshift({id:lid,title:t,date:dt,tags:[],memo:'',refs:unl?[]:refs,quotes:[],pre:body.split('\n').filter(x=>!x.startsWith('*'))[0].replace(/^[^|]*\|\s*/,'').slice(0,80),right:'',preset:'',alias:{},len:body.length,parts:0,star:false,r19:false,starAt:0,bupd:now,created:now+n,updated:now+n});bodies.push([lid,body])});
  localStorage.setItem(KEY+'.logs',JSON.stringify(L));
  const S=JSON.parse(localStorage.getItem(KEY+'.series')||'[]');
  S.unshift({id:'s_'+id(),title:'장마가 끝나면',memo:'',color:'#33496b',refs,folders:[],logs:ids,last:ids[1],kind:'main',preset:'',kindTx:'',img:'',created:now,updated:now},
            {id:'s_'+id(),title:'서점의 겨울',memo:'',color:'#7d6c4f',refs,folders:[],logs:ids.slice(0,3),last:ids[2],kind:'side',preset:'',kindTx:'',img:'',created:now-1,updated:now-1});
  localStorage.setItem(KEY+'.series',JSON.stringify(S));
  const r=indexedDB.open('characterDrawerLogs',1);r.onupgradeneeded=()=>r.result.createObjectStore('b');
  r.onsuccess=()=>{const tx=r.result.transaction('b','readwrite'),s=tx.objectStore('b');bodies.forEach(([k,t])=>s.put({t,upd:now},k));tx.oncomplete=()=>{localStorage.setItem('mockSeeded3','1')}}}
/* ---------- 시안 CSS ---------- */
const css=[];
if(MK.pad)css.push(`.lpv{padding:${MK.pad}px 0!important}`);
if(MK.sr==='A')css.push(`.bkp{width:160px!important}`);
if(MK.sr==='B')css.push(`.bkp{width:160px!important}`);
if(MK.sr==='C')css.push(`.bkm,.bkp{display:none!important}`);
if(MK.wide){css.push(`@media(min-width:1100px){
 .mkw{position:fixed;top:50%;right:calc(var(--pw) - 13px);z-index:60;width:26px;height:52px;border-radius:13px;border:1px solid var(--line);background:var(--bg);color:var(--ink);display:none;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.08);cursor:pointer;transform:translateY(-50%)}
 body:has(#pg.open) .mkw,body:has(#lg.open) .mkw{display:flex}
 body.mkwide{--pw:calc(100vw - 240px)!important}
 body.mkwide #list{visibility:hidden}
 body.mkwide #lg .lghd,body.mkwide #lg .lgbody{padding-left:calc(max(44px,(var(--pw) - 760px) / 2))!important;padding-right:calc(max(44px,(var(--pw) - 760px) / 2))!important}
 body.mkwide .page .hcap,body.mkwide .page .pbody{padding-left:calc(max(54px,(var(--pw) - 820px) / 2))!important;padding-right:calc(max(54px,(var(--pw) - 820px) / 2))!important}
 body.mkwide #lg .lghd::after{left:calc(max(44px,(var(--pw) - 760px) / 2));right:calc(max(44px,(var(--pw) - 760px) / 2))}
}`)}
if(MK.pick)css.push(`
 #lg .ln.mku{cursor:pointer}
 #lg .ln.mku>.lav.mkq{background:none!important;border:1px dashed color-mix(in srgb,var(--ink) 35%,transparent);box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;font-style:normal;font-size:12px;color:var(--mute)}
 #lg .ln.mkn{position:relative;padding-left:34px}
 #lg .ln.mkn::before{content:'?';position:absolute;left:0;top:2px;width:26px;height:26px;border-radius:50%;border:1px dashed color-mix(in srgb,var(--ink) 30%,transparent);box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--mute)}
 #lg .ln.mkon{background:color-mix(in srgb,var(--ink) 5%,transparent);border-radius:8px}
 .mkpop{position:absolute;z-index:70;width:300px;background:var(--bg);border:1px solid var(--line);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.14);padding:14px 14px 12px;font-size:13px;color:var(--ink)}
 .mkpop h5{margin:0 0 10px;font-size:13px;font-weight:600}
 .mkpop .mkav{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px}
 .mkpop .mkav button{border:0;background:none;padding:0;display:flex;flex-direction:column;align-items:center;gap:4px;font:inherit;font-size:11.5px;color:var(--ink);width:44px}
 .mkpop .mkav i{width:36px;height:36px;border-radius:50%;display:block}
 .mkpop .mkav button.on i{box-shadow:0 0 0 2px var(--bg),0 0 0 3.5px var(--ink)}
 .mkpop .mkav button.on span{font-weight:700}
 .mkpop .mksc{display:flex;flex-direction:column;gap:7px;border-top:1px solid var(--line);padding-top:10px;color:var(--ink)}
 .mkpop .mksc label{display:flex;gap:8px;align-items:center}
 .mkpop .mksc input{margin:0;accent-color:var(--ink)}
 .mkpop .mksc small{color:var(--mute);font-size:11.5px;margin-left:22px;margin-top:-4px}
 .mkpop .mkft{display:flex;justify-content:space-between;align-items:center;margin-top:12px}
 .mkpop .mkft button{border:0;background:none;font:inherit;font-size:12.5px;color:var(--mute);padding:4px 0}
 .mkpop .mkft button.ok{color:var(--bg);background:var(--ink);border-radius:16px;padding:6px 14px}
`);
const st=document.createElement('style');st.textContent=css.join('\n');document.head.appendChild(st);
/* ---------- 시안 DOM ---------- */
function tick(){
  if(MK.sr==='B')document.querySelectorAll('.bkm').forEach(e=>{const m=e.textContent.match(/^총 \d+화/);if(m&&e.textContent!==m[0])e.textContent=m[0]});
  if(MK.wide&&!document.querySelector('.mkw')){const b=document.createElement('button');b.className='mkw';b.setAttribute('aria-label','넓게 보기');b.innerHTML='<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 2.5 4 6l3.5 3.5"/></svg>';
    b.onclick=()=>{document.body.classList.toggle('mkwide');b.querySelector('path').setAttribute('d',document.body.classList.contains('mkwide')?'M4.5 2.5 8 6 4.5 9.5':'M7.5 2.5 4 6l3.5 3.5')};document.body.appendChild(b);
    if(MK.wide==='2'){document.body.classList.add('mkwide');b.querySelector('path').setAttribute('d','M4.5 2.5 8 6 4.5 9.5')}}
  if(MK.pick){const body=document.querySelector('#lg .lgbody');if(!body)return;
    body.querySelectorAll('.ln.d').forEach(el=>{const a=el.querySelector(':scope>.lav');if(a&&!a.querySelector('img')&&!el.style.getPropertyValue('--wc')&&!el.classList.contains('mku')){el.classList.add('mku');a.classList.add('mkq');a.textContent='?'}});
    body.querySelectorAll('.ln:not(.d):not(.n):not(.lh)').forEach(el=>{if(/^["“「]/.test(el.textContent.trim()))el.classList.add('mkn')});
    if(MK.pick!=='1'&&!document.querySelector('.mkpop')){const tg=[...body.querySelectorAll(MK.pick==='n'?'.ln.mkn':'.ln.mku')][0];if(tg)openPop(tg)}}}
function openPop(el){document.querySelectorAll('.mkpop').forEach(x=>x.remove());document.querySelectorAll('.mkon').forEach(x=>x.classList.remove('mkon'));el.classList.add('mkon');
  const named=el.classList.contains('mku'),who=named?(el.querySelector('.who')||{}).textContent:'';
  const cs=[['도현','#33496b',1],['레온','#7e3434'],['서윤','#5d6f5c'],['하람','#7d6c4f'],['시온','#4f6688'],['유진','#6a4f6e']];
  const d=document.createElement('div');d.className='mkpop';
  d.innerHTML=`<h5>${named?`'${who}'는 누구인가요?`:'누가 한 말인가요?'}</h5><div class="mkav">${cs.map(([n,c,on])=>`<button class="${on?'on':''}"><i style="background:${c}"></i><span>${n}</span></button>`).join('')}</div>`+
   (named?`<div class="mksc"><label><input type="radio" name="mks" checked>'${who}'는 모두 도현으로</label><small>다른 로그에서도 '${who}'를 도현으로 알아봐요</small><label><input type="radio" name="mks">이 로그에서만</label><label><input type="radio" name="mks">이 줄만</label></div>`
          :`<div class="mksc"><label><input type="radio" name="mks" checked>이 줄만</label><label><input type="radio" name="mks">여기서부터 이름 없는 대사 번갈아 가며</label><small>도현 → 레온 → 도현 … 순서로 채워요</small></div>`)+
   `<div class="mkft"><button>나레이션으로 두기</button><button class="ok">연결</button></div>`;
  const lg=document.querySelector('#lg .lgsc')||document.querySelector('#lg');const host=el.offsetParent||lg;host.appendChild(d);
  d.style.top=(el.offsetTop+el.offsetHeight+6)+'px';d.style.left=Math.max(8,el.offsetLeft+20)+'px'}
document.addEventListener('click',e=>{if(!MK.pick)return;const el=e.target.closest('#lg .ln.mku,#lg .ln.mkn');if(el&&!e.target.closest('.mkpop')){e.stopPropagation();e.preventDefault();openPop(el)}else if(!e.target.closest('.mkpop'))document.querySelectorAll('.mkpop').forEach(x=>x.remove())},true);
setInterval(tick,400);
})();
