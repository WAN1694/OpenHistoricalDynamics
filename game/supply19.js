// 19·户与粮。试设参数均集中在此文件顶部；不读取人口造户，不模拟逐户储备或收成。
;(function(root){
'use strict'

const VERSION=1
const MAGIC=[0x53,0x31,0x39,0x42] // S19B
const NO_TICK=0xFFFFFFFF
const MEALS_PER_KOKU=400
const OLD_PORTION_TO_MEALS=2
const DEFAULT_RULES={quotaMeals:40,maxDeliveries:3}
const DEFAULT_SEARCH={missChance:0.25,maxPerFlag:4}
const EMPTY=[]
const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const LE=(function(){
  const b=new ArrayBuffer(2); new Uint16Array(b)[0]=1
  return new Uint8Array(b)[0]===1
})()

function isObj(v){return v!==null&&typeof v==='object'}
function intIn(v,def,min,max){
  const n=Number(v)
  if(!Number.isFinite(n))return def
  let x=Math.floor(n)
  if(x<min)return def
  if(max!==undefined&&x>max)x=max
  return x
}
function countOf(v){
  const n=Number(v)
  if(!Number.isFinite(n)||n<0)throw new Error('户数必须是非负有限数：'+v)
  const x=Math.floor(n)
  if(x>NO_TICK-1)throw new Error('户数超出索引范围：'+x)
  return x
}
function rulesOf(raw){
  const r=isObj(raw)?raw:{}
  return {
    quotaMeals:intIn(r.quotaMeals,DEFAULT_RULES.quotaMeals,1,0xFFFFFFFF),
    maxDeliveries:intIn(r.maxDeliveries,DEFAULT_RULES.maxDeliveries,1,255)
  }
}
function normTick(v){
  let t=Number(v)
  if(!Number.isFinite(t))t=0
  t=Math.floor(t)
  if(t<0)t=0
  if(t>=NO_TICK)t=NO_TICK-1
  return t
}
function tickOf(b){return normTick(b&&b.tick)}
function placeKey(place){
  if(place==null)return ''
  if(typeof place==='object')return String(place.id!==undefined?place.id:(place.place!==undefined?place.place:''))
  return String(place)
}
function clamp01(v,def){
  const n=Number(v)
  if(!Number.isFinite(n))return def
  return n<0?0:n>1?1:n
}
function siteOf(st,hid){
  let lo=0,hi=st.siteIds.length
  while(lo+1<hi){
    const mid=(lo+hi)>>1
    if(st.starts[mid]<=hid)lo=mid;else hi=mid
  }
  return lo
}
function houseLabel(st,hid){
  const si=siteOf(st,hid)
  return st.siteIds[si]+'#'+(hid-st.starts[si])
}

/* ---------- 户册状态 ---------- */

function decorate(st){
  const idx=Object.create(null)
  for(let i=0;i<st.siteIds.length;i++)idx[st.siteIds[i]]=i
  const co=new Array(st.siteIds.length)
  for(let i=0;i<st.coHid.length;i++){
    const si=st.coSite[i]
    if(!co[si])co[si]=[]
    co[si].push(st.coHid[i])
  }
  for(let i=0;i<co.length;i++)if(!co[i])co[i]=EMPTY
  Object.defineProperty(st,'siteIndex',{value:idx,enumerable:false,writable:true,configurable:true})
  Object.defineProperty(st,'coIndex',{value:co,enumerable:false,writable:true,configurable:true})
  return st
}

function createState(spec){
  spec=isObj(spec)?spec:{sites:[]}
  const rawSites=Array.isArray(spec)?spec:(Array.isArray(spec.sites)?spec.sites:[])
  const rawCo=Array.isArray(spec)?[]:(Array.isArray(spec.co)?spec.co:[])
  const siteIds=[],normal=[],siteIndex=Object.create(null)
  for(const raw of rawSites){
    if(raw==null)throw new Error('地点户数项为空')
    const id=typeof raw==='string'?raw:String(raw.id!==undefined?raw.id:(raw.place!==undefined?raw.place:''))
    if(!id)throw new Error('户册地点缺少 id')
    if(siteIndex[id]!==undefined)throw new Error('户册地点重复：'+id)
    const count=countOf(raw.count===undefined?0:raw.count)
    siteIndex[id]=siteIds.length
    siteIds.push(id)
    normal.push(count)
  }
  const S=siteIds.length
  const coGroups=[]
  for(const raw of rawCo){
    if(!isObj(raw))throw new Error('共管组格式错误')
    const ids=(Array.isArray(raw.sites)?raw.sites:[]).map(x=>String(x))
    if(ids.length<2)throw new Error('共管组至少需要两个地点')
    const seen=new Set()
    for(const id of ids){
      if(seen.has(id))throw new Error('共管组地点重复：'+id)
      seen.add(id)
      if(siteIndex[id]===undefined)throw new Error('共管地点未在 sites 登记：'+id)
    }
    const count=countOf(raw.count)
    if(count>0)coGroups.push({ids:ids.map(id=>siteIndex[id]),count})
  }
  const block=new Array(S).fill(0)
  for(let i=0;i<S;i++)block[i]+=normal[i]
  for(const g of coGroups)block[g.ids[0]]+=g.count
  const starts=new Uint32Array(S+1)
  let total=0
  for(let i=0;i<S;i++){
    starts[i]=total
    total+=block[i]
    if(total>NO_TICK-1)throw new Error('户数超出可序列化范围')
  }
  starts[S]=total
  const n=total
  const coCount=coGroups.reduce((a,g)=>a+g.count*(g.ids.length-1),0)
  const coHid=new Uint32Array(coCount)
  const coSite=new Uint32Array(coCount)
  const cursor=new Uint32Array(S)
  for(let i=0;i<S;i++)cursor[i]=starts[i]+normal[i]
  let ci=0
  for(const g of coGroups){
    const canon=g.ids[0]
    let pos=cursor[canon]
    for(let k=0;k<g.count;k++){
      const hid=pos++
      for(let j=1;j<g.ids.length;j++){
        coHid[ci]=hid
        coSite[ci]=g.ids[j]
        ci++
      }
    }
    cursor[canon]=pos
  }
  const status=new Uint8Array(n)
  const deliveries=new Uint8Array(n)
  const servedTick=new Uint32Array(n)
  servedTick.fill(NO_TICK)
  const st={
    v:VERSION,siteIds,starts,status,deliveries,servedTick,
    coHid,coSite,rules:rulesOf(spec.rules),n
  }
  return decorate(st)
}

function ensureState(s){
  if(!isObj(s))throw new TypeError('Supply19 需要战略状态对象 s')
  let st=s.supply19
  if(st===undefined||st===null){
    st=s.supply19=createState({sites:[]})
    return st
  }
  if(!isObj(st)||st.v!==VERSION||!Array.isArray(st.siteIds)||
     !(st.starts instanceof Uint32Array)||
     !(st.status instanceof Uint8Array)||
     !(st.deliveries instanceof Uint8Array)||
     !(st.servedTick instanceof Uint32Array)||
     !(st.coHid instanceof Uint32Array)||
     !(st.coSite instanceof Uint32Array)){
    throw new Error('s.supply19 类型已损坏；普通JSON会丢失TypedArray，请用 Supply19.load 恢复')
  }
  if(!st.siteIndex||!st.coIndex)decorate(st)
  return st
}

function create(spec){return createState(spec)}
function install(s,spec){
  if(!isObj(s))throw new TypeError('Supply19.install 需要战略状态对象 s')
  const st=createState(spec)
  s.supply19=st
  return st
}

function household(s,hid){
  const st=ensureState(s)
  if(!Number.isInteger(hid)||hid<0||hid>=st.n)throw new RangeError('户索引越界：'+hid)
  const si=siteOf(st,hid)
  const extra=[]
  for(let i=0;i<st.coHid.length;i++)if(st.coHid[i]===hid)extra.push(st.siteIds[st.coSite[i]])
  return {
    hid,
    id:st.siteIds[si]+'#'+(hid-st.starts[si]),
    site:st.siteIds[si],
    coSites:extra,
    status:st.status[hid],
    statusText:st.status[hid]===0?'可交付':'破产待佃',
    deliveries:st.deliveries[hid],
    servedTick:st.servedTick[hid]===NO_TICK?null:st.servedTick[hid]
  }
}

function retenant(s,hids){
  const st=ensureState(s)
  if(!Array.isArray(hids))hids=[hids]
  let count=0
  for(const hid of hids){
    if(!Number.isInteger(hid)||hid<0||hid>=st.n)throw new RangeError('户索引越界：'+hid)
    if(st.status[hid]===1){
      st.status[hid]=0
      st.deliveries[hid]=0
      st.servedTick[hid]=NO_TICK
      count++
    }
  }
  return {count}
}

/* ---------- 搜寻与征集 ---------- */

function hashStr(h,s){
  for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)>>>0
  return h
}
function makeRng(b,placeId,flagIds){
  let h=2166136261>>>0
  h=hashStr(h,'supply19')
  const seed=b&&b.seed
  if(Number.isFinite(Number(seed))){h=Math.imul(h^(Number(seed)>>>0),16777619)>>>0}
  else h=hashStr(h,String(seed===undefined?'':seed))
  h=Math.imul(h^tickOf(b),16777619)>>>0
  h=hashStr(h,placeId)
  for(const id of flagIds)h=hashStr(h,id)
  return function(){
    h=(h+0x6D2B79F5)>>>0
    let t=h
    t=Math.imul(t^(t>>>15),t|1)
    t^=t+Math.imul(t^(t>>>7),t|61)
    return ((t^(t>>>14))>>>0)/4294967296
  }
}
function rngOf(ctx,b,placeId,flagIds){
  if(ctx&&typeof ctx.rng==='function'){
    return function(){
      const x=Number(ctx.rng())
      if(!Number.isFinite(x)||x<=0)return 0
      if(x>=1)return 0.999999999
      return x
    }
  }
  return makeRng(b,placeId,flagIds)
}
function raidersOf(b,flags,tick){
  let raw=flags
  if(raw==null)raw=[]
  else if(!Array.isArray(raw))raw=[raw]
  const out=[],seen=new Set()
  const all=Array.isArray(b&&b.flags)?b.flags:EMPTY
  const units=Array.isArray(b&&b.units)?b.units:EMPTY
  for(const item of raw){
    let flag=item
    if(typeof item!=='object'||item===null)flag=all.find(f=>f&&f.id===item)
    if(!isObj(flag)||flag.id==null)continue
    const key=String(flag.id)
    if(seen.has(key))continue
    if(!(Number(flag.men)>0))continue
    if(Number(flag.brokenUntil||0)>tick)continue
    const unit=units.find(u=>u&&u.id===flag.unit)
    if(!unit)continue
    seen.add(key)
    out.push({flag,unit})
  }
  return out
}
function villageOf(st,hid){return hid%4}
function villageOpen(s,place,v,tick){
  const st=ensureState(s),si=st.siteIndex[placeKey(place)]
  if(si===undefined)return false
  const available=hid=>villageOf(st,hid)===v&&st.status[hid]===0&&st.servedTick[hid]!==tick
  for(let h=st.starts[si];h<st.starts[si+1];h++)if(available(h))return true
  return (st.coIndex[si]||[]).some(available)
}
function sampleHouseholds(st,si,capacity,tick,rng,v){

  const chosen=[]
  let seen=0
  const consider=function(hid){
    if(v!=null&&villageOf(st,hid)!==v)return
    if(st.status[hid]!==0||st.servedTick[hid]===tick)return
    seen++
    if(chosen.length<capacity){
      chosen.push(hid)
    }else{
      const j=Math.floor(rng()*seen)
      if(j<capacity)chosen[j]=hid
    }
  }
  const a=st.starts[si],b=st.starts[si+1]
  for(let hid=a;hid<b;hid++)consider(hid)
  const co=st.coIndex[si]
  if(co&&co.length)for(let i=0;i<co.length;i++)consider(co[i])
  chosen.sort((x,y)=>x-y)
  return chosen
}

function raid(b,flags,ctx){
  const tick=tickOf(b)
  const log=[]
  const empty=function(extra){
    return Object.assign({found:0,food:0,log,hids:[],bankrupt:0,flags:[]},extra||{})
  }
  const raiders=raidersOf(b,flags,tick)
  if(!raiders.length){
    log.push({tick,text:'征集：无可派出的旗，未成行'})
    return empty()
  }
  if(!isObj(ctx)||!isObj(ctx.s)){
    log.push({tick,text:'征集：缺少战略状态，未成行'})
    return empty()
  }
  const st=ensureState(ctx.s)
  const placeId=placeKey(ctx.place)
  const si=st.siteIndex[placeId]
  if(si===undefined){
    log.push({tick,text:'征集：'+(placeId||'未知地点')+'无登记户群，未成行'})
    return empty()
  }
  const rules=st.rules
  const quota=intIn(ctx.quotaMeals,rules.quotaMeals,1,0xFFFFFFFF)
  const maxD=intIn(ctx.maxDeliveries,rules.maxDeliveries,1,255)
  const missChance=clamp01(ctx.missChance,DEFAULT_SEARCH.missChance)
  const maxPerFlag=intIn(ctx.maxPerFlag,DEFAULT_SEARCH.maxPerFlag,0,0xFFFFFFFF)
  const rng=rngOf(ctx,b,placeId,raiders.map(r=>String(r.flag.id)))
  const searchers=[],missed=[]
  let requested=0
  for(const r of raiders){
    const id=String(r.flag.id)
    if(rng()<missChance){missed.push(id);continue}
    const cap=maxPerFlag>0?1+Math.floor(rng()*maxPerFlag):0
    if(cap>0){searchers.push({...r,remaining:cap});requested+=cap}
    else missed.push(id)
  }
  for(const id of missed)log.push({tick,text:'搜寻 '+placeId+'：旗'+id+'未遇可接触户群'})
  if(!searchers.length||requested<=0){
    log.push({tick,text:'征集 '+placeId+'：本段未找到可接触户群'})
    return empty()
  }
  const chosen=sampleHouseholds(st,si,requested,tick,rng,ctx.v)
  if(!chosen.length){
    log.push({tick,text:'搜寻 '+placeId+'：可接触户群无可用户（已破产待佃或本段已交付）'})
    return empty()
  }
  let food=0,bankrupt=0,cursor=0
  const active=searchers.slice()
  for(let i=0;i<chosen.length;i++){
    const hid=chosen[i]
    cursor%=active.length
    const raider=active[cursor]
    if(--raider.remaining===0)active.splice(cursor,1)
    else cursor++
    const old=st.deliveries[hid]
    const d=old<255?old+1:255
    st.deliveries[hid]=d
    st.servedTick[hid]=tick
    let bk=false
    if(d>=maxD&&st.status[hid]===0){
      st.status[hid]=1
      bk=true
      bankrupt++
    }
    food+=quota
    const u=raider.unit
    let uf=Number(u.food)
    if(!Number.isFinite(uf))uf=0
    u.food=uf+quota
    log.push({
      tick,
      text:'交付 '+houseLabel(st,hid)+' → 旗'+raider.flag.id+'，每户'+quota+'人餐'+(bk?'，破产待佃':'')
    })
  }
  log.push({
    tick,
    text:'征集 '+placeId+'：交付'+chosen.length+'户，每户'+quota+'人餐，共'+food+'人餐；破产待佃'+bankrupt+'户；共管重叠户只计一次'
  })
  return {
    found:chosen.length,
    food,
    log,
    hids:chosen.slice(),
    bankrupt,
    flags:searchers.map(r=>String(r.flag.id))
  }
}

// 无战场旗的批量征集；用于后方征集与规模基准。sites 缺省为全部登记地点。
function collect(s,req){
  const st=ensureState(s)
  req=isObj(req)?req:{}
  let tick
  if(req.tick!==undefined)tick=normTick(req.tick)
  else if(isObj(s)&&s.time17!==undefined)tick=normTick(s.time17)
  else if(isObj(s)&&s.day!==undefined)tick=normTick(s.day*4)
  else tick=0
  const rules=st.rules
  const quota=intIn(req.quotaMeals,rules.quotaMeals,1,0xFFFFFFFF)
  const maxD=intIn(req.maxDeliveries,rules.maxDeliveries,1,255)
  let sites=req.sites
  const idxs=[]
  if(sites===undefined||sites===null||sites==='*'){
    for(let i=0;i<st.siteIds.length;i++)idxs.push(i)
  }else{
    if(!Array.isArray(sites))sites=[sites]
    const seen=new Set()
    for(const raw of sites){
      const id=placeKey(raw)
      const si=st.siteIndex[id]
      if(si!==undefined&&!seen.has(si)){
        seen.add(si)
        idxs.push(si)
      }
    }
  }
  let delivered=0,bankrupt=0
  const visit=function(hid){
    if(st.status[hid]!==0||st.servedTick[hid]===tick)return
    const old=st.deliveries[hid]
    const d=old<255?old+1:255
    st.deliveries[hid]=d
    st.servedTick[hid]=tick
    if(d>=maxD){
      st.status[hid]=1
      bankrupt++
    }
    delivered++
  }
  for(const si of idxs){
    const a=st.starts[si],b=st.starts[si+1]
    for(let hid=a;hid<b;hid++)visit(hid)
    const co=st.coIndex[si]
    if(co&&co.length)for(let i=0;i<co.length;i++)visit(co[i])
  }
  return {
    tick,found:delivered,delivered,
    food:delivered*quota,bankrupt,
    quotaMeals:quota,maxDeliveries:maxD
  }
}

/* ---------- 配餐 ---------- */

function mealPhase(phase){
  if(phase===0||phase==='0'||phase==='morning'||phase==='晨'||phase==='晨餐')return 0
  if(phase===2||phase==='2'||phase==='evening'||phase==='晚'||phase==='晚餐'||phase==='晚膳')return 1
  return -1
}

function feed(b,unit,phase){
  const meal=mealPhase(phase)
  if(!isObj(b)||!isObj(unit)||meal<0)return []
  const flags=Array.isArray(b.flags)?b.flags:EMPTY
  const tick=tickOf(b)
  const logs=[]
  if(unit.fedTick19===tick)return []
  unit.fedTick19=tick
  let food=Number(unit.food)
  if(!Number.isFinite(food)||food<0)food=0
  for(const f of flags){
    if(!f||f.unit!==unit.id)continue
    let ration=Math.floor(Number(f.ration)||0)
    if(ration<0)ration=0
    if(ration>2)ration=2
    if(f.present===false)continue
    const men=Math.max(0,Math.floor(Number(f.men)||0))
    if(men<=0)continue
    const avail=Math.max(0,Math.floor(food))
    const need=men
    const take=ration>meal?Math.min(need,avail):0
    food=Math.max(0,food-take)
    const day=Math.floor(tick/4)
    if(f.meal19?.day!==day) f.meal19={day,morning:false,evening:false}
    f.meal19[meal===0?'morning':'evening']=take===need
    const short=need-take
    f.missed19=short?(f.missed19||0)+1:0
    if(f.missed19>=2 && f.morale>0){
      f.morale--
      logs.push({tick,text:'旗'+f.id+' 连续缺餐，士气降至'+f.morale})
    }
    const label=meal===0?'晨':'晚'
    const fid=f.id!==undefined?String(f.id):'?'
    let text
    if(take===need){
      text=label+'餐 旗'+fid+' 实员'+men+' 扣'+take+'人餐，队余'+food+'人餐，日配'+f.ration
    }else if(take>0){
      text=label+'餐 旗'+fid+' 实员'+men+' 仅得'+take+'人餐，缺'+short+'人餐，队余'+food+'人餐，日配'+f.ration
    }else{
      text=label+'餐 旗'+fid+' 实员'+men+' 无粮可发，缺'+short+'人餐，队余'+food+'人餐，日配'+f.ration
    }
    logs.push({tick,text})
  }
  unit.food=food
  return logs
}

/* ---------- 粮量显示与旧份换算 ---------- */

const CN_DIGITS='零一二三四五六七八九'
const CN_UNITS=['千','百','十','']
const CN_BIG=['','万','亿','兆']
function fourCN(sec){
  const ds=[
    Math.floor(sec/1000)%10,
    Math.floor(sec/100)%10,
    Math.floor(sec/10)%10,
    sec%10
  ]
  let out='',zero=false
  for(let i=0;i<4;i++){
    if(ds[i]===0){
      if(out)zero=true
      continue
    }
    if(zero){out+='零';zero=false}
    out+=CN_DIGITS[ds[i]]+CN_UNITS[i]
  }
  return out
}
function fullCN(n){
  n=Math.floor(n)
  if(n<=0)return '零'
  const secs=[]
  let x=n
  while(x>0){secs.push(x%10000);x=Math.floor(x/10000)}
  let out='',needZero=false
  for(let i=secs.length-1;i>=0;i--){
    const sec=secs[i]
    if(sec===0){
      if(out)needZero=true
      continue
    }
    if(out&&(needZero||sec<1000||(secs[i+1]!==undefined&&secs[i+1]%10===0)))out+='零'
    out+=fourCN(sec)+CN_BIG[i]
    needZero=false
  }
  out=out.replace(/^一十/,'十')
  return out
}
function shorthandKoku(v){
  let s=fullCN(v)
  if(v>=10000&&/千$/.test(s)&&s.indexOf('零')<0)s=s.slice(0,-1)
  return s
}
function grainInfo(meals,men){
  let m=Number(meals)
  if(!Number.isFinite(m)||m<0)m=0
  const koku=m/MEALS_PER_KOKU
  const menN=Number(men)
  const hasMen=Number.isFinite(menN)&&menN>0
  if(m<=0){
    return {manMeals:0,koku:0,band:'zero',text:'无',mealCount:0}
  }
  if(koku<1000){
    const mm=Math.floor(m)
    const mealCount=hasMen?Math.floor(mm/menN):null
    const text=hasMen?'少量（可供'+mealCount+'餐）':'少量（可供'+mm+'人一餐）'
    return {manMeals:m,koku,band:'small',text,mealCount}
  }
  const truncatedKoku=Math.floor(koku/1000)*1000
  const text=shorthandKoku(truncatedKoku)
  return {
    manMeals:m,koku,band:'large',
    truncatedKoku,text,
    mealCount:hasMen?Math.floor(m/menN):null
  }
}
function formatGrain(meals,men){return grainInfo(meals,men).text}
function formatKoku(koku,men){
  const k=Number(koku)
  if(!Number.isFinite(k)||k<=0)return grainInfo(0,men).text
  return grainInfo(k*MEALS_PER_KOKU,men).text
}
function oldToMeals(oldPortion){
  const n=Number(oldPortion)
  if(!Number.isFinite(n)||n<=0)return 0
  return Math.floor(n*OLD_PORTION_TO_MEALS)
}
function mealsToOld(manMeals){
  const n=Number(manMeals)
  if(!Number.isFinite(n)||n<=0)return 0
  return Math.floor(n/OLD_PORTION_TO_MEALS)
}

/* ---------- 紧凑存档 ---------- */

function utf8Encode(str){
  str=String(str)
  if(typeof TextEncoder!=='undefined')return new TextEncoder().encode(str)
  const out=[]
  for(let i=0;i<str.length;i++){
    let c=str.charCodeAt(i)
    if(c>=0xD800&&c<=0xDBFF&&i+1<str.length){
      const c2=str.charCodeAt(i+1)
      if(c2>=0xDC00&&c2<=0xDFFF){
        c=0x10000+((c-0xD800)<<10)+(c2-0xDC00)
        i++
      }
    }
    if(c<0x80)out.push(c)
    else if(c<0x800)out.push(0xC0|(c>>6),0x80|(c&63))
    else if(c<0x10000)out.push(0xE0|(c>>12),0x80|((c>>6)&63),0x80|(c&63))
    else out.push(0xF0|(c>>18),0x80|((c>>12)&63),0x80|((c>>6)&63),0x80|(c&63))
  }
  return Uint8Array.from(out)
}
function utf8Decode(u8){
  if(typeof TextDecoder!=='undefined')return new TextDecoder().decode(u8)
  let out='',i=0
  while(i<u8.length){
    const b0=u8[i++]
    if(b0<0x80){out+=String.fromCharCode(b0);continue}
    if(b0<0xE0){
      const b1=u8[i++]||0
      out+=String.fromCharCode(((b0&31)<<6)|(b1&63))
      continue
    }
    if(b0<0xF0){
      const b1=u8[i++]||0,b2=u8[i++]||0
      out+=String.fromCharCode(((b0&15)<<12)|((b1&63)<<6)|(b2&63))
      continue
    }
    const b1=u8[i++]||0,b2=u8[i++]||0,b3=u8[i++]||0
    let cp=((b0&7)<<18)|((b1&63)<<12)|((b2&63)<<6)|(b3&63)
    cp-=0x10000
    out+=String.fromCharCode(0xD800+(cp>>10),0xDC00+(cp&1023))
  }
  return out
}
function writeU32Array(out,off,arr){
  if(LE){
    out.set(new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength),off)
    return off+arr.byteLength
  }
  const dv=new DataView(out.buffer,out.byteOffset,out.byteLength)
  for(let i=0;i<arr.length;i++)dv.setUint32(off+i*4,arr[i],true)
  return off+arr.length*4
}
function readU32Array(bytes,off,len){
  const out=new Uint32Array(len)
  if(LE){
    new Uint8Array(out.buffer).set(bytes.subarray(off,off+len*4))
  }else{
    const dv=new DataView(bytes.buffer,bytes.byteOffset+off,len*4)
    for(let i=0;i<len;i++)out[i]=dv.getUint32(i*4,true)
  }
  return {arr:out,off:off+len*4}
}
function checkState(st){
  if(!isObj(st)||st.v!==VERSION)throw new Error('Supply19 状态版本不符')
  if(!Array.isArray(st.siteIds))throw new Error('Supply19 siteIds 缺失')
  const S=st.siteIds.length
  if(!(st.starts instanceof Uint32Array)||st.starts.length!==S+1)throw new Error('Supply19 starts 长度不符')
  const n=st.n
  if(!Number.isInteger(n)||n<0||n>NO_TICK-1)throw new Error('Supply19 n 非法')
  if(st.starts[S]!==n)throw new Error('Supply19 starts 与 n 不符')
  if(!(st.status instanceof Uint8Array)||st.status.length!==n)throw new Error('Supply19 status 长度不符')
  if(!(st.deliveries instanceof Uint8Array)||st.deliveries.length!==n)throw new Error('Supply19 deliveries 长度不符')
  if(!(st.servedTick instanceof Uint32Array)||st.servedTick.length!==n)throw new Error('Supply19 servedTick 长度不符')
  const co=st.coHid.length
  if(!(st.coHid instanceof Uint32Array)||!(st.coSite instanceof Uint32Array)||st.coSite.length!==co)throw new Error('Supply19 共管索引长度不符')
  for(let i=0;i<co;i++){
    if(st.coHid[i]>=n||st.coSite[i]>=S)throw new Error('Supply19 共管引用越界')
  }
  const rules=st.rules
  if(!isObj(rules)||!(rules.quotaMeals>=1)||!(rules.maxDeliveries>=1&&rules.maxDeliveries<=255))throw new Error('Supply19 rules 非法')
  return st
}
function pack(st){
  checkState(st)
  const S=st.siteIds.length,n=st.n,co=st.coHid.length
  const enc=[]
  let namesLen=0
  for(const id of st.siteIds){
    const b=utf8Encode(id)
    if(b.length>65535)throw new Error('地点 id 过长')
    enc.push(b)
    namesLen+=2+b.length
  }
  const total=24+namesLen+(S+1)*4+n+n+n*4+co*4+co*4
  const out=new Uint8Array(total)
  const dv=new DataView(out.buffer)
  out[0]=MAGIC[0];out[1]=MAGIC[1];out[2]=MAGIC[2];out[3]=MAGIC[3]
  out[4]=VERSION
  out[5]=0
  dv.setUint32(6,st.rules.quotaMeals,true)
  dv.setUint16(10,st.rules.maxDeliveries,true)
  dv.setUint32(12,S,true)
  dv.setUint32(16,n,true)
  dv.setUint32(20,co,true)
  let o=24
  for(const b of enc){
    dv.setUint16(o,b.length,true)
    o+=2
    out.set(b,o)
    o+=b.length
  }
  o=writeU32Array(out,o,st.starts)
  out.set(st.status,o);o+=n
  out.set(st.deliveries,o);o+=n
  o=writeU32Array(out,o,st.servedTick)
  o=writeU32Array(out,o,st.coHid)
  o=writeU32Array(out,o,st.coSite)
  if(o!==total)throw new Error('Supply19 序列化长度错误')
  return out
}
function unpack(input){
  const bytes=input instanceof Uint8Array?input:new Uint8Array(input)
  if(bytes.length<24)throw new Error('Supply19 存档过短')
  if(bytes[0]!==MAGIC[0]||bytes[1]!==MAGIC[1]||bytes[2]!==MAGIC[2]||bytes[3]!==MAGIC[3])throw new Error('Supply19 存档标识不符')
  if(bytes[4]!==VERSION)throw new Error('Supply19 存档版本不支持：'+bytes[4])
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const quota=dv.getUint32(6,true)
  const maxD=dv.getUint16(10,true)
  const S=dv.getUint32(12,true)
  const n=dv.getUint32(16,true)
  const co=dv.getUint32(20,true)
  if(quota<1||maxD<1)throw new Error('Supply19 存档规则非法')
  if(S>bytes.length)throw new Error('Supply19 地点数异常')
  let o=24
  const siteIds=[]
  for(let i=0;i<S;i++){
    if(o+2>bytes.length)throw new Error('Supply19 存档截断')
    const len=dv.getUint16(o,true)
    o+=2
    if(len>65535||o+len>bytes.length)throw new Error('Supply19 地点名截断')
    siteIds.push(utf8Decode(bytes.subarray(o,o+len)))
    o+=len
  }
  const need=(S+1)*4+n*6+co*8
  if(bytes.length-o!==need)throw new Error('Supply19 存档长度不符')
  const sr=readU32Array(bytes,o,S+1);o=sr.off
  const starts=sr.arr
  for(let i=0;i<S;i++)if(starts[i]>starts[i+1])throw new Error('Supply19 地点区间逆序')
  if(starts[S]!==n)throw new Error('Supply19 存档户数不符')
  const status=new Uint8Array(n);status.set(bytes.subarray(o,o+n));o+=n
  const deliveries=new Uint8Array(n);deliveries.set(bytes.subarray(o,o+n));o+=n
  const tr=readU32Array(bytes,o,n);o=tr.off
  const servedTick=tr.arr
  const cr=readU32Array(bytes,o,co);o=cr.off
  const coHid=cr.arr
  const csr=readU32Array(bytes,o,co);o=csr.off
  const coSite=csr.arr
  for(let i=0;i<co;i++){
    if(coHid[i]>=n||coSite[i]>=S)throw new Error('Supply19 共管引用越界')
  }
  const st={
    v:VERSION,siteIds,starts,status,deliveries,servedTick,
    coHid,coSite,
    rules:{quotaMeals:quota,maxDeliveries:maxD},
    n
  }
  return decorate(st)
}
function bytesToBase64(u8){
  if(typeof Buffer!=='undefined'&&typeof Buffer.from==='function'){
    return Buffer.from(u8.buffer,u8.byteOffset,u8.byteLength).toString('base64')
  }
  if(typeof btoa==='function'){
    let out=''
    const chunk=32766 // 中间块须整除三，避免拼接时含有 base64 填充
    for(let i=0;i<u8.length;i+=chunk){
      out+=btoa(String.fromCharCode.apply(null,u8.subarray(i,i+chunk)))
    }
    return out
  }
  let out='',i=0
  for(;i+2<u8.length;i+=3){
    const v=(u8[i]<<16)|(u8[i+1]<<8)|u8[i+2]
    out+=B64[(v>>18)&63]+B64[(v>>12)&63]+B64[(v>>6)&63]+B64[v&63]
  }
  const rem=u8.length-i
  if(rem===1){
    const v=u8[i]<<16
    out+=B64[(v>>18)&63]+B64[(v>>12)&63]+'=='
  }else if(rem===2){
    const v=(u8[i]<<16)|(u8[i+1]<<8)
    out+=B64[(v>>18)&63]+B64[(v>>12)&63]+B64[(v>>6)&63]+'='
  }
  return out
}
function base64ToBytes(str){
  const s=String(str)
  if(typeof Buffer!=='undefined'&&typeof Buffer.from==='function'){
    const b=Buffer.from(s,'base64')
    return new Uint8Array(b.buffer,b.byteOffset,b.byteLength)
  }
  if(typeof atob==='function'){
    const bin=atob(s)
    const out=new Uint8Array(bin.length)
    for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i)
    return out
  }
  const clean=s.replace(/[^A-Za-z0-9+/=]/g,'')
  let pad=0
  if(clean.endsWith('=='))pad=2
  else if(clean.endsWith('='))pad=1
  const outLen=Math.max(0,Math.floor(clean.length/4)*3-pad)
  const out=new Uint8Array(outLen)
  let p=0
  for(let i=0;i<clean.length;i+=4){
    const a=B64.indexOf(clean[i]),b=B64.indexOf(clean[i+1])
    const c=clean[i+2]==='='?0:B64.indexOf(clean[i+2])
    const d=clean[i+3]==='='?0:B64.indexOf(clean[i+3])
    if(a<0||b<0||c<0||d<0)throw new Error('Supply19 base64 非法')
    const v=(a<<18)|(b<<12)|(c<<6)|d
    if(p<outLen)out[p++]=(v>>16)&255
    if(p<outLen)out[p++]=(v>>8)&255
    if(p<outLen)out[p++]=v&255
  }
  return out
}
function save(s){
  const st=ensureState(s)
  const bytes=pack(st)
  return {format:'supply19',version:VERSION,bytes:bytesToBase64(bytes)}
}
function load(s,saved){
  if(typeof saved==='string')saved=JSON.parse(saved)
  if(!isObj(s))throw new TypeError('Supply19.load 需要战略状态对象 s')
  if(!isObj(saved)||saved.format!=='supply19'||saved.version!==VERSION||typeof saved.bytes!=='string'){
    throw new Error('Supply19 存档不是 supply19 v1 对象')
  }
  const bytes=base64ToBytes(saved.bytes)
  const st=unpack(bytes)
  s.supply19=st
  return st
}

/* ---------- 导出 ---------- */

const Supply19={
  VERSION,NO_TICK,MEALS_PER_KOKU,DEFAULTS:DEFAULT_RULES,SEARCH_DEFAULTS:DEFAULT_SEARCH,
  villageOpen,create,install,state:ensureState,household,retenant,
  feed,raid,collect,
  grainInfo,formatGrain,formatKoku,
  oldToMeals,mealsToOld,
  pack,unpack,save,load,bytesToBase64,base64ToBytes
}
root.Supply19=Supply19
if(typeof module!=='undefined'&&module.exports)module.exports=Supply19
})(typeof globalThis!=='undefined'?globalThis:this)
