globalThis.Circles14 = (() => {
  const K = 'circles14', E = encodeURIComponent;
  const aid = x => E(JSON.stringify(x));
  const all = s => (s && Array.isArray(s.people)) ? s.people : [];
  const has = x => x !== undefined && x !== null && x !== '';
  const find = (s, id) => all(s).find(p => p && p.id === id);
  const same = (a, b) => has(a) && a === b;
  const ekey = (a,b) => a < b ? a+':'+b : b+':'+a;
  const score = (st, a, b) => st.rel[ekey(a, b)] || 0;
  const bump = (st, a, b, n) => { if (a === b) return; const k = ekey(a, b); st.rel[k] = Math.min(9, (st.rel[k] || 0) + n); };
  const sameAt = (p, q) => has(p.at) && p.at === q.at;
  const base = (p, q) => same(p.home, q.home) || (sameAt(p, q) && ((has(p.org) && p.org === q.org) || (has(p.army) && p.army === q.army)));
  const linked = (st, p, q) => (p.org && p.org===q.org && q.army && p.lastOfficer?.[q.id]?.army21===q.army) || base(p, q) || score(st, p.id, q.id) > 0;
  function ready(s) {
    if (!s || typeof s !== 'object') return null;
    const st = s[K] = (s[K] && typeof s[K] === 'object') ? s[K] : { v: 1, rel: {}, ask: {}, lastTick: null };
    if (!st.rel || typeof st.rel !== 'object') st.rel = {}; if (!st.ask || typeof st.ask !== 'object') st.ask = {};
    if (st.lastTick === undefined) st.lastTick = null; st.v = 1;
    return st;
  }

function seedContacts(s, link) {
  const homes = new Map((s.homes||[]).map(h => [h.id, h]));
  const orgs = new Map((s.orgs||[]).map(o => [o.id, o]));
  const localAgents = new Map(), local = new Map(), reps = new Map();
  const push = (m, k, v) => (m.get(k) || m.set(k, []).get(k)).push(v);
  for (const p of s.people) {
    if (p.post === "里役") push(localAgents, p.at, p.id);
    if (!p.org || /^(主君|大名)$/.test(p.post || "")) continue;
    if (p.post==="属官") push(local, p.org + "\0" + p.at, p.id);
    const o = orgs.get(p.org), cur = reps.get(p.org);
    if (o && p.head && !p.post && (!cur || (cur.at !== o.at && p.at === o.at))) reps.set(p.org, p);
  }
  const targets = (orgId, at) => {
    const o = orgs.get(orgId);
    if (!o) return [];
    const here = local.get(orgId + "\0" + at);
    if (here && here.length) return here;
    if (!/商|寺|merchant|temple|shop/i.test(o.kind || "")) return [];
    const q = reps.get(orgId);
    return q && q.at===at ? [q.id] : [];
  };
  for (const p of s.people) {
    const ids = new Set();
    const h = p.home ? homes.get(p.home) : null;
    if (h && p.head) {
      for (const id of localAgents.get(h.at) || []) if (id !== p.id) ids.add(id);
      for (const orgId of h.ties || [])
        for (const id of targets(orgId, h.at)) if (id !== p.id) ids.add(id);
    }
    for (const m of p.heard || []) if (!m.private && m.topic==="往来" && (!m.at || m.at===(h?.at||p.at)))
      for (const id of targets(m.org, h?.at||p.at)) if (id !== p.id) ids.add(id);
    for (const id of ids) link(p.id, id);
  }
}

  function init(s){
    const st=ready(s)
    if(!st)return
    if(!st.localsSeeded){
      seedContacts(s,(a,b)=>{if(!score(st,a,b))bump(st,a,b,2)})
      st.localsSeeded=true
    }
    if(st.seeded)return
    for(const p of all(s))for(const q of all(s)) {
      if(p.id>=q.id)continue
      const service=same(p.org,q.org)&&((p.post&&q.head&&!q.post)||(q.post&&p.head&&!p.post))
      if(service||base(p,q))bump(st,p.id,q.id,3)
    }
    st.seeded=true
  }
  function knows(s,id,other){
    const p=find(s,id),q=find(s,other)
    return !!(p&&q&&id!==other&&linked(ready(s),p,q))
  }
  function ids(s, id) {
    const st = ready(s), p = find(s, id);
    if (!st || !p) return [];
    return all(s).filter(q => q && q.id != null && q.id !== id && linked(st, p, q)).sort((a,b)=>score(st,id,b.id)-score(st,id,a.id)).slice(0,8).map(q => q.id);
  }
  function actions(s, id) {
    const st = ready(s), p = find(s, id);
    if (!st || !p || !has(p.at)) return [];
    const people = all(s), circle = people.filter(q=>knows(s,id,q.id)).map(q=>q.id), inCircle = new Set(circle), out = [];
    for (const q of people) {
      if (!q || q.id == null || q.id === id || inCircle.has(q.id)) continue;
      if (sameAt(p, q)) out.push({ id: 'm:' + aid(q.id), label: '上前问安', group: '结识', to: q.id });
    }
    const offered = new Set();
    for (const fid of circle) {
      const f = find(s, fid);
      if (!f || !sameAt(p, f)) continue;
      for (const q of people) {
        if (!q || q.id == null || q.id === id || q.id === fid || inCircle.has(q.id) || offered.has(q.id)) continue;
        if (sameAt(p, q) && linked(st, f, q)) {
          offered.add(q.id);
          out.push({ id: 'i:' + aid(fid) + ':' + aid(q.id), label: '请' + f.name + '介绍身边的' + q.job, group: '引荐', to: fid, guest:q.id });
        }
      }
    }
    for (const qid of circle) {
      const q = find(s, qid);
      if (!q || !sameAt(p, q)) continue;
      const common = people.filter(c => c && c.id != null && c.id !== id && c.id !== q.id && linked(st, p, c) && linked(st, q, c));
      if (common.length) out.push({ id: 'q:' + aid(qid), label: '向' + q.name + '询问共同关系', group: '打听', to: q.id });
    }
    return out;
  }
  function act(s, id, key) {
    const st = ready(s), p = find(s, id);
    if (!st || !p) return '无法执行：人物不存在。';
    const a = actions(s, id).find(x => x.id === key), q = a && find(s, a.to);
    if (!a || !q) return '无法执行：该交互当前不可用。';
    const kind = String(key).charAt(0);
    if (kind === 'm') {
      return '上前问安，得知对方名叫'+q.name+'。';
    }
    if (kind === 'i') {
      met(s,id,a.guest);
      return q.name+'为你引见了'+find(s,a.guest).name+'。';
    }
    if (kind === 'q') {
      const common = all(s).filter(c => c && c.id != null && c.id !== id && c.id !== q.id && linked(st, p, c) && linked(st, q, c));
      const k = JSON.stringify(id) + '\u0001' + JSON.stringify(q.id), old = st.ask[k] || {};
      st.ask[k] = { n: (old.n || 0) + 1, day: s.day, via: common.map(c => c.id) };
      return '你向' + q.name + '问起共同关系，确认你们都认识' + common.map(c => c.name).join('、') + '。';
    }
    return '无法执行：未知交互。';
  }
  function met(s, id, otherId) {
    if (!s || typeof s !== 'object' || id == null || otherId == null || id === otherId) return false;
    if (!find(s, id) || !find(s, otherId)||!sameAt(find(s,id),find(s,otherId))) return false;
    const st = ready(s);
    if (!st) return false;
    if(!linked(st,find(s,id),find(s,otherId))) bump(st,id,otherId,1);
    return true;
  }
  function tick(s) {
    const st=ready(s);
    if(!st || st.lastTick===s.day)return;
    st.lastTick=s.day;
    // 单独调用和世界过日共用同一份接触快照。
    globalThis.Social14.exchange(s);
  }
  return { init, knows, ids, actions, act, met, tick };
})();
