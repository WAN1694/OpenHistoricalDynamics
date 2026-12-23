globalThis.Camp15 = (() => {
  'use strict';
  const P = (s, id) => (s.people || []).find(p => p.id === id);
  const L = (s, id) => (s.places || []).find(n => n.id === id);
  const O = (s, id) => (s.orgs || []).find(o => o.id === id);
  const N = (s, id) => L(s, id)?.name || String(id || '');
  const num = v => Number.isFinite(+v) ? +v : 0;
  const CAP = 10, FT = 20, FW = 4;
  const ekey = r => [r.a, r.b].sort().join('~');
  const edays = r => Math.max(1, Math.floor(num(r?.days) || 1));
  const ecap = r => { const c = num(r?.capacity); return c > 0 ? c : Infinity; };
  const edge = (s, a, b) => (s.roads || []).find(r => (r.a === a && r.b === b) || (r.a === b && r.b === a));

  function init(s) {
    const st = s.camp15 || (s.camp15 = { seq: 0, tasks: [], busy: {}, log: [], forts: [] });
    st.seq = st.seq | 0;
    if (!Array.isArray(st.tasks)) st.tasks = [];
    if (!st.busy || typeof st.busy !== 'object') st.busy = {};
    if (!Array.isArray(st.log)) st.log = [];
    if (!Array.isArray(st.forts)) st.forts = [];
    return st;
  }

  function isOff(s, p) {
    if (!p || !p.org || (!p.army&&!V15.role(s,p.id))) return false;
    const k = O(s, p.org)?.kind;
    return !!(p.rank15 || p.head || p.post) && k !== '商家' && k !== '忍里';
  }

  function hAbled(h) {
    let v = h.workers ?? h.labor ?? h.able ?? h.laborers ?? h.adults ?? h.men;
    if (v == null) {
      if (Array.isArray(h.members)) {
        v = h.members.filter(m => m && m.able !== false && !(+m.age < 15)).length;
      } else if (h.members && typeof h.members === 'object') {
        v = Object.keys(h.members).length;
      } else if (typeof h.members === 'number') {
        v = h.members;
      } else {
        v = h.pop ?? h.size ?? 0;
      }
    }
    return Math.max(0, Math.floor(num(v)));
  }

  function homesAt(s, org, at) {
    return (s.homes || []).filter(h => h && h.at === at &&
      h.group && ((Array.isArray(h.ties) ? h.ties.includes(org) : String(h.ties).includes(org))));
  }

  function avail(s, hs) {
    return hs.reduce((n, h) => n + Math.max(0, hAbled(h) - (s.camp15.busy[h.id] || 0)), 0);
  }

  function draft(s, hs, need) {
    const st = s.camp15, out = [];
    let left = need;
    for (const h of hs.slice().sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
      const av = Math.max(0, hAbled(h) - (st.busy[h.id] || 0));
      if (av <= 0) continue;
      const n = Math.min(av, left);
      if (n <= 0) break;
      out.push({ id: h.id, n });
      left -= n;
      if (!left) break;
    }
    if (left > 0) return null;
    for (const x of out) st.busy[x.id] = (st.busy[x.id] || 0) + x.n;
    return out;
  }

  function release(s, hs) {
    const st = s.camp15;
    for (const h of hs || []) {
      const v = (st.busy[h.id] || 0) - h.n;
      if (v > 0) st.busy[h.id] = v; else delete st.busy[h.id];
    }
  }

  function route(s, a, b) {
    if (a === b) return { path: [a], roads: [], cap: Infinity };
    if (!L(s, a) || !L(s, b)) return null;
    const dist = new Map([[a, 0]]), prev = new Map(), seen = new Set(), q = [a];
    while (q.length) {
      q.sort((x, y) => dist.get(x) - dist.get(y));
      const u = q.shift();
      if (seen.has(u)) continue;
      seen.add(u);
      if (u === b) break;
      for (const r of s.roads || []) {
        let v = null;
        if (r.a === u) v = r.b; else if (r.b === u) v = r.a; else continue;
        if (!L(s, v)) continue;
        const nd = dist.get(u) + edays(r);
        if (!dist.has(v) || nd < dist.get(v)) {
          dist.set(v, nd);
          prev.set(v, [u, r]);
          q.push(v);
        }
      }
    }
    if (!dist.has(b)) return null;
    const path = [b], roads = [];
    let cur = b;
    while (cur !== a) {
      const [u, r] = prev.get(cur);
      roads.unshift(r);
      path.unshift(u);
      cur = u;
    }
    return { path, roads, cap: roads.reduce((m, r) => Math.min(m, ecap(r)), Infinity) };
  }

  function grainSrc(s, o, at) {
    const d = s.depots?.[at];
    if (d && typeof d === 'object' && (!d.org || d.org === o.id) && num(d.grain) > 0) {
      return { kind: 'depot', get: () => num(d.grain), take: n => { d.grain = num(d.grain) - n; } };
    }
    if (o.at === at && num(o.grain) > 0) {
      return { kind: 'org', get: () => num(o.grain), take: n => { o.grain = num(o.grain) - n; } };
    }
    return null;
  }

  function timStore(s, o, at) {
    const boxes = [];
    const d = s.depots?.[at];
    if (d && typeof d === 'object' && (!d.org || d.org === o.id)) boxes.push(d);
    if (o.at === at) boxes.push(o);
    const n = L(s, at);
    if (n) boxes.push(n);
    for (const b of boxes) {
      for (const k of ['timber', 'wood', 'lumber']) {
        if (num(b[k]) > 0) {
          return { get: () => num(b[k]), take: x => { b[k] = num(b[k]) - x; } };
        }
      }
    }
    return null;
  }

  function deposit(s, org, at, n) {
    if (n <= 0) return true;
    s.depots ||= {};
    let d = s.depots[at];
    if (typeof d === 'number') { d = { org, grain: d }; s.depots[at] = d; }
    if (!d || typeof d !== 'object') { d = { org, grain: 0 }; s.depots[at] = d; }
    if (d.org && d.org !== org) return false;
    d.org = d.org || org;
    d.grain = num(d.grain) + n;
    return true;
  }

  function refund(s, t) {
    if (t.srcKind === 'org') {
      const o = O(s, t.org);
      if (o) o.grain = num(o.grain) + t.amount;
      return;
    }
    if (!deposit(s, t.org, t.from, t.amount)) {
      const o = O(s, t.org);
      if (o) o.grain = num(o.grain) + t.amount;
    }
  }

  function rec(s, o) {
    const st = s.camp15;
    st.log.push({ id: 'r' + (++st.seq), day: s.day | 0, ...o });
    if (st.log.length > 400) st.log.splice(0, st.log.length - 400);
  }

  function planHaul(s, id, to) {
    const a = P(s, id), o = a && O(s, a.org), at = a && a.at, dst = L(s, to);
    if (!a || !o || !at || !dst || !isOff(s, a)) return { err: '需现地军官主持。' };
    if (to === at) return { err: '同地不必运粮。' };
    const dd = s.depots?.[to];
    if (dd && typeof dd === 'object' && dd.org && dd.org !== o.id) return { err: '目的仓属他部。' };
    const hs = homesAt(s, o.id, at), av = avail(s, hs);
    if (av < 1) return { err: '附近户群暂无壮劳力可抽。' };
    const src = grainSrc(s, o, at);
    if (!src) return { err: '现地库存无粮。' };
    const rt = route(s, at, to);
    if (!rt) return { err: '道路不通。' };
    const cap = rt.cap === Infinity ? Infinity : Math.floor(rt.cap);
    if (cap < 1) return { err: '道路容量不足。' };
    const maxW = Math.min(av, cap);
    const grain = Math.floor(Math.min(600,src.get(), maxW * CAP));
    const workers = Math.ceil(grain / CAP);
    if (grain < 1 || workers < 1) return { err: '粮或人手不足。' };
    return { ok: true, a, o, at, to, hs, src, rt, grain, workers };
  }

  function planFort(s, id) {
    const a = P(s, id), o = a && O(s, a.org), at = a && a.at;
    if (!a || !o || !at || !L(s, at) || !isOff(s, a)) return { err: '需现地军官主持。' };
    const hs = homesAt(s, o.id, at), av = avail(s, hs);
    if (av < 1) return { err: '附近户群暂无壮劳力可抽。' };
    if(!a.techs?.includes('筑垒')||s.camp15.tasks.some(t=>t.at===at&&!t.done&&t.kind==='fort')||s.camp15.forts.some(f=>f.at===at))return {err:'缺筑垒技艺或已有营寨'}
    const tim = timStore(s, o, at);
    if (!tim || tim.get() < FT) return { err: '现地木材不足。' };
    const workers = Math.min(FW, av);
    return { ok: true, a, o, at, hs, tim, workers, timber: FT, days: 2 + Math.ceil(FT / (workers * 5)) };
  }

  function options(s, id) {
    init(s);
    const a = P(s, id), out = [];
    if (!a || !isOff(s, a) || !O(s, a.org)) return out;
    for (const n of s.places || []) {
      if (n.id === a.at || !a.roads.some(e=>e.includes(a.at)&&e.includes(n.id))) continue;
      const p = planHaul(s, id, n.id);
      if (p.ok) out.push({ id: `h|${a.at}|${n.id}`, label: `调户群运粮${p.grain}份至${N(s, n.id)}` });
    }
    const f = planFort(s, id);
    if (f.ok) out.push({ id: `f|${a.at}`, label: `调户群营造小寨（木材${FT}份）` });
    return out;
  }

  function act(s, id, key) {
    init(s);
    const a = P(s, id);
    if (!a||!options(s,id).some(o=>o.id===key)) return '经办条件已改变。';
    if (!isOff(s, a)) return '无现地军官身份，不能抽调户众。';
    if (typeof key !== 'string') return '令状不明。';
    const k = key.split('|'), st = s.camp15;
    if (k[0] === 'f') {
      if (k[1] !== a.at) return '发令地已变。';
      const p = planFort(s, id);
      if (!p.ok) return p.err;
      const homes = draft(s, p.hs, p.workers);
      if (!homes) return '户众壮劳力不足。';
      p.tim.take(p.timber);
      const tid = 'c' + (++st.seq);
      const t = { id: tid, kind: 'fort', org: p.o.id, by: id, at: p.at, from: p.at, workers: p.workers, timber: p.timber, homes, day: s.day | 0, due: (s.day | 0) + p.days, status: 'build', done: false };
      st.tasks.push(t);
      rec(s, { kind: '开工', task: tid, org: t.org, at: p.at, workers: p.workers, timber: p.timber, homes });
      return `已抽调${p.workers}名户众，在${N(s, p.at)}营造小寨，耗木材${p.timber}份，约${p.days}日（${tid}）。`;
    }
    if (k[0] === 'h') {
      if (k[1] !== a.at) return '发令地已变。';
      const to = k.slice(2).join('|'), p = planHaul(s, id, to);
      if (!p.ok) return p.err;
      const homes = draft(s, p.hs, p.workers);
      if (!homes) return '户众壮劳力不足。';
      p.src.take(p.grain);
      const tid = 'c' + (++st.seq);
      const t = { id: tid, kind: 'haul', org: p.o.id, by: id, from: p.at, to: p.to, amount: p.grain, workers: p.workers, homes, route: p.rt.path, roads: p.rt.roads, pos: 0, next: (s.day | 0) + edays(p.rt.roads[0]), status: 'out', delivered: false, day: s.day | 0, done: false, srcKind: p.src.kind };
      st.tasks.push(t);
      rec(s, { kind: '发运', task: tid, org: t.org, from: p.at, to: p.to, workers: p.workers, grain: p.grain, homes });
      return `已抽调${p.workers}名户众，自${N(s, p.at)}运粮${p.grain}份赴${N(s, to)}（${tid}），粮已出库在途。`;
    }
    return '没有这项调度。';
  }

  function spread(s, t, text, why, outcome) {
    const st = s.camp15, at = t.from || t.at;
    const m = { id: 'c15_' + (++st.seq), day: s.day | 0, heard: s.day | 0, topic: '乡里见闻', source: '归乡户众', text, why, at, level: 2 };
    for (const h of s.homes || []) {
      if (h.at !== at || !t.homes.some(x=>x.id===h.id)) continue;
      if (!Array.isArray(h.heard)) h.heard = [];
      h.heard.unshift({ ...m });
      if (h.heard.length > 50) h.heard.length = 50;
    }
    for (const p of s.people || []) {
      if (p.at !== at || !(t.homes.some(h=>h.id===p.home)||p.id===t.by||p.post==="里役")) continue;
      if (!Array.isArray(p.heard)) p.heard = [];
      p.heard.unshift({ ...m });
      if (p.heard.length > 50) p.heard.length = 50;
    }
    s.events ||= [];
    s.events.push({ day: s.day | 0, at, org: t.org, topic: '民情', text, why });
    if (s.events.length > 400) s.events.splice(0, s.events.length - 400);
    rec(s, { kind: '归乡', task: t.id, org: t.org, at, to: t.to || at, workers: t.workers, grain: t.kind === 'haul' ? t.amount : 0, timber: t.kind === 'fort' ? t.timber : 0, homes: t.homes, outcome });
  }

  function finish(s, t, text, why, outcome) {
    release(s, t.homes);
    t.done = true;
    t.status = 'done';
    t.endDay = s.day | 0;
    spread(s, t, text, why, outcome);
  }

  function tick(s) {
    init(s);
    const st = s.camp15, day = s.day | 0;
    for (const t of st.tasks.slice()) {
      if (t.done) continue;
      if (t.kind === 'fort') {
        if (day >= t.due) {
          st.forts.push({ id: 'f' + (++st.seq), at: t.at, org: t.org, by: t.by, day, workers: t.workers, timber: t.timber, task: t.id });
          finish(s, t, `${N(s, t.at)}户众${t.workers}名营造小寨，用木材${t.timber}份，工毕归乡。`, '抽调户众临时营造，木材已耗用。', '已建成');
        }
        continue;
      }
      if (t.kind !== 'haul' || day < t.next) continue;
      const r = t.roads[t.pos], from = t.route[t.pos], to = t.route[t.pos + 1];
      if (!r || !L(s, from) || !L(s, to)) {
        if (!t.delivered) refund(s, t);
        release(s, t.homes);
        t.done = true;
        t.status = '失效';
        t.endDay = day;
        rec(s, { kind: '失效', task: t.id, org: t.org, at: from || t.from, reason: '道路或地点缺失，人粮退回' });
        continue;
      }
      const key = ekey(r), cap = ecap(r);
      if (cap !== Infinity) {
        let used = 0;
        for (const x of st.tasks) if (x !== t && !x.done && x.lastDay === day && x.lastKey === key) used += x.workers;
        if (used + t.workers > cap) {
          t.waits = (t.waits || 0) + 1;
          if (!t.waitRec) {
            t.waitRec = true;
            rec(s, { kind: '候路', task: t.id, org: t.org, at: from, to, workers: t.workers, reason: '道路容量已满' });
          }
          t.next = day + 1;
          continue;
        }
      }
      t.pos++;
      t.lastDay = day;
      t.lastKey = key;
      if (t.pos === t.route.length - 1) {
        if (t.status === 'out') {
          const ok = deposit(s, t.org, t.to, t.amount);
          t.delivered = ok;
          rec(s, { kind: ok ? '送达' : '未达', task: t.id, org: t.org, from: t.from, to: t.to, workers: t.workers, grain: t.amount });
          t.status = 'back';
          t.route = t.route.slice().reverse();
          t.roads = t.roads.slice().reverse();
          t.pos = 0;
          t.next = day + 1;
        } else {
          if (!t.delivered) refund(s, t);
          const text = t.delivered
            ? `${t.workers}名户众自${N(s, t.from)}运粮${t.amount}份至${N(s, t.to)}，已归乡。`
            : `${t.workers}名户众运粮赴${N(s, t.to)}未交接，粮已随众带回${N(s, t.from)}。`;
          finish(s, t, text, t.delivered ? '户众完成运粮后归乡传播见闻。' : '目的仓情势变化，原粮退回。', t.delivered ? '已办结' : '未交接');
        }
      } else {
        t.next = day + edays(r);
      }
    }
  }

  function save(s) {
    init(s);
    return JSON.parse(JSON.stringify(s.camp15));
  }

  return { init, tick, options, act, save };
})();
