globalThis.Bonds15=(()=>{
'use strict';
const N=(v,d=0)=>Number.isFinite(+v)?+v:d;
const A=(s,k)=>Array.isArray(s[k])?s[k]:(s[k]=[]);
const OPEN=x=>x==='待回应'||x==='已求缓';
const R=s=>(globalThis.V15&&typeof globalThis.V15.rand==='function')?globalThis.V15.rand(s):0.5;
function S(s){
  let b=s.bonds15;
  if(!b||typeof b!=='object'||b.v!==1)b=s.bonds15={v:1,groups:[],debts:[],claims:[],acts:[],know:[],notes:[],orgs:{},seq:0,last:null,seeded:false};
  for(const k of['groups','debts','claims','acts','know','notes'])if(!Array.isArray(b[k]))b[k]=[];
  if(!b.orgs||typeof b.orgs!=='object')b.orgs={};
  if(!Number.isFinite(+b.seq))b.seq=0;
  if(b.last===undefined)b.last=null;
  return b;
}
function buildGroups(s,b){
  const homes=s.homes,orgs=new Map(s.orgs.map(o=>[o.id,o])),places=new Map(s.places.map(p=>[p.id,p]));
  const by=new Map();
  for(const h of homes){
    if(!h||!h.id)continue;
    for(const oid of h.ties||[]){
      if(!orgs.has(oid))continue;
      const k=h.at+'\u0000'+oid;
      if(!by.has(k))by.set(k,[]);
      by.get(k).push(h);
    }
  }
  const entries=[...by.entries()].map(([k,hs])=>{
    const [at,oid]=k.split('\u0000');
    return{at,oid,o:orgs.get(oid),hs};
  }).filter(e=>e.hs.length>=2);
  entries.sort((a,c)=>((a.o.kind==='武家')-(c.o.kind==='武家'))||String(a.at).localeCompare(String(c.at))||String(a.oid).localeCompare(String(c.oid)));
  const used=new Set();
  for(const e of entries){

    const hs=e.hs.slice().sort((x,y)=>((x.group?1:0)-(y.group?1:0))||String(x.id).localeCompare(String(y.id)));
    if(hs.length<2)continue;
    const key=e.at+'|'+hs.map(h=>h.id).sort().join(',');
    if(used.has(key))continue;
    used.add(key);
    const oset=new Set();
    for(const h of hs)for(const t of h.ties||[])if(orgs.has(t))oset.add(t);
    if(oset.size<2)continue;
    const kinds=new Set([...oset].map(id=>orgs.get(id).kind));
    const kind=kinds.has('商家')&&kinds.has('寺院')?'市井':kinds.has('商家')?'同业':kinds.has('寺院')?'同庙':kinds.has('忍里')?'同门':'同乡';
    const trust={};
    for(const oid of oset)trust[oid]=2;
    b.groups.push({id:'bg'+(b.groups.length+1),kind,at:e.at,name:((places.get(e.at)||{}).name||e.at)+kind+'户群',homes:hs.map(h=>h.id),orgs:[...oset].sort(),trust});
  }
  if(!b.groups.length&&homes.length>=2){
    const h=homes.find(x=>(x.ties||[]).length>=2)||homes[0];
    const hs=[h,homes.find(x=>x!==h&&x.at===h.at)||homes.find(x=>x!==h)].filter(Boolean);
    if(hs.length>=2){
      const oset=new Set();
      for(const x of hs)for(const t of x.ties||[])if(orgs.has(t))oset.add(t);
      if(oset.size>=2){
        const trust={};
        for(const oid of oset)trust[oid]=2;
        b.groups.push({id:'bg1',kind:'同乡',at:h.at,name:((places.get(h.at)||{}).name||h.at)+'同乡户群',homes:hs.map(x=>x.id),orgs:[...oset].sort(),trust});
      }
    }
  }
}
function init(s){
  if(!s||typeof s!=='object')return;
  const b=S(s);
  for(const k of['places','orgs','people','homes','events','armies','orders','roads'])A(s,k);
  if(!s.homes.length&&globalThis.Economy14&&typeof globalThis.Economy14.init==='function')globalThis.Economy14.init(s);
  for(const o of s.orgs){
    if(!Number.isFinite(+o.grain))o.grain=0;
    if(!b.orgs[o.id])b.orgs[o.id]={};
  }
  if(!b.groups.length)buildGroups(s,b);
  b.seeded=true;
  return s.homes;
}
const bump=(g,oid,n)=>{g.trust[oid]=Math.max(0,Math.min(9,(g.trust[oid]==null?2:g.trust[oid])+n));};
const orgRep=(s,oid)=>(s.people||[]).find(p=>p&&p.org===oid&&p.head&&!p.post)||(s.people||[]).find(p=>p&&p.org===oid&&p.head)||null;
const openHomes=s=>{const set=new Set();for(const o of s.orders||[])if(o&&OPEN(o.status))set.add(o.home);return set;};
const hasOpenOrder=(s,oid)=>(s.orders||[]).some(o=>o&&o.org===oid&&OPEN(o.status));
function pushEvent(s,o){
  s.events.push({day:N(s.day),at:o.at||'',home:o.home||'',org:o.org||'',text:o.text,why:o.why||'',topic:'借贷',actors:[],bond:true});
  let n=0;
  for(let i=s.events.length-1;i>=0;i--)if(s.events[i]&&s.events[i].bond){n++;if(n>60)s.events.splice(i,1);}
}
function addNote(s,b,pid,text,why,at){
  if(!pid)return;
  if(globalThis.V15&&typeof globalThis.V15.note==='function'){try{globalThis.V15.note(s,pid,text,why||'',at||'');}catch(e){}}
  b.notes.push({p:pid,t:String(text||''),d:N(s.day),at:at||'',why:why||''});
  if(b.notes.length>120)b.notes.splice(0,b.notes.length-120);
}
function makeClaim(s,b,o){
  const c={id:'c'+(++b.seq),text:String(o.text||''),at:o.at||'',org:o.org||'',home:o.home||'',group:o.group||'',day:N(s.day),hop:o.hop==null?2:Math.max(0,Math.min(3,o.hop)),max:3,conf:0};
  b.claims.push(c);
  if(b.claims.length>24){const i=b.claims.findIndex(x=>x.hop<=0);b.claims.splice(i>=0?i:0,1);}
  return c;
}
function recipients(s,b,c){
  const homes=new Map(s.homes.map(h=>[h.id,h])),out=[];
  const add=(who,type)=>{if(who&&!out.some(x=>x.who===who))out.push({who,type});};
  const g=c.group?b.groups.find(x=>x.id===c.group):null;
  if(g){for(const hid of g.homes)add(hid,'h');for(const oid of g.orgs)add(oid,'o');}
  if(c.home){const h=homes.get(c.home);add(c.home,'h');if(h)for(const oid of h.ties||[])add(oid,'o');}
  if(c.org){add(c.org,'o');for(const gg of b.groups)if(gg.orgs.includes(c.org))for(const hid of gg.homes)add(hid,'h');}
  if(out.length>8)out.length=8;
  return out;
}
function propagateOne(s,b,c){
  if(!c||c.hop<=0)return false;
  const rs=recipients(s,b,c);
  if(!rs.length){c.hop=0;return false;}
  const known=new Set();
  for(const k of b.know)if(k.claim===c.id)known.add(k.who);
  const start=Math.floor(R(s)*rs.length)%rs.length;
  let pick=null;
  for(let i=0;i<rs.length;i++){const r=rs[(start+i)%rs.length];if(!known.has(r.who)){pick=r;break;}}
  if(!pick){c.hop=0;return false;}
  b.know.push({who:pick.who,claim:c.id,at:c.at,day:N(s.day),hop:c.hop,text:c.text,type:pick.type});
  if(b.know.length>160)b.know.splice(0,b.know.length-160);
  let pid='';
  if(pick.type==='h'){
    const p=(s.people||[]).find(p=>p.home===pick.who&&p.head)||(s.people||[]).find(p=>p.home===pick.who);
    if(p)pid=p.id;
  }else{const p=orgRep(s,pick.who);if(p)pid=p.id;}
  if(pid&&s.people.find(p=>p.id===pid)?.at===c.at)addNote(s,b,pid,'转述：'+c.text,'经户群或组织关系传来的一条主张。',c.at);
  c.hop-=1;
  return true;
}
function notify(s,b,o){
  const ids=[];
  if(o.home)for(const p of s.people||[])if(p.home===o.home&&p.head)ids.push(p.id);
  if(o.org){const p=orgRep(s,o.org);if(p)ids.push(p.id);}
  if(o.group){const g=b.groups.find(x=>x.id===o.group);if(g)for(const hid of g.homes)for(const p of s.people||[])if(p.home===hid&&p.head)ids.push(p.id);}
  for(const pid of [...new Set(ids)].slice(0,4))if(s.people.find(p=>p.id===pid)?.at===o.at)addNote(s,b,pid,o.text,o.why||'',o.at||'');
}
function activity(s,b,o){
  b.acts.push({day:N(s.day),at:o.at||'',org:o.org||'',group:o.group||'',home:o.home||'',kind:o.kind||'事',amount:N(o.amount),text:String(o.text||''),why:o.why||''});
  if(b.acts.length>80)b.acts.splice(0,b.acts.length-80);
  pushEvent(s,o);
  const c=makeClaim(s,b,{...o,hop:2});
  let n=0;
  for(const x of b.claims){
    if(n>=3)break;
    if(x.id===c.id||x.hop<=0)continue;
    const match=(o.group&&x.group===o.group)||(o.org&&x.org===o.org&&x.at===o.at)||(o.home&&x.home===o.home&&x.at===o.at);
    if(match){x.hop=Math.min(x.max,x.hop+1);x.conf=(x.conf||0)+1;propagateOne(s,b,x);n++;}
  }
  notify(s,b,o);
  return c;
}
function prune(s,b){
  const day=N(s.day),homeIds=new Set((s.homes||[]).map(h=>h&&h.id));
  b.groups=b.groups.filter(g=>g&&g.homes&&g.homes.some(id=>homeIds.has(id)));
  for(const g of b.groups)for(const k of['lastMob','lastLoan']){
    const m=g[k];
    if(m)for(const oid of Object.keys(m))if(!g.orgs.includes(oid))delete m[oid];
  }
  b.claims=b.claims.filter(c=>c&&(c.hop>0||day-c.day<=20));
  if(b.claims.length>24)b.claims.splice(0,b.claims.length-24);
  if(b.debts.length>80){
    const open=b.debts.filter(d=>d&&d.left>0),room=Math.max(0,80-open.length),closed=b.debts.filter(d=>d&&d.left<=0).slice(-room);
    b.debts=open.concat(room?closed:[]);
    
  }
  if(b.know.length>160)b.know.splice(0,b.know.length-160);
  if(b.notes.length>120)b.notes.splice(0,b.notes.length-120);
  if(b.acts.length>80)b.acts.splice(0,b.acts.length-80);
}
function tick(s){
  if(!s||typeof s!=='object')return;
  init(s);
  const b=S(s),day=N(s.day);
  if(b.last===day)return;
  b.last=day;
  const homes=new Map(s.homes.map(h=>[h.id,h])),orgs=new Map(s.orgs.map(o=>[o.id,o])),places=new Map(s.places.map(p=>[p.id,p])),locked=openHomes(s);
  for(const d of b.debts){
    if(!d||d.left<=0)continue;
    const h=homes.get(d.home),o=orgs.get(d.org);
    if(!h||!o){d.status='已失效';continue;}
    if(locked.has(h.id))continue;
    if(d.kind==='贷'){
      const pop=Math.max(1,N(h.pop)),keep=day>d.due?pop*3:pop*10;
      if(N(h.grain)>keep){
        const pay=Math.min(d.left,Math.floor(N(h.grain)-keep));
        if(pay>0){
          h.grain=Math.max(0,N(h.grain)-pay);
          o.grain=Math.max(0,N(o.grain))+pay;
          d.left-=pay;d.paid=(d.paid||0)+pay;d.status=d.left<=0?'已清':'部分';
          const g=b.groups.find(x=>x.id===d.group);
          if(g)bump(g,d.org,1);
          activity(s,b,{at:h.at,org:o.id,home:h.id,group:d.group,kind:'还',amount:pay,text:`${h.name}向${o.name}归还${pay}份，债${d.id}余${d.left}`,why:'户有余粮，按旧债归还；原债编号与本金保留。'});
        }
      }
      if(d.left>0&&day>d.due&&!(d.defer>0)&&N(h.grain)<pop*4){
        d.defer=1;d.due=day+15;d.status='求缓';
        const g=b.groups.find(x=>x.id===d.group);
        if(g)bump(g,d.org,-1);
        activity(s,b,{at:h.at,org:o.id,home:h.id,group:d.group,kind:'缓',amount:0,text:`${h.name}无力归还${d.id}，请求宽限十五日`,why:'存粮不足；原债本金未减。'});
      }
    }
  }
  for(const g of b.groups){
    const hs=g.homes.map(id=>homes.get(id)).filter(h=>h&&h.id);
    if(!hs.length)continue;
    const pop=hs.reduce((n,h)=>n+Math.max(0,N(h.pop)),0);
    if(pop<=0)continue;
    const gNeed=hs.reduce((n,h)=>n+Math.max(0,N(h.pop)*20-N(h.grain)),0);
    for(const oid of g.orgs){
      const o=orgs.get(oid);
      if(!o)continue;
      if(g.trust[oid]==null)g.trust[oid]=2;
      const trust=g.trust[oid];
      const lastMob=g.lastMob&&g.lastMob[oid]!=null?g.lastMob[oid]:-99;
      const lastLoan=g.lastLoan&&g.lastLoan[oid]!=null?g.lastLoan[oid]:-99;
      if((o.kind==='商家'||o.kind==='寺院')&&gNeed>0&&day-lastLoan>=10&&g.loanDay!==day){
        const surplus=Math.max(0,Math.floor(N(o.grain))-Math.max(50,Math.floor(Math.max(0,N(o.grain))*0.5)));
        if(surplus>0){
          const open=b.debts.filter(d=>d.group===g.id&&d.left>0),owed=open.reduce((n,d)=>n+d.left,0);
          if(trust>0&&owed<pop*40&&open.length<4){
            const cand=hs.filter(h=>!locked.has(h.id)).sort((a,c)=>(N(a.grain)/Math.max(1,N(a.pop)))-(N(c.grain)/Math.max(1,N(c.pop))))[0];
            if(cand){
              const amount=Math.min(surplus,500,Math.max(1,Math.ceil(gNeed)));
              if(amount>0){
                o.grain=Math.max(0,N(o.grain))-amount;
                cand.grain=Math.max(0,N(cand.grain))+amount;
                const id='d'+(++b.seq);
                b.debts.push({id,group:g.id,home:cand.id,org:o.id,amount,left:amount,paid:0,day,origDue:day+30,due:day+30,status:'未还',kind:'贷',defer:0});
                bump(g,oid,1);
                (g.lastLoan||(g.lastLoan={}))[oid]=day;
                g.loanDay=day;
                activity(s,b,{at:g.at,org:o.id,home:cand.id,group:g.id,kind:'贷',amount,text:`${g.name}向${o.name}借${amount}份口粮，立债${id}`,why:'户群存粮低于二十日；组织留足自身储备后出借，旧债不并入。'});
              }
            }
          }
        }
      }
    }
  }
  let steps=0;
  for(const c of b.claims){
    if(steps>=3)break;
    if(c&&c.hop>0){propagateOne(s,b,c);steps++;}
  }
  prune(s,b);
}
function view(s,id){
  if(!s||typeof s!=='object')return[];
  init(s);
  const b=S(s),p=(s.people||[]).find(x=>x&&x.id===id);
  if(!p)return[];
  const places=new Map((s.places||[]).map(x=>[x.id,x])),homes=new Map((s.homes||[]).map(h=>[h.id,h])),orgs=new Map((s.orgs||[]).map(o=>[o.id,o]));
  const known=new Set(globalThis.V15&&typeof globalThis.V15.known==='function'?(globalThis.V15.known(s,id)||[]):[]);
  if(p.at)known.add(p.at);
  const out=[],here=places.get(p.at);
  out.push('所在：'+(here?here.name:p.at)+(here&&here.region?'（'+here.region+'）':''));
  if(known.size)out.push('已知地点：'+[...known].slice(0,8).map(pid=>(places.get(pid)||{}).name||pid).join('、'));
  const roads=Array.isArray(p.roads)?p.roads:[];
  if(roads.length)out.push('已知道路 '+roads.length+' 段');
  const home=p.home?homes.get(p.home):null,grp=home?b.groups.find(g=>g.homes.includes(home.id)):null;
  if(home){
    out.push('本户：'+(home.name||home.id)+'，'+Math.floor(N(home.pop))+'口，现粮'+Math.floor(N(home.grain))+'，种粮'+Math.floor(N(home.seed))+(home.hunger>0?'，缺粮中':''));
    if(grp){
      out.push('户群：'+grp.name+'（'+grp.kind+'），'+grp.homes.length+'户，关联'+grp.orgs.map(oid=>(orgs.get(oid)||{}).name||oid).join('、'));
      out.push('信任：'+grp.orgs.map(oid=>((orgs.get(oid)||{}).name||oid)+':'+(grp.trust[oid]==null?2:grp.trust[oid])).join(' '));
      for(const d of b.debts)if(d.group===grp.id&&d.left>0)out.push('户群债务 '+d.id+'：'+((orgs.get(d.org)||{}).name||d.org)+' '+d.left+'/'+d.amount+'份 '+d.status+' 期'+d.due);
      for(const k of b.know)if(k.who===grp.id&&known.has(k.at))out.push('户群所闻：'+k.text);
    }
    for(const k of b.know)if(k.who===home.id&&known.has(k.at))out.push('本户所闻：'+k.text);
  }
  if(p.org){
    const o=orgs.get(p.org);
    if(o){
      out.push('所属：'+o.name+'（'+o.kind+'），仓粮'+Math.floor(N(o.grain)));
      if(p.head||p.post){
        for(const d of b.debts)if(d.org===o.id&&d.left>0)out.push('应收 '+d.id+'：'+((homes.get(d.home)||{}).name||d.home)+' '+d.left+'/'+d.amount+'份 '+d.status);
        for(const k of b.know)if(k.who===o.id&&known.has(k.at))out.push('组织所知：'+k.text);
      }
    }
  }
  for(const n of b.notes.filter(n=>n.p===id).slice(-12))out.push('〔'+n.d+'日〕'+n.t);
  for(const m of (p.heard||[]).slice(0,6))if(m&&m.text)out.push('听闻：'+m.text);
  const seen=new Set(),res=[];
  for(const line of out){
    const t=String(line);
    if(!seen.has(t)){seen.add(t);res.push(t);if(res.length>=40)break;}
  }
  return res;
}
return{init,tick,view};
})();