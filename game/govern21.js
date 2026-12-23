globalThis.Govern21=(()=>{
 function tick(s){
  if(s.governDay21===s.day)return
  s.governDay21=s.day
  // 将已有人口中尚未报到的劳力分批登记。上限为户人口的十分之一，征募仍从当期可用劳力扣减。
  if(s.day>0&&s.day%30===0)for(const h of s.homes.filter(h=>h.group)){
   const room=Math.floor(h.pop/10)-(h.enlisted17||0)-h.workers
   const n=Math.max(0,Math.min(room,90-h.workers,Math.ceil(h.pop/1100)))
   if(n){h.workers+=n;(s.audit21??=[]).push({day:s.day,kind:'登记',home:h.id,n})}
  }
  const houses=s.orgs.filter(o=>Array.isArray(o.foes))
  const ids=new Set(houses.map(o=>o.id))
  for(const o of houses){
   const old=s.people.find(q=>q.org===o.id&&q.rank15==='大名')
   const hasLand=s.places.some(n=>n.city&&n.owner===o.id)
   for(const a of s.armies.filter(a=>a.org===o.id&&!a.merged21&&!a.battle19?.active&&!a.dispersed19)){
     if(!a.men&&s.places.find(n=>n.id===a.at)?.owner!==o.id){
       a.dispersed19=true;a.task='失去驻地'
     }else if(!hasLand&&a.men&&a.hunger>=5){
       a.dispersed19=true;a.task='断粮溃散';a.command=null
       ;(s.audit21??=[]).push({day:s.day,org:o.id,kind:'无城断粮溃散',army:a.id,n:a.men})
     }
   }
   if(!old?.dead19)continue
   const deputy=s.people.find(q=>q.org===o.id&&q.post&&!q.army&&!q.dead19&&!q.absent&&!q.follow&&s.places.some(n=>n.id===q.at&&n.owner===o.id&&!s.war15?.hold?.[n.id])&&!s.trips.some(t=>t.person===q.id))
   if(!deputy)continue
   old.rank15='';old.head=false
   Object.assign(deputy,{head:true,rank15:'大名',post:'',job:'当主',seat:'',register:{...old.register},roads:old.roads.slice(),lastOfficer:{...old.lastOfficer}})
   for(const q of s.people.filter(q=>q.org===o.id&&q.army&&!q.dead19))Circles14.met(s,deputy.id,q.id)
   ;(s.audit21??=[]).push({day:s.day,org:o.id,kind:'继任',at:deputy.at,from:old.id,to:deputy.id})
  }
  for(const a of s.armies){
   if(a.dispersed19||a.merged21||a.retreat||a.battle19?.active||!a.men)continue
   if(!a.command&&a.at===a.base&&s.places.some(p=>p.id===a.at&&p.owner===a.org))a.command={cmd:'hold'}
   if(a.command?.cmd==='march'&&a.task==='待粮'&&a.at===a.base&&a.hunger>2)a.command={cmd:'hold'}
  }
  for(const p of s.places){
   if(!p.city||!ids.has(p.owner)||s.war15?.hold?.[p.id]||s.battles19?.[p.id])continue
   const o=houses.find(o=>o.id===p.owner)
   const chief=s.people.find(x=>x.rank15==='大名'&&x.org===p.owner&&!x.dead19)
   if(!chief)continue
   if(!s.battles19?.[p.id]){
    const here=s.armies.filter(a=>a.org===o.id&&a.at===p.id&&a.men>0&&!a.retreat&&!a.dispersed19&&!a.battle19?.active&&!a.rest&&a.command?.cmd==='hold'&&!s.cmd14.orders.some(x=>x.army===a.id)).sort((a,b)=>b.men-a.men)
    const lead=here[0]
    for(const sub of here.slice(1)){
     if(sub.men>=300||lead.men+sub.men>1800||sub.id==='a'+o.id.slice(1))continue
     lead.drill21=Math.floor(((lead.drill21||0)*lead.men+(sub.drill21||0)*sub.men)/(lead.men+sub.men))
     lead.men+=sub.men;lead.grain+=sub.grain
     ;(lead.sources17??=[]).push(...(sub.sources17||[]))
     ;(s.audit21??=[]).push({kind:'合编',org:o.id,army:lead.id,from:sub.id,n:sub.men,grain:sub.grain,day:s.day})
     sub.men=sub.grain=0;sub.sources17=[];sub.merged21=lead.id;sub.task='合编';sub.command=null
     for(const off of s.people.filter(q=>q.army===sub.id))off.army=''
    }
   }
   for(const k of p.links){
    const t=s.places.find(v=>v.id===k)
    if(t?.town&&chief.roads.some(e=>e.includes(k)&&e.includes(p.id)))for(const r of s.roads.filter(r=>!r.minor&&(r.a===k||r.b===k)))
      if(!chief.roads.some(e=>e.includes(r.a)&&e.includes(r.b)))chief.roads.push([r.a,r.b])
   }
   if(!p.admin21)p.admin21=p.owner
   if(p.admin21!==p.owner){
    const old=p.admin21
    for(const h of s.homes.filter(h=>h.group&&h.at===p.id)){
      h.ties=h.ties.filter(v=>v!==old)
      if(!h.ties.includes(o.id))h.ties.push(o.id)
    }
    p.admin21=o.id
    ;(s.audit21??=[]).push({kind:'接管',org:o.id,at:p.id,old,day:s.day})
   }
   for(const road of s.roads)if(!road.minor&&(road.a===p.id||road.b===p.id)&&!chief.roads.some(e=>e.includes(road.a)&&e.includes(road.b)))chief.roads.push([road.a,road.b])
   for(const a of s.armies)if(a.org===p.owner&&a.at===p.id&&!a.retreat&&!a.dispersed19&&a.command?.cmd==='hold'&&a.base!==a.at&&!a.rest){
    a.base=a.at;a.history=[]
    ;(s.audit21??=[]).push({kind:'移驻',org:a.org,army:a.id,at:a.at,day:s.day})
   }
  }
 }
 return {tick}
})()
