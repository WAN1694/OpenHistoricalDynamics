// 1560 日程与认知投影
globalThis.V15=(()=>{
 const who=(s,id)=>s.people.find(p=>p.id===id)
 function rand(s){s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return s.seed/4294967296}
 function note(s,id,text,why,at,meta){
  const p=who(s,id);if(!p)return
  J18.mail(s,id,text,why,at||p.at,meta)
  p.heard.unshift({id:'v'+(++s.seq15),day:s.day,heard:s.day,topic:'事务',source:'经办记录',text,why,at:at||p.at,level:2,private:true})
 }
 function known(s,id){const p=who(s,id);return p?[...new Set([p.at,...p.roads.flat(),...p.heard.map(m=>m.at),...p.names||[],...Object.keys(p.register||{})].filter(Boolean))]:[]}
 function role(s,id){const p=who(s,id);if(!p?.rank15||p.absent)return ''
 return p.seat&&s.places.find(n=>n.id===p.seat)?.owner!==p.org?'':p.rank15}
 const loc={'尾张':[136.84,35.21],'三河':[137.16,34.96],'美浓':[136.75,35.42],'越前':[136.25,36.01],'北近江':[136.28,35.38],'南近江':[136.10,35.12],'山城':[135.75,35.02],'丹波':[135.34,35.19],'丹後‧若狹':[135.21,35.54],'大和‧伊賀':[135.82,34.66],'河內‧和泉':[135.55,34.45],'攝津':[135.48,34.76],'紀伊':[135.18,34.22]}
 function region(n){return n.region}
 // 以底图为参照的示意位置；尾张密集区拉开间距，行军仍按道路结算
 const anchors={
 p80:[136.84,35.21],p81:[136.99,35.064],p82:[136.92,35.31],p83:[136.94,35.19],
 p77:[137.18,34.945],p84:[136.78,35.45],p85:[136.67,35.36],p86:[136.57,35.41],
 p59:[136.31,36.01],p61:[136.08,35.66],p94:[136.28,35.46],p95:[136.27,35.26],p96:[136.24,35.37],p97:[136.16,35.15],p98:[135.87,35.09],p99:[136.27,35.01],
 p100:[135.82,34.71],p101:[135.65,34.61],p102:[135.8,34.61],p103:[136.12,34.77],p104:[135.69,34.92],p105:[135.75,35.02],p106:[135.56,35.02],p107:[135.27,35.07],p108:[135.12,35.3],p109:[135.19,35.54],p110:[135.36,34.46],p111:[135.66,34.73],p112:[135.59,34.53],p113:[135.51,34.69],p114:[135.59,34.87],p115:[135.4,34.79],p116:[135.17,34.23],p117:[135.99,33.73],
 p198:[135.99,35.62],p204:[137.095,34.946],p205:[136.89,35.116],p206:[136.653,35.48],p209:[136.15,35.385],p210:[136.13,35.24],p211:[135.9,34.663],p212:[135.808,34.954],p213:[135.47,35.064],p214:[135.74,35.48],p215:[135.456,34.543],p216:[135.57,34.636],p217:[135.115,34.303]}
 function map(s,id){
   const p=who(s,id),keys=new Set(known(s,id))
   const areas=s.places.filter(n=>keys.has(n.id)).map(n=>{
     const [lon,lat]=anchors[n.id]||loc[region(n)]
     const brief=p.register?.[n.id]
     return {id:n.id,name:n.name,city:n.city?n.name+'城':'',here:n.id===p.at,owner:brief?.owner,lord:brief?.lord,own:brief?.owner===p.org,
       x:((180+lon)*65536/360-57107)*1000/1010,y:((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*32768-25692)*550/565}
   })
   return {areas,roads:s.roads.filter(r=>p.roads.some(e=>e.includes(r.a)&&e.includes(r.b)))}
 }
 function record(s,p,n,day,source){
   p.register??={}
   if(p.register[n.id]?.day>day)return
   p.register[n.id]={day,source,owner:n.owner,lord:n.lord}
 }
 function reports(s){
   s.dispatches??=[]
   for(const p of s.people.filter(p=>p.rank15)){
     const n=s.places.find(n=>n.id===p.at)
     record(s,p,n,s.day,'在地')
     for(const a of s.armies.filter(a=>a.org===p.org&&!a.merged21&&!a.dispersed19&&a.task!=='覆没'&&p.rank15==='大名')){
       const site=s.places.find(n=>n.id===a.at),off=s.people.find(q=>q.army===a.id)
       const sg=s.war15.siege[a.at]
       const state=sg?.org===a.org?'围攻 '+sg.progress+' / '+sg.need:a.task
       const key=[p.id,off?.id,a.at,state,a.men,site.owner].join()
       if(!off||a.reportKey===key)continue
       const road=path(s,p,a.at,p.at)
       if(!road.length)continue
       a.reportKey=key
       s.dispatches.push({to:p.id,day:s.day,eta:s.day+road.slice(1).reduce((d,k,i)=>d+(s.roads.find(r=>r.a===k&&r.b===road[i]||r.b===k&&r.a===road[i])?.days||1),0),at:site.id,lord:site.lord,owner:site.owner,off:off.id,army18:a.id,
         text:off.name+'报 · '+site.name+'，'+state+'，'+(site.city?(s.orgs.find(o=>o.id===site.owner)?.name||'不明')+'旗，':'')+'兵 '+a.men+'，粮 '+a.grain+' 份'})
     }
   }
   s.dispatches=s.dispatches.filter(m=>{
     if(s.day<m.eta)return true
     const p=who(s,m.to)
     record(s,p,{...m,id:m.at},m.day,'军报')
     p.lastOfficer??={}
     if(!(p.lastOfficer[m.off]?.day>m.day))p.lastOfficer[m.off]={day:m.day,at:m.at,army21:m.army18}
     const unit=s.armies.find(u=>u.id===m.army18)
     if(unit)J18.log(s,unit,'军报送达',p.name+'收到第 '+m.day+' 日来报 · '+m.text,m.at)
     note(s,p.id,m.text,'第 '+m.day+' 日发自前线，按已知道路传递。',m.at,{cat:'军报',sender:m.off,observed:m.day})
     return false
   })
 }
 function start(seed=Date.now()){
  const s=Run14.start();s.seed=seed>>>0;s.seq15=0;s.duties=[];s.depots={};s.traces=[]
  for(const o of s.orgs.filter(o=>o.foes)){
   const p=s.people.find(p=>p.org===o.id&&p.head&&!p.post);if(!p)continue
   p.rank15='大名';
   for(const n of s.places.filter(v=>v.owner===o.id||o.foes.includes(v.owner)))record(s,p,n,0,'开局舆图')
   p.names=s.places.filter(n=>n.city||n.town).map(n=>n.id)
   // 原作地点广为人知。开局军籍只收本家与已交战各方。
   const seen=new Set([o.at]);for(let depth=0;depth<4;depth++)for(const r of s.roads.filter(r=>!r.minor&&(seen.has(r.a)||seen.has(r.b)))){
    if(!p.roads.some(t=>t.includes(r.a)&&t.includes(r.b)))p.roads.push([r.a,r.b])
    seen.add(r.a);seen.add(r.b)
   }
   for(const n of s.places.filter(n=>n.city&&['山城','北近江','南近江','攝津','丹波','河內‧和泉'].includes(n.region)))p.names.push(n.id)
   const a=s.armies.find(a=>a.org===o.id);a.command={cmd:'hold'}
   const roster=new Map()
   for(const n of s.places.filter(n=>n.owner===o.id&&n.lord&&n.id!==o.at)){
    const lord=WORLD.cities[+n.id.slice(1)].lord
    if(lord===WORLD.cities[+o.at.slice(1)].lord||roster.has(lord))continue
    roster.set(lord,n.id)
    const q=who(s,'c14_local_'+n.id);if(!q)continue
    // 转用占位人物，不增人口。国主为本版地方委任试设。
    q.rank15=s.places.filter(v=>v.lord===n.lord).length>1?'国主':'城主'
    record(s,q,n,0,'任所');q.seat=n.id;q.name=n.lord;q.job=q.post=q.rank15;q.org=o.id
    Circles14.met(s,p.id,q.id)
   }
  }
  // 不把里役改为城主后遗漏原户群的代表
  for(const q of s.people.filter(p=>p.seat))s.people.push({id:'village_'+q.at,job:'里役',post:'里役',name:q.at.slice(1)+'号里役',org:'',home:'',at:q.at,roads:q.roads.slice(),heard:q.heard.slice(),head:false})
  for(const q of s.people.filter(p=>p.rank15)){
   const clerk={id:'clerk_'+q.id,name:'代官'+(s.people.length+1),post:'属官',job:'属官',home:'',at:q.at,org:q.org,roads:q.roads.filter(e=>e.includes(q.at)),heard:q.heard.filter(m=>!m.private&&m.at===q.at),head:false,serves:q.id}
   s.people.push(clerk)
  }
  s.offices=[]
  Circles14.init(s)
  for(const p of s.people.filter(p=>p.serves))Circles14.met(s,p.serves,p.id)
  for(const h of s.homes)if(h.group)h.workers=Math.min(90,h.pop)
  for(const n of s.places)if(n.pop)n.timber=40
  for(const p of s.people)if(p.army)p.techs=['筑垒']
  Camp15.init(s);Treaty15.init(s)
  Bonds15.init(s);Aim15.init(s);s.time17=0;s.trips=[];s.councils={};Staff17.init(s);Staff17.tick(s)
  for(const p of s.people.filter(x=>x.rank15))for(const q of s.people){
   if(q===p||!p.org||q.org!==p.org)continue
   if(q.serves===p.id||p.rank15==='大名'&&(q.rank15||q.post||q.army)||q.post==='粮吏'&&q.at===p.seat)
    s.circles14.rel[[p.id,q.id].sort().join(':')] ||= 1
  }
  return s
 }
 function next(s,player=''){
  const snap=J18.before(s)
  for(const a of s.armies){
   if(Bridge19.controlsArmy(s,a)||a.dispersed19||!a.men)continue
   const d=s.depots[a.at]
   if(d?.org===a.org&&d.grain>0&&a.grain<a.men*(a.command?.cmd==='march'&&!a.rest&&!a.retreat?8:4)){
    const load=Math.min(d.grain,a.men*8-a.grain)
    a.grain+=load;d.grain-=load;J18.log(s,a,'补给','地方仓支出 '+load+' 份，余 '+d.grain)
    s.events.push({at:a.at,org:a.org,day:s.day,topic:'军粮',text:a.name+'取地方仓粮'+load+'份',why:'出征备粮或随粮不足四日。'})
   }
  }
  Aim15.tick(s,player);Run14.next(s);Camp15.tick(s);Treaty15.tick(s);War15.tick(s);J18.after(s,snap);Duty15.tick(s);Bonds15.tick(s);Social14.sync(s)
  for(const q of [...s.people,...s.homes,...s.orgs])if(q.heard?.length>50)q.heard.length=50
  for(const a of s.armies){
    const off=s.people.find(p=>p.army===a.id)
    if(!off)continue
    for(const p of s.people.filter(p=>p.org===a.org&&p.rank15)){
      if(p.at===a.at)continue
      const forward=s.people.find(q=>q.at===a.at&&q.org===p.org&&q.post==='属官'&&q.serves===p.id&&Circles14.knows(s,p.id,q.id))
      if(!forward)continue
      const pathBack=path(s,p,a.at,p.at)
      if(!pathBack.length||p.lastOfficer?.[off.id]?.at===a.at)continue
      s.mail??=[]
      if(!s.mail.some(m=>m.id===p.id&&m.off===off.id))s.mail.push({id:p.id,off:off.id,at:a.at,day:s.day,eta:s.day+pathBack.length-1,text:forward.name+'报，'+a.name+'在'+s.places.find(n=>n.id===a.at).name+'，兵'+a.men+'，粮'+a.grain})
    }
  }
  s.mail=(s.mail||[]).filter(m=>{
    if(s.day<m.eta)return true
    const p=who(s,m.id);p.lastOfficer??={}
    if(!(p.lastOfficer[m.off]?.day>m.day)){
      p.lastOfficer[m.off]={day:m.day,at:m.at,army21:m.army18}
      note(s,m.id,m.text,'第'+m.day+'日经办人见到本阵。',m.at)
    }
    return false
  })
  for(const x of [...s.offices]){
    const p=who(s,x.agent), lord=who(s,x.by)
    if(!p||!lord||s.trips.some(t=>t.person===p.id))continue
    if(x.returnAt && s.day>=x.returnAt){if(x.accept)record(s,lord,{id:x.to,owner:p.org,lord:x.localLord},x.started,'赴任回报');x.known=x.reply;note(s,x.by,x.reply,'地方回报',x.to);delete x.returnAt}
    if(x.done){
      const n=s.places.find(v=>v.id===p.at)
      if(!x.accept||p.at!==x.to||n.owner!==p.org)continue
      for(const o of s.orders.filter(t=>t.org===p.org&&!t.handler&&t.status==='待回应')){
        const h=s.homes.find(h=>h.id===o.home&&h.handler===p.id&&h.at===p.at)
        if(!h)continue
        o.handler=p.id
        const text=p.name+'经手'+n.name+'的请粮单，索粮'+o.amount+'份。'
        note(s,p.id,text,'户群此前已接纳经办人。',p.at)
        s.events.push({at:p.at,day:s.day,topic:'经办',text,home:h.id,org:p.org,actors:[p.id],why:'本户实际接单。'})
      }
      continue
    }
    const n=s.places.find(v=>v.id===p.at)
    if(p.at!==x.to){
      const step=path(s,lord,p.at,x.to)[1]
      if(step){p.at=step;continue}
    }
    x.done=true;x.started=s.day;x.localLord=n.lord
    const at=s.places.find(v=>v.id===p.at)
    x.accept=p.at===x.to&&at.owner===p.org
    x.reply=at.name+(x.accept?'已接任，负责当地请粮单。':'未能接任，地方未认可。')
    x.returnAt=s.day+Math.max(1,path(s,lord,p.at,lord.at).length-1)
    note(s,p.id,x.reply,'当地交涉',p.at)
    if(x.accept){
      for(const old of s.offices.filter(v=>v!==x&&v.to===x.to&&v.by===x.by&&v.accept)){
        note(s,old.agent,'新任已到，原职解除。','私人关系保留。',old.to)
        s.offices.splice(s.offices.indexOf(old),1)
      }
      const rep=s.people.find(r=>r.at===p.at&&r.post==='里役')
      if(rep)Circles14.met(s,p.id,rep.id)
      for(const h of s.homes.filter(h=>h.at===p.at&&h.ties.includes(p.org)))h.handler=p.id
    }
  }
  for(const q of s.queries||[])if(q.day===s.day)note(s,q.by,q.text,'催问时的进度，可能已经过时。',q.at)
  reports(s)
  return s
 }
 function path(s,p,a,b){
   const queue=[[a]],seen=new Set([a])
   for(const t of queue){const k=t.at(-1);if(k===b)return t
    for(const e of p.roads)if(e.includes(k))for(const v of e)if(!seen.has(v)){seen.add(v);queue.push(t.concat(v))}}
   return []
 }
 function appoint(s,by,agent,to){
   const p=who(s,by),q=who(s,agent)
   if(!role(s,by))return '暂无任命权。'
   if(agent&&(s.offices.some(x=>x.agent===agent&&(!x.done||x.accept))||p.register?.[to]?.owner!==p.org||!s.places.find(n=>n.id===to)?.city||s.treaty15.letters.some(l=>l.carrier===agent&&['carrying','waiting','stalled'].includes(l.status))||!q||q.post!=='属官'||(q.serves&&q.serves!==by)||q.org!==p.org||q.at!==p.at||!path(s,p,p.at,to).length||!Circles14.knows(s,by,agent)||s.duties.some(t=>!t.done&&t.agent===agent)))return '人手或已知路径不合。'
   const replace=x=>x.by===by&&x.to===to&&(!agent||!x.accept)
   for(const old of s.offices.filter(replace)){
    for(const h of s.homes)if(h.handler===old.agent&&h.at===old.to)delete h.handler
    note(s,old.agent,'地方经办已撤换。','原先相识及私人约定保留。',old.to)
  }
  s.offices=s.offices.filter(x=>!replace(x))
   if(agent)s.offices.push({by,agent,to,known:'候报'})
   const text=agent?'已委任'+q.name+'，候地方回报。':'已撤任，既有交情仍在。'
   note(s,by,text,'任命不转移私人往来。',to);return text
 }
 function ask(s,by,t){
   s.queries=(s.queries||[]).filter(q=>q.day>s.day)
   if(s.queries.some(q=>q.id===t.id))return '已有人在路上。'
   const a=who(s,t.agent)
   s.queries.push({id:t.id,by,day:s.day+Math.max(1,path(s,who(s,by),who(s,by).at,a.at).length),at:a.at,text:a.name+'此前在'+s.places.find(n=>n.id===a.at).name+'，'+t.status})
   return '已遣人催问。'
 }
 return {path,appoint,ask,start,next,known,role,rand,map,note,region}
})()
