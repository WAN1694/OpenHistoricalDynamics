globalThis.Treaty15=(()=>{
 const W=(s,id)=>(s.people||[]).find(p=>p.id===id);
 const K=(a,b)=>a<b?a+'|'+b:b+'|'+a;
 const Q=(id,t)=>JSON.stringify([id,t]);
 const PN=(s,id)=>(s.places||[]).find(n=>n.id===id)?.name||id||'';
 const lv=n=>n?Math.min(5,1+Math.floor(n/2)):0;
 function Z(s){
  if(!s.treaty15||s.treaty15.v!==1)s.treaty15={v:1,seq:0,ties:{},pacts:[],letters:[],tech:{},refuse:{},log:[],last:null};
  const z=s.treaty15;
  for(const k of ['ties','tech','refuse'])if(!z[k]||typeof z[k]!=='object')z[k]={};
  for(const k of ['pacts','letters','log'])if(!Array.isArray(z[k]))z[k]=[];
  if(!z.seq)z.seq=0;return z;
 }
 function L(s,o){const z=Z(s);z.log.push({d:s.day|0,...o});if(z.log.length>500)z.log.shift()}
 function T(s,a,b){return !a||!b||a===b?0:lv(Z(s).ties[K(a,b)]?.n||0)}
 function B(s,a,b,why,at,n=1){
  if(!a||!b||a===b)return;const z=Z(s),k=K(a,b),o=z.ties[k],d=s.day|0;
  if(o){o.n=Math.min(8,o.n+n);o.last=d;if(why&&!o.why.includes(why))o.why+='、'+why}
  else z.ties[k]={n:Math.max(1,n),first:d,last:d,why:why||'相识',at:at||''};
 }
 function scan(s,init){
  const idx=new Map(s.people.map(p=>[p.id,p]))
  for(const a of s.people)for(const id of Circles14.ids(s,a.id)){
   const b=idx.get(id)
   if(!b||a.id===id||T(s,a.id,id)>0||!Circles14.knows(s,a.id,id))continue
   B(s,a.id,id,'旧识',a.at,a.org&&a.org===b.org?3:2)
  }
 }
 function tell(s,to,text,why,at){
  const p=W(s,to);if(!p)return;const z=Z(s);
  (p.heard||(p.heard=[])).unshift({id:'t'+(++z.seq),day:s.day|0,heard:s.day|0,topic:'交涉',source:'私议',text,why,at:at||p.at,level:2,private:true});
  if(p.heard.length>50)p.heard.length=50;
 }
 function pact(s,a,b){return Z(s).pacts.find(p=>p.on&&W(s,p.a)&&W(s,p.b)&&((p.a===a&&p.b===b)||(p.a===b&&p.b===a)))}
 const coop=(s,a,b)=>!!pact(s,a,b);
 function tlist(p){let a=[];if(Array.isArray(p.techs))a=a.concat(p.techs);if(Array.isArray(p.skills))a=a.concat(p.skills);if(typeof p.tech==='string')a.push(p.tech);return [...new Set(a.filter(x=>typeof x==='string'&&x))]}
 function hasT(s,id,t){const p=W(s,id);return !!p&&((Array.isArray(p.techs)&&p.techs.includes(t))||(Array.isArray(p.skills)&&p.skills.includes(t))||p.tech===t)}
 function addT(p,t){if(Array.isArray(p.techs)){if(!p.techs.includes(t))p.techs.push(t);return}if(Array.isArray(p.skills)){if(!p.skills.includes(t))p.skills.push(t);return}p.techs=[];if(typeof p.tech==='string'&&p.tech)p.techs.push(p.tech);if(!p.techs.includes(t))p.techs.push(t)}
 function adj(s,p){
  const m=new Map(),known=new Set(),rs=s.roads||[];
  for(const e of p.roads||[])if(e&&e.length===2)known.add(K(e[0],e[1]));
  if(!known.size)for(const r of rs)known.add(K(r.a,r.b));
  for(const r of rs)if(known.has(K(r.a,r.b))){const d=Math.max(1,+r.days||1);if(!m.has(r.a))m.set(r.a,[]);if(!m.has(r.b))m.set(r.b,[]);m.get(r.a).push([r.b,d]);m.get(r.b).push([r.a,d])}
  return m;
 }
 function route(s,p,from,to){
  if(!from||!to)return null;if(from===to)return {path:[from],legs:[]};
  const m=adj(s,p),ds=new Map([[from,0]]),pr=new Map(),done=new Set();
  for(;;){let u=null,b=Infinity;for(const [k,v] of ds)if(!done.has(k)&&v<b){b=v;u=k}if(u==null||u===to)break;done.add(u);for(const [v,w] of m.get(u)||[]){const nd=b+w;if(!ds.has(v)||nd<ds.get(v)){ds.set(v,nd);pr.set(v,u)}}}
  if(!ds.has(to))return null;
  const path=[to];while(path[0]!==from){const q=pr.get(path[0]);if(!q)return null;path.unshift(q)}
  const legs=[];for(let i=0;i<path.length-1;i++)legs.push((m.get(path[i])||[]).find(x=>x[0]===path[i+1])?.[1]||1);
  return {path,legs};
 }
 function pscore(s,by,q,r){const t1=T(s,by,q),t2=T(s,q,r),t3=r===by?t1:T(s,by,r);let v=2*t1+2*t2+t3;if(coop(s,by,q))v+=2;if(coop(s,q,r))v+=2;if(r!==by&&coop(s,by,r))v+=1;return v}
 const lscore=(s,by,c,to)=>2*T(s,by,c)+(coop(s,by,c)?3:0)+(T(s,c,to)>0?1:0)+(coop(s,c,to)?2:0);
 function tscore(s,by,q){const t=T(s,by,q.id);return 2*t+(coop(s,by,q.id)?3:0)+(W(s,by).org&&W(s,by).org===q.org?1:0)+(t>=4?1:0)}
 function options(s,id){
  const z=Z(s),by=W(s,id);if(!by)return [];const out=[],seen=new Set();
  const add=(k,label)=>{if(!seen.has(k)){seen.add(k);out.push({id:k,label})}};
  for(const l of z.letters)if(l.to===id&&l.status==='delivered'&&l.reply==null&&W(s,l.from)){const f=W(s,l.from);add('y|'+l.id,`接受${f.name}的密信之约`);add('n|'+l.id,`婉拒${f.name}的密信之约`)}
  if(by.at){
   const loc=(s.people||[]).filter(p=>p.at===by.at&&p.id!==id),ps=[];
   for(const q of loc){if(T(s,id,q.id)<1)continue;for(const r of [...loc,by]){if(r.id===q.id||(r.id!==id&&T(s,id,r.id)<1)||T(s,q.id,r.id)<1||pact(s,q.id,r.id))continue;ps.push({k:'p|'+q.id+'|'+r.id,l:`劝${q.name}与${r.name}合作`,v:pscore(s,id,q.id,r.id)})}}
   ps.sort((a,b)=>b.v-a.v);for(const x of ps.slice(0,12))add(x.k,x.l);
  }
  const busy=new Set(z.letters.filter(l=>['carrying','waiting','stalled'].includes(l.status)).map(l=>l.carrier));
  const cs=(s.people||[]).filter(c=>c.post==='属官'&&!s.duties.some(x=>!x.done&&x.agent===c.id)&&!s.offices.some(x=>x.agent===c.id)&&c.id!==id&&c.at===by.at&&T(s,id,c.id)>=1&&!busy.has(c.id));
  const rs=(s.people||[]).filter(r=>r.id!==id&&r.at&&T(s,id,r.id)>=1),ls=[];
  for(const c of cs)for(const to of rs){if(to.id===c.id||!route(s,c,c.at,to.at))continue;ls.push({k:'l|'+c.id+'|'+to.id,l:`托${c.name}密送信给${to.name}`,v:lscore(s,id,c.id,to.id)+T(s,id,to.id)})}
  ls.sort((a,b)=>b.v-a.v);for(const x of ls.slice(0,12))add(x.k,x.l);
  if(by.at){const ts=[];for(const t of tlist(by))for(const q of (s.people||[])){if(q.id===id||q.at!==by.at||T(s,id,q.id)<1||hasT(s,q.id,t))continue;ts.push({k:'t|'+q.id+'|'+t,l:`口传${t}给${q.name}`,v:T(s,id,q.id)})}
   ts.sort((a,b)=>b.v-a.v);for(const x of ts.slice(0,12))add(x.k,x.l);
  }
  return out;
 }
 function act(s,id,key){
  key=String(key);if(!options(s,id).some(o=>o.id===key))return '情形已变，暂不可行。';
  const z=Z(s),by=W(s,id),d=s.day|0,c0=key[0];
  if(c0==='p'){
   const [,qi,ri]=key.split('|'),q=W(s,qi),r=W(s,ri),sc=pscore(s,id,qi,ri),rk='p|'+id+'|'+qi+'|'+ri;
   if(sc<10){z.refuse[rk]={d,score:sc};L(s,{t:'refuse',k:rk,score:sc});return `${q.name}未应承与${r.name}合作（${sc}/10）。`}
   delete z.refuse[rk];z.pacts.push({id:'p'+(++z.seq),a:qi,b:ri,promisor:qi,by:id,day:d,on:true,how:'当面劝说',why:`交情旧约${sc}/10`});B(s,id,qi,'劝合',by.at,1);L(s,{t:'pact',a:qi,b:ri,by:id,score:sc});
   tell(s,qi,`你应承与${r.name}合作，中间人${by.name}。`,'当面应承，承诺属于本人，不随职位转移。',by.at);
   tell(s,ri,`${q.name}经${by.name}劝说，应承与你合作。`,'当面听闻，承诺属于对方本人。',by.at);
   return `${q.name}应承与${r.name}合作。`;
  }
  if(c0==='l'){
   const [,ci,ti]=key.split('|'),c=W(s,ci),to=W(s,ti),sc=lscore(s,id,ci,ti),rk='l|'+id+'|'+ci+'|'+ti;
   if(sc<4){z.refuse[rk]={d,score:sc};L(s,{t:'refuse',k:rk,score:sc});return `${c.name}不愿带此密信（${sc}/4）。`}
   const rt=route(s,c,c.at,to.at);if(!rt)return '道路不通。';delete z.refuse[rk];
   const l={id:'l'+(++z.seq),from:id,to:ti,carrier:ci,day:d,status:'carrying',path:rt.path,legs:rt.legs,idx:0,next:d+(rt.legs[0]||0),toAt:to.at,reply:null};z.letters.push(l);B(s,id,ci,'托信',c.at,1);L(s,{t:'letter',id:l.id,from:id,to:ti,carrier:ci,path:rt.path});
   tell(s,ci,`你受${by.name}之托携带封口密信给${to.name}，不知内容。`,'密信受托，仅送信人与收信人知内容。',c.at);
   return `已将密信托付${c.name}，封送${to.name}。`;
  }
  if(c0==='y'||c0==='n'){
   const l=z.letters.find(x=>x.id===key.slice(2)),f=W(s,l.from);
   if(c0==='y'){l.reply='yes';l.replyDay=d;if(!pact(s,f.id,id))z.pacts.push({id:'p'+(++z.seq),a:f.id,b:id,promisor:f.id,by:f.id,origin:'密信',via:l.carrier,day:d,on:true,why:'回应密信'+l.id});L(s,{t:'reply',id:l.id,by:id,yes:true});tell(s,id,`你接受${f.name}密信中的互助之约；承诺人${f.name}，带信人未阅。`,'收信后自行回应，来源可追。',by.at);return `已接受${f.name}的密信之约；回应未自动传回。`}
   l.reply='no';l.replyDay=d;L(s,{t:'reply',id:l.id,by:id,yes:false});tell(s,id,`你婉拒${f.name}的密信之约。`,'收信后自行回应。',by.at);return `已婉拒${f.name}的密信之约。`;
  }
  const i=key.indexOf('|'),j=key.indexOf('|',i+1),qi=key.slice(i+1,j),tech=key.slice(j+1),q=W(s,qi),sc=tscore(s,id,q),rk='t|'+id+'|'+qi+'|'+tech;
  if(sc<4){z.refuse[rk]={d,score:sc};L(s,{t:'refuse',k:rk,score:sc});return `${q.name}暂不愿学「${tech}」（${sc}/4）。`}
  delete z.refuse[rk];const old=z.tech[Q(id,tech)]||(z.tech[Q(id,tech)]={by:'本人原有',day:d,at:by.at});
  addT(q,tech);z.tech[Q(qi,tech)]={from:id,via:'口传',day:d,at:by.at,origin:old};B(s,id,qi,'传艺',by.at,1);L(s,{t:'teach',from:id,to:qi,tech,score:sc});
  tell(s,qi,`你向${by.name}口传学会「${tech}」，来源${by.name}（上源${old.from||old.by||'原有'}）。`,'口传亲授，来源链随人保存，不随职位或转交自动转移。',by.at);
  return `已将「${tech}」口传给${q.name}；来源记为${by.name}。`;
 }
 function deliver(s,l,f,to,c,d){
  l.status='delivered';l.deliver=d;l.reply=null;l.toAt=to.at;
  tell(s,to.id,`收到${f.name}经${c.name}送来的密信，内为互助之约；带信人未阅。`,'密信送达，来源'+f.name+'。',to.at);
  if(f.at===to.at)tell(s,f.id,`密信已由${c.name}送达${to.name}。`,'送达回报；回应未自动传回。',to.at);
  tell(s,c.id,`你将封口密信交予${to.name}，未阅内容。`,'送信完成，不继承信中承诺。',to.at);
  B(s,to.id,c.id,'送信',to.at,1);L(s,{t:'delivered',id:l.id,from:l.from,to:l.to,carrier:l.carrier});
 }
 function tick(s){
  const z=Z(s),d=s.day|0;
  if(z.last!==d){for(const p of s.people.filter(p=>p.at))for(const q of s.people.filter(q=>q.at===p.at&&q.id!==p.id))if(!T(s,p.id,q.id)&&Circles14.knows(s,p.id,q.id))B(s,p.id,q.id,'已经相识',p.at,2);z.last=d}
  for(const p of s.people||[])for(const t of tlist(p)){const k=Q(p.id,t);if(!z.tech[k])z.tech[k]={by:'本人原有',day:d,at:p.at||''}}
  for(const p of z.pacts)if(p.on&&(!W(s,p.a)||!W(s,p.b))){p.on=false;p.end=d;p.whyEnd='当事人不在';L(s,{t:'pactEnd',id:p.id,why:p.whyEnd})}
  for(const l of z.letters){
   const f=W(s,l.from),to=W(s,l.to);
   if(l.status==='delivered'){if(l.reply==null&&(!f||!to)){l.reply='void';if(to&&!f)tell(s,to.id,'寄信人已不在，密信之约失效。','承诺人死亡。',to.at);if(f&&!to)tell(s,f.id,'收信人已不在，密信未获回应。','收信人死亡。',f.at)}continue}
   if(l.reply!=null)continue;const c=W(s,l.carrier);
   if(!f||!to||!c){if(['carrying','waiting','stalled'].includes(l.status)){l.status='void';l.end=d;l.whyEnd='当事人不在';L(s,{t:'letterVoid',id:l.id,why:l.whyEnd});if(f)tell(s,f.id,'密信因当事人不在而失效。','送信链中断。',f.at)}continue}
   if(l.status==='carrying'){
    if(c.at!==l.path[l.idx]){const rt=route(s,c,c.at,to.at);if(rt&&rt.path.length>1){l.path=rt.path;l.legs=rt.legs;l.idx=0;l.next=d+(rt.legs[0]||0);l.toAt=to.at;L(s,{t:'reroute',id:l.id,why:'带信人离径'})}else if(c.at===to.at){deliver(s,l,f,to,c,d);continue}else{l.status='stalled';L(s,{t:'stall',id:l.id,at:c.at})}continue}
    if(l.idx<l.path.length-1&&d>=l.next){c.at=l.path[l.idx+1];l.idx++;if(l.idx<l.path.length-1)l.next=(l.next||d)+(l.legs[l.idx]||1)}
   }
   if(c.at===to.at){deliver(s,l,f,to,c,d);continue}
   if((l.idx>=l.path.length-1&&c.at===l.toAt)||l.status==='waiting'||l.status==='stalled'){
    const rt=route(s,c,c.at,to.at);
    if(rt&&rt.path.length>1){l.path=rt.path;l.legs=rt.legs;l.idx=0;l.next=d+(rt.legs[0]||0);l.toAt=to.at;l.status='carrying';L(s,{t:'reroute',id:l.id,why:'收信人位置变'})}
    else if(l.status!=='waiting'){l.status='waiting';L(s,{t:'wait',id:l.id,at:c.at})}
   }
  }
 }
 function init(s){
  if(s.treaty15?.v===1)return s;
  const z=Z(s),d=s.day|0;z.last=d;scan(s,true);return s;
 }
 return {init,tick,options,act,tie:T,coop,hasTech:hasT,route,state:Z};
})();
