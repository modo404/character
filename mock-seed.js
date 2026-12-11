/* 시안 확인용 예시 데이터 (mockup 브랜치에만). 비어 있을 때 한 번만 넣어요 */
(function(){const K='characterDrawerBlocks.v1';if(localStorage.getItem(K))return;const now=Date.now(),D=86400000;
const it=(id,o)=>Object.assign({id,kind:'char',name:'',sub:'',color:'',folders:[],created:now-5*D,updated:now-D},o);
const items=[
 it('c1',{name:'도현',sub:'말수 적은 경호원',color:'#8fa3b8',updated:now-2*D}),
 it('c2',{name:'서윤',sub:'밤에만 여는 서점 주인',color:'#c9a98c',updated:now-3*D}),
 it('c3',{name:'이안',sub:'기억을 잃은 음악가',color:'#a7b89a',updated:now-4*D}),
 it('n1',{name:'레온',sub:'기사단장',npc:true,color:'#b48a8a',np:[{k:'나이',v:'29'}]}),
 it('n2',{name:'하람',sub:'서점 단골',npc:true,color:'#9a8fb4'}),
 it('p1',{kind:'pair',name:'',sub:'비 오는 날의 약속',members:[{ref:'c1'},{ref:'n1'}],updated:now-D/2}),
 it('p2',{kind:'pair',name:'',sub:'책갈피 사이',members:[{ref:'c2'},{ref:'n2'}],updated:now-2*D})];
localStorage.setItem(K,JSON.stringify({folders:[],items,templates:[],favs:['c1'],pub:{}}));
localStorage.setItem(K+'.tour','1');localStorage.setItem(K+'.coach',JSON.stringify({off:1,main:1,main2:1,loglist:1,srshelf:1,page:1,viewer:1,series:1,lib:1}));
localStorage.setItem(K+'.logs.ui',JSON.stringify({sort:'upd'}));
localStorage.setItem(K+'.logs',JSON.stringify([{id:'l1',title:'비 온 뒤',refs:['p1'],pre:'비가 그친 뒤의 골목은 조용했다.',created:now-3*D,updated:now-3*D},{id:'l2',title:'첫 손님',refs:['p2'],pre:'문이 열리는 소리에 서윤은 고개를 들었다.',created:now-2*D,updated:now-D/3}]));
})();
