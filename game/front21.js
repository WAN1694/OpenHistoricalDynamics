globalThis.Front21=(()=>{
function tick(s,id=''){
 if(s.frontDay===s.day)return
 s.frontDay=s.day
 const places=new Map(s.places.map(p=>[p.id,p])), skip=s.people.find(p=>p.id===id)?.org
 for(const o of s.orgs.filter(o=>Array.isArray(o.foes)&&o.id!==skip)){
  const d=s.people.find(p=>p.org===o.id&&p.rank15==='大名'&&!p.absent&&!p.dead19)
  if(!d||!s.places.some(p=>p.city&&p.owner===o.id))continue
  const all=s.armies.filter(a=>a.org===o.id&&a.men>0&&!a.dispersed19)
  const ready=all.filter(a=>!a.retreat&&!a.rest&&!a.battle19?.active&&a.men>=Math.max(300,600-s.day)&&a.grain>=a.men*12&&a.command?.cmd==='hold'&&!s.war15?.hold?.[a.at]&&places.get(a.at)?.owner===o.id&&!s.cmd14.orders.some(x=>x.army===a.id)).sort((a,b)=>b.men-a.men)
  if(!ready.length)continue
  const targets=s.places.filter(p=>p.city&&p.owner&&p.owner!==o.id&&!Treaty15.coop(s,d.id,s.people.find(q=>q.org===p.owner&&q.rank15==='大名')?.id))
  const marches=all.filter(a=>a.command?.cmd==='march'||a.battle19?.active)
  if(marches.length>=Math.max(2,Math.ceil(all.length/2)))continue
  const focus=targets.find(p=>p.id===o.focus21?.id&&s.day<=o.focus21.until)
  const legal=new Set(Command14.actions(s,d.id).map(x=>x.id))
  let best
  for(const a of ready){
   if(s.day<(a.retry21||0))continue
   const options=[]
   for(const p of targets){
    const path=V15.path(s,d,a.at,p.id)
    if(path.length<2||path.slice(1,-1).some(x=>places.get(x)?.owner&&places.get(x).owner!==o.id))continue
    let dest=p.id
    if(path.length>4)dest=path.slice(1,4).reverse().find(x=>places.get(x).owner===o.id)
    if(!dest)continue
    if(!legal.has('march|'+a.id+'|'+dest))continue
    const score=(p===focus?-24:0)+path.length*5+(o.foes.includes(p.owner)?0:8)-Math.min(7,a.men/200)+(a.last21===p.id?2:0)
    options.push({a,p,dest,score})
   }
   options.sort((x,y)=>x.score-y.score)
   if(options.length&&(!best||options[0].score<best.score))best=options[0]
  }
  if(!best)continue
  const {a,p,dest}=best
  if(!legal.has('march|'+a.id+'|'+dest)){
    a.retry21=s.day+7;continue
  }
  const res=Command14.act(s,d.id,'march|'+a.id+'|'+dest)
  a.retry21=s.day+7
  if(!res||res.includes('传令失败')||res.includes('待粮'))continue
  if(!focus)o.focus21={id:p.id,until:s.day+20}
  if(dest===p.id&&!o.foes.includes(p.owner)){
    const opp=s.orgs.find(q=>q.id===p.owner)
    o.foes.push(p.owner);if(!opp.foes.includes(o.id))opp.foes.push(o.id)
    s.events.push({at:p.id,day:s.day,org:o.id,topic:'开战',text:o.name+'向'+opp.name+'宣战',why:'向邻接领地发出进军令'})
  }
  a.last21=p.id
  ;(s.audit21??=[]).push({day:s.day,kind:dest===p.id?'出征':'移防',org:o.id,n:a.men,army:a.id,from:a.at,to:dest})
 }
}
return {tick}
})()
