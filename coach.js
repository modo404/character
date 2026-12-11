/* 모노로그 · 말풍선 안내 (coach.js)
   화면마다 처음 들어갔을 때 한 번만, 주요 기능을 말풍선으로 짚어 줌. 사용법 → '말풍선 안내 다시 보기'로 초기화 */
(function(){
if(window.PUB)return;
const CK='characterDrawerBlocks.v1.coach';
let seen={};try{seen=JSON.parse(localStorage.getItem(CK)||'{}')}catch(e){}
const saveSeen=()=>{try{localStorage.setItem(CK,JSON.stringify(seen))}catch(e){}};
const q=s=>document.querySelector(s),vis=el=>{if(!el)return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&getComputedStyle(el).visibility!=='hidden'};
const T={
  main:[
    {s:'#menuBtn',t:'서랍',d:'폴더 · 즐겨찾기 · 내 서재와 발췌기 같은 도구는 여기서 열어요.'},
    {s:'#hideBtn',t:'사진 가리기',d:'이 버튼을 누르면 모든 사진이 가려지고 대표색만 보여요. 밖에서 열거나 화면을 보여 줄 때 좋아요. 다시 누르면 돌아와요.'},
    {s:'#tabbar',t:'캐릭터 · 페어 · 로그',d:'아래에서 종류를 오가요. 오른쪽 + 로 새로 만들어요.',up:1},
    {s:'#r2 .seg',t:'보기 바꾸기',d:'갤러리 / 문서로 바꿔 봐요. 갤러리를 한 번 더 누르면 한 줄에 보이는 개수가 바뀌어요.'},
    {s:'#selBtn',t:'여러 개 고르기',d:'여러 개를 골라 폴더에 넣거나 한꺼번에 공개 설정을 바꿔요.'}],
  main2:[{s:'#hideBtn',t:'사진 가리기',d:'이 버튼을 누르면 모든 사진이 가려지고 대표색만 보여요. 밖에서 열거나 화면을 보여 줄 때 좋아요. 다시 누르면 돌아와요.'}],
  loglist:[
    {s:'#r2 .seg',t:'로그 · 시리즈 · 북마크',d:'여기서 보기를 바꿔요. 시리즈는 로그 여러 편을 책처럼 묶은 거예요.'},
    {s:'#lsort',t:'정렬',d:'등록순 · 최근 수정순 · 제목순 · 페어별로 묶어 볼 수 있어요.'},
    {s:'#selBtn',t:'여러 편 고르기',d:'여러 편을 골라 시리즈에 넣거나 페어를 한 번에 연결해요.'}],
  srshelf:[
    {s:'#grid [data-sr]',t:'시리즈',d:'로그 여러 편을 묶은 책이에요. 책등을 누르면 목차가 열리고, 이어 보기로 읽던 화부터 봐요.'},
    {s:'[data-la=sview]',t:'서가 / 목록',d:'책등이 꽂힌 서가와 한 줄씩 보는 목록을 바꿔요.'},
    {s:'#lshelf',t:'선반 묶기',d:'서가를 페어별 · 폴더별 · 한 선반으로 묶어 봐요.'}],
  page:[
    {s:'#pg [data-a=edit]',t:'편집하기',d:'연필을 누르면 프로필 · 관계 · 연표 · 인용 같은 블록을 넣을 수 있어요.',lt:1},
    {s:'#pg [data-a=fav]',t:'즐겨찾기',d:'☆를 누르면 서랍의 즐겨찾기에 모여요.',lt:1},
    {s:'#pg [data-a=more]',t:'더 보기',d:'링크로 공유 · 템플릿으로 저장 · 복제는 ⋯ 에서 해요.',lt:1},
    {s:'#pg .tabs',t:'탭',d:'아래 탭으로 설정을 나눠 볼 수 있어요. 편집할 때 탭을 더하거나 이름을 바꿔요.',up:1}],
  viewer:[
    {s:'#lgbody .ln.d,#lgbody .ln',nd:1,t:'글자로 고르기',d:'글자를 길게 눌러 고르면 문장 일부만 밑줄 · 복사 · 발췌할 수 있어요.'},
    {s:'#lgbody .ln.d,#lgbody .ln',t:'문단으로 고르기',d:'문단 아무 데나 톡 누르면 문단째 골라요. 다른 문단을 또 누르면 그 사이까지 범위가 늘어나요.'},
    {s:'#lgbody .qp',nd:1,t:'그은 밑줄',d:'밑줄을 톡 누르면 칠 / 형광펜과 색을 바꾸거나 지워요.',opt:1},
    {s:'[data-la=toc]',t:'목차와 밑줄',d:'시리즈의 다른 화와 모아 둔 밑줄을 여기서 봐요.'},
    {s:'[data-la=look]',t:'보기 설정',d:'글꼴 · 줄 간격 · 말풍선 모양 · 밑줄 색을 바꿔요.'},
    {s:'#lpill',t:'아래 막대',d:'이전 · 다음 화, 북마크, 공유는 여기서. 연필은 편집이에요.',up:1}],
  series:[
    {s:'#lg .sract .lgbtn',t:'이어 보기',d:'마지막으로 읽은 화부터 바로 이어서 봐요.',up:1},
    {s:'#lg .srsort',t:'순서',d:'1화부터 / 최신화부터 목차 순서를 바꿔요.'},
    {s:'#lg .srv .lgbar [data-la=more]',t:'시리즈 편집',d:'⋯ → 편집에서 회차를 끌어서 순서를 바꾸고, 있는 로그를 넣어요.'}],
  lib:[
    {s:'#sheet [data-c=pick]',t:'한꺼번에 공개',d:'캐릭터 · 페어 · 시리즈 · 로그를 골라 한 번에 공개 설정을 바꿔요.'},
    {s:'#sheet [data-c=deco]',t:'서재 꾸미기',d:'배너 사진과 서재에 보여 줄 칸, 순서를 정해요.'}]
};
function screen(){
  if(q('#drawer.open')||(q('#tourOv')&&!q('#tourOv').hidden)||document.body.classList.contains('selon')||q('#pubv'))return '';
  const veil=q('#veil.open');
  if(veil)return q('#sheet [data-c=pick]')&&q('#sheet [data-c=deco]')?'lib':'';
  const lg=q('#lg.open');
  if(lg){if(q('#lg .srv')&&!q('#lg .srv.ed'))return q('#lg .sract')?'series':'';if(q('#lg .lgbar.vb [data-la=toc]')&&q('#lgbody .ln')&&!q('#lsel:not([hidden])'))return 'viewer';return ''}
  if(q('#pg.open'))return q('#pg [data-a=edit]')&&!q('#pg .pin.ed')?'page':'';
  const lgOn=q('#tabbar [data-a=kind][data-v=log].on');
  if(lgOn){if(q('[data-la=sview]'))return q('#grid [data-sr]')?'srshelf':'';return q('#lsort')&&q('#grid [data-log]')?'loglist':''}
  return q('#grid [data-open]')?'main':''}
// 이미 직접 눌러 본 버튼은 안내에서 건너뛰어요 (seen.did에 선택자로 기록)
const did=()=>seen.did||(seen.did={}),done=x=>!x.nd&&!!did()[x.s];
document.addEventListener('click',e=>{if(cur||!e.target.closest)return;let ch=false;
  Object.values(T).forEach(L=>L.forEach(x=>{if(!x.nd&&!did()[x.s]&&x.s.split(',').some(sel=>{try{return e.target.closest(sel)}catch(_){return false}})){did()[x.s]=1;ch=true}}));if(ch)saveSeen()},true);
let cur=null;
function close(){if(!cur)return;cur.els.forEach(e=>e.remove());cur=null}
function show(key){const list=T[key].filter(x=>!done(x)).filter(x=>{const el=[...document.querySelectorAll(x.s)].find(vis);return !!el||!x.opt});if(!list.length){seen[key]=1;saveSeen();return}
  cur={key,list,i:0,els:[]};step()}
function step(){const c=cur;c.els.forEach(e=>e.remove());c.els=[];
  while(c.i<c.list.length&&(done(c.list[c.i])||![...document.querySelectorAll(c.list[c.i].s)].some(vis)))c.i++;
  if(c.i>=c.list.length){seen[c.key]=1;if(c.key==='main')seen.main2=1;saveSeen();cur=null;return}
  const x=c.list[c.i],el=[...document.querySelectorAll(x.s)].find(vis),r=el.getBoundingClientRect(),pad=5;
  const ring=document.createElement('div');ring.className='cmr';Object.assign(ring.style,{left:r.left-pad+'px',top:r.top-pad+'px',width:r.width+pad*2+'px',height:r.height+pad*2+'px'});
  const n=c.list.length,last=c.i===n-1;
  const b=document.createElement('div');b.className='cmb'+(x.lt?' lt':'');b.setAttribute('role','dialog');
  b.innerHTML=`<b>${x.t}</b>${x.d}<div class="cmf"><span>${c.i+1} / ${n}</span><span class="sp"></span>${last?'':'<button data-cm="x">그만 보기</button>'}<button data-cm="n" class="pri">${last?'알겠어요':'다음'}</button></div>`;
  document.body.append(ring,b);c.els=[ring,b];
  const bw=b.offsetWidth,bh=b.offsetHeight,above=x.up||r.bottom+pad+12+bh>innerHeight-8;
  const lx=Math.min(Math.max(12,r.left+r.width/2-bw/2),innerWidth-bw-12),ty=above?Math.max(8,r.top-pad-bh-12):r.bottom+pad+12;
  b.style.left=lx+'px';b.style.top=ty+'px';b.classList.add(above?'dn':'upa');b.style.setProperty('--ax',Math.min(bw-22,Math.max(10,r.left+r.width/2-lx-6))+'px')}
document.addEventListener('click',e=>{if(!cur)return;const k=e.target.closest('[data-cm]');
  if(k){e.stopPropagation();e.preventDefault();if(k.dataset.cm==='n'){cur.i++;step()}else{Object.keys(T).forEach(t=>seen[t]=1);seen.off=1;saveSeen();close();if(typeof toast==='function')toast('안내를 모두 껐어요 · 사용법에서 다시 볼 수 있어요')}return}
  
  if(!e.target.closest('.cmb')){seen[cur.key]=1;if(cur.key==='main')seen.main2=1;saveSeen();close()}},true);
addEventListener('resize',()=>{if(cur)step()});
let scT=0;document.addEventListener('scroll',()=>{if(!cur)return;cancelAnimationFrame(scT);scT=requestAnimationFrame(()=>{if(cur)step()})},true);
const keyNow=()=>{const k=screen();return k==='main'&&seen.main&&!seen.main2?'main2':k};
setInterval(()=>{if(cur||seen.off)return;const k=keyNow();if(!k||seen[k]||!T[k])return;
  clearTimeout(window._cmT);window._cmT=setTimeout(()=>{if(!cur&&keyNow()===k&&!seen[k])show(k)},700)},900);
window.COACH={reset(){seen={};saveSeen();close();if(typeof toast==='function')toast('말풍선 안내를 다시 보여 드릴게요')}};
const css=document.createElement('style');css.textContent=`
.cmr{position:fixed;z-index:70;border-radius:14px;box-shadow:0 0 0 2px #111,0 0 0 5px rgba(255,255,255,.9);pointer-events:none;transition:all .15s}
.cmb{position:fixed;z-index:71;max-width:min(270px,calc(100vw - 24px));background:#111;color:#fff;border-radius:14px;padding:12px 14px 10px;font-size:13.5px;line-height:1.55;box-shadow:0 8px 24px rgba(0,0,0,.25);animation:cmIn .18s ease-out}
.cmb.lt{background:#fff;color:#111;box-shadow:0 8px 24px rgba(0,0,0,.2),0 0 0 1px #e6e6e6}
.cmb b{display:block;font-size:14px;margin-bottom:3px}
.cmb:after{content:'';position:absolute;width:12px;height:12px;background:inherit;transform:rotate(45deg);left:var(--ax)}.cmb.upa:after{top:-5px}.cmb.dn:after{bottom:-5px}
.cmf{display:flex;align-items:center;gap:6px;margin-top:9px;font-size:12px}.cmf>span:first-child{opacity:.6}.cmf .sp{flex:1}
.cmf button{border:0;background:none;color:inherit;opacity:.7;font-size:12px;padding:4px 6px}.cmf button.pri{opacity:1;font-weight:600;background:#fff;color:#111;border-radius:99px;padding:4px 12px}.cmb.lt .cmf button.pri{background:#111;color:#fff}
@keyframes cmIn{from{opacity:0;transform:translateY(4px)}}`;
document.head.appendChild(css);
})();
