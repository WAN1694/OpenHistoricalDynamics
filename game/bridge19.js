;(function(root){
'use strict'
const A='A', D='D'
const num=(v,d=0)=>{const n=Number(v);return Number.isFinite(n)?n:d}
const byId=(arr,id)=>(arr||[]).find(x=>x&&String(x.id)===String(id))
const hasId=(arr,id)=>Array.isArray(arr)&&arr.some(x=>String(x)===String(id))
const nowTick=s=>{
  const t=Number(s&&s.time17)
  if(Number.isFinite(t))return Math.trunc(t)
  return Math.trunc(num(s&&s.day)*4)
}
const placeOf=(s,id)=>byId(s&&s.places,id)
const armyOf=(s,id)=>byId(s&&s.armies,id)
const orgOf=(s,id)=>byId(s&&s.orgs,id)
const personOf=(s,id)=>byId(s&&s.people,id)

function ensure(s){
  if(!s||typeof s!=='object')return s
  if(!s.battles19||typeof s.battles19!=='object'||Array.isArray(s.battles19))s.battles19={}
  if(!s.bridge19meta||typeof s.bridge19meta!=='object'||Array.isArray(s.bridge19meta))s.bridge19meta={}
  if(!Array.isArray(s.battleArchive19))s.battleArchive19=[]
  if(!Array.isArray(s.bridge19Log))s.bridge19Log=[]
  if(!s.war15||typeof s.war15!=='object')s.war15={}
  if(!s.war15.hold||typeof s.war15.hold!=='object'||Array.isArray(s.war15.hold))s.war15.hold={}
  if(!s.war15.siege||typeof s.war15.siege!=='object'||Array.isArray(s.war15.siege))s.war15.siege={}
  if(!Array.isArray(s.war15.records))s.war15.records=[]
  return s
}
function bl(s,at,text,extra){
  ensure(s)
  const e=Object.assign({day:Math.trunc(num(s.day)),tick:nowTick(s),at,text},extra||{})
  s.bridge19Log.push(e)
  if(s.bridge19Log.length>240)s.bridge19Log.shift()
  return e
}
function jlog(s,a,kind,text,at){
  try{
    const J=root.J18
    if(J&&typeof J.log==='function')J.log(s,a,kind,text,at||(a&&a.at))
  }catch(_){}
}
function hashStr(str){
  let h=2166136261
  for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}
  return h>>>0
}
function mix32(x){
  x=(x>>>0)
  x^=x>>>16;x=Math.imul(x,0x7feb352d)
  x^=x>>>15;x=Math.imul(x,0x846ca68b)
  x^=x>>>16
  return x>>>0
}
function seedFor(s,placeId,tick){
  const base=(Number(s.seed)||1)>>>0
  return mix32(base^hashStr(String(placeId))^Math.imul((tick|0)+1,2654435761))>>>0
}
function playerInfo(s){
  let id='',org=''
  if(s&&s.player19){id=String(s.player19);org=s.playerOrg||s.player19Org||''}
  else{
    const raw=s&&s.player
    if(typeof raw==='string')id=raw
    else if(raw&&typeof raw==='object'){id=raw.id||'';org=raw.org||''}
    if(!id)id=(s&&(s.playerId||s.player19))||''
    if(!org)org=(s&&(s.playerOrg||s.player19Org))||''
  }
  const p=personOf(s,id)
  if(p&&p.org)org=p.org
  return {id:String(id||''),org:String(org||'')}
}
function areFoes(s,x,y){
  if(!x||!y||String(x)===String(y))return false
  const X=orgOf(s,x),Y=orgOf(s,y)
  return !!(hasId(X&&X.foes,y)||hasId(Y&&Y.foes,x))
}
function isCastle(pl){
  return !!(pl&&(pl.city||pl.castle||pl.fort||(Array.isArray(pl.walls19)&&pl.walls19.length)))
}
function isBrokenWall(w){
  if(!w)return false
  const hp=Number(w.hp)
  if(Number.isFinite(hp)&&hp<=0)return true
  const st=String(w.status||w.state||'')
  return ['已破','破','broken','destroyed','breached','down'].includes(st)
}
function tenshuBroken(b){
  const w=(b&&Array.isArray(b.walls)?b.walls:[]).find(x=>/天守|tenshu/i.test(String(x.name||x.id||'')))
  return !!w&&isBrokenWall(w)
}
function needHold(s,pl){
  const strong=(s.orgs||[]).some(o=>o&&String(o.at)===String(pl.id)&&Array.isArray(o.foes))
  return strong?90:((num(pl.pop)>0||num(pl.koku)>0)?36:12)
}
function routeTo(s,from,to){
  if(!from||!to)return []
  if(String(from)===String(to))return [from]
  const adj=new Map()
  for(const r of s.roads||[]){
    if(!r||r.a==null||r.b==null)continue
    const a=String(r.a),b=String(r.b)
    if(!adj.has(a))adj.set(a,[])
    if(!adj.has(b))adj.set(b,[])
    adj.get(a).push(b);adj.get(b).push(a)
  }
  const src=String(from),dst=String(to)
  const prev=new Map([[src,null]]),q=[src]
  for(let i=0;i<q.length;i++){
    const cur=q[i]
    if(cur===dst)break
    for(const nx of adj.get(cur)||[]){
      if(prev.has(nx))continue
      prev.set(nx,cur);q.push(nx)
    }
  }
  if(!prev.has(dst))return []
  const out=[]
  for(let cur=dst;cur!=null;cur=prev.get(cur))out.push(cur)
  out.reverse()
  return out
}
function controlsArmy(s,a){
  if(!s||!a||!a.battle19||!a.battle19.active)return false
  return true
}
function releaseDead(s,a){
  a.men=0
  a.retreat=true
  a.command=null
  a.rest=0
  a.task='覆没'
  a.battle19=null
  a.bridge19Retreat=false
  a.bridge19RetreatDay=null
}
function setupRetreat(s,a,placeId,why){
  if(!a)return
  const home=placeOf(s,a.base)
  let route=home?.owner===a.org && home.id!==placeId?routeTo(s,placeId,home.id):[]
  if(route.length<2)route=s.places.filter(p=>p.id!==placeId&&p.owner===a.org).map(p=>routeTo(s,placeId,p.id)).filter(r=>r.length>1).sort((a,b)=>a.length-b.length)[0]||[]
  const base=route.at(-1)||placeId
  if(route.length>1)a.base=base
  a.dispersed19=!route.length
  a.retreat=true
  a.command=null
  a.rest=0
  a.task='受阻'
  a.retreatTo=base
  a.history=route.length>1?route.slice(1).reverse():[]
  a.bridge19Retreat=true
  a.bridge19RetreatDay=Math.trunc(num(s.day))
  a.battle19=null
  jlog(s,a,'退兵',(why?why+'：':'')+'由'+(placeOf(s,placeId)?.name||placeId)+'退向'+(placeOf(s,base)?.name||base),a.at)
}
function releaseField(s,a,placeId,why){
  a.battle19=null
  if(a.men>0)setupRetreat(s,a,placeId,why)
  else releaseDead(s,a)
}
function present(s,placeId){
  const out=[]
  for(const a of s.armies||[]){
    if(!a||String(a.at)!==String(placeId))continue
    const o=orgOf(s,a.org)
    if(!o)continue
    if(a.retreat||a.dispersed19||a.bridge19Retreat||!(num(a.men)>0))continue
    if(placeOf(s,placeId)?.owner!==a.org&&(a.hunger||!(a.grain>0)))continue
    if(controlsArmy(s,a))continue
    out.push(a)
  }
  return out
}
function findPair(s,armies){
  for(let i=0;i<armies.length;i++)for(let j=i+1;j<armies.length;j++){
    if(areFoes(s,armies[i].org,armies[j].org))return {def:armies[i].org,atk:armies[j].org}
  }
  return null
}
function situation(s,placeId){
  const pl=placeOf(s,placeId)
  if(!pl)return null
  const all=present(s,placeId)
  if(!all.length)return null
  const owner=pl.owner||''
  let def=''
  const attackers=new Set()
  if(owner && (isCastle(pl)||all.some(a=>a.org===owner))){
    def=owner
    for(const a of all)if(areFoes(s,a.org,owner))attackers.add(a.org)
    if(!attackers.size){
      const pair=findPair(s,all)
      if(!pair)return null
      def=pair.def
      for(const a of all)if(areFoes(s,a.org,def))attackers.add(a.org)
    }
  }else{
    const pair=findPair(s,all)
    if(!pair)return null
    def=pair.def
    for(const a of all)if(areFoes(s,a.org,def))attackers.add(a.org)
  }
  const atk=[...attackers].filter(x=>x&&String(x)!==String(def))
  if(!atk.length)return null
  const castle=isCastle(pl)&&owner===def
  const hasDef=all.some(a=>String(a.org)===String(def))
  if(!castle&&!hasDef)return null
  return {defenderOrg:def,attackers:atk,ownerOrg:owner,castle:!!castle}
}
function sideFor(s,meta,orgId){
  if(!orgId)return null
  if(String(orgId)===String(meta.defenderOrg))return D
  if(meta.attackers.some(x=>String(x)===String(orgId)))return A
  if(areFoes(s,orgId,meta.defenderOrg))return A
  if(meta.attackers.some(x=>areFoes(s,orgId,x)))return D
  return null
}
function restoreWalls(b,saved){
  if(!Array.isArray(saved)||!saved.length)return
  if(!Array.isArray(b.walls))b.walls=saved.map(w=>Object.assign({},w))
  for(const w of b.walls){
    const old=saved.find(x=>String(x.name)===String(w.name)||(x.id!=null&&String(x.id)===String(w.id)))
    if(old)for(const k of Object.keys(old))w[k]=old[k]
  }
}
function persistWalls(s,placeId,b){
  const pl=placeOf(s,placeId)
  if(pl&&isCastle(pl)&&b&&Array.isArray(b.walls)&&b.walls.length){
    pl.walls19=b.walls.map(w=>Object.assign({},w))
  }
}
function castleSpec(s,pl,placeId){
  if(!isCastle(pl))return null
  const spec={trial:!pl.walls19,name:String(pl.city||pl.name||placeId)}
  if(Array.isArray(pl.walls19)&&pl.walls19.length)spec.walls=pl.walls19.map(w=>Object.assign({},w))
  return spec
}
function joinUnit(s,b,meta,placeId,a,side,tick){
  const key=String(a.id)
  if(meta.units[key])return false
  if(!root.Battle19||typeof root.Battle19.join!=='function')return false
  const pin=playerInfo(s)
  const off=(s.people||[]).find(p=>p&&String(p.army)===String(a.id))
  const manual=canLead(s,pin.id,a)
  const unit={
    id:a.id,
    side,
    men:Math.max(0,Math.floor(num(a.men))),
    food:Math.max(0,num(a.grain)*2),
    leader:(off&&off.name)||a.name||String(a.id),
    manual
  }
  let r
  try{r=root.Battle19.join(b,unit)}
  catch(err){bl(s,placeId,'Battle19.join 异常：'+((err&&err.message)||err),{unit:a.id});return false}
  if(r===false||(r&&r.ok===false)){
    bl(s,placeId,'部曲加入被拒：'+((r&&r.reason)||'未详'),{unit:a.id})
    return false
  }
  for(const f of b.flags)if(f.unit===a.id)f.drill21=Math.max(0,Math.min(100,num(a.drill21)||0))
  meta.units[key]={org:a.org,side,manual,leaderId:(off&&off.id)||'',joinedTick:tick,left:false}
  a.battle19={place:placeId,unitId:a.id,side,active:true}
  a.bridge19Retreat=false
  a.bridge19RetreatDay=null
  bl(s,placeId,(side===A?'攻方':'守方')+' '+a.name+' 加入（'+unit.men+'人）',{unit:a.id,side})
  return true
}
function joinArrivals(s,b,meta,placeId,tick){
  for(const a of s.armies||[]){
    if(!a||String(a.at)!==String(placeId))continue
    if(a.retreat||a.dispersed19||a.bridge19Retreat||!(num(a.men)>0))continue
    if(placeOf(s,placeId)?.owner!==a.org&&(a.hunger||!(a.grain>0)))continue
    if(a.battle19&&a.battle19.active)continue
    const key=String(a.id)
    if(meta.units[key])continue
    const side=sideFor(s,meta,a.org)
    if(!side)continue
    if(side===A&&!meta.attackers.some(x=>String(x)===String(a.org)))meta.attackers.push(a.org)
    joinUnit(s,b,meta,placeId,a,side,tick)
  }
}
function startBattle(s,placeId,sit,tick){
  const pl=placeOf(s,placeId)
  if(!pl)return null
  if(!root.Battle19||typeof root.Battle19.create!=='function'||typeof root.Battle19.join!=='function')return null
  const saved=Array.isArray(pl.walls19)?pl.walls19.map(w=>Object.assign({},w)):[]
  const castle=sit.castle?castleSpec(s,pl,placeId):null
  let b
  try{
    b=root.Battle19.create({place:placeId,castle,tick,seed:seedFor(s,placeId,tick)})
  }catch(err){
    bl(s,placeId,'Battle19.create 异常：'+((err&&err.message)||err))
    return null
  }
  if(!b||typeof b!=='object')return null
  if(!b.battles19&&!Array.isArray(b.units))b.units=[]
  if(!Array.isArray(b.flags))b.flags=[]
  if(!Array.isArray(b.walls))b.walls=[]
  if(!Array.isArray(b.log))b.log=[]
  if(!Array.isArray(b.snapshots))b.snapshots=[]
  if(!Array.isArray(b.reports))b.reports=[]
  if(b.result===undefined)b.result=null
  if(!Number.isFinite(Number(b.tick)))b.tick=tick
  if(castle&&saved.length)restoreWalls(b,saved)
  const meta={
    place:placeId,
    defenderOrg:sit.defenderOrg,
    ownerAtStart:pl.owner||'',
    attackers:sit.attackers.slice(),
    castle:!!castle,
    units:{},
    startedTick:tick
  }
  s.battles19[placeId]=b
  s.bridge19meta[placeId]=meta
  if(s.war15&&s.war15.siege)delete s.war15.siege[placeId]
  joinArrivals(s,b,meta,placeId,tick)
  if(!(b.units||[]).length){
    delete s.battles19[placeId]
    delete s.bridge19meta[placeId]
    bl(s,placeId,'未形成战场：无部曲成功加入')
    return null
  }
  bl(s,placeId,'战场建立：'+(pl.name||placeId),{castle:!!castle,defender:sit.defenderOrg,attackers:sit.attackers.slice()})
  return {b,meta}
}
function syncUnits(s,b,meta,placeId){
  const seen=new Set()
  for(const u of Array.from(b.units||[])){
    if(!u)continue
    const key=String(u.id)
    const rec=meta.units[key]
    if(!rec||rec.left)continue
    seen.add(key)
    const a=armyOf(s,u.id)
    if(!a)continue
    a.fought19=Math.floor((b.tick-1)/4);if(Number.isFinite(Number(u.men)))a.men=Math.max(0,Math.floor(Number(u.men)))
    if(Number.isFinite(Number(u.food)))a.grain=Math.max(0,Number(u.food))/2
    const gone=u.present===false||u.left===true||u.retreated===true||u.out===true||u.withdrawn===true
    if(gone&&!rec.left&&!b.result){
      rec.left=true
      releaseField(s,a,placeId,'撤回')
    }
  }
  if(b.result)return
  for(const key of Object.keys(meta.units)){
    const rec=meta.units[key]
    if(rec.left||seen.has(key))continue
    const a=armyOf(s,key)
    if(!a)continue
    rec.left=true
    releaseField(s,a,placeId,'离场')
  }
}
function finishBattle(s,b,meta,tick,placeId,finished){
  const pl=placeOf(s,placeId)
  const day=Math.trunc(num(s.day))
  const rawWinner=b&&b.result?b.result.winner:null
  const winner=rawWinner===A||rawWinner===D?rawWinner:null
  const reason=String((b&&b.result&&b.result.reason)||'')
  const keys=Object.keys(meta.units)
  for(const key of keys){
    const rec=meta.units[key]
    if(rec.left)continue
    const a=armyOf(s,key)
    if(!a)continue
    const u=(b.units||[]).find(x=>String(x.id)===key)
    if(u){
      if(Number.isFinite(Number(u.men)))a.men=Math.max(0,Math.floor(Number(u.men)))
      if(Number.isFinite(Number(u.food)))a.grain=Math.max(0,Number(u.food))/2
      rec.gone=!!(u.present===false||u.left===true||u.retreated===true||u.out===true||u.withdrawn===true)
    }else{
      rec.gone=true
    }
  }
  const broken=tenshuBroken(b)
  let occupant=''
  if(winner===A&&broken&&pl){
    const cands=[]
    for(const key of keys){
      const rec=meta.units[key]
      if(rec.left||rec.side!==A||rec.gone)continue
      const a=armyOf(s,key)
      if(!a||String(a.at)!==String(placeId)||!(a.men>0)||a.retreat)continue
      cands.push(a)
    }
    cands.sort((x,y)=>(y.men-x.men)||((s.armies||[]).indexOf(x)-(s.armies||[]).indexOf(y)))
    if(cands[0])occupant=cands[0].org
  }
  for(const key of keys){
    const rec=meta.units[key]
    if(rec.left)continue
    rec.left=true
    const a=armyOf(s,key)
    if(!a)continue
    const alive=a.men>0
    const won=winner!==null&&rec.side===winner&&!rec.gone
    if(!alive){
      releaseDead(s,a)
    }else if(rec.gone||!won){
      setupRetreat(s,a,placeId,reason||'战果')
    }else{
      a.retreat=false
      a.bridge19Retreat=false
      a.bridge19RetreatDay=null
      a.rest=0
      a.command={cmd:'hold'}
      a.task='驻守'
      a.battle19=null
      a.at=placeId
      jlog(s,a,'战果',(pl&&pl.name||placeId)+'：'+rec.side+'胜 '+(reason||''),placeId)
    }
  }
  if(s.war15&&s.war15.siege)delete s.war15.siege[placeId]
  if(occupant&&pl&&String(pl.owner||'')!==String(occupant)){
    const old=pl.owner||''
    pl.owner=occupant
    for(const a of s.armies)if(a.org===occupant&&a.at===placeId&&a.men>0&&!a.retreat&&a.task==='驻守'){
      a.base=placeId;a.history=[];a.rest=0
    }
    pl.lord=''
    s.war15.hold[placeId]={
      org:occupant,
      prev:old,
      progress:0,
      need:needHold(s,pl),
      since:day,
      last:day
    }
    const oa=(s.armies||[]).find(a=>a&&String(a.org)===String(occupant)&&String(a.at)===String(placeId))||null
    if(oa)jlog(s,oa,'易主',(pl.name||placeId)+'：'+(old||'无主')+' → '+occupant+'，交18稳固',placeId)
    bl(s,placeId,(pl.name||placeId)+'易主：'+(old||'无主')+' → '+occupant+'，交18稳固',{occupant,prev:old})
  }else{
    bl(s,placeId,'战场结束：'+(winner||'无胜方')+'；'+(reason||'未记原因')+(broken?'；天守已破':'')+(occupant?'；占城='+occupant:''),{winner,reason,broken,tenshuBroken:broken,occupant:occupant||null})
  }
  if(pl)persistWalls(s,placeId,b)
  const archived=Object.assign({},b,{
    result:b.result?{winner:winner,reason:reason}:null,
    bridge19:{
      place:placeId,finishedTick:tick,day:day,winner:winner,reason:reason,
      occupant:occupant||null,tenshuBroken:broken,
      defenderOrg:meta.defenderOrg,attackers:meta.attackers.slice(),
      walls:Array.isArray(b.walls)?b.walls.map(w=>Object.assign({},w)):[]
    }
  })
  delete s.battles19[placeId]
  delete s.bridge19meta[placeId]
  s.battleArchive19.push(archived)
  if(s.battleArchive19.length>64)s.battleArchive19.shift()
  s.bridge19LastResult={place:placeId,day:day,tick:tick,result:{winner:winner,reason:reason},occupant:occupant||null}
  if(finished&&typeof finished.add==='function')finished.add(String(placeId))
}
function drive(s,placeId,b,meta,tick,finished,hourly22){
  if(!root.Battle19||typeof root.Battle19.step!=='function'){
    bl(s,placeId,'Battle19.step 未接入')
    return
  }
  joinArrivals(s,b,meta,placeId,tick)
  let guard=0
  while(!b.result&&Number.isFinite(Number(b.tick))&&Number(b.tick)<=tick&&guard++<8){
    const bt=Number(b.tick)
    try{
      root.Battle19.step(b,{s,hourly22,place:placeId,tick:bt,phase:((bt%4)+4)%4,day:Math.trunc(num(s.day))})
    }catch(err){
      bl(s,placeId,'Battle19.step 异常：'+((err&&err.message)||err),{tick:bt})
      break
    }
    persistWalls(s,placeId,b)
    syncUnits(s,b,meta,placeId)
    if(hourly22)break
  }
  if(b.result)finishBattle(s,b,meta,tick,placeId,finished)
  else persistWalls(s,placeId,b)
}
function step(s,settle=false,hourly22=false){
  if(!s||typeof s!=='object')return s
  ensure(s)
  const tick=nowTick(s)
  if(!s.supply19){
    // 暂用地方户群的独立试设户册，未据人口换算
    Supply19.install(s,{sites:s.places.map(p=>({id:p.id,count:p.households19??(p.city?3000:p.town?600:0)}))})
  }
  if(settle){
    for(const [id,b] of Object.entries(s.battles19)) drive(s,id,b,s.bridge19meta[id],tick,new Set(),hourly22)
    return s
  }
  if(s.bridge19Tick===tick)return s
  Logistics19.step(s,tick)
  for(const a of s.armies||[]){
    if(a&&a.bridge19Retreat&&!a.retreat){
      a.bridge19Retreat=false
      a.bridge19RetreatDay=null
    }
  }
  const finished=new Set()
  for(const placeId of Object.keys(s.battles19)){
    const b=s.battles19[placeId]
    const meta=s.bridge19meta[placeId]
    if(!b)continue
    if(!meta)continue
    if(b.result){
      finishBattle(s,b,meta,tick,placeId,finished)
      continue
    }
    joinArrivals(s,b,meta,placeId,tick)
  }
  const candidates=new Set()
  for(const a of s.armies||[])if(a&&a.at!=null)candidates.add(String(a.at))
  for(const placeId of candidates){
    if(s.battles19[placeId]||finished.has(placeId))continue
    const sit=situation(s,placeId)
    if(!sit)continue
    const created=startBattle(s,placeId,sit,tick)
    if(!created)continue
    // 到达后先给玩家下令机会
  }
  s.bridge19Tick=tick
  return s
}
function active(s){
  if(!s||!s.battles19||typeof s.battles19!=='object')return null
  const pin=playerInfo(s)
  for(const placeId of Object.keys(s.battles19)){
    const b=s.battles19[placeId]
    if(!b||b.result)continue
    if((b.units||[]).some(u=>u&&u.manual===true))return b
    const meta=s.bridge19meta&&s.bridge19meta[placeId]
    if(pin.org&&meta&&(
      String(meta.defenderOrg)===String(pin.org)||
      String(meta.ownerAtStart)===String(pin.org)||
      (meta.attackers||[]).some(x=>String(x)===String(pin.org))
    ))return b
  }
  return null
}
function resolveBattle(s,cmd){
  
  if(cmd.place!=null&&s.battles19&&s.battles19[cmd.place])return s.battles19[cmd.place]
  if(typeof cmd.battle==='string'&&s.battles19&&s.battles19[cmd.battle])return s.battles19[cmd.battle]
  return active(s)
}
function order(s,cmd){
  if(!s||!cmd)return {ok:false,reason:'缺少指令。'}
  ensure(s)
  const b=resolveBattle(s,cmd)
  if(!b)return {ok:false,reason:'当前无己方战场。'}
  if(b.result)return {ok:false,reason:'战场已结束。'}
  const pin=playerInfo(s)
  let actor=cmd.actor
  if(actor==null)actor=pin.id||'player'
  if(pin.id&&String(actor)!==String(pin.id))return {ok:false,reason:'只有玩家可下达战场指令。'}
  if(cmd.unit==null)return {ok:false,reason:'未指定部曲。'}
  const u=(b.units||[]).find(x=>x&&String(x.id)===String(cmd.unit))
  if(!u)return {ok:false,reason:'部曲不在战场。'}
  if(!canLead(s,pin.id,armyOf(s,u.id))||(!u.manual&&cmd.op!=='auto'))return {ok:false,reason:'不能指挥非己方部曲。'}
  if(Array.isArray(cmd.ids)&&cmd.ids.length){
    for(const id of cmd.ids){
      const f=(b.flags||[]).find(x=>x&&String(x.id)===String(id))
      if(!f||String(f.unit)!==String(u.id))return {ok:false,reason:'旗号不属于该部曲。'}
    }
  }
  if(!root.Battle19||typeof root.Battle19.order!=='function')return {ok:false,reason:'战场模块未接入。'}
  try{
    return root.Battle19.order(b,Object.assign({},cmd,{actor:actor}))
  }catch(err){
    return {ok:false,reason:'指令校验异常：'+((err&&err.message)||err)}
  }
}
function canLead(s,id,a){
  const p=personOf(s,id)
  return !!(a&&p&&!p.dead19&&p.org===a.org&&(p.army===a.id||Levy17.authorized(s,p,a)))
}
function bindPlayer(s,id,org){
  if(!s)return ''
  if(s.player19!==id||personOf(s,id)?.dead19){
    for(const b of Object.values(s.battles19||{}))for(const u of b.units){
      u.manual=!!u.present&&canLead(s,id,armyOf(s,u.id))
      u.auto=!u.manual
    }
  }
  s.player19=id
  if(org)s.player19Org=org
  return id
}
function blocksPlace(s,placeId){
  if(!s||placeId==null)return false
  const b=s.battles19&&s.battles19[placeId]
  if(b&&!b.result)return true
  return !!situation(s,placeId)
}
function blocksEvent(s,e){
  if(!s||!e)return false
  return blocksPlace(s,e.at)
}
function blocksRetreat(s,a){
  if(!a)return false
  return controlsArmy(s,a)||a.bridge19Retreat===true
}
function last(s,placeId){
  if(!s||!Array.isArray(s.battleArchive19))return null
  for(let i=s.battleArchive19.length-1;i>=0;i--){
    const b=s.battleArchive19[i]
    if(b&&b.bridge19&&String(b.bridge19.place)===String(placeId))return b
  }
  return null
}
function archive(s){return s&&Array.isArray(s.battleArchive19)?s.battleArchive19:[]}

root.Bridge19={
  withdraw(s,b,unit){
    if(s.battles19[b.place]!==b||!canLead(s,s.player19,armyOf(s,unit)))return
    const m=s.bridge19meta[b.place]
    if(!Battle19.retreat(b,unit,'主将令退').ok)return
    if(b.result)finishBattle(s,b,m,nowTick(s),b.place,new Set())
    else {
      m.units[unit].left=true
      releaseField(s,armyOf(s,unit),b.place,'主将令退')
    }
  },
  playerSide(s,b){const m=s.bridge19meta?.[b.place];return m?sideFor(s,m,playerInfo(s).org):null},
  step,active,order,bindPlayer,player:playerInfo,canLead,
  controlsArmy,blocksPlace,blocksEvent,blocksRetreat,
  last,archive,
  // 诊断用，不作为业务接口
  _ensure:ensure,_situation:situation,_tenshuBroken:tenshuBroken,_routeTo:routeTo
}
})(typeof globalThis!=='undefined'?globalThis:this)

