globalThis.Command14 = (() => {
  const TOP = '军令', place = (s, id) => (s.places || []).find(x => x.id === id), pname = (s, id) => (place(s, id) || {}).name || id || '未知地';
  const links = (s, id) => (((place(s, id) || {}).links) || []).filter(x => place(s, x)), person = (s, id) => (s.people || []).find(x => x.id === id);
  const army = (s, id) => (s.armies || []).find(x => x.id === id), officers = (s, aid) => (s.people || []).filter(p => p.army === aid);
  const offIds = (s, aid) => officers(s, aid).map(p => p.id), heardOf = o => o.heard || (o.heard = []);
  const officials = (s, org, at) => (s.people || []).filter(p => p.org === org && !p.dead19 && p.post && p.post!=='粮吏' && !p.army && (at === undefined || p.at === at));
  const roadsOf = (s, at) => links(s, at).map(x => [at, x]);
  function emit(s, at, text, why, org, actors) {
    actors=[...new Set(actors.filter(id=>person(s,id)?.at===at))];
    s.events.push({day:s.day, at,text,why,topic:TOP,org,actors});
  }
  function step(s, from, to) { if (!from || !to || from === to) return null;
    const prev = new Map([[from, null]]), q = [from];
    for (let i = 0; i < q.length; i++) for (const v of links(s, q[i])) { if (prev.has(v)) continue;
      prev.set(v, q[i]); if (v === to) { let c = v; while (prev.get(c) !== from) c = prev.get(c); return c; } q.push(v);
    } return null;
  }
  function knownAt(s, lord, off) { if (off.at === lord.at) return { at: off.at, day: s.day | 0, direct: true };
    const last=lord.lastOfficer?.[off.id];
    return last?{...last,direct:false}:null;
  }
  function init(s) { s.day = s.day | 0; ['places', 'orgs', 'people', 'homes', 'armies', 'events'].forEach(k => { if (!Array.isArray(s[k])) s[k] = []; });
    const st = s.cmd14 || (s.cmd14 = { seq: 0, orders: [] }); if (!Array.isArray(st.orders)) st.orders = []; st.seq = st.seq | 0;
    s.people.forEach(p => { heardOf(p); p.roads = p.roads || []; p.follow = p.follow || ''; }); s.homes.forEach(heardOf);
    const inherit = p => {
      const sources=s.homes.filter(h=>h.group&&h.at===p.at);
      const source=sources.find(h=>h.ties?.includes(p.org))||sources[0];
      p.heard=(source?.heard||[]).filter(e=>!e.private && e.topic!=='家账' && e.topic!==TOP && !e.home)
        .slice(0,8).map(e=>({...e,source:'本地旧闻',level:1,heard:s.day,why:'当地户群流传的公开见闻。'}));
      p.roads=roadsOf(s,p.at);
    };
    const spawn = (id, post, org, at, aid) => { let p = person(s, id);
      if (!p) { p = { id, name: post + (s.people.filter(x => x.post === post).length + 1), at, job: post, org, home: '', head: false, heard: [], roads: [], follow: '', post };
        if (aid) p.army = aid; s.people.push(p);
      } p.post = p.post || post; if (aid) p.army = p.army || aid; inherit(p);
    };
    // 里役代表已有当地户群的交往窗口，不新增户口、私账或组织权限。
    for(const at of new Set(s.homes.filter(h=>h.group).map(h=>h.at))){
      const id='c14_local_'+at;
      if(!person(s,id))spawn(id,'里役','',at);
    }
    s.orgs.forEach(o => { if (!officials(s, o.id).length) spawn('c14_off_' + o.id, '属官', o.id, o.at); });
    s.armies.forEach(a => { a.base = a.base || a.at; a.rest = a.rest | 0; a.retreat = !!a.retreat; a.task = a.task || null;
      if (!a.merged21 && !officers(s, a.id).length) spawn('c14_army_' + a.id, '军官', a.org, a.at, a.id);
    });
    after(s); return s;
  }
  function applyOrder(s, a, cmd, dest, byId) { const actors = [byId, ...offIds(s, a.id)]; s.cmd14.orders=s.cmd14.orders.filter(o=>o.army!==a.id);
    if(cmd==='march'){
      a.sortie18=(a.sortie18||0)+1
      const sent=s.log18?.findLast(r=>r[1]===a.id&&r[2]==='发令'&&r[5]===a.sortie18-1)
      if(sent)sent[5]=a.sortie18
    }
    J18.log(s,a,'接令',person(s,byId).name+' → '+(officers(s,a.id)[0]?.name||a.name)+' · '+({march:'进取 '+pname(s,dest),hold:'驻守',back:'回营',auto:'恢复自主'})[cmd]+'　兵 '+a.men+'　粮 '+a.grain)
    const route=cmd==='march'?V15.path(s,person(s,byId),a.at,dest).slice(1):[]
    if(cmd==='march'&&!route.length){
      J18.log(s,a,'停令','接令时无可用行程');V15.note(s,byId,a.name+'未能按令行军。','接令时已无可用行程。',a.at)
      emit(s,a.at,a.name+'位置已变，行军令未能执行','命令所指已非邻路。',a.org,actors);
      return;
    }
    if (cmd === 'auto') { a.command = null; emit(s, a.at, `${person(s, byId).name}令${a.name}恢复自主`, '主君传令', a.org, actors, true); }
    if (cmd === 'hold') { a.command = { cmd: 'hold' }; emit(s, a.at, `${a.name}奉命驻守${pname(s, a.at)}`, '主君传令', a.org, actors, false); }
    if (cmd === 'back') { a.command = { cmd: 'back' }; emit(s, a.at, `${a.name}奉命回营${pname(s, a.base)}`, '主君传令', a.org, actors, false); }
    if (cmd === 'march' && dest) { a.command = { cmd: 'march', dest, route };J18.log(s,a,'路线',[a.at,...route].map(k=>pname(s,k)).join(' → ')); emit(s, a.at, `${a.name}奉命向${pname(s, dest)}行军`, '主君传令', a.org, actors, false); }
  }
  function actions(s, id) { const p = person(s, id); if (!p || !V15.role(s,id)) return [];
    const out = [], canRelay = !!officials(s, p.org, p.at).length;
    (s.armies || []).filter(a => !Bridge19.controlsArmy(s,a)&&!a.merged21&&a.task!=="覆没"&&!a.dispersed19&&Levy17.authorized(s,p,a)).forEach(a => {
      const off = officers(s, a.id)[0], k = off && knownAt(s, p, off); if (!k || (!k.direct && !canRelay)) return;
      const pre = k.direct ? '' : `驿传${pname(s, k.at)}·`, add = (cmd, arg, text) => out.push({ id: [cmd, a.id, arg || ''].join('|'), label: pre + text, group: TOP, to: k.direct?off.id:officials(s,p.org,p.at)[0].id });
      add('hold', '', `令${off.name}驻守${pname(s, k.at)}`);
      if (!k.direct || k.at !== a.base) add('back', '', `令${off.name}回营${pname(s, a.base)}`);
      add('auto', '', `令${off.name}恢复自主`);
      V15.known(s,id).filter(nb=>nb!==k.at&&V15.path(s,p,k.at,nb).length>1).forEach(nb => add('march', nb, `令${off.name}向${pname(s, nb)}行军`));
    }); return out;
  }
  function act(s, id, key) { const p = person(s, id), opt = actions(s, id).find(x => x.id === key);
    if (!p || !opt) return '传令失败：无权下令或军令已失效。';
    const parts = String(key).split('|'), cmd = parts[0], dest = parts.slice(2).join('|') || null, off = officers(s, parts[1])[0], a = off && army(s, off.army), k = a && knownAt(s, p, off);
    if (!a || a.org !== p.org || !k) return '传令失败：目标或通信状态已变化。';
    J18.log(s,a,'发令',p.name+' · '+(k.direct?'当面':'驿传')+' · '+opt.label,p.at)
    if (k.direct) { applyOrder(s, a, cmd, dest, p.id); if(cmd==='march'&&!Levy17.ready(s,a))return '当面接令，当前待粮，现有 '+a.grain+' 份。'; return `当面传令成功：${opt.label}。`; }
    const st = s.cmd14 || (s.cmd14 = { seq: 0, orders: [] }), mid = officials(s, p.org, p.at)[0];
    st.orders = st.orders.filter(o => o.army !== a.id);
    st.orders.push({ id: 'ord_' + (++st.seq), army: a.id, off: off.id, org: p.org, by: p.id, at: p.at, goal: k.at, seen:k.day, cmd, dest, day: s.day | 0 });
    emit(s, p.at, `${p.name}托${mid.name}向${off.name}驿传军令（送往${pname(s, k.at)}）`, '异地传令', p.org, [p.id, mid.id], true);
    return `已托${mid.name}将军令发往${pname(s, k.at)}，沿路站传，抵达接令后生效。`;
  }
  function tick(s) {
    if (!s.cmd14) init(s); const st = s.cmd14;
    st.orders = st.orders.filter(o => { const a = army(s, o.army), off = person(s, o.off);
      if (!a || !off || (s.day | 0) - o.day > 30) return false;
      if (o.at !== o.goal) { const nx = step(s, o.at, o.goal); if (nx) o.at = nx; }
      if (o.at !== o.goal) return true; if(!Levy17.authorized(s,person(s,o.by),a))return false; if (off.at === o.at) { applyOrder(s, a, o.cmd, o.dest, o.by); return false; }
      const trail=st.trail?.[a.id]?.[o.at];
      if(trail&&trail.day>=o.seen)o.goal=trail.next;
      return true;
    });
  }
  function control(s,a,spent=new Map()) {
    if(Bridge19.controlsArmy(s,a))return true;
    const t=a.command;
    if(!t)return false;
    if(a.at===a.base&&a.retreat&&!a.history.length){a.retreat=false;a.command={cmd:'hold'};a.task='回营整备';return true}
    if(a.retreat || (a.at!==a.base && a.grain<=a.men*(a.history.length+1))){
      J18.log(s,a,'折返',a.retreat?'已受阻，按原行程回撤':'余粮 '+a.grain+' 份，已达回撤线 '+a.men*(a.history.length+1)+' 份（退路 '+a.history.length+' 段及一日口粮）')
      a.command=null; a.retreat=true;return false;
    }
    if(a.rest>0){a.rest--;return true;}
    if(t.cmd==='hold'||(t.cmd==='back'&&a.at===a.base)){
      a.task='驻守';a.command={cmd:'hold'};return true;
    }
    const dest=t.cmd==='back'?a.history.at(-1):(t.route?.[0]||t.dest);
    const road=s.roads.find(r=>r.a===a.at&&r.b===dest||r.b===a.at&&r.a===dest);
    if(!road){J18.log(s,a,'停令','道路不通，原令取消');a.command=null;return false}
    if(a.grain<a.men*3){a.task='待粮';return true}
    if(road.capacity&&spent.has(road)){a.task='候渡';return true;}
    spent.set(road,true);
    if(a.history.includes(dest)) a.history.length=a.history.indexOf(dest);
    else a.history.push(a.at);
    a.at=dest;a.task=t.cmd==='back'?'回营':'奉令行军';
    a.rest=road.days-1+(road.capacity?Math.ceil(a.men/road.capacity)-1:0);
    if(t.cmd==='march')t.route?.shift();
    if(t.cmd==='march'?a.at===t.dest:a.at===a.base)a.command={cmd:'hold'};
    return true;
  }
  function after(s){
    const st=s.cmd14;st.trail||={};
    for(const a of s.armies) for(const p of officers(s,a.id)){
      if(p.at!==a.at){
        const trail=st.trail[a.id]||={};trail[p.at]={next:a.at,day:s.day};
        p.at=a.at;
        for(const edge of roadsOf(s,p.at)) if(!p.roads.some(r=>r.includes(edge[0])&&r.includes(edge[1]))) p.roads.push(edge);
        emit(s,p.at,a.name+'已至'+pname(s,p.at),'随军亲历',a.org,[p.id]);
      }
      for(const lord of s.people.filter(x=>x.org===a.org&&x.head&&!x.post&&x.at===p.at)){
        lord.lastOfficer||={};lord.lastOfficer[p.id]={at:p.at,day:s.day};
      }
    }
  }
  return { applyOrder, init, actions, act, tick, control, after };
})();
