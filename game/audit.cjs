require('./load19')
for(const n of ['intel20','brain20','adapter20','govern21','logistics21','cadre21','drill21','front21'])require('./'+n)
const seed=+process.argv[2], max=+process.argv[3],s=V15.start(seed),cs=s.places.filter(p=>p.city),houses=s.orgs.filter(o=>o.foes),own=cs.map(p=>p.owner)
const seen=new WeakSet(),ev=new WeakSet(),errors=new Set(),stats={},changes=[],kinds={},seenLog=new WeakSet(),mode=process.argv[4]||'bot'
const player=mode==='nobu'?'nobu':''
let playerOrders=0,denied=0,opening='',lastCheck=0
const stopped=new Set()
function commandFlags(){
 if(s.time17%4===3||!player||s.people.find(q=>q.id===player)?.dead19)return
 for(const b of Object.values(s.battles19||{}))for(const u of b.units){
  if(!u.present||!u.manual||!Bridge19.canLead(s,player,s.armies.find(a=>a.id===u.id)))continue
  const ids=b.flags.filter(f=>f.unit===u.id&&f.present!==false&&f.men>0&&f.morale>0&&!f.task&&!f.lost&&!f.routed20&&!f.carried20&&!(f.brokenUntil>b.tick)).map(f=>f.id)
  if(!ids.length)continue
  const res=Bridge19.order(s,{place:b.place,unit:u.id,ids,op:'assign',task:u.side==='A'?'attack':'guard',target:b.place})
  if(res.ok)playerOrders++;else if(denied++<3)console.log('拒令',res.reason)
 }
}
const trace={byCause:{},max:0,at:0,winner:'',house:{},first:{},cross:[],reports:[],losses:{},repeats:0}
const traceSeen=new WeakSet(),undo={},lastBy={},counts=new Map()
function inspect(day){
 for(const entry of s.bridge19Log||[]){
  if(traceSeen.has(entry))continue
  traceSeen.add(entry)
  if(/异常|未形成战场/.test(entry.text))errors.add(entry.text)
 }
 const live=s.armies.filter(a=>a.men>0&&!a.dispersed19)
 const total=live.reduce((t,a)=>t+a.men,0)
 if(total>lastCheck&&day>0)errors.add('非征募增兵 '+day+' '+(total-lastCheck))
 if(live.some(a=>!Number.isInteger(a.men)||!Number.isFinite(a.grain)||a.drill21>100||a.drill21<0))errors.add('非法军队状态')
 let winner='',bound=0
 for(const h of houses){
  const owned=cs.filter(p=>p.owner===h.id&&!s.war15?.hold?.[p.id]).length
  const a=live.filter(a=>a.org===h.id)
  if(owned>bound){winner=h.id;bound=owned}
  const row=(trace.house[h.id]??={peak:0,maxMen:0,maxArmies:0,emptyDays:0,maxTraining:0})
  row.peak=Math.max(row.peak,owned)
  row.maxMen=Math.max(row.maxMen,a.reduce((t,v)=>t+v.men,0))
  row.maxArmies=Math.max(row.maxArmies,a.length)
  row.maxTraining=Math.max(row.maxTraining,...a.map(v=>v.drill21||0))
  if(owned&&!a.length)row.emptyDays++
 }
 if(bound>trace.max){trace.max=bound;trace.at=day;trace.winner=winner}
 if(day%30===0){
  const idle=live.filter(a=>!a.retreat&&!a.battle19?.active&&a.men>=100&&!s.people.some(p=>p.army===a.id&&!p.dead19))
  if(idle.length)trace.cross.push([day,idle.map(a=>a.id)])
 }
 if(day%365===0)trace.reports.push([day,winner,bound,total,live.length,s.armies.length,s.people.length])
}
let battle=0,stable=0
for(const o of houses)stats[o.id]={name:o.name,start:own.filter(x=>x===o.id).length}
function check(){
 const men=s.armies.reduce((t,a)=>t+a.men,0),workers=s.homes.reduce((t,h)=>t+(h.workers||0),0)
 return men+workers
}
function snapshot(){
 for(const o of houses){
 const a=s.armies.filter(a=>a.org===o.id&&a.men>0&&!a.dispersed19),x=stats[o.id]
 x.c=own.filter(y=>y===o.id).length;x.best=Math.max(x.best||0,x.c);x.m=a.reduce((t,v)=>t+v.men,0);x.a=a.length;x.h=a.filter(a=>a.hunger>0).length
 }
 if(process.env.PROFILE21){
  const active=Object.values(s.battles19||{})
  const archive=s.battleArchive19||[]
  const entries=(items,key)=>items.reduce((sum,b)=>sum+(b[key]?.length||0),0)
  const counters=Object.fromEntries(Object.entries(s).filter(([key,value])=>Array.isArray(value)).map(([key,value])=>[key,value.length]))
  console.log('PROFILE',s.day,JSON.stringify({counters,active:active.map(b=>[b.place,b.tick,b.flags.length,b.log.length,b.reports.length,b.snapshots.length]),archive:archive.length,archivedReports:entries(archive,'reports'),archivedLogs:entries(archive,'log'),archivedSnapshots:entries(archive,'snapshots'),snapshotContacts:[...active,...archive].reduce((sum,b)=>sum+b.snapshots.reduce((n,snap)=>n+(snap.contacts?.length||0),0),0)}))
 }
 console.log('DAY',s.day,'battles',battle,'flips',changes.length,own.map(x=>x.slice(1)).join('.'),houses.map(o=>[stats[o.id].c,stats[o.id].m,stats[o.id].h].join('/')).join(' '),'errors',errors.size,'MB',Math.round(process.memoryUsage().heapUsed/1048576))
}
snapshot()
for(let day=0;day<max;day++){
 
 Govern21.tick(s);const old=check();Logistics21.tick(s);Cadre21.tick(s);Drill21.tick(s);if(player&&day===0){
  Bridge19.bindPlayer(s,player)
  opening=Command14.act(s,player,'march|a19|p77')
  console.log('冈崎',opening)
 }
 // The player campaign uses a scripted commander after the opening.
 Front21.tick(s,player&&day<=15?player:'')
 lastCheck=s.armies.filter(a=>a.men>0&&!a.dispersed19).reduce((t,a)=>t+a.men,0);if(check()!==old)errors.add('muster mismatch')
 for(let j=0;j<4;j++){
 commandFlags();Turn17.step(s,player)
 if(s.time17!==day*4+j+1)throw Error('time')
 for(const b of Object.values(s.battles19||{})){
 if(!seen.has(b)){seen.add(b);battle++}
 for(let i=b.log.length-1;i>=0;i--){let l=b.log[i];if(seenLog.has(l))break;seenLog.add(l);if(/异常/.test(l.kind))errors.add(l.text)}
 }
 cs.forEach((p,i)=>{if(own[i]!==p.owner){const former=lastBy[p.id]
 if(former&&former.org===p.owner&&s.time17-former.time<=4)trace.repeats++
 lastBy[p.id]={time:s.time17,org:own[i]}
 const why=s.war15?.hold?.[p.id]?'夺取':'控制反转'
 trace.byCause[why]=(trace.byCause[why]||0)+1
 changes.push([s.time17,p.id,own[i],p.owner,!!s.war15?.hold?.[p.id]]);own[i]=p.owner}})
 }
 for(let i=(s.audit21||[]).length-1;i>=0;i--){const e=s.audit21[i];if(ev.has(e))break;ev.add(e);const x=stats[e.org];if(x){x[e.kind]=(x[e.kind]||0)+1
 if(e.mode==='补任')x.refit=(x.refit||0)+1; if(e.kind==='提拔')x[e.source]=(x[e.source]||0)+1
 if(e.kind==='征募')x.enlisted=(x.enlisted||0)+e.n
 if(e.kind==='训练')x.cost=(x.cost||0)+e.cost
 }}
 for(const a of s.armies)if(!(a.men>=0&&a.grain>=0))errors.add('negative '+a.id)
 inspect(s.day);if(!Object.keys(s.war15?.hold||{}).length&&new Set(own).size===1&&own[0]&&!Object.keys(s.battles19||{}).length)stable++;else stable=0
 if(s.day%180===0)snapshot()
 
 if(stable>=30&&!s.armies.some(a=>a.org!==own[0]&&a.men>0&&!a.dispersed19))break
 if(day%30===0){
  for(const a of s.armies)if(a.men>0&&!a.dispersed19&&!a.retreat&&!a.battle19?.active&&a.hunger>30)stopped.add(a.id)
  if(s.homes.some(h=>h.grain<0||h.workers<0||h.enlisted17>h.pop))errors.add('户粮或人口')
 }
 if(process.env.END21&&Date.now()>=Number(process.env.END21))break
}
snapshot()
require('fs').writeFileSync('diag-'+(process.env.LABEL21||'')+mode+'-'+seed+'.json',JSON.stringify({homes:s.homes.map(({at,pop,workers,grain,enlisted17})=>({at,pop,workers,grain,enlisted17})),armies:s.armies,places:cs,chief:s.people.filter(p=>p.rank15==='大名'),org:houses,off:s.people.filter(p=>p.army).map(p=>[p.id,p.army,p.at,!!p.dead19]),hold:s.war15.hold,orders:s.cmd14.orders,b:Object.keys(s.battles19||{})}))
console.log(JSON.stringify({seed,mode,trace,playerOrders,denied,opening,stopped:stopped.size,day:s.day,stable,battle,stats,errors:[...errors].slice(0,10),changes}))

