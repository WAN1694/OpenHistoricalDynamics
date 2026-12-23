// 测试20/drill21.js
globalThis.Drill21=(()=>{
'use strict'
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0}
const int=v=>Math.floor(num(v))
const clampDrill=v=>Math.max(0,Math.min(100,int(v)))
const byId=(a,b)=>{const x=String(a.id),y=String(b.id);return x<y?-1:x>y?1:0}
const DAILY_RECRUIT=24
const TRAIN_GAIN=5
const KEEP_LABOR=0.35
const KEEP_FOOD_DAYS=2
const role=(s,id)=>{try{return !!(V15&&typeof V15.role==='function'&&V15.role(s,id))}catch(_){return false}}
const state=s=>{let st=s.drill21;if(!st||typeof st!=='object'||Array.isArray(st))st=s.drill21={day:null};return st}
const daimyoOf=(s,org)=>(s.people||[]).find(p=>p&&p.org===org&&p.rank15==='大名'&&!p.absent&&role(s,p.id))
const homesAt=(s,org,at)=>(s.homes||[]).filter(h=>h&&h.group&&h.at===at&&Array.isArray(h.ties)&&h.ties.includes(org))
const labor=homes=>{let cap=0,cur=0;for(const h of homes){cap+=Math.max(0,Math.min(90,num(h.pop)));cur+=Math.max(0,num(h.workers))}return {cap,cur}}
const officerAt=(s,org,a,at)=>(s.people||[]).find(p=>p&&p.army===a.id&&p.org===org&&p.at===at)
function freeOfficer(s,id){
 return !(s.trips||[]).some(t=>t&&t.person===id)&&!(s.duties||[]).some(t=>t&&!t.done&&t.agent===id)
}
function recruit(s,org,day,audit){
 const daimyo=daimyoOf(s,org.id);if(!daimyo||daimyo.dead19)return
 const cities=(s.places||[]).filter(n=>n&&n.city&&n.owner===org.id).sort(byId)
 for(const city of cities){
  const homes=homesAt(s,org.id,city.id);if(!homes.length)continue
  const armies=(s.armies||[]).filter(a=>a&&a.org===org.id&&a.at===city.id&&!a.merged21&&!a.dispersed19&&num(a.men)>=0&&!a.battle19?.active&&!a.retreat&&num(a.rest)<=0&&a.command?.cmd!=='march'&&a.command?.cmd!=='back').sort(byId)
  for(const a of armies){
   const {cap,cur}=labor(homes)
   const byReserve=Math.max(0,Math.min(cur-Math.ceil(cap*KEEP_LABOR),Math.floor(city.pop*0.035)-armies.reduce((t,x)=>t+x.men,0)))
   if(byReserve<1)continue
   const r=officerAt(s,org.id,a,city.id);if(!r||r.dead19||!freeOfficer(s,r.id))continue
   let supply=7
   try{supply=Math.max(1,int(Levy17.days(s,daimyo,r.at)))}catch(_){}
   let rows=[]
   try{rows=Levy17.source(s,r,supply)||[]}catch(_){rows=[]}
   let byGrain=0
   for(const row of rows)if(row&&row[1]>0)byGrain+=row[1]
   const count=Math.floor(Math.min(DAILY_RECRUIT,byReserve,byGrain))
   if(count<1)continue
   const before=num(a.men)
   try{Levy17.muster(s,daimyo.id,r.id,count,supply)}catch(_){continue}
   const after=num(a.men)
   if(Math.abs(after-before-count)>1e-9)continue
   a.drill21=Math.floor(clampDrill(a.drill21)*before/after);audit.push({day,org:org.id,kind:'征募',army:a.id,n:count,place:city.id,menBefore:before,menAfter:after,supply,grain:count*supply})
  }
 }
}
function train(s,org,day,audit){
 if(!daimyoOf(s,org.id))return
 const armies=(s.armies||[]).filter(a=>a&&a.org===org.id).sort(byId)
 for(const a of armies){
  const d=clampDrill(a.drill21)
  if(a.drill21!==d)a.drill21=d
  if(d>=100)continue
  const men=int(a.men);if(men<=0)continue
  const place=(s.places||[]).find(n=>n&&n.id===a.at)
  if(!place||place.owner!==org.id)continue
  const cmd=a.command?.cmd
  if(a.battle19?.active||a.retreat||num(a.rest)>0||num(a.hunger)>0||cmd==='march'||cmd==='back')continue
  const off=officerAt(s,org.id,a,a.at)
  if(!off||!freeOfficer(s,off.id))continue
  const grain=Math.max(0,num(a.grain))
  const avail=Math.floor(grain)-KEEP_FOOD_DAYS*men
  if(avail<1)continue
  const maxGain=Math.floor(avail*20/men)
  const gain=Math.min(TRAIN_GAIN,100-d,maxGain)
  if(gain<1)continue
  const cost=Math.ceil(men*gain/20)
  if(cost<1||cost>avail)continue
  a.grain=grain-cost
  a.drill21=d+gain
  audit.push({day,org:org.id,kind:'训练',army:a.id,n:men,place:place.id,drillBefore:d,drillAfter:a.drill21,gain,cost,grainBefore:grain,grainAfter:a.grain})
 }
}
function tick(s){
 if(!s||typeof s!=='object')return s
 for(const k of ['places','orgs','people','armies','homes'])if(!Array.isArray(s[k]))return s
 const st=state(s),day=int(s.day)
 if(st.day===day)return s
 st.day=day
 if(!Array.isArray(s.audit21))s.audit21=[]
 const audit=s.audit21
 const orgs=(s.orgs||[]).filter(o=>o&&o.id).sort(byId)
 for(const org of orgs){
  recruit(s,org,day,audit)
  train(s,org,day,audit)
 }
 return s
}
return {tick}
})()
