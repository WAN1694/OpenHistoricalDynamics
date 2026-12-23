(()=>{
const G=globalThis,P=(s,i)=>(s.people||[]).find(p=>p.id===i),L=(s,i)=>(s.places||[]).find(p=>p.id===i),N=(s,i)=>(L(s,i)||{}).name||i||'',K=['征召','问军情','征询意见','进取','驻守','调粮'];
const note=(s,i,t,w,a)=>{if(G.V15&&G.V15.note)G.V15.note(s,i,t,w,a)};
const path=(s,p,a,b)=>a===b&&L(s,a)?[a]:(p&&G.V15&&G.V15.path?G.V15.path(s,p,a,b)||[]:[]);
function intel(s,r,to){
 if(r.post==='粮吏'){const rec=s.staff17.items.find(x=>x.id===r.id&&x.at===to);return rec?.lines.at(-1)||'此处不在分管范围，暂无账目。'}
 const a=s.armies.filter(u=>u.at===to&&r.at===to)
 const msg=r.heard.find(x=>x.at===to&&!x.private&&x.topic!=='地理')
 return a.map(u=>u.name+' · 兵'+u.men+' 粮'+u.grain).join('，')||msg?.text||'此地暂无可靠军情。'
}
function advice(s,r,to){
 const ref=r.register?.[to],a=s.armies.find(u=>u.org===r.org&&u.at===r.at)
 if(r.post==='粮吏')return intel(s,r,to)
 if(a&&!Levy17.ready(s,a))return '随军不足四日粮，请先筹运。'
 if(!ref&&r.at!==to)return '此地所知有限，建议先遣人探访。'
 return (ref?.owner===r.org?'此处在册，宜先固守。':'请先核查驻军与补给。')+(a?'身边有'+a.men+'兵。':'')
}
const loc=(b,o)=>o.at===b.at?o.at:((b.lastOfficer||{})[o.id]||{}).at||'';
function answer(s,l,r,b){
 if(l.kind==='问军情')return intel(s,r,l.to);
 if(l.kind==='征询意见')return advice(s,r,l.to);
 if(!G.V15||!G.V15.role||!G.V15.role(s,l.by)||r.org!==b.org)return '婉拒：无权委任。';
 if(l.kind==='征召')return Levy17.muster(s,l.by,r.id,l.count,l.provisions)
 if(l.kind==='调粮'){if(r.post!=='属官'||r.army)return '婉拒：非经办属官，不能调粮。';
  const x=G.Duty15&&G.Duty15.send?G.Duty15.send(s,l.by,{kind:'调粮',agent:r.id,to:l.to}):'属官不可用。';
  return (typeof x==='string'&&x.indexOf('已发令')===0?'受命：':'未能受命：')+x}
 if(!r.army)return '婉拒：未领部队，不能'+l.kind+'。';
 if(b.at!==r.at){
 const a=s.armies.find(u=>u.id===r.army&&u.org===b.org)
 if(!Levy17.authorized(s,b,a)||a.at!==r.at)return '无权调动此军。'
 if(l.kind==='驻守'&&a.at!==l.to)return '尚未抵达驻地。'
 if(l.kind==='进取'&&V15.path(s,b,a.at,l.to).length<2)return '未获行军路线。'
 Command14.applyOrder(s,a,l.kind==='进取'?'march':'hold',l.to,b.id)
 if(l.kind==='进取'&&a.grain<4*a.men)return '接令时待粮，现有 '+a.grain+' 份，需补给。'
 return '接令时兵 '+a.men+' 人，粮 '+a.grain+' 份。'}
 const C=G.Command14;if(!C||!C.actions||!C.act)return '未能受命：军令不可用。';
 const f=(C.actions(s,l.by)||[]).find(a=>{const q=String(a.id).split('|');return l.kind==='进取'?q[0]==='march'&&q[1]===r.army&&q[2]===l.to:q[0]==='hold'&&q[1]===r.army&&loc(b,r)===l.to});
 if(!f)return '婉拒：当前军令不可行。';
 const x=C.act(s,l.by,f.id);
 return (typeof x==='string'&&x.indexOf('传令失败')===0?'未能受命：':'受命：')+x}
function send(s,id,rid,k,to,count){s.letters17=Array.isArray(s.letters17)?s.letters17:[];
 const b=P(s,id),r=P(s,rid);if(!b||!r||!V15.role(s,id)||b.org!==r.org||!Circles14.knows(s,id,rid)||!V15.known(s,id).includes(to)||K.indexOf(k)<0||!L(s,to))return null;
 if(s.trips.some(t=>t.person===id||t.person===rid))return null;
 if(s.letters17.some(l=>l.by===id&&l.recipient===rid&&l.kind===k&&l.to===to&&['在途','回信在途'].includes(l.status)))return null;
 s.seq17=(s.seq17|0)+1;const l={provisions:k==='征召'?Levy17.days(s,b,r.at):undefined,count,sent17:s.time17,id:'l'+s.seq17,by:id,recipient:rid,kind:k,to,status:'在途',reply:null,day:s.day|0};s.letters17.push(l);
 if(b.at===r.at&&!s.trips.some(t=>t.person===rid)){
 l.reply=answer(s,l,r,b);l.face=true;l.status='已回信';note(s,id,r.name+'当面答复：'+l.reply,'当面议事',b.at);return l}
 const t=G.Trip17&&G.Trip17.send?G.Trip17.send(s,{from:b.at,to:r.at,by:id,org:b.org||'',kind:'信使',person:'',tag:'letter:'+l.id}):null;
 if(t&&['进取','驻守'].includes(k)){
  const a=s.armies.find(a=>a.id===r.army);if(a)J18.log(s,a,'发令',b.name+' 致 '+r.name+' · 书信'+k+N(s,to),b.at)
 }
 if(!t){if(l.status==='在途')l.status='未达'}else l.trip=t.id;return l}
function arrive(s,t){const g=String(t&&t.tag||'');if(g.slice(0,7)!=='letter:')return;
 const back=g.slice(-2)===':r',l=(s.letters17||[]).find(x=>x.id===g.slice(7,back?-2:undefined));if(!l)return;
 if(back){if(l.status!=='回信在途')return;l.reply=l.sealed17??l.reply;delete l.sealed17;l.status='已回信';l.return17=s.time17;l.at=s.day|0;const b=P(s,l.by),r=P(s,l.recipient);
  if(b)V15.note(s,b.id,(r?r.name:'对方')+'回信（'+l.kind+'·'+N(s,l.to)+'）：'+(l.reply||''),'回信由信使送回。',l.to,{cat:'书信',sender:l.recipient,letter:l.id});return}
 if(l.status!=='在途')return;const r=P(s,l.recipient),b=P(s,l.by);if(!r||!b){l.status='未达';return}
 const unavailable=r.at!==t.to||s.trips.some(x=>x.person===r.id)||r.org!==b.org
 for(const e of t.route)if(!r.roads.some(x=>x.includes(e.a)&&x.includes(e.b)))r.roads.push([e.a,e.b])
 l.status='已送达';l.delivered17=s.time17;l.at=s.day|0;if(!unavailable)note(s,r.id,b.name+'来信：'+l.kind+'，涉'+N(s,l.to)+'。','信使送达，私自来信。',r.at);
 l.reply=unavailable?'信使未能在原址交付，请核实任所再发。':answer(s,l,r,b);l.status='回信在途';
 if(!unavailable&&b.at===r.at){l.status='已回信';l.return17=s.time17;note(s,b.id,r.name+'当面回复：'+l.reply,'两地已会合',r.at);return}
 l.sealed17=l.reply;l.reply=null;
 const rt=G.Trip17&&G.Trip17.send?G.Trip17.send(s,{from:t.to||r.at,to:t.from,by:r.id,org:r.org||'',kind:'信使',person:'',tag:'letter:'+l.id+':r',reverse17:t.route}):null;
 if(!rt&&l.status==='回信在途')l.status='回信未达'}
G.Letter17={send,arrive,advice};
})()