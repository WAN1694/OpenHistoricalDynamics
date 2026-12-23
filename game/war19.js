;(function(root){
'use strict'
const num=(v,d=0)=>Number.isFinite(+v)?+v:d
const clamp01=x=>x<0?0:x>=1?0.999999999:x
function v15(){try{return typeof V15!=='undefined'&&V15?V15:root.V15}catch(_){return root.V15}}
function rnd(s,w){const V=v15();if(V&&typeof V.rand==='function'){const x=num(V.rand(s),NaN);if(Number.isFinite(x))return clamp01(x)}w.rng=(Math.imul(w.rng||1,1664525)+1013904223)>>>0;return w.rng/4294967296}
function note(s,id,text,why,at){const V=v15();if(V&&typeof V.note==='function'){try{V.note(s,id,text,why,at)}catch(_){}}}
const place=(s,id)=>(s.places||[]).find(x=>x.id===id)
const org=(s,id)=>(s.orgs||[]).find(x=>x.id===id)
const pname=(s,id)=>(place(s,id)||{}).name||id||'未知地'
const oname=(s,id)=>(org(s,id)||{}).name||id||'无主'
const local=(s,at)=>{const a=[];for(const p of s.people||[])if(p.at===at)a.push(p.id);return a}
function foe(s,a,b){if(!a||!b||a===b)return false;const A=org(s,a),B=org(s,b);return !!(A&&Array.isArray(A.foes)&&A.foes.includes(b)||B&&Array.isArray(B.foes)&&B.foes.includes(a))}
function state(s){
  let w=s.war15
  if(!w||typeof w!=='object')w=s.war15={}
  if(!w.hold||typeof w.hold!=='object'||Array.isArray(w.hold))w.hold={}
  if(!w.siege||typeof w.siege!=='object'||Array.isArray(w.siege))w.siege={}
  if(!w.retreatDay||typeof w.retreatDay!=='object'||Array.isArray(w.retreatDay))w.retreatDay={}
  if(!Array.isArray(w.records))w.records=[]
  if(!Number.isFinite(w.tickedDay))w.tickedDay=-1
  if(!Number.isFinite(w.eventScan))w.eventScan=0
  if(!Number.isFinite(w.rng)||w.rng===0)w.rng=1
  w.seq=Math.max(0,w.seq|0)
  return w
}
function emit(s,w,at,oid,text,why,actors){
  const e={day:num(s.day),at,org:oid||'',text,why,topic:'军情',actors:Array.from(new Set(actors||[]))}
  s.events.push(e);return e
}
function rec(w,r){r.seq=++w.seq;w.records.push(r);if(w.records.length>160)w.records.shift();return r}
function announce(s,w,pl,text,why,oid){
  const actors=local(s,pl.id)
  emit(s,w,pl.id,oid,text,why,actors)
  for(const id of actors)note(s,id,text,why,pl.id)
  return actors.length
}
function rdest(a){const h=Array.isArray(a.history)?a.history:[];return h.length?h[h.length-1]:(a.base||a.at)}
function strong(s,pid){return (s.orgs||[]).some(o=>o.at===pid&&Array.isArray(o.foes))}
function settled(s,pl){return strong(s,pl.id)||num(pl.pop)>0||num(pl.koku)>0}
function needSiege(s,pl){const st=strong(s,pl.id);return st?150:((num(pl.pop)>0||num(pl.koku)>0)?50:18)}
function needHold(s,pl){const st=strong(s,pl.id);return st?90:((num(pl.pop)>0||num(pl.koku)>0)?36:12)}

function applyEncounter(s,w,day,e,i,loser,winner,lost){
  const at=e.at, pl=place(s,at)||{}
  const lb=Math.max(0,Math.floor(num(loser.men))), wb=Math.max(0,Math.floor(num(winner.men)))
  if(lb<=0&&wb<=0)return
  let ll=0,wl=0
  if(lb>1){const f=0.06+0.12*rnd(s,w)+(loser.hunger?0.04:0);ll=Math.min(lb-1,Math.max(1,Math.floor(lb*f)))}
  if(wb>1){const f=0.02+0.06*rnd(s,w)+(winner.hunger?0.02:0);wl=Math.min(wb-1,Math.max(0,Math.floor(wb*f)))}
  loser.men=lb-ll;winner.men=wb-wl
  loser.retreat=true;loser.rest=0;loser.task='受阻'
  const to=rdest(loser);loser.retreatTo=to
  lost[loser.id]=1;lost[winner.id]=1
  for(const u of [loser,winner])J18.log(s,u,'战损',loser.name+' '+lb+' − '+ll+' = '+loser.men+'，退向 '+pname(s,to)+'；'+winner.name+' '+wb+' − '+wl+' = '+winner.men)
  rec(w,{day,kind:'遭遇',at,place:pl.name||at,loser:loser.id,loserOrg:loser.org,loserBefore:lb,loserLoss:ll,loserAfter:loser.men,loserTo:to,winner:winner.id,winnerOrg:winner.org,winnerBefore:wb,winnerLoss:wl,winnerAfter:winner.men,event:i,why:'World14当日相遇判负，按人数与缺粮比例结算粗略损失并留退向。'})
  emit(s,w,at,loser.org,`${loser.name}折损${ll}人，退往${pname(s,to)}；${winner.name}折损${wl}人`,`遭遇结算：败方实损${ll}/${lb}，胜方实损${wl}/${wb}；退向${pname(s,to)}。`,local(s,at))
}
function events(s,w,day){
  const lost={}, end=s.events.length
  let from=0;if(from<0||from>end)from=0
  for(let i=from;i<end;i++){
    const e=s.events[i]
    if(!e||num(e.day,-1)!==day||e.topic!=='军情')continue
    const m=/^(.+?)与(.+?)在(.+?)相遇，(.+?)受阻$/.exec(String(e.text||''))
    if(!m)continue
    const at=e.at
    let loser=s.armies.find(a=>a.at===at&&a.name===m[4])||s.armies.find(a=>a.at===at&&a.name===m[1])
    let winner=s.armies.find(a=>a.at===at&&a.name===m[2]&&a!==loser)
    if(!loser)loser=s.armies.find(a=>a.at===at&&a.org===e.org&&a.retreat)
    if(!winner&&loser)winner=s.armies.find(a=>a.at===at&&a!==loser&&foe(s,a.org,loser.org))
    if(loser&&winner&&loser!==winner)applyEncounter(s,w,day,e,i,loser,winner,lost)
  }
  w.eventScan=end
  return lost
}
function retreats(s,w,day,lost){
  for(const a of s.armies){
    if(!a.retreat||a.bridge19Retreat)continue
    const to=rdest(a);a.retreatTo=to
    if(lost[a.id]||w.retreatDay[a.id]===day)continue
    w.retreatDay[a.id]=day
    const b=Math.max(0,Math.floor(num(a.men)))
    if(b<=1)continue
    const f=0.01+0.03*rnd(s,w)+(a.hunger?0.02:0)
    const loss=Math.min(b-1,Math.max(1,Math.floor(b*f)))
    if(loss<=0)continue
    a.men=b-loss
    J18.log(s,a,'撤退','途中损失 '+loss+' 人，余 '+a.men+'，退向 '+pname(s,to));rec(w,{day,kind:'退却',at:a.at,place:pname(s,a.at),army:a.id,org:a.org,before:b,loss,after:a.men,to,why:'退却途中按1%—4%损耗，去向留在army.retreatTo。'})
  }
}
function plunder(s,w,day,pl,h,friendly){
  const old=org(s,h.prev),neo=org(s,pl.owner)
  if(!old||!neo||old.id===neo.id||old.at!==pl.id)return
  const b=Math.max(0,Math.floor(num(old.grain)))
  if(b<=0)return
  const amt=Math.min(b,Math.floor(b*(0.15+0.15*rnd(s,w))))
  if(amt<=0)return
  const army=friendly.slice().sort((x,y)=>num(y.men)-num(x.men))[0]
  if(!army)return
  old.grain=b-amt;army.grain=num(army.grain)+amt
  rec(w,{day,kind:'缴获',at:pl.id,place:pl.name,from:old.id,to:pl.owner,army:army.id,amount:amt,stockBefore:b,stockAfter:old.grain,why:'易主后未立即取库；持续控制稳固后才从旧主仓廪缴获一部分，余粮仍留原处。'})
  announce(s,w,pl,`${neo.name}在${pl.name}稳固控制后缴获${old.name}仓粮${amt}份（原有${b}，余${old.grain}）。`,'控制稳固后才办理缴获，实际扣减与入库均已记账。',pl.owner)
}
function daily(s,w,day){
  const present=new Map()
  for(const a of s.armies){
    if(!a.at||a.retreat||a.hunger||num(a.men)<=0)continue
    let l=present.get(a.at);if(!l)present.set(a.at,l=[]);l.push(a)
  }
  for(const pl of s.places){
    if(Bridge19.blocksPlace(s,pl.id))continue
    const pid=pl.id, list=present.get(pid)||[]
    let h=w.hold[pid]
    if(h&&h.org!==pl.owner){delete w.hold[pid];h=null}
    if(h){
      h.need=Math.max(1,num(h.need,needHold(s,pl)))
      h.progress=num(h.progress)
      const f=list.filter(a=>a.org===pl.owner)
      const e=list.filter(a=>a.org&&foe(s,a.org,pl.owner))
      const fm=f.reduce((n,a)=>n+num(a.men),0), em=e.reduce((n,a)=>n+num(a.men),0)
      if(f.length&&fm>0&&fm>=em){
        h.progress=Math.min(h.need,h.progress+Math.max(2,Math.floor(fm/50)+2));h.last=day
        if(h.progress>=h.need){
          const days=day-num(h.since,day)
          rec(w,{day,kind:'稳固',at:pid,place:pl.name,org:pl.owner,prev:h.prev,progress:h.progress,need:h.need,days,men:fm})
          delete w.hold[pid]
          announce(s,w,pl,`${oname(s,pl.owner)}在${pl.name}控制稳固。`,'换旗后持续驻留达到控制阈值。',pl.owner)
          plunder(s,w,day,pl,h,f)
        }
      }else{
        const dec=e.length&&em>fm?Math.max(15,Math.floor(h.need/4)):Math.max(4,Math.floor(h.need/10))
        h.progress-=dec;h.last=day
        if(h.progress<=0){
          const back=h.prev,from=pl.owner
          delete w.hold[pid]
          if(back&&back!==from&&org(s,back)){
            pl.owner=back;pl.lord=''
            rec(w,{day,kind:'得而复失',at:pid,place:pl.name,from,to:back,progress:h.progress,need:h.need,days:day-num(h.since,day),men:fm,enemyMen:em,why:'换旗后未能持续驻留，控制度耗尽，复归原主。'})
            announce(s,w,pl,`${pl.name}控制崩溃，复归${oname(s,back)}。`,'新主未保持有效驻军，按持续控制规则复归；未改户、未撤销旧约。',back)
          }else{
            rec(w,{day,kind:'控制崩溃',at:pid,place:pl.name,org:from,progress:h.progress,need:h.need,men:fm,enemyMen:em})
          }
        }
      }
      continue
    }
  }
}
function tick(s){
  if(!s||typeof s!=='object')return s
  for(const k of ['places','orgs','people','armies','events'])if(!Array.isArray(s[k]))s[k]=[]
  const w=state(s),day=num(s.day,0)
  if(w.tickedDay===day)return s
  events(s,w,day)
  daily(s,w,day)
  w.tickedDay=day
  return s
}
root.War15={tick}
})(typeof globalThis!=='undefined'?globalThis:this)
