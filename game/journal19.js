globalThis.J18=(()=>{
 const P=(s,id)=>s.people.find(p=>p.id===id),N=(s,id)=>s.places.find(n=>n.id===id)?.name||id||'未详'
 function mail(s,id,text,why,at,x={}){
   const cat=x.cat||(/回信|来信|答复|密信|当面回复/.test(text)?'书信':/探访/.test(text)?'探访':/前线|军报|本阵|部队|行军|领兵|围攻|征召|军令/.test(text+why)?'军报':'政务')
   const inbox=(s.inbox18??={})[id]??=[]
   inbox.push({cat,text,why,at,time:s.time17??s.day*4,...x})
 }
 function log(s,a,kind,text,at=a.at){
  const j=s.log18??=[]
  j.push([s.time17??s.day*4,a.id,kind,at,text,a.sortie18||0])
 }
 function before(s){
   return s.armies.map(a=>[a,a.at,a.men,a.grain,a.rest,a.command?.dest||a.history.at(-1),a.task,a.retreat])
 }
 function after(s,snap){
   for(const [a,from,men,grain,rest,dest,task,back] of snap){
     if(Bridge19.controlsArmy(s,a))continue
     // 编制终止已由战果或合编记录保留，不再逐日记驻留。
     if(a.merged21||a.dispersed19||a.task==='覆没')continue
     const at=a.at, moving=at!==from
     if(!moving&&!rest&&!back&&task===a.task&&['驻守','整备'].includes(task)&&men===a.men&&grain-a.grain===men&&!s.war15.siege[at])continue
     let state=moving?N(s,from)+' → '+N(s,at):rest?'整备尚余 '+a.rest+' 日':a.task
     if(!moving&&a.task==='候渡')state+=' · 本日通行已被占用'
     if(!moving&&a.task==='待粮')state+=' · 行军至少需 '+3*men+' 份'
     const officer=s.people.find(p=>p.army===a.id)
     log(s,a,moving?'行军':'驻留',state+'　'+(officer?.name||'未署名')+'　兵 '+men+' → '+a.men+'　粮 '+grain+' → '+a.grain+'　日耗 '+(a.ration18||0)+(a.retreat?'　退向 '+N(s,a.history.at(-1)||a.base):''))
   }
 }
 function siege(s,k,sg,why,list){
   for(const a of s.armies.filter(a=>a.org===sg.org&&(a.at===k||a.siege18===k))){
    log(s,a,'围城',why+'　进度 '+Math.max(0,sg.progress)+' / '+sg.need+'　攻方合计 '+(list||0)+' 人',k)
    a.siege18=sg.progress>0&&sg.progress<sg.need?k:null
   }
 }
 return {mail,log,before,after,siege,N}
})()
