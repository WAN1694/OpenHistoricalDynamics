globalThis.Trip17=(()=>{
'use strict';
const KINDS=new Set(['信使','领主','属官']);
const who=(s,id)=>((s&&Array.isArray(s.people)?s.people:[]).find(p=>p&&p.id===id));
const key=(a,b)=>{a=String(a);b=String(b);return a<b?a+'|'+b:b+'|'+a};
function ensure(s){
  if(!Array.isArray(s.trips))s.trips=[];
  s.seq17=s.seq17|0;
  const n=Number(s.time17);
  s.time17=Number.isFinite(n)?n:0;
}
function build(s,p,from,to){
  const known=new Set();
  for(const e of (p.roads||[]))if(e&&e.length>1&&e[0]!=null&&e[1]!=null)known.add(key(e[0],e[1]));
  const adj=new Map();
  const add=(u,v,d)=>{if(!adj.has(u))adj.set(u,[]);adj.get(u).push({to:v,d});};
  for(const r of (s.roads||[])){
    if(!r||r.a==null||r.b==null||r.a===r.b)continue;
    if(!known.has(key(r.a,r.b)))continue;
    const d=Number(r.days)*4;
    if(!(d>0))continue;
    add(r.a,r.b,d);add(r.b,r.a,d);
  }
  if(!adj.has(from)||!adj.has(to))return null;
  const prev=new Map([[from,null]]),q=[from];
  for(let i=0;i<q.length;i++){
    const u=q[i];
    if(u===to)break;
    for(const e of adj.get(u)||[])if(!prev.has(e.to)){
      prev.set(e.to,{from:u,d:e.d});q.push(e.to);
    }
  }
  if(!prev.has(to))return null;
  const edges=[];
  for(let cur=to;cur!==from;){
    const pe=prev.get(cur);
    edges.push({a:pe.from,b:cur,d:pe.d});
    cur=pe.from;
  }
  edges.reverse();
  let cum=0;
  for(const e of edges){cum+=e.d;e.e=cum;}
  return edges;
}
function send(s,d){
  if(!s||!d)return null;
  ensure(s);
  const {from,to,by,kind}=d;
  if(from==null||to==null||from===to||!KINDS.has(kind))return null;
  const bp=who(s,by);
  if(!bp)return null;
  const pid=d.person==null?'':d.person;
  let p=null;
  if(pid){
    p=who(s,pid);
    if(!p)return null;
    if(s.trips.some(t=>t.person===pid))return null;
    if(p.at!=null&&p.at!==from)return null;
  }
  let elapsed=0
  const route=d.reverse17?d.reverse17.slice().reverse().map(e=>({a:e.b,b:e.a,d:e.d,e:elapsed+=e.d})):build(s,bp,from,to);
  if(!route||!route.length)return null;
  const t={
    ...d,id:'t17_'+(++s.seq17),from,to,by,
    org:d.org==null?(bp.org==null?'':bp.org):d.org,
    kind,person:pid,tag:d.tag==null?'':String(d.tag),
    route,start:s.time17,leg:0
  };
  if(p&&p.at==null)p.at=from;
  delete t.reverse17;s.trips.push(t);
  return t;
}
function locate(t,now){
  const el=now-t.start;
  if(el<0)return {i:0,t:0};
  for(let i=0;i<t.route.length;i++){
    const e=t.route[i];
    if(el<e.e){
      const k=Math.max(0,Math.min(1,(el-(e.e-e.d))/e.d));
      return {i,t:k};
    }
  }
  return null;
}
function tick(s){
  if(!s)return s;
  ensure(s);
  const now=s.time17;
  for(const t of s.trips.slice()){
    if(!t||!Array.isArray(t.route)||s.trips.indexOf(t)<0)continue;
    while(t.leg<t.route.length&&now-t.start>=t.route[t.leg].e){
      const e=t.route[t.leg];
      if(t.person){
        const p=who(s,t.person);
        if(p){p.at=e.b;if(!p.roads.some(r=>r.includes(e.a)&&r.includes(e.b)))p.roads.push([e.a,e.b])}
      }
      t.leg++;
    }
    if(t.leg>=t.route.length){
      const i=s.trips.indexOf(t);
      if(i>=0)s.trips.splice(i,1);
      if(typeof globalThis.arrive17==='function')globalThis.arrive17(s,t);
    }
  }
  return s;
}
function points(s,id){
  if(!s||!Array.isArray(s.trips))return [];
  const v=who(s,id);
  const org=v&&v.org!=null?v.org:id;
  const n=Number(s.time17),now=Number.isFinite(n)?n:0;
  const out=[];
  for(const t of s.trips){
    if(!v?.rank15||!t||t.org!==org||!Array.isArray(t.route)||!t.route.length)continue;
    const pos=locate(t,now);
    if(!pos)continue;
    const e=t.route[pos.i];
    if(![e.a,e.b].some(k=>v.register?.[k]?.owner===org))continue;const p=t.person?who(s,t.person):null;
    out.push({kind:t.kind,name:p&&p.name!=null?p.name:t.kind,a:e.a,b:e.b,t:pos.t});
  }
  return out;
}
return {send,tick,points};
})();