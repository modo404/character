/* 시안 확인용 (mockup 브랜치에만 있음, main에는 안 들어가요)
   8: 상대 추가 = 이름만 받고 바로 저장 → 미니 카드, 미니 카드에 ×, 고치기 창의 '지우기'는 아래 작은 글자로
   9: 새로 만들기에 '상대' 추가 + 지금 탭이 먼저 골라져 있음, 로그 연결 창에서 상대는 '상대'로
   11: 카드 ⋯ 버튼을 흰 동그라미로, 지금 연 카드에 검은 테두리, 페어 카드에 두 사람 얼굴
   12: '저장했어요' 알림을 오른쪽 패널 아래 가운데에
   13: 로그 탭 정렬 기본값도 '최근 수정순' */
(function(){
const css=document.createElement('style');css.textContent=`
.cmk{background:rgba(255,255,255,.92);color:#141414;border-radius:99px;width:28px;height:28px;right:7px;top:7px;filter:none;box-shadow:0 1px 4px rgba(0,0,0,.18)}
@media(min-width:1100px){#grid .cur{background:none;box-shadow:none}body:not(.mkdim) #grid .card.cur .cov{box-shadow:0 0 0 3px var(--bg),0 0 0 4.5px #9a9a9a}body.mkdim #grid:has(.card.cur) .card:not(.cur):not(.addt){opacity:.45}body.mkdim #grid .card:not(.cur){transition:opacity .15s}}
.mkpf{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none}.mkpf .av{width:64px;height:64px;border:3px solid var(--bg);box-shadow:0 1px 4px rgba(0,0,0,.12)}.mkpf .av+.av{margin-left:-14px}
#sheet:has(>.mkx){position:relative}.mkx{position:absolute;right:14px;top:14px;width:32px;height:32px;border-radius:99px;border:0;background:var(--soft);color:var(--ink);font-size:18px;line-height:1;display:grid;place-items:center;z-index:3}
.mkdel{display:block;margin:22px 0 4px;border:0;background:none;padding:0;color:#c0392b;font-size:13px;text-decoration:underline;text-underline-offset:3px}
#sheet .bgrid button.mkon{outline:2px solid var(--ink);outline-offset:-2px}#sheet .bgrid button.mkon small:after{content:' · 지금 탭';color:var(--ink);font-weight:600}
`;document.head.appendChild(css);

// 8: 이름 → 저장 → 미니 카드 (고치기 창 건너뜀)
const oSheet=window.npcSheet;window.npcSheet=function(id,edit){if(edit){const i=byId(id);oSheet(id,false);if(i)toast(`‘${i.name}’ 상대를 만들었어요`);return}return oSheet(id,edit)};

// 12: 오른쪽 패널이 열려 있으면 알림을 패널 아래 가운데에
const oToast=window.toast;window.toast=function(t){oToast(t);if(location.hash.includes('hold')){clearTimeout(oToast.t);clearTimeout(toast.t);setTimeout(()=>$('#toast').classList.add('on'),0)}const e=$('#toast'),p=$('#pg.open')||$('#lg.open');if(p&&matchMedia('(min-width:1100px)').matches){const r=p.getBoundingClientRect();e.style.left=(r.left+r.width/2)+'px';e.style.bottom='96px'}else{e.style.left='';e.style.bottom=''}};

function deco(){const sh=$('#sheet');if(!sh)return;
  // 8: 미니 카드 ×
  if(sh.querySelector('.nph')&&!sh.querySelector('.mkx')){const b=document.createElement('button');b.className='mkx';b.setAttribute('aria-label','닫기');b.textContent='×';b.onclick=e=>{e.stopPropagation();closeSheet()};sh.prepend(b)}
  // 8: 고치기 창 '지우기'를 아래 작은 글자로
  const d=sh.querySelector('.btns [data-c=del]');if(d&&sh.querySelector('.npe')){const n=document.createElement('button');n.className='mkdel';n.dataset.c='del';n.textContent='이 상대 지우기';sh.querySelector('.npe').appendChild(n);d.remove()}
  // 9: 새로 만들기에 상대 + 지금 탭
  const g=sh.querySelector('.bgrid');if(g&&/새로 만들기/.test((sh.querySelector('h2')||{}).textContent||'')&&!g.querySelector('[data-mk=npc]')){
    const b=document.createElement('button');b.dataset.mk='npc';b.innerHTML='<b>상대</b><small>로그에 나오는 드림캐</small>';b.onclick=e=>{e.stopPropagation();closeSheet();setTimeout(()=>prompt2('새 상대 이름','',nm=>{const it=mkNpc(nm);render();npcSheet(it.id,true)}),50)};const p=g.querySelector('[data-k=pair]');p.after(b);
    const k=st.kind==='npc'?'npc':st.kind;const on=k==='npc'?b:g.querySelector(`[data-k="${k}"]`);if(on)on.classList.add('mkon')}
  // 9: 로그 연결 창에서 상대는 '상대'
  sh.querySelectorAll('.lpk .ck').forEach(l=>{const r=l.querySelector('[data-ref]'),it=r&&byId(r.dataset.ref),s=l.querySelector('small');if(it&&isNpc(it)&&s&&s.textContent!=='상대')s.textContent='상대'});
  const h=sh.querySelector('h2');if(h&&h.textContent==='캐릭터 · 페어 연결')h.textContent='캐릭터 · 상대 · 페어 연결'}

// 11: 페어 카드에 두 사람 얼굴
function faces(){document.querySelectorAll('#grid .card[data-open]').forEach(c=>{const i=byId(c.dataset.open);if(!i||i.kind!=='pair'||face(i))return;const cv=c.querySelector('.cov');if(!cv||cv.querySelector('.mkpf'))return;
  const ms=i.members.map(m=>m.ref&&byId(m.ref)).filter(Boolean);if(!ms.length)return;const s=document.createElement('span');s.className='mkpf';s.innerHTML=ms.map(itemAv).join('');cv.appendChild(s)})}

const dim=()=>document.body.classList.toggle('mkdim',location.hash.includes('dim'));addEventListener('hashchange',dim);dim();
new MutationObserver(()=>{deco();faces()}).observe(document.body,{childList:true,subtree:true});
})();
