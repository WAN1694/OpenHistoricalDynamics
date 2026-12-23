(() => {
  const hash = s => { let n = 0; for (const c of String(s)) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n; };
  const kind = o => !o ? '' : /temple|shrine|relig|寺|院|社|僧/i.test(o.kind || '') ? 'temple' : /merch|trade|shop|商|座|店|问屋/i.test(o.kind || '') ? 'merchant' : 'other';
  function seed(s, learn) {
    if (!s || typeof learn !== 'function') return;
    const places = new Map((s.places || []).map(p => [p.id, p])), orgs = new Map((s.orgs || []).map(o => [o.id, o]));
    const homes = s.homes || [], byHome = new Map(), freq = new Map(), govOf = at => (places.get(at) || {}).owner || '';
    for (const p of s.people || []) { const a = byHome.get(p.home) || []; a.push(p); byHome.set(p.home, a); }
    for (const h of homes) for (const id of h.ties || []) freq.set(h.at + ':' + id, (freq.get(h.at + ':' + id) || 0) + 1);
    const isCivil = (id, at) => id && orgs.has(id) && id !== govOf(at);
    const tell = (q, id, at, topic, org, lv, src, str, text, why) => {
      if (!q) return; q.heard = q.heard || [];
      if (!q.heard.some(r => r && r.id === id)) learn(q, { id, text, day: 0, at, topic, org }, lv, src, str, why);
    };
    for (const h of homes) {
      const pl = places.get(h.at) || {}, mem = byHome.get(h.id) || [], gov = orgs.has(govOf(h.at)) ? govOf(h.at) : '';
      const keep = [...new Set([gov, h.org].filter(id => id && orgs.has(id)))], cnt = homes.filter(x => x.at === h.at).length;
      const old = (h.ties || []).filter(id => !keep.includes(id) && orgs.has(id) && (freq.get(h.at + ':' + id) || 0) < cnt);
      const rel = id => mem.some(p => p.org === id) || old.includes(id), pop = h.pop || 1, gr = h.grain || 0;
      h.ties = [...keep, ...[...orgs.values()].filter(o => o.id !== gov && (o.at === h.at || (pl.links || []).includes(o.at)) && (kind(o) !== 'other' || rel(o.id)))
        .map(o => ({ id: o.id, sc: (hash(h.id + ':' + o.id) % 100) / 100 + (o.at === h.at ? .8 : 0) + (rel(o.id) ? 2 : 0)
          + (kind(o) === 'temple' && gr < pop * 3 ? .6 : 0) + (kind(o) === 'merchant' && gr > pop * 2 ? .6 : 0) }))
        .filter(x => x.sc >= 1.1).sort((a, b) => b.sc - a.sc).slice(0, 2).map(x => x.id)];
      h.ties=[...new Set(h.ties)];
      if(gov)tell(h,'gov-'+h.at,h.at,'管辖',gov,0,'本地旧闻',1,pl.name+'由'+orgs.get(gov).name+'管辖。','本地传言，不能据此认定各户支持该组织。');
      for(const p of mem){
        const contact=p.org||gov;
        if(contact)tell(p,'gov-'+h.at+'-'+contact,h.at,'往来',contact,0,'家中旧闻',1,pl.name+'有'+orgs.get(contact).name+'的人。','依据本户与当地组织的关系。');
      }
    }
    for (const o of orgs.values()) {
      if (!isCivil(o.id, o.at)) continue;
      const near = [o.at, ...((places.get(o.at) || {}).links || [])], pool = homes.filter(h => near.includes(h.at));
      if (pool.length && !pool.some(h => h.ties.includes(o.id))) {
        const need = (a, b) => kind(o) === 'temple' ? (a.grain || 0) / (a.pop || 1) - (b.grain || 0) / (b.pop || 1) : (b.pop || 1) - (a.pop || 1);
        pool.sort((a, b) => need(a, b) || hash(a.id + o.id) - hash(b.id + o.id))[0].ties.push(o.id);
      }
    }
    for (const h of homes) {
      const mem = byHome.get(h.id) || [], head = mem.find(p => p.head) || mem[0], pop = h.pop || 1, gr = h.grain || 0;
      for (const id of h.ties) {
        if (!isCivil(id, h.at)) continue;
        const o=orgs.get(id), text=h.name+'与'+o.name+'有往来。';
        for(const q of [h,o,head])tell(q,'contact-'+h.id+'-'+id,h.at,'往来',id,0,'开局旧识',2,text,'本户与该组织有联络，不代表已经交粮或受过救济。');
      }
    }
  }
  function trust(h, orgId) {
    if (!h || !orgId || !Array.isArray(h.heard)) return 0;
    const seen = new Set(); let sc = 0;
    for (const r of h.heard) {
      if (!r || r.org !== orgId || seen.has(r.id)) continue;
      seen.add(r.id);
      if (r.topic==='救济') sc += r.home===h.id && r.level===3 ? 2 : 1;
    }
    return sc ? Math.max(-3, Math.min(3, Math.round(sc))) : 0;
  }
  globalThis.contacts14 = { seed, trust };
})();
