(function (g) {
  'use strict';
  const PREFIX = 'Run22preview:';
  const VERSION = 2;

  function upgrade(s) {
    delete s.actionBudget;
    for(const p of s.people){p.roads??=[];p.heard??=[]}
    if (g.Command14 && g.Circles14 && (s.officesVersion||0)<3) {
      g.Command14.init(s);
      g.Circles14.init(s);
      for(const p of s.people) {
        if(!p.follow)continue;
        const troop=s.armies.find(a=>a.id===p.follow);
        if(troop ? !p.org || troop.org!==p.org : !g.Circles14.knows(s,p.id,p.follow))p.follow='';
      }
      s.officesVersion = 3;
    }
    return s;
  }
  // 存档内共用消息正文及重复的转述说明。读档时各自还原，事件同名但内容不同也不会合并。
  // Repeated sentences are stored as a template and its numbers.
  // Byte LZW. Freeze the dictionary before Unicode surrogate code points.
  function compress(raw){
    if(raw.length<950000)return raw
    const bytes=new TextEncoder().encode(raw),dict=new Map(),out=['!']
    let key=bytes[0],next=256
    for(let i=1;i<bytes.length;i++){
      const b=bytes[i],pair=key*256+b,value=dict.get(pair)
      if(value!==undefined){key=value;continue}
      out.push(String.fromCharCode(key+32))
      if(next<55264)dict.set(pair,next++)
      key=b
    }
    out.push(String.fromCharCode(key+32))
    return out.join('')
  }
  function expand(raw){
    if(raw[0]!=='!')return raw
    const dict=Array.from({length:256},(_,i)=>String.fromCharCode(i))
    let prev=dict[raw.charCodeAt(1)-32],out=[prev]
    for(let i=2;i<raw.length;i++){
      const code=raw.charCodeAt(i)-32
      const chunk=code===dict.length?prev+prev[0]:dict[code]
      if(dict.length<55264)dict.push(prev+chunk[0])
      out.push(chunk);prev=chunk
    }
    const data=out.join(''),bytes=new Uint8Array(data.length)
    for(let i=0;i<bytes.length;i++)bytes[i]=data.charCodeAt(i)
    return new TextDecoder().decode(bytes)
  }
  function pack(s,id) {
    const texts=[], keys=new Map();
    function ref(value){
      if(value===undefined)return null;
      if(!keys.has(value)){keys.set(value,texts.length);texts.push(value)}
      return keys.get(value);
    }
    const encode=q=>{
      if(!Array.isArray(q.heard))return q;
      return {...q,heard:q.heard.map(({source,why,level,heard,...body})=>
        [ref(JSON.stringify(body)),ref(source),ref(why),level,heard])};
    };
    const phrase=t=>{
      const nums=[]
      const key=t.replace(/[0-9]+|\x01/g,n=>{nums.push(n);return '\x01'})
      return [ref(key),...nums]
    }
    const archive=Object.entries(s.inbox18||{}).map(([k,ms])=>[k,ms.map(({time,cat,text,why,at,read,...extra})=>[time,ref(cat),phrase(text),ref(why),ref(at),read?1:0,ref(JSON.stringify(extra))])])
    const ledger=(s.log18||[]).map(([t,a,k,at,msg,n])=>[t,ref(a),ref(k),ref(at),phrase(msg),n])
    return {v:VERSION,id,texts,archive,ledger,s:{...s,supply19:s.supply19?Supply19.save(s):null,inbox18:undefined,log18:undefined,people:s.people.map(encode),homes:s.homes.map(encode),orgs:s.orgs.map(encode)}};
  }
  function unpack(d){
    if(!Array.isArray(d.texts))return d.s;
    const t=d.texts;
    const phrase=nums=>{let i=0;return t[nums[0]].replace(/\x01/g,()=>nums[++i])}
    if(d.archive)d.s.inbox18=Object.fromEntries(d.archive.map(([k,ms])=>[k,ms.map(([time,c,msg,w,a,r,x])=>({time,cat:t[c],text:phrase(msg),why:t[w],at:t[a],...(r?{read:true}:{}),...JSON.parse(t[x])}))]))
    if(d.ledger)d.s.log18=d.ledger.map(([day,a,k,l,msg,n])=>[day,t[a],t[k],t[l],phrase(msg),n])

    for(const q of [...d.s.people,...d.s.homes,...d.s.orgs]){
      if(!Array.isArray(q.heard))continue;
      q.heard=q.heard.map(([body,source,why,level,heard])=>{
        const m=JSON.parse(t[body]);
        if(source!==null)m.source=t[source];
        if(why!==null)m.why=t[why];
        return {...m,level,heard};
      });
    }
    return d.s;
  }
  const api = {
    options(s,id) {
      g.Inquiry15.actions=g.Inquiry15.options;const modules=[g.Social14,g.Command14,g.Circles14,g.Inquiry15];
      return modules.flatMap((mod,i)=>mod.actions(s,id).map(a=>({...a,provider:i})));
    },
    perform(s,id,action) {
      const mod=[g.Social14,g.Command14,g.Circles14,g.Inquiry15][action.provider];
      const current=mod?.actions(s,id).find(a=>a.id===action.id&&a.to===action.to);
      if(!current)return '情形已变，请重新看看身边。';
      const answer=mod.act(s,id,current.id);
      if(current.to && !current.id.startsWith('follow:')){
        const who=s.people.find(p=>p.id===id), other=s.people.find(p=>p.id===current.to);
        if(who&&other&&other.at===who.at)g.Circles14.met(s,id,other.id);
      }
      return answer;
    },
    start() {
      const s = g.World14.create();
      g.Economy14.init(s);
      g.Social14.init(s);
      return upgrade(s);
    },
    next(s) {
      s.day++;
      g.Command14?.tick(s);
      g.World14.tick(s);
      g.Command14?.after(s);
      g.Economy14.tick(s);
      g.Social14.tick(s);
      g.Circles14?.tick(s);
      if(s.events.length>400)s.events.splice(0,s.events.length-400);
      return s;
    },
    date(day) {
      const d = new Date(Date.UTC(1560, 4, 1) + (day || 0) * 864e5);
      return d.getUTCFullYear() + '年' + (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日';
    },
    doAction(s, id, fn) {
      const p = (s.people || []).find(x => x.id === id);
      const before = p ? p.at : undefined;
      const msg = fn();
      g.Social14.sync(s);
      if (p && p.at !== before) Turn17.day(s,id);
      return typeof msg === 'string' ? msg : msg == null ? '行动完成' : String(msg);
    },
    save(s, id, slot) {
      if (slot !== 'auto' && slot !== 'manual') return false;
      try {
        g.localStorage.setItem(PREFIX + slot, compress(JSON.stringify(pack(s,id))));
        return true;
      } catch (e) {
        return false;
      }
    },
    load(slot) {
      if (slot !== 'auto' && slot !== 'manual') return null;
      try {
        const raw = g.localStorage.getItem(PREFIX + slot);
        if (!raw) return null;
        const d = JSON.parse(expand(raw));
        if (!d || ![1,VERSION].includes(d.v) || !d.s || typeof d.s !== 'object') return null;
        const s=upgrade(unpack(d))
        if(s.supply19) Supply19.load(s,s.supply19)
        return {s,id:d.id};
      } catch (e) {
        return null;
      }
    }
  };

  g.Run14 = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);


