globalThis.Staff17=(()=>{
'use strict';
const P=(s,id)=>(s.people||[]).find(p=>p&&p.id===id);
const N=v=>Number.isFinite(+v)?+v:0;
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function link(s,a,b){Circles14.met(s,a,b)}
function lords(s,at){
 const place=s.places.find(n=>n&&n.id===at);
 const local=s.people.find(p=>p&&p.seat===at&&p.rank15)||s.people.find(p=>p&&p.at===at&&p.rank15==='大名')||null;
 const org=place&&place.owner||local&&local.org||'';
 const lord=s.people.find(p=>p&&p.org===org&&p.rank15==='大名')||s.people.find(p=>p&&p.org===org&&p.head&&!p.post)||null;
 return {local,lord,org};
}
function note(s,st,id,text,why,at){
 const p=P(s,id);if(!p)return;
 if(!Array.isArray(p.heard))p.heard=[];
 J18.mail(s,id,text,why,at,{cat:'政务'})
 p.heard.unshift({id:'s17_'+(++st.seq),day:N(s.day)|0,heard:N(s.day)|0,topic:'事务',source:'经办记录',text,why,at:at||p.at,level:2,private:true});
 if(p.heard.length>50)p.heard.length=50;
}
function create(s,st,at){
 const taken=new Set(s.people.map(p=>p&&p.id));
 let id='s17_'+at,n=2;while(taken.has(id))id='s17_'+at+'_'+(n++);
 let max=0;
 for(const p of s.people){const m=/^属官(\d+)$/.exec(p&&p.name||'');if(m)max=Math.max(max,+m[1]);}
 const L=lords(s,at);
 const roads=s.roads.filter(r=>r&&(r.a===at||r.b===at)).map(r=>r.a===at?[at,r.b]:[r.b,at]);
 const p={id,name:'属官'+(max+1),at,job:'粮务属官',org:L.org,home:'',head:false,post:'粮吏',heard:[],roads,follow:''};
 s.people.push(p);
 if(L.local)link(s,L.local.id,id);
 if(L.lord)link(s,L.lord.id,id);
 return {id,at,groups:[],lord:L.lord?L.lord.id:'',local:L.local?L.local.id:'',day:-1,lines:[]};
}
function init(s){
 if(!s||typeof s!=='object')return s;
 s.people||=[];s.homes||=[];s.places||=[];s.roads||=[];
 let st=s.staff17;
 if(!st||typeof st!=='object')st=s.staff17={v:1,seq:0,items:[],byGroup:{}};
 st.v=1;st.seq=Number.isFinite(st.seq)?st.seq:0;
 if(!Array.isArray(st.items))st.items=[];
 if(!st.byGroup||typeof st.byGroup!=='object')st.byGroup={};
 const items=st.items;
 for(const p of s.people)if(p&&p.post==='粮吏'&&p.job==='粮务属官'&&!items.some(x=>x.id===p.id))
  items.push({id:p.id,at:p.at,groups:[],lord:'',local:'',day:-1,lines:[]});
 for(let i=items.length-1;i>=0;i--){const it=items[i],p=P(s,it.id);if(!p||p.post!=='粮吏'||p.job!=='粮务属官')items.splice(i,1);}
 const gb=new Map();
 for(const h of s.homes)if(h&&h.group&&h.id!=null){if(!gb.has(h.at))gb.set(h.at,[]);gb.get(h.at).push(h.id);}
 const by={},used=new Set();st.byGroup=by;
 for(const it of items){
  const p=P(s,it.id);
  if(p.at!==it.at){it.at=p.at;it.groups=[];}
  const valid=new Set(gb.get(it.at)||[]);
  it.groups=Array.isArray(it.groups)?it.groups.filter(g=>valid.has(g)&&!used.has(g)&&(used.add(g),true)):[];
  for(const g of it.groups)by[g]=it.id;
  it.lines=Array.isArray(it.lines)?it.lines.filter(x=>typeof x==='string').slice(-8):[];
  it.day=Number.isFinite(it.day)?it.day:-1;
  const L=lords(s,it.at);
  if(!it.lord&&L.lord)it.lord=L.lord.id;
  if(!it.local&&L.local)it.local=L.local.id;
  if(L.lord)link(s,L.lord.id,it.id);
  if(L.local)link(s,L.local.id,it.id);
 }
 for(const [at,gs] of gb){
  let offs=items.filter(it=>it.at===at);
  if(!offs.length){const it=create(s,st,at);items.push(it);offs=[it];}
  for(const g of gs){
   if(has(by,g))continue;
   let best=offs[0];
   for(const it of offs)if(it.groups.length<best.groups.length)best=it;
   best.groups.push(g);by[g]=best.id;
  }
 }
 for(const it of items)if(!it.lines.length)it.lines=['分管'+it.groups.length+'户群。'];
 return s;
}
function tick(s){
 if(!s||typeof s!=='object')return s;
 if(!s.staff17||!Array.isArray(s.staff17.items))init(s);
 const st=s.staff17,day=N(s.day)|0;
 for(const it of st.items){
  if(it.day===day)continue;
  const o=P(s,it.id);if(!o||o.at!==it.at)continue;
  const hs=(it.groups||[]).map(g=>s.homes.find(h=>h&&h.id===g)).filter(h=>h&&h.at===it.at);
  let pop=0,grain=0,bad=0;
  for(const h of hs){pop+=Math.max(0,N(h.pop));grain+=Math.max(0,N(h.grain));if(N(h.hunger)>0)bad++;}
  const days=pop>0?Math.floor(grain/pop):0;
  it.ledger||={}
  for(const x of s.orders)if(it.groups.includes(x.home))it.ledger[x.id]={created:x.created,amount:x.amount,paid:x.paid}
  for(const k in it.ledger)if(it.ledger[k].created<=day-30)delete it.ledger[k]
  const bills=Object.values(it.ledger)
  const levy=bills.length?'，近月征单'+bills.length+'笔，应交'+bills.reduce((n,x)=>n+N(x.amount),0)+'份，已交'+bills.reduce((n,x)=>n+N(x.paid),0)+'份':'，近月无征单'
  const line=`第${day}日粮账：${hs.length}户群，口${pop}，存粮${grain}份，可支${days}日`+(bad?`，缺粮${bad}群`:'')+levy+'。';
  it.day=day;
  it.lines=(Array.isArray(it.lines)?it.lines:[]).concat(line).slice(-8);
  note(s,st,it.id,line,'收本地粮账。',it.at);
  const to=[it.lord,it.local].filter((x,i,a)=>x&&a.indexOf(x)===i);
  for(const id of to)if(P(s,id)?.at===it.at&&P(s,id).org===o.org&&bad)note(s,st,id,o.name+'报：'+line,'粮吏汇报本地粮账。',it.at);
 }
 return s;
}
function view(s,id,at){
 if(!s||typeof s!=='object')return [];
 const st=s.staff17;if(!st||!Array.isArray(st.items))return [];
 const p=P(s,id);if(!p)return [];
 const city=at==null?p.at:at,out=[];
 for(const it of st.items){
  if(it.at!==city)continue;
  const o=P(s,it.id);if(!o||o.at!==it.at)continue;
  if(p.org!==o.org||!(id===it.lord||id===it.local||id===o.id))continue;
  const hs=(it.groups||[]).map(g=>s.homes.find(h=>h&&h.id===g)).filter(h=>h&&h.at===city);
  const pop=hs.reduce((n,h)=>n+Math.max(0,N(h.pop)),0);
  const lines=Array.isArray(it.lines)?it.lines.filter(x=>typeof x==='string'):[];
  out.push({id:o.id,name:o.name,pop,groups:hs.length,lines:p.at===it.at?lines.slice():[]});
 }
 return out;
}
return {init,tick,view};
})();