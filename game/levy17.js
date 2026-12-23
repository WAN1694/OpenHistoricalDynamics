globalThis.Levy17=(()=>{
 const officer=(s,id)=>s.people.find(p=>p.id===id)
 function authorized(s,p,a){
  return !!(p&&a&&p.org===a.org&&V15.role(s,p.id)&&(p.rank15==='大名'||a.base===p.seat))
 }
 function days(s,p,at){
   const route=V15.path(s,p,p.at,at)
   return 7+2*route.slice(1).reduce((sum,k,i)=>sum+(s.roads.find(r=>r.a===route[i]&&r.b===k||r.b===route[i]&&r.a===k)?.days||1),0)
 }
 function source(s,p,days=7){
   if(!p||!p.org||!s.places.some(n=>n.id===p.at&&n.owner===p.org&&n.city))return []
   return s.homes.filter(h=>h.group&&h.at===p.at&&h.ties.includes(p.org)).map(h=>[h,Math.max(0,Math.min((h.workers||0)-(s.camp15.busy[h.id]||0),Math.floor((h.grain-24*h.pop)/days)))])
 }
 function muster(s,id,rid,count,provisions){
   const p=officer(s,id),r=officer(s,rid)
   if(!p||!r||!V15.role(s,id)||p.org!==r.org||!Circles14.knows(s,id,rid))return '无权征召。'
   if(!Number.isInteger(count)||count<=0)return '请输入正整数人数。'
   let a=s.armies.find(x=>x.id===r.army)
   if(a?!authorized(s,p,a)||a.at!==r.at||a.retreat||a.command?.cmd==='march':!r.seat||r.at!==r.seat||!V15.role(s,r.id)||p.rank15!=='大名')return '须由驻地军官或在任城主集结。'
   if(s.trips.some(t=>t.person===rid)||s.duties.some(t=>!t.done&&t.agent===rid))return '经办人正在途中或另有差遣。'
   const supply=provisions||days(s,p,r.at)
   const rows=source(s,r,supply),max=rows.reduce((n,x)=>n+x[1],0)
   if(count>max)return '当地此刻可征 '+max+' 人，须留足口粮并扣除在役劳力。'
   if(!a){
     r.army='local17_'+rid
     a={id:r.army,name:r.name+'队',org:r.org,at:r.at,base:r.at,men:0,grain:0,rest:0,hunger:0,history:[],retreat:false,task:'驻守',command:{cmd:'hold'}}
     s.armies.push(a)
   }
   let left=count
   for(const [h,n] of rows){
     const take=Math.min(n,left);if(!take)continue
     h.workers-=take;h.grain-=supply*take;h.enlisted17=(h.enlisted17||0)+take
     ;(a.sources17??=[]).push({home:h.id,n:take,day:s.day})
     a.men+=take;a.grain+=supply*take;left-=take
   }
   const text=a.name+'征召 '+count+' 人，携粮 '+count*supply+' 份，现有 '+a.men+' 人。'
   V15.note(s,r.id,text,'当地户群出役，携粮 '+supply+' 日。',r.at)
   return text
 }
 function ready(s,a){
   const o=s.orgs.find(x=>x.id===a.org),d=s.depots[a.at]
   return a.grain+(o?.at===a.at?o.grain:0)+(d?.org===a.org?d.grain:0)>=a.men*4
 }
 return {muster,authorized,source,days,ready}
})()
