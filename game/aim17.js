(function (g) {
  'use strict';
  const KINDS = ['调粮', '探访', '驻守', '进取'], ROLES = ['大名', '城主', '国主'], MAXT = 120, MAXS = 80, MAXD = 12;
  const A = x => Array.isArray(x) ? x : [];
  const O = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const day = s => { const n = +(s && s.day); return Number.isFinite(n) ? (n | 0) : 0; };
  const V = () => g.V15 || {}, D = () => g.Duty15 || {};
  const P = (s, id) => A(s.places).find(x => String(x.id) === String(id)) || null;
  const Q = (s, id) => A(s.people).find(x => String(x.id) === String(id)) || null;
  const N = (s, id) => { const n = P(s, id); return n && n.name ? n.name : String(id ?? '未知地'); };
  function role(s, id) { try { return String(V().role ? V().role(s, id) : ''); } catch (e) { return ''; } }
  function isLord(s, id) { return ROLES.includes(role(s, id)); }
  function known(s, id) { const z = new Set(); try { for (const x of V().known ? V().known(s, id) || [] : []) if (x != null) z.add(String(x)); } catch (e) {} return z; }
  function rnd(s) { try { const x = +(V().rand ? V().rand(s) : .5); if (Number.isFinite(x)) return Math.max(0, Math.min(.999999, x)); } catch (e) {} return .5; }
  function pnameOf(s, id) { const p = Q(s, id); return p && p.name ? p.name : String(id); }
  function key(m) { if (!m || typeof m !== 'object') return ''; if (m.id != null) return 'i:' + m.id; return 't:' + (m.heard ?? m.day ?? '') + '|' + (m.at ?? '') + '|' + String(m.text ?? '').slice(0, 80); }
  function msgDay(s, m) { const x = m && (m.heard != null ? m.heard : m.day), n = +x; return Number.isFinite(n) ? n : day(s); }
  function prune(o, n) { const ks = Object.keys(o); if (ks.length <= n) return; ks.sort((a, b) => (+o[a] || 0) - (+o[b] || 0)); for (let i = 0; i < ks.length - n; i++) delete o[ks[i]]; }

  function trace(s, who, act, text) {
    const st = s.aim15, d = day(s);
    if (st.trDay !== d) { st.trDay = d; st.trN = 0; }
    if (st.trN >= MAXD) return;
    st.trN++;
    const tr = Array.isArray(s.traces) ? s.traces : (s.traces = []);
    tr.push({ day: d, who: String(who), act: String(act), text: String(text || '').slice(0, 120), tag: 'Aim15' });
    if (tr.length > MAXT) tr.splice(0, tr.length - MAXT);
  }

  function init(s) {
    if (!s || typeof s !== 'object') return s;
    for (const k of ['places', 'people', 'orgs', 'armies', 'events']) if (!Array.isArray(s[k])) s[k] = [];
    if (!Array.isArray(s.traces)) s.traces = [];
    let st = s.aim15, made = false;
    if (!O(st) || st.v !== 1 || !O(st.by) || !O(st.seen) || !O(st.idle)) {
      st = s.aim15 = { v: 1, seq: 0, by: {}, seen: {}, idle: {}, last: {}, trDay: -1, trN: 0 };
      made = true;
    }
    if (!O(st.last)) st.last = {};
    st.v = 1; st.seq = st.seq | 0; st.trN = st.trN | 0; st.trDay = Number.isFinite(+st.trDay) ? +st.trDay : -1;
    if (made) {
      for (const p of A(s.people)) {
        const o = {};
        for (const m of A(p.heard)) { const k = key(m); if (k && o[k] === undefined) o[k] = msgDay(s, m); }
        prune(o, MAXS);
        if (Object.keys(o).length) st.seen[p.id] = o;
      }
    }
    for (const id of Object.keys(st.by)) {
      const a = st.by[id];
      if (!O(a) || !KINDS.includes(a.kind) || a.to == null) { delete st.by[id]; continue; }
      a.source = a.source === 'auto' ? 'auto' : 'manual';
      if (!['active', 'wait', 'pending'].includes(a.mode)) a.mode = 'active';
      for (const f of ['since', 'next', 'tries', 'fails', 'miss']) a[f] = +a[f] || 0;
      if (!O(a.pending)) a.pending = null;
      else { a.pending.day = +a.pending.day || 0; a.pending.until = +a.pending.until || 0; }
    }
    return s;
  }

  const RX = {
    stop: /停止|中止|取消|撤回|作罢|不必再|无需再|不用再|放弃|终止|收手|不干|结束吧|作废/,
    wait: /尚未|还没|没回|未回|未复|未报|正在|在途|途中|办理中|进行中|稍后|稍等|再等|需时|需要|准备|即将|已遣|已派|已发|已令|已托|已报|已出发|已动身|延迟|拖延|耽误|暂缓|暂停|再议|从长|待|候/,
    fail: /失败|未能|未派|未办|没派|没办|未成|未获|未得|未达|未到|未完成|无法|不能|不成|受阻|被拒|拒绝|不许|不可|不够|不足|缺乏|无粮|无兵|无人|无可用|不得|不予|不允|落空|告吹|受挫|击退|拦截|有变|不宜|不便|办不到|行不通|不同意|不答应|没办成|没有办成|没成|乏力|无计|缺粮|缺兵|缺人|缺|不济|不顺|不妥/,
    ok: /完成|办妥|办成|办结|办完|办齐|落实|成功|功成|得手|已抵|抵达|已到|到位|已占|攻取|拿下|已克|已复|已调|已送|已驻|已探|回营|返回|已归|已毕|就绪|了结|结束|收讫|已成|已足|已安|无虞|妥当|已办|已解|已平|已定|已取|已得|已了|好了|搞定|妥了|成了/
  };
  function classify(t) {
    t = String(t || '');
    if (!/不可取|不可图|不宜取|不可往/.test(t) && /改往|改取|转往|转向|移师|另图|改图|另取|改守|改探|改调|另择|换地|不如|宜取|可取|可图/.test(t)) return 'change';
    if (RX.stop.test(t)) return 'stop';
    if (RX.wait.test(t)) return 'wait';
    if (RX.fail.test(t)) return 'fail';
    if (RX.ok.test(t)) return 'ok';
    return '';
  }

  function readMessages(s, id, aim) {
    const p = Q(s, id); if (!p) return;
    const st = s.aim15, seen = O(st.seen[id]) ? st.seen[id] : (st.seen[id] = {}), fresh = [];
    for (const m of A(p.heard)) {
      const k = key(m); if (!k || seen[k] !== undefined) continue;
      const md = msgDay(s, m); seen[k] = md;
      if (aim && md >= aim.since) fresh.push({ m, md });
    }
    prune(seen, MAXS);
    if (!aim || !fresh.length) return;
    fresh.sort((a, b) => a.md - b.md);
    for (const x of fresh) {
      const cur = st.by[id]; if (!cur || x.md < cur.since) continue;
      if (react(s, id, cur, x.m, x.md) === 'stop') break;
    }
  }

  function related(s, a, m, txt) {
    const nm = N(s, a.to); if (nm && txt.includes(nm)) return true;
    if (txt.includes(a.kind)) return true;
    if (m && m.at != null && String(m.at) === String(a.to)) return true;
    if (a.pending) {
      const ag = Q(s, a.pending.agent);
      if (ag && ag.name && txt.includes(ag.name)) return true;
      if (a.pending.label && txt.includes(String(a.pending.label).slice(0, 8))) return true;
    }
    return false;
  }

  function retarget(s, id, a, txt) {
    if (!/改往|改取|转往|转向|移师|另图|改图|另取|改守|改探|改调|另择|换地|不如|宜取|可取|可图/.test(txt)) return false;
    const ks = known(s, id), names = [];
    for (const k of ks) { if (String(k) === String(a.to)) continue; const nm = N(s, k); if (nm && nm !== k && txt.includes(nm)) names.push(k); }
    if (!names.length) return false;
    const to = names[Math.floor(rnd(s) * names.length) % names.length], k = KINDS.find(x => txt.includes(x));
    a.kind = k || a.kind; a.to = to; a.pending = null; a.mode = 'active'; a.fails = 0; a.miss = 0; a.next = day(s) + 1; a.since = day(s);
    trace(s, id, '改意', `${a.kind}${N(s, to)}。`);
    return true;
  }

  function endAim(s, id, a, status, why) {
    const st = s.aim15, d = day(s);
    delete st.by[id];
    st.last[id] = { kind: a.kind, to: a.to, status, day: d };
    st.idle[id] = { next: d + 1 + Math.floor(rnd(s) * 2), status };
    trace(s, id, status, `${a.kind}${N(s, a.to)}${why}。`);
  }

  function react(s, id, a, m, md) {
    const txt = [m && m.text, m && m.why, m && m.topic].filter(Boolean).join(' ');
    if(m.outcome==='进行中')return '';if(m.duty && m.duty!==a.pending?.ticket)return ''
    if(m.duty && m.outcome==='已完成'){
      if(a.kind==='进取'){
        a.pending=null;a.next=day(s)+1;a.mode='active'
        if(m.target===a.to){endAim(s,id,a,'已传令','军令已传，战果待报');return 'stop'}
        return 'step'
      }
      endAim(s,id,a,'完成','收到经办人的回报');return 'stop'
    }
    const cls = m.outcome?'fail':classify(txt); if (!cls) return '';
    if (cls === 'change') return retarget(s, id, a, txt) ? 'change' : '';
    const rel = related(s, a, m, txt);
    if (!rel) return '';
    if ((cls === 'fail' || cls === 'stop') && retarget(s, id, a, txt)) return 'change';
    if (cls === 'stop') { endAim(s, id, a, '停止', '奉命中止'); return 'stop'; }
    if (cls === 'ok') { a.pending = null; endAim(s, id, a, '完成', '已办成'); return 'ok'; }
    if (cls === 'wait') {
      const d = day(s);
      if (a.pending) { a.pending.until = Math.max(+a.pending.until || 0, d + 3 + Math.floor(rnd(s) * 4)); a.mode = 'pending'; a.next = a.pending.until; }
      else { a.mode = 'wait'; a.next = Math.max(a.next || 0, d + 1 + Math.floor(rnd(s) * 3)); }
      return 'wait';
    }
    if (cls === 'fail') {
      const d = day(s); a.pending = null; a.fails = (a.fails | 0) + 1; a.miss = 0; a.mode = 'active';
      if (a.fails >= (a.source === 'auto' ? 3 : 4)) { endAim(s, id, a, '放弃', '屡阻难成'); return 'abandon'; }
      a.next = d + 1 + Math.floor(rnd(s) * 2);
      trace(s, id, '受阻', `${a.kind}${N(s, a.to)}未成，另择办法。`);
      return 'fail';
    }
    return '';
  }

  function getOptions(s, id) { try { const o = D().options ? D().options(s, id) : null; return Array.isArray(o) ? o : []; } catch (e) { return []; } }
  function validOpt(o, ks) { return O(o) && KINDS.includes(String(o.kind)) && o.to != null && ks.has(String(o.to)) && o.agent != null && String(o.agent) !== ''; }

  function roadHops(s, p, from, to) {
    if (!p || from == null || to == null) return -1;
    const f = String(from), t = String(to); if (f === t) return 0;
    const adj = {};
    for (const r of A(p.roads)) {
      if (!Array.isArray(r) || r.length < 2) continue;
      const a = String(r[0]), b = String(r[1]);
      (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a);
    }
    const q = [f], dist = {}; dist[f] = 0;
    for (let i = 0; i < q.length; i++) {
      const u = q[i];
      for (const v of adj[u] || []) {
        if (dist[v] !== undefined) continue;
        dist[v] = dist[u] + 1; if (v === t) return dist[v];
        q.push(v);
      }
    }
    return -1;
  }

  function badSend(t) {
    t = String(t || '').trim();
    if (/^(成功|已(?:托|派|遣|令|发|登记|受理|交办|委))/.test(t) && !/失败|未能|无法/.test(t)) return false;
    return /失败|不能|无法|不可|不够|无可用|不许|未成|已满|重复|无效|不属|未派|未能|拒绝|不行|暂不|无合适|找不到|无人可|不足/.test(t);
  }

  function dispatch(s, id, a, opt) {
    const d = day(s); let txt = '';
    try { txt = String((D().send ? D().send(s, id, opt) : '失败：无Duty15') || ''); } catch (e) { txt = '失败：' + e.message; }
    if (badSend(txt)) {
      a.pending = null; a.mode = 'active'; a.fails = (a.fails | 0) + 1; a.miss = 0; a.next = d + 1 + Math.floor(rnd(s) * 2);
      a.last = { agent: opt.agent, kind: String(opt.kind), to: opt.to, day: d, status: '拒' };
      if (a.fails >= (a.source === 'auto' ? 3 : 4)) endAim(s, id, a, '放弃', '屡遣不成');
      return false;
    }
    const p = Q(s, id), hop = roadHops(s, p, p && p.at, opt.to);
    const wait = Math.max(4, Math.min(16, 4 + (hop >= 0 ? hop * 2 : 3) + Math.floor(rnd(s) * 3)));
    a.pending = {ticket:s.duties.at(-1)?.id, kind: String(opt.kind), to: opt.to, agent: opt.agent, label: String(opt.label || '').slice(0, 60), day: d, until: d + wait };
    a.mode = 'pending'; a.tries = (a.tries | 0) + 1; a.fails = 0; a.miss = 0; a.next = a.pending.until;
    a.last = { agent: opt.agent, kind: String(opt.kind), to: opt.to, day: d, status: '遣' };
    trace(s, id, '遣使', `${a.kind}${N(s, a.to)}，托${pnameOf(s, opt.agent)}，候${wait}日。`);
    return true;
  }

  function step(s, id, playerId) {
    const st = s.aim15, d = day(s), pid = String(id), cut = playerId == null ? null : String(playerId);
    if(st.by[id]?.source==='manual'||s.trips?.some(t=>t.person===id))return;
    if (st.by[id]) readMessages(s, id, st.by[id]); else readMessages(s, id, null);
    let aim = st.by[id] || null, ks = null, good = null;
    const load = () => { if (!good) { ks = known(s, id); good = getOptions(s, id).filter(o => validOpt(o, ks)); } return good; };
    if (cut===pid && aim?.source==='auto')return;
    if (!aim) {
      if (cut === pid) return;
      const idle = st.idle[id];
      if (idle && d < (+idle.next || 0)) return;
      const g = load();
      if (!g.length) { st.idle[id] = { next: d + 1 + Math.floor(rnd(s) * 3), status: 'empty' }; return; }
      let pool = g; const last = st.last[id];
      if (last && last.status !== '完成' && g.length > 1) {
        const alt = g.filter(o => !(String(o.kind) === String(last.kind) && String(o.to) === String(last.to)));
        if (alt.length) pool = alt;
      }
      const kinds = [...new Set(pool.map(x=>x.kind))]
      const kind=kinds[Math.floor(rnd(s)*kinds.length)]
      pool=pool.filter(x=>x.kind===kind)
      const pick = pool[Math.floor(rnd(s) * pool.length) % pool.length];
      aim = { kind: String(pick.kind), to: pick.to, mode: 'active', source: 'auto', since: d, next: d, tries: 0, fails: 0, miss: 0, pending: null, last: null };
      st.by[id] = aim;
      trace(s, id, '起意', `${aim.kind}${N(s, aim.to)}。`);
    }
    if (aim.mode === 'pending' && aim.pending) {
      if (d < (+aim.pending.until || 0)) return;
      aim.pending = null; aim.mode = 'active'; aim.next = d; aim.fails = (aim.fails | 0) + 1;
      if (aim.fails >= (aim.source === 'auto' ? 3 : 4)) { endAim(s, id, aim, '放弃', '久无回音'); return; }
    }
    if (aim.mode === 'pending') aim.mode = 'active';
    if (aim.mode !== 'active' && aim.mode !== 'wait') aim.mode = 'active';
    if (d < (+aim.next || 0)) return;
    const g = load();
    let same = g.filter(o => String(o.kind) === aim.kind && String(o.to) === String(aim.to));
    if(!same.length && aim.kind==='进取'){
      const p=Q(s,id),lead=s.people.find(x=>x.army&&x.org===p.org),at=p.lastOfficer?.[lead?.id]?.at||p.at
      const route=V().path(s,p,at,aim.to)
      if(route.length>1)same=g.filter(x=>x.kind==='进取'&&x.to===route[1])
      if(!same.length)same=g.filter(x=>x.kind==='探访'&&x.to===aim.to)
    }
    if (!same.length) {
      if (aim.source === 'auto' && g.length) {
        const pick = g[Math.floor(rnd(s) * g.length) % g.length], old = `${aim.kind}${N(s, aim.to)}`;
        aim.kind = String(pick.kind); aim.to = pick.to; aim.pending = null; aim.mode = 'active'; aim.fails = 0; aim.miss = 0; aim.next = d;
        trace(s, id, '改意', `${old}→${aim.kind}${N(s, aim.to)}。`);
        dispatch(s, id, aim, pick); return;
      }
      const was = aim.mode; aim.miss = (aim.miss | 0) + 1; aim.mode = 'wait'; aim.next = d + 1 + Math.floor(rnd(s) * 3);
      if (aim.miss >= (aim.source === 'auto' ? 4 : 6)) { endAim(s, id, aim, '放弃', '久无办法'); return; }
      if (was !== 'wait') trace(s, id, '等待', `${aim.kind}${N(s, aim.to)}暂无办法。`);
      return;
    }
    let cand = same;
    if (aim.last && same.length > 1) {
      const alt = same.filter(o => !(String(o.agent) === String(aim.last.agent) && String(o.kind) === String(aim.last.kind) && String(o.to) === String(aim.last.to)));
      if (alt.length) cand = alt;
    }
    const opt = cand[Math.floor(rnd(s) * cand.length) % cand.length];
    dispatch(s, id, aim, opt);
  }

  function tick(s, playerId) {
    init(s);
    const ids = [], seen = new Set();
    for (const p of A(s.people)) {
      if (!p || p.id == null) continue;
      const k = String(p.id); if (seen.has(k)) continue;
      seen.add(k); ids.push(p.id);
    }
    if (playerId != null && !seen.has(String(playerId))) { seen.add(String(playerId)); ids.push(playerId); }
    for (const id of ids) { if (!isLord(s, id)) continue; step(s, id, playerId); }
    return s;
  }

  function want(s, id, kind, to) {
    init(s);
    if (!isLord(s, id)) return '非领主不立愿。';
    const st = s.aim15, d = day(s), k = String(kind == null ? '' : kind).trim();
    if (!k || ['停止', '放弃', '取消', '终止'].includes(k)) {
      const a = st.by[id];
      if (!a) return '本无意图。';
      delete st.by[id];
      st.last[id] = { kind: a.kind, to: a.to, status: '停止', day: d };
      st.idle[id] = { next: d + 1, status: '停止' };
      trace(s, id, '停止', `${a.kind}${N(s, a.to)}，玩家撤愿。`);
      return '已停止意图。';
    }
    if (!KINDS.includes(k)) return '意愿须为调粮、探访、驻守或进取。';
    const ks = known(s, id);
    if (to == null || !ks.has(String(to))) return '尚不知该地，不能立愿。';
    const had = !!st.by[id];
    st.by[id] = { kind: k, to, mode: 'active', source: 'manual', since: d, next: d, tries: 0, fails: 0, miss: 0, pending: null, last: null };
    delete st.idle[id];
    trace(s, id, had ? '改愿' : '立愿', `${k}${N(s, to)}（手令）。`);
    return `已记下意愿：${k}${N(s, to)}。`;
  }

  function view(s, id) {
    init(s);
    const st = s.aim15, a = st.by[id];
    if (a) {
      let m = a.mode;
      if (m === 'pending' && a.pending) m = '候' + pnameOf(s, a.pending.agent) + '回音';
      else if (m === 'wait') m = '等待';
      else m = a.source==='manual'?'待议，未授权':'待办';
      return `${a.kind}·${N(s, a.to)}（${m}）`;
    }
    if (!isLord(s, id)) return '非领主，不设意图。';
    const l = st.last[id];
    return l ? `无意向（上次${l.kind}${N(s, l.to)}${l.status}）` : '无意向。';
  }

  g.Aim15 = { init, tick, want, view };
})(typeof globalThis !== 'undefined' ? globalThis : window);
