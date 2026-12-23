globalThis.arrive17=(s,t)=>t.tag.startsWith('letter:')?Letter17.arrive(s,t):Council17.arrive(s,t)
globalThis.Turn17=(()=>{
 function step(s,id,interactive=false){
  if(!(s.time17%4)&&globalThis.Front21){
    Govern21.tick(s);Logistics21.tick(s);Cadre21.tick(s);Drill21.tick(s);Front21.tick(s,id)
  }
  Bridge19.bindPlayer(s,id)
  Bridge19.step(s)
  const phase=s.time17%4
  const hourly=interactive && (phase===1||phase===2) && Object.keys(s.battles19||{}).length>0
  Bridge19.step(s,true,hourly)
  if(hourly && (s.hour22||0)<5 && Object.values(s.battles19).some(b=>b.d20?.sub22)){
    s.hour22=(s.hour22||0)+1
    return
  }
  s.hour22=0
  s.time17++
  Trip17.tick(s);Council17.tick(s)
  if(!(s.time17%4)){
    V15.next(s,id)
    Staff17.tick(s)
    for(const c of Object.values(s.councils))for(const x of c.guests)
      if(['已到','在场'].includes(x.state)&&s.people.find(q=>q.id===x.id)?.at!==c.at)x.state='离席'
  }
  Bridge19.step(s)
 }
 function day(s,id){for(let i=0;i<4;i++)step(s,id)}
 function points(s,id){
  const p=s.people.find(q=>q.id===id)
  if(!V15.role(s,id))return []
  const rows=Trip17.points(s,id)
  function add(a,b,kind,name,near=false){
    if(!a||!b||a===b||!near&&![a,b].some(k=>p.register?.[k]?.owner===p.org)||!p.roads.some(e=>e.includes(a)&&e.includes(b)))return
    rows.push({a,b,kind,name,t:(s.time17%4)/4})
  }
  for(const a of s.armies.filter(x=>x.org===p.org)){
    const near=p.at===a.at
    if(!near&&p.register?.[a.at]?.owner!==p.org)continue
    const name=a.name+' · '+a.men+'人'
    const len=rows.length
    const b=a.retreat||a.command?.cmd==='back'?a.history.at(-1):a.command?.route?.[0]
    if(!a.rest&&(Levy17.ready(s,a)||a.retreat))add(a.at,b,'军队',name,near)
    if(rows.length===len)rows.push({a:a.at,b:a.at,kind:'军队',name,t:0,still:true})
  }
  for(const t of s.duties.filter(t=>!t.done&&t.by===id&&t.route)){
    const q=s.people.find(q=>q.id===t.agent)
    if(q&&t.next<=s.day+1)add(q.at,t.route[t.pos+1],'属官',q.name+' · '+t.kind)
  }
  for(const x of s.offices.filter(x=>x.by===id&&!x.done)){
    const q=s.people.find(q=>q.id===x.agent)
    if(q)add(q.at,V15.path(s,p,q.at,x.to)[1],'属官',q.name+' · 赴任')
  }
  for(const x of s.cmd14?.orders||[])if(x.by===id)add(x.at,V15.path(s,p,x.at,x.goal)[1],'信使','传令')
  return rows
 }
 return {step,day,points}
})()
