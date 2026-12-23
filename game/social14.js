// 户、人物和组织各保留一份证言。重复转述保留原事件编号。
;(function(){
 'use strict'
 const index=a=>new Map(a.map(v=>[v.id,v]))
 const book=q=>q.heard||(q.heard=[])
 const rank=['未闻','听说','有据','亲知']
 const named=(s,id)=>s.people.find(p=>p.id===id)
 function learn(q,m,day,source,level,why){
   const b=book(q),i=b.findIndex(v=>v.id===m.id)
   if(i>=0&&b[i].level>=level)return false
   if(i>=0)b.splice(i,1)
   b.unshift({...m,heard:day,source,level,why})
   return true
 }
 function relay(s,q,m,source){
   return m&&learn(q,m,s.day,source,Math.max(1,m.level-1),source+'提及此事。只知道转述内容，同一消息重复听到不算旁证。')
 }
 function road(p,a,b){
   if(!p.roads.some(r=>r.includes(a)&&r.includes(b)))p.roads.push([a,b])
 }
 function see(s,p,from){
   const n=s.places.find(x=>x.id===p.at)
   if(from)road(p,from,n.id)
   // 近处的道口可辨认，不向人物展开下一地的路网。
   for(const id of n.links)road(p,n.id,id)
   learn(p,{id:'at-'+n.id,day:s.day,text:n.name+'在'+n.region+'。',at:n.id,topic:'地理'},s.day,'在地',3,'曾亲自到过这里。')
 }
 function init(s){
   const places=index(s.places)
   for(const h of s.homes){
     const n=places.get(h.at)
     learn(h,{id:'local-'+n.id,day:0,at:n.id,topic:'地理',text:n.name+'在'+n.region+'。'},0,'乡里旧闻',2,'久居本地。')
   }
   for(const p of s.people){
     p.follow=p.follow||''
     p.roads=[]
     see(s,p)
   }
   contacts14.seed(s,learn)
   sync(s)
 }
 function sync(s){
   const homes=index(s.homes),orgs=index(s.orgs),people=index(s.people)
   for(const e of s.events){
     if(e.socialId)continue
     s.socialSeq=(s.socialSeq||0)+1
     e.socialId='ev'+s.socialSeq
     const m={id:e.socialId,at:e.at,day:e.day,text:e.text,topic:e.topic||'见闻',private:e.private||e.topic==='军令',org:e.org||'',home:e.home||''}
     const h=homes.get(e.home),o=orgs.get(e.org)
     if(h)learn(h,m,s.day,'本户经手',3,'这次交涉涉及本户。')
     if(o&&o.at===e.at&&!m.private)learn(o,m,s.day,'本地经办',3,'本组织在当地经手。')
     for(const id of e.actors||[]){
       const p=people.get(id)
       if(p&&p.at===e.at)learn(p,m,s.day,'亲历',3,'自己在现场参与。')
     }
     for(const p of s.people){
       if(p.at!==e.at)continue
       if(h&&p.home===h.id&&p.head)learn(p,m,s.day,'当面核账',3,'在本户掌家。')
       if(!m.private&&o&&p.org===o.id&&p.head&&!p.post)learn(p,m,s.day,'经办呈报',2,'人在当地，收到本组织的消息。')
     }
     // 非户内事务仅由在场的一名接触者带入当地，随后再沿关系传播。
     if(!h&&!e.home&&e.topic!=='军令'){
       const local=s.homes.filter(q=>q.at===e.at)
       if(local.length)learn(local[s.socialSeq%local.length],m,s.day,'当地动静',1,'在本地听说，未经核实。')
     }
   }
 }
 function exchange(s){
   if(s.lastExchange===s.day)return
   const people=new Set(s.people),local=new Map(),snap=new Map(),known=new Map()
   for(const q of [...(s.homes||[]),...(s.orgs||[]),...s.people]){
     if(!q.at)continue
     if(!local.has(q.at))local.set(q.at,[])
     local.get(q.at).push(q)
     const notes=q.heard||[]
     snap.set(q,notes.filter(m=>!m.private&&!['地理','军令','家账'].includes(m.topic)))
     known.set(q,new Map(notes.map(m=>[m.id,m.level])))
   }
   function contact(a,b){
     if(people.has(a)&&people.has(b)&&s.circles14)return Circles14.knows(s,a.id,b.id)
     return a.org===b.id||b.org===a.id||a.home===b.id||b.home===a.id||
       a.home&&a.home===b.home||a.org&&a.org===b.org||a.ties?.includes(b.id)||b.ties?.includes(a.id)
   }
   function give(a,b){
     const seen=known.get(b)
     for(const m of snap.get(a)){
       // 道听途说只向直接有关的户或组织主动提及。被问及时仍能转述。
       if(m.level===1&&
          !(m.home&&(m.home===b.home||m.home===b.id))&&
          !(m.org&&(m.org===b.org||m.org===b.id)))continue
       const lv=Math.max(1,m.level-1)
       if((seen.get(m.id)||0)>=lv)continue
       if(relay(s,b,m,a.name+' · 本地往来'))seen.set(m.id,lv)
     }
   }
   for(const group of local.values())for(let i=0;i<group.length;i++)
     for(let j=i+1;j<group.length;j++){
       const a=group[i],b=group[j]
       if(contact(a,b)){give(a,b);give(b,a)}
     }
   s.lastExchange=s.day
 }
 function tick(s){
   const all=index([...s.people,...s.armies]),places=index(s.places),done=new Set()
   function step(p){
     if(!p.follow||done.has(p.id))return
     done.add(p.id)
     const q=all.get(p.follow)
     if(q?.follow)step(q)
     if(!q||q.men===0||q.at!==p.at&&!places.get(p.at).links.includes(q.at)){
       p.follow=''
       learn(p,{id:'lost-'+p.id+'-'+s.day,at:p.at,day:s.day,text:'已跟不上同行者。',topic:'行旅'},s.day,'亲历',3,'对方已离开可跟随的范围。')
     }else if(q.at!==p.at){
       const from=p.at;p.at=q.at;see(s,p,from)
     }
   }
   s.people.forEach(step)
   sync(s)
   exchange(s)
 }
 function known(s,id){return named(s,id)?.heard||[]}
 function options(s,p){
   const out=[],places=index(s.places),here=places.get(p.at)
   const add=(group,id,label,run)=>out.push({group,id,label,run})
   if(!p.army)for(const dest of here.links){
     if(!p.roads.some(r=>r.includes(dest)&&r.includes(p.at)))continue
     add('移动','go:'+dest,'往'+places.get(dest).name,()=>{
       const from=p.at;p.at=dest;p.follow='';see(s,p,from)
       return '从'+here.name+'到了'+places.get(dest).name+'。'
     })
   }
   if(p.follow)add('跟随','stop','停止跟随',()=>{p.follow='';return '留在当地。'})
   for(const q of [...s.people,...s.armies]){
     if(q===p||q.at!==p.at||q.men===0)continue
     if(s.circles14){
       if(s.armies.includes(q)){
         if(!p.org || p.org!==q.org)continue
       }else if(!Circles14.knows(s,p.id,q.id))continue
     }
     if(!p.army&&!p.follow){
       let target=q,cycle=false
       const visited=new Set([p.id])
       while(target){
         if(visited.has(target.id)){cycle=true;break}
         visited.add(target.id);target=target.follow&&named(s,target.follow)
       }
       if(!cycle)add('跟随','follow:'+q.id,'跟随'+q.name,()=>{p.follow=q.id;return '准备随'+q.name+'同行。'})
     }
     if(!s.people.includes(q))continue
     const h=p.home&&q.home===p.home&&s.homes.find(h=>h.id===p.home&&h.at===p.at)
     if(h&&q.head)add('家中','ledger:'+q.id,'问'+q.name+'家中余粮',()=>{
       const owed=s.orders.filter(o=>o.home===h.id&&['待回应','已求缓'].includes(o.status)).reduce((n,o)=>n+o.amount,0)
       const text=h.name+'现粮 '+h.grain+'，种粮 '+h.seed+'，'+h.pop+' 口，待回应 '+owed+'。现粮够全户吃 '+Math.floor(h.grain/h.pop)+' 天。'
       learn(p,{id:'ledger-'+h.id+'-'+s.day+'-'+h.grain+'-'+owed,at:p.at,day:s.day,topic:'家账',private:true,text},s.day,q.name,2,'当面问过掌家人，记的是当时的账。')
       return q.name+'说「'+text+'」'
     })
     const reply=m=>{
       if(!m)return q.name+'说「我也没有新消息。」'
       const fresh=relay(s,p,m,q.name)
       return q.name+'说「'+rank[m.level]+' · '+m.text+'」'+(fresh?'':'（这一条你已听过。）')
     }
     const shared=book(q).filter(m=>!m.private&&m.topic!=='地理')
     const fresh=m=>!book(p).some(k=>k.id===m.id)
     add('交流','ask:'+q.id,'问'+q.name+'近况',()=>reply(shared.find(fresh)||shared[0]))
     if(h)add('家中','meal:'+q.id,'和'+q.name+'吃饭聊聊',()=>{
       const m=book(p).find(k=>!k.private&&k.topic!=='地理'&&!book(q).some(y=>k.id===y.id))
       if(m)relay(s,q,m,p.name)
       return (m?'你提到「'+m.text+'」':'')+reply(shared.find(fresh)||shared[0])
     })
     add('问路','road:'+q.id,'向'+q.name+'问路',()=>{
       const r=q.roads.find(([a,b])=>!p.roads.some(t=>t.includes(a)&&t.includes(b))&&p.roads.some(t=>t.includes(a)||t.includes(b)))
       if(!r)return q.name+'说「我知道的路，你也都知道。」'
       road(p,...r)
       const text=r.map(i=>places.get(i).name).join('通往')+'。'
       learn(p,{id:'path-'+r.join('-'),at:r[0],day:s.day,topic:'道路',text},s.day,q.name,1,'口述路线，尚未核实。')
       return q.name+'说「'+text+'」'
     })
     for(const m of book(p).filter(x=>!x.private)){
       add('谈论·'+q.name,'tell:'+q.id+':'+m.id,m.text,()=>{
         const old=shared.find(k=>k.id===m.id)
         const related=shared.filter(k=>k.id!==m.id&&(k.topic===m.topic||k.at===m.at))
         const other=related.find(fresh)
         relay(s,q,m,p.name)
         return q.name+'说「'+(old?rank[old.level]+'，我也知道这事。':'这话倒是头回听。')+'」'+(other?reply(other):'')
       })
     }
   }
   return out
 }
 function actions(s,id){
   const p=named(s,id)
   return options(s,p).map(({id,label,group})=>{
     const [verb,target]=id.split(':')
     const to=verb!=='go'&&target&&named(s,target)?target:''
     const topic=verb==='tell'?book(p).find(m=>id==='tell:'+target+':'+m.id)?.topic:''
     return {id,label,group,to,topic}
   })
 }
 function act(s,id,key){
   const action=options(s,named(s,id)).find(a=>a.id===key)
   return action?action.run():'此刻办不到。'
 }
 globalThis.Social14={init,exchange,sync,tick,known,actions,act}
})()
