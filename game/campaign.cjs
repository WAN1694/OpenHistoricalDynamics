require('./load19')
for(const n of ['intel20','brain20','adapter20','govern21','logistics21','cadre21','drill21','front21'])require('./'+n)
const seed=+process.argv[2], max=+process.argv[3],s=V15.start(seed),cs=s.places.filter(p=>p.city),houses=s.orgs.filter(o=>o.foes),own=cs.map(p=>p.owner)
const seen=new WeakSet(),ev=new WeakSet(),errors=new Set(),stats={},changes=[],kinds={},seenLog=new WeakSet(),mode=process.argv[4]||'bot'
const player=mode==='nobu'?'nobu':''
let playerOrders=0,denied=0,opening='',lastCheck=0
const stopped=new Set()
function commandFlags(){
 if(!player||s.people.find(q=>q.id===player)?.dead19)return
 for(const b of Object.values(s.battles19||{}))for(const u of b.units){
  if(!u.present||!u.manual||!Bridge19.canLead(s,player,s.armies.find(a=>a.id===u.id)))continue
  const ids=b.flags.filter(f=>f.unit===u.id&&f.present!==false&&f.men>0&&f.morale>0&&!f.task&&!f.lost&&!f.routed20&&!f.carried20&&!(f.brokenUntil>b.tick)).map(f=>f.id)
  if(!ids.length)continue
  const res=Bridge19.order(s,{place:b.place,unit:u.id,ids,op:'assign',task:u.side==='A'?'attack':'guard',target:b.place})
  if(res.ok)playerOrders++;else if(denied++<3)console.log('拒令',res.reason)
 }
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
 console.log('DAY',s.day,'battles',battle,'flips',changes.length,own.map(x=>x.slice(1)).join('.'),houses.map(o=>[stats[o.id].c,stats[o.id].m,stats[o.id].h].join('/')).join(' '),'errors',errors.size,'MB',Math.round(process.memoryUsage().heapUsed/1048576))
}
snapshot()
for(let day=0;day<max;day++){
 
 Govern21.tick(s);const old=check();Logistics21.tick(s);Cadre21.tick(s);Drill21.tick(s);if(player&&day===0){
  Bridge19.bindPlayer(s,player)
  opening=Command14.act(s,player,'march|a19|p77')
  console.log('冈崎',opening)
 }
 Front21.tick(s,player&&day<=15?player:'')
 if(check()!==old)errors.add('muster mismatch')
 for(let j=0;j<4;j++){
 commandFlags();Turn17.step(s,player)
 if(s.time17!==day*4+j+1)throw Error('time')
 for(const b of Object.values(s.battles19||{})){
 if(!seen.has(b)){seen.add(b);battle++}
 for(let i=b.log.length-1;i>=0;i--){let l=b.log[i];if(seenLog.has(l))break;seenLog.add(l);if(/异常/.test(l.kind))errors.add(l.text)}
 }
 cs.forEach((p,i)=>{if(own[i]!==p.owner){changes.push([s.time17,p.id,own[i],p.owner,!!s.war15?.hold?.[p.id]]);own[i]=p.owner}})
 }
 for(let i=(s.audit21||[]).length-1;i>=0;i--){const e=s.audit21[i];if(ev.has(e))break;ev.add(e);const x=stats[e.org];if(x)x[e.kind]=(x[e.kind]||0)+1}
 for(const a of s.armies)if(!(a.men>=0&&a.grain>=0))errors.add('negative '+a.id)
 if(!Object.keys(s.war15?.hold||{}).length&&new Set(own).size===1&&own[0]&&!Object.keys(s.battles19||{}).length)stable++;else stable=0
 if(s.day%180===0)snapshot()
 
 if(stable>=30)break
 if(day%30===0){
  for(const a of s.armies)if(a.men>0&&!a.dispersed19&&!a.retreat&&!a.battle19?.active&&a.hunger>30)stopped.add(a.id)
  if(s.homes.some(h=>h.grain<0||h.workers<0||h.enlisted17>h.pop))errors.add('户粮或人口')
 }
 if(process.env.END21&&Date.now()>=Number(process.env.END21))break
}
snapshot()
require('fs').writeFileSync('diag-'+mode+'-'+seed+'.json',JSON.stringify({homes:s.homes.map(({at,pop,workers,grain,enlisted17})=>({at,pop,workers,grain,enlisted17})),armies:s.armies,places:cs,chief:s.people.filter(p=>p.rank15==='大名'),org:houses,hold:s.war15.hold,orders:s.cmd14.orders,b:Object.keys(s.battles19||{})}))
console.log(JSON.stringify({seed,mode,playerOrders,denied,opening,stopped:stopped.size,day:s.day,stable,battle,stats,errors:[...errors].slice(0,10),changes}))

