(function (G) {
  'use strict';
  const P = (s, id) => (s.people || []).find(x => x.id === id);
  const O = (s, id) => (s.orgs || []).find(x => x.id === id);
  const L = (s, id) => (s.places || []).find(x => x.id === id);
  const A = (s, id) => (s.armies || []).find(x => x.id === id);
  const N = (s, id) => (L(s, id) || {}).name || String(id || '');
  const V = G.V15 || (G.V15 = {});
  const VV = () => G.V15 || V;
  if (!V.role) V.role = (s, id) => {
    const p = P(s, id); if (!p || !p.head || p.post || !p.org) return '';
    const o = O(s, p.org), pl = L(s, o && o.at); if (!o || !pl) return '';
    return o.kind === '武家' ? (pl.owner === o.id ? '大名' : '城主') : '国主';
  };
  if (!V.known) V.known = (s, id) => {
    const p = P(s, id), out = new Set(); if (!p) return [];
    if (p.at && L(s, p.at)) out.add(p.at);
    for (const e of p.roads || []) for (const x of e || []) if (L(s, x)) out.add(x);
    return [...out];
  };
  if (!V.rand) { let seed = 2463534242; V.rand = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; }; }
  if (!V.note) V.note = (s, id, text, why, at) => {
    const p = P(s, id); if (!p) return;
    (p.notes || (p.notes = [])).push({ day: s.day | 0, at, text, why });
    if (p.notes.length > 60) p.notes.splice(0, p.notes.length - 60);
  };

  function ensure(s) {
    if (!Array.isArray(s.duties)) s.duties = [];
    if (!s.depots || typeof s.depots !== 'object') s.depots = {};
    if (!s.duty15 || typeof s.duty15 !== 'object') s.duty15 = { seq: 0, rel: {}, last: null, initC: false };
    const st = s.duty15; if (st.seq == null) st.seq = 0; if (!st.rel) st.rel = {}; if (st.last === undefined) st.last = null;
    if (!st.initC) { if (G.Command14 && G.Command14.init && !s.cmd14) { try { G.Command14.init(s); } catch (e) {} } st.initC = true; }
    for (const t of s.duties) {
      if (!t.reports) t.reports = [];
      if (t.done == null) t.done = ['已完成', '被拒绝', '已撤销', '已改派', '已失效'].includes(t.status);
    }
    return st;
  }

  const E = (s, a, b) => {
    let d = Infinity;
    for (const r of s.roads || []) if ((r.a === a && r.b === b) || (r.a === b && r.b === a)) d = Math.min(d, Math.max(1, Math.floor(+r.days || 1)));
    return d;
  };
  function route(s, from, to, roads) {
    if (from === to && L(s, from)) return { path: [from], days: 0 };
    if (!L(s, from) || !L(s, to)) return null;
    const ds = new Map([[from, 0]]), pr = new Map(), done = new Set(), q = [from];
    while (q.length) {
      q.sort((a, b) => ds.get(a) - ds.get(b));
      const u = q.shift(); if (done.has(u)) continue; done.add(u); if (u === to) break;
      for (const v of L(s, u).links || []) {
        if (!L(s, v)||roads&&!roads.some(e=>e.includes(u)&&e.includes(v))) continue;
        const nd = ds.get(u) + E(s, u, v);
        if (!ds.has(v) || nd < ds.get(v)) { ds.set(v, nd); pr.set(v, u); if (!done.has(v)) q.push(v); }
      }
    }
    if (!ds.has(to)) return null;
    const path = [to]; while (path[0] !== from) path.unshift(pr.get(path[0]));
    return { path, days: ds.get(to) };
  }
  const join = (a, b) => a.concat(b.slice(1));
  function addRoad(p, a, b) {
    if (!p) return; if (!p.roads) p.roads = [];
    if (!p.roads.some(r => r.includes(a) && r.includes(b))) p.roads.push([a, b]);
  }
  function rel(s, by, ag) {
    const st = ensure(s), k = by + '|' + ag;
    if (st.rel[k] != null) return st.rel[k];
    const a = P(s, ag), b = P(s, by); let v = 1;
    if (a && b) { if (a.home && a.home === b.home) v += 2; if (a.at === b.at) v += 1; if (a.post) v += 1; }
    return v;
  }
  function relAdd(s, by, ag, d) {
    const st = ensure(s), k = by + '|' + ag;
    st.rel[k] = Math.max(-3, Math.min(9, rel(s, by, ag) + d));
  }
  function tell(s, t, text, why, from, st) {
    const by = P(s, t.by), r = route(s, from || t.to, by && by.at || from || t.to), d = t.kind==='探访'&&t.turned ? 0 : r ? r.days : 1;
    if (!t.reports) t.reports = [];
    t.reports.push({ due: Math.max(0, (s.day | 0) + Math.floor(d)), text, why, st });
  }
  function flush(s) {
    for (const t of s.duties) {
      if (!t.reports || !t.reports.length) continue;
      const keep = [];
      for (const r of t.reports) {
        if ((r.due | 0) > (s.day | 0)) { keep.push(r); continue; }
        const by = P(s, t.by), v = VV();
        if (v.note) v.note(s,t.by,r.text,r.why,t.to,{cat:t.kind==='探访'?'探访':t.kind==='调粮'?'政务':'军报',sender:t.agent,observed:t.findings?.observed?.day,task:t.id});
        if (r.st) t.known = r.st;
        if(by?.heard?.[0]) Object.assign(by.heard[0],{duty:t.id,outcome:r.st,target:t.to,job:t.kind});
      }
      t.reports = keep;
    }
  }
  function giveBack(s, t) { if (t.carry > 0) { const o = O(s, t.org); if (o) o.grain = (+o.grain || 0) + t.carry; t.carry = 0; } }
  function fail(s, t, why, st) {
    if (t.done) return; giveBack(s, t);
    t.status = st || '已失效'; t.done = true; t.endDay = s.day | 0;
    const a = P(s, t.agent);
    tell(s, t, `${t.label || t.kind}未能办成：${why}。`, '经办人回报实际阻碍。', a && a.at || t.to, t.status);
  }
  function refuse(s, t, why) {
    if (t.done) return; giveBack(s, t);
    t.status = '被拒绝'; t.done = true; t.endDay = s.day | 0; relAdd(s, t.by, t.agent, -1);
    const a = P(s, t.agent);
    tell(s, t, `${a && a.name || t.agent}拒绝「${t.label || t.kind}」：${why}。`, '私人关系与任务风险导致拒绝。', a && a.at || t.to, '被拒绝');
  }
  function complete(s, t, text, why, from) {
    if (t.done) return; t.status = '已完成'; t.done = true; t.endDay = s.day | 0;
    relAdd(s, t.by, t.agent, 1); tell(s, t, text, why, from, '已完成');
  }
  function cmdLoc(s, by, a) {
    const off = (s.people || []).find(p => p.army === a.id); if (!off) return '';
    if (off.at === by.at) return off.at;
    const k = by.lastOfficer && by.lastOfficer[off.id]; return k && k.at || '';
  }
  function cmdAction(s, byId, kind, to) {
    const C = G.Command14; if (!C || !C.actions) return null;
    const by = P(s, byId); if (!by) return null;
    for (const act of C.actions(s, byId) || []) {
      const parts = String(act.id).split('|'), a = A(s, parts[1]); if (!a) continue;
      if (kind === '驻守' && parts[0] === 'hold' && cmdLoc(s, by, a) === to) return act;
      if (kind === '进取' && parts[0] === 'march' && parts[2] === to) return act;
    }
    return null;
  }

  function options(s, id) {
    ensure(s);
    const by = P(s, id); if (!by) return [];
    const v = VV(); if (!v.role || !v.role(s, id)) return [];
    const org = O(s, by.org); if (!org) return [];
    const known = new Set(v.known ? v.known(s, id) || [] : []);
    if (by.at && L(s, by.at)) known.add(by.at);
    for (const r of by.roads || []) for (const x of r || []) if (L(s, x)) known.add(x);
    const busy = new Set(s.duties.filter(t => !t.done).map(t => t.agent));
    const agents = (s.people || []).filter(p => p.post!=='粮吏' && !Object.values(s.councils||{}).some(c=>c.guests.some(g=>g.id===p.id&&['待传','已出发'].includes(g.state))) && !s.trips?.some(t=>t.person===p.id) && p.id !== id && p.org === org.id && p.at && L(s, p.at) && p.post && !s.treaty15.letters.some(l=>l.carrier===p.id&&['carrying','waiting','stalled'].includes(l.status)) && !p.rank15 && (p.serves===id || (!p.serves && by.rank15==='大名' && Circles14.knows(s,id,p.id))) && !p.army && !busy.has(p.id) && !s.offices.some(x=>x.agent===p.id&&(!x.done||x.accept)));
    if (!agents.length) return [];
    agents.sort((a, b) => rel(s, id, b.id) - rel(s, id, a.id) || String(a.id).localeCompare(String(b.id)));
    const out = [], seen = new Set();
    const add = (kind, ag, to, label) => { const k = kind + '|' + ag + '|' + to + '|' + label; if (seen.has(k)) return; seen.add(k); out.push({ kind, agent: ag, to, label }); };
    const src = Math.max(0, Math.floor(+org.grain || 0));
    if (src > 0 && by.at===org.at && L(s,org.at).owner===org.id) {
      const local = by.at, dep = s.depots[local];
      if (local && known.has(local) && (!dep || !dep.org || dep.org === org.id)) {
        const amt = Math.min(src, 600);
        for (const ag of agents) if (route(s, ag.at, org.at) && route(s, org.at, local)) add('调粮', ag.id, local, `调粮${amt}份入${N(s, local)}地方仓`);
      }
      for(const x of s.offices.filter(x=>x.by===id&&x.known.includes('已接任')&&x.to!==local)){
        for(const ag of agents)if(ag.id!==x.agent)add('调粮',ag.id,x.to,'调粮'+Math.min(src,600)+'份入'+N(s,x.to)+'地方仓')
      }
      for (const a of s.armies || []) {
        if (a.org !== org.id || a.at!==by.at || !known.has(a.at)) continue;
        const need = Math.max(0, Math.floor((+a.men || 0) * 10 - (+a.grain || 0))), amt = Math.min(src, need);
        if (amt <= 0) continue;
        for (const ag of agents) if (route(s, ag.at, org.at) && route(s, org.at, a.at)) add('调粮', ag.id, a.at, `调粮${amt}份至${N(s, a.at)}驻军${a.name}`);
      }
    }
    for (const to of known) {
      if (to === by.at || !L(s, to) || !by.roads.some(e=>e.includes(to))) continue;
      for (const ag of agents) if (V15.path(s,by,by.at,to).length && route(s, ag.at, to) && route(s, to, by.at)) add('探访', ag.id, to, `探访${N(s, to)}，查路并带回见闻`);
    }
    const C = G.Command14;
    if (C && C.actions) {
      for (const act of C.actions(s, id) || []) {
        const parts = String(act.id).split('|'), cmd = parts[0], a = A(s, parts[1]); if (!a) continue;
        if (cmd === 'hold') {
          const to = cmdLoc(s, by, a); if (!to || !known.has(to)) continue;
          for (const ag of agents) if (route(s, ag.at, to)) add('驻守', ag.id, to, `令${a.name}驻守${N(s, to)}`);
        } else if (cmd === 'march') {
          const to = parts[2]; if (!to || !known.has(to) || !L(s, to)) continue;
          for (const ag of agents) if (route(s, ag.at, to)) add('进取', ag.id, to, `进取${N(s, to)}（${a.name}奉命行军）`);
        }
      }
    }
    return out;
  }

  function send(s, id, opt) {
    ensure(s);
    const by = P(s, id); if (!by) return '发令者不存在。';
    if (!opt || !opt.kind || !opt.agent || !opt.to) return '令状不完整。';
    if (s.duties.find(t => !t.done && t.by === id && t.kind === opt.kind && t.agent === opt.agent && t.to === opt.to)) return '同一任务正在办理，未重复发令。';
    const cur = options(s, id);
    let o = cur.find(x => x.kind === opt.kind && x.agent === opt.agent && x.to === opt.to && (!opt.label || x.label === opt.label));
    if (!o && !opt.label) o = cur.find(x => x.kind === opt.kind && x.agent === opt.agent && x.to === opt.to);
    if (!o) return '此令当前不可行：人手、道路、兵粮或已知地点不合，或经办人正忙。';
    const ag = P(s, o.agent), org = O(s, by.org), st = ensure(s);
    if (!ag || !org) return '经办人或本部已不存在。';
    st.seq = (st.seq | 0) + 1;
    const t = { id: 'd' + st.seq, by: id, kind: o.kind, agent: o.agent, to: o.to, status: '待接令', done: false, day: s.day | 0, phase: 'order', until: s.day | 0, known: '已发令', org: by.org, label: o.label, reports: [], amount: 0, carry: 0 };
    const r = route(s, by.at, ag.at,by.roads.concat(ag.roads));if(!r)return '尚不知如何把命令送到经办人手里。'; t.until = (s.day | 0) + (r ? Math.max(0, Math.floor(r.days)) : 1);
    if (o.kind === '调粮') {
      const mode = /驻军/.test(o.label) ? 'army' : 'depot', m = /^调粮(\d+)份/.exec(o.label);
      let amt = m ? Math.max(0, Math.floor(+m[1] || 0)) : 0;
      const src = Math.max(0, Math.floor(+org.grain || 0)); amt = Math.min(src, amt);
      if (amt <= 0) return '本部仓已无粮可调。';
      let ar = null;
      if (mode === 'army') {
        const nm = /驻军(.+)$/.exec(o.label);
        ar = (s.armies || []).find(a => a.org === org.id && a.at === o.to && (!nm || a.name === nm[1]));
        if (!ar) return '目标驻军已不在该地。';
      } else {
        const dep = s.depots[o.to];
        if (dep && dep.org && dep.org !== org.id) return '该地仓已属他部。';
      }
      org.grain = src - amt; t.amount = amt; t.carry = amt; t.mode = mode; t.army = ar ? ar.id : '';
    }
    s.duties.push(t); if (s.duties.length > 90) prune(s);
    const wait = t.until - (s.day | 0);
    return `已发令（${t.id}）：${o.label}。经办人${ag.name}${wait > 0 ? `，令使约${wait}日后送达` : '当面受命'}；实情将在回禀时以个人消息送达。`;
  }

  function onTurn(s, t) {
    if (t.turned) return; t.turned = true;
    const a = P(s, t.agent);
    if (t.kind === '调粮') { t.status = '运送中'; return; }
    if (t.kind === '探访') {
      const pl = L(s, t.to), by = P(s, t.by);
      const have = new Set(((by && by.roads) || []).map(r => r.slice().sort().join('|'))), edges = [];
      if (a && pl) for (const nb of pl.links || []) {
        if (!L(s, nb)) continue; addRoad(a, t.to, nb);
        const key = [t.to, nb].sort().join('|'); if (!have.has(key)) edges.push([t.to, nb]);
      }
      const lim = rel(s, t.by, t.agent) >= 3 ? 3 : 1;
      const msgs = (s.events || []).filter(e => !e.private && !e.home && e.topic!=='军令' && e.at === t.to && (+e.day || 0) >= t.day).slice(-lim).map(e => String(e.text || '').slice(0, 80));
      const arms = (s.armies || []).filter(x => x.at === t.to), dep = s.depots[t.to];
      const sum = `${N(s, t.to)}当地有${arms.length}支驻军${dep ? `、仓粮${Math.max(0, Math.floor(+dep.grain || 0))}份` : ''}，归属${pl && (O(s,pl.owner)?.name) || '不明'}`;
      t.findings = { observed:{day:s.day,source:a.name+'探访',owner:pl.owner,lord:pl.lord}, edges, msgs, summary: sum };
    }
  }
  function onFinal(s, t) {
    if (t.done) return;
    const a = P(s, t.agent), by = P(s, t.by), org = O(s, t.org);
    if (!a || !by || !org) return fail(s, t, '经办人或本部已不存在');
    if (t.kind === '调粮') {
      if (t.mode === 'army') {
        const ar = A(s, t.army); if (!ar) return fail(s, t, '目标驻军已不存在，粮已退回本部');
        if (ar.at !== a.at) {
          const r = route(s, a.at, ar.at,a.roads.concat(by.roads));
          if (r && r.path.length > 1) { t.route = t.route.slice(0, t.pos + 1).concat(r.path.slice(1)); t.to = ar.at; t.next = (s.day | 0) + E(s, a.at, r.path[1]); return; }
          return fail(s, t, '目标驻军已移往无路可达之处，粮已退回本部');
        }
        ar.grain = (+ar.grain || 0) + t.carry; t.carry = 0;
        return complete(s, t, `已将${t.amount}份粮送达${N(s, t.to)}驻军${ar.name}。`, '经办人实际送达后回报。', a.at);
      }
      if(L(s,t.to).owner!==t.org)return fail(s,t,'地方不接收')
      let d = s.depots[t.to]; if (!d || typeof d !== 'object') { d = { org: t.org, grain: 0 }; s.depots[t.to] = d; }
      if (d.org && d.org !== t.org) return fail(s, t, '当地仓已属他部，粮已退回本部');
      d.org = d.org || t.org; d.grain = Math.max(0, +d.grain || 0) + t.carry; t.carry = 0;
      return complete(s, t, `已将${t.amount}份粮送入${N(s, t.to)}地方仓。`, '经办人实际入仓后回报。', a.at);
    }
    if (t.kind === '探访') {
      if (by.at !== a.at && !t.turned) {
        const r = route(s, a.at, by.at,a.roads.concat(by.roads));if(!r)return fail(s,t,'不知返程路线');
        if (r && r.path.length > 1) { t.route = t.route.slice(0, t.pos + 1).concat(r.path.slice(1)); t.next = (s.day | 0) + E(s, a.at, r.path[1]); return; }
      }
      if (!t.turned) onTurn(s, t);
      const f = t.findings || { edges: [], msgs: [], summary: '' };
      by.register??={}
      if(f.observed&&!(by.register[t.to]?.day>f.observed.day))by.register[t.to]=f.observed
      for (const e of f.edges || []) addRoad(by, e[0], e[1]);
      const nw = [...new Set((f.edges || []).map(e => `${N(s, t.to)}通${N(s, e[1])}`))];
      const parts = [...(f.msgs || []), ...(nw.length ? ['新路：' + nw.join('、')] : ['未见新路']), f.summary].filter(Boolean);
      return complete(s, t, `探访${N(s, t.to)}回报：${parts.join('；')}。`, '经办人返回发令者处，带回实地见闻与路径。', a.at);
    }
    const unit=s.armies.find(u=>u.org===t.org&&u.at===a.at)
    if(!unit)return fail(s,t,'到达上报驻地，部队已转移')
    const act = cmdAction(s, t.by, t.kind, t.to);
    if (!act) { t.status = '已失效'; t.done = true; t.endDay = s.day | 0; tell(s, t, `${a.name}抵达${N(s, a.at)}，但军令时机已过，未能下达。`, '现场条件变化，原军令选项失效。', a.at, '已失效'); return; }
    const C = G.Command14, res = C && C.act ? C.act(s, t.by, act.id) : '传令失败：Command14不可用';
    if (String(res).indexOf('传令失败') === 0) {
      t.status = '已失效'; t.done = true; t.endDay = s.day | 0;
      tell(s, t, `${a.name}在${N(s, t.to)}请令未成：${res}`, 'Command14拒绝或情形已变。', a.at, '已失效'); return;
    }
    return complete(s, t, `${a.name}已抵${N(s, a.at)}，传达军令：${res}`, '经办人到场后传令，未直接易主。', a.at);
  }
  function advance(s, t) {
    if (t.done) return;
    const a = P(s, t.agent);
    if (!a || !t.route || t.pos >= t.route.length) return fail(s, t, '经办人失联或路线缺失');
    if (t.turn != null && !t.turned && t.pos >= t.turn) onTurn(s, t);
    while (t.pos < t.route.length - 1 && (s.day | 0) >= t.next) {
      const from = t.route[t.pos], to = t.route[t.pos + 1];
      if (!L(s, to)) return fail(s, t, '路线上的地点已不存在');
      if(a.at!==from)return fail(s,t,'行程有变'); a.at = to; addRoad(a, from, to); t.pos++;
      if (t.turn != null && !t.turned && t.pos >= t.turn) onTurn(s, t);
      if (t.pos < t.route.length - 1) t.next = (t.next | 0) + E(s, to, t.route[t.pos + 1]); else t.next = s.day | 0;
    }
    if (t.pos >= t.route.length - 1 && !t.done) onFinal(s, t);
  }
  function begin(s, t) {
    const a = P(s, t.agent), by = P(s, t.by), org = O(s, t.org);
    if (!a || !by || !org) return refuse(s, t, '经办人或本部已不存在');
    const rl = rel(s, t.by, t.agent)+(Treaty15.coop(s,t.by,t.agent)?1:0), v = VV();
    if (t.kind === '进取' && rl < 3 && v.rand(s) < 0.65) return refuse(s, t, `与发令者关系较疏（亲疏${rl}），不愿担进取之险`);
    if (t.kind === '探访' && rl < 2 && v.rand(s) < 0.45) return refuse(s, t, `与发令者不熟（亲疏${rl}），推辞远程探访`);
    if (t.kind === '调粮' && rl < 2 && t.carry > 0 && v.rand(s) < 0.35) return refuse(s, t, `亲疏${rl}，不愿经手大批军粮`);
    if (t.kind === '驻守' && rl < 1 && v.rand(s) < 0.5) return refuse(s, t, `亲疏${rl}，不愿听调`);
    let r1, r2, path, turn = null;
    if (t.kind === '调粮') {
      r1 = route(s, a.at, org.at,a.roads.concat(by.roads)); r2 = route(s, org.at, t.to,a.roads.concat(by.roads));
      if (!r1 || !r2) return refuse(s, t, '取粮或送粮道路不通');
      path = join(r1.path, r2.path); turn = r1.path.length - 1;
    } else if (t.kind === '探访') {
      const learned=[...by.roads,...a.roads]
      const out=V15.path(s,{roads:learned},a.at,t.to),back=V15.path(s,{roads:learned},t.to,by.at)
      r1=out.length?{path:out}:null;r2=back.length?{path:back}:null;
      if (!r1 || !r2) return refuse(s, t, '探访往返道路不通');
      path = join(r1.path, r2.path); turn = r1.path.length - 1;
    } else {
      const unit=s.armies.find(u=>u.org===by.org), officer=s.people.find(q=>q.army===unit?.id)
      const meeting=officer?.at===by.at?by.at:by.lastOfficer?.[officer?.id]?.at
      if(!meeting)return refuse(s,t,'未获军官驻地回报')
      r1 = route(s, a.at, meeting,a.roads.concat(by.roads)); if (!r1) return refuse(s, t, '目的地方向道路不通');
      path = r1.path;
    }
    V15.note(s,t.agent,t.label,'本人收到委托。',a.at);t.status = '进行中'; t.phase = 'run'; t.route = path; t.pos = 0; t.turn = turn; t.turned = false;
    tell(s, t, rl >= 3 ? `亲信${a.name}应下「${t.label}」，即刻启程。` : `${a.name}承认「${t.label}」，开始办理。`, rl >= 3 ? '亲近者私下应承，态度亲近。' : '按例接令，关系平常。', a.at, '进行中');
    t.next = path.length > 1 ? (s.day | 0) + E(s, path[0], path[1]) : (s.day | 0);
    advance(s, t);
  }
  function prune(s) {
    const d = s.day | 0;
    s.duties = s.duties.filter(t => !t.done || ((t.reports && t.reports.length) || d - (t.endDay == null ? d : t.endDay) <= 45));
    if (s.duties.length > 90) {
      let extra = s.duties.length - 90;
      s.duties = s.duties.filter(t => { if (extra > 0 && t.done && (!t.reports || !t.reports.length)) { extra--; return false; } return true; });
    }
  }
  function tick(s) {
    const st = ensure(s), day = s.day | 0;
    if (st.last === day) return;
    st.last = day;
    for (const t of s.duties.slice()) {
      if (t.done) continue;
      if (t.phase === 'order') { if (day >= t.until) begin(s, t); }
      else if (t.phase === 'run') advance(s, t);
    }
    flush(s); prune(s);
  }
  function cancel(s, id, taskId) {
    ensure(s);
    const t = s.duties.find(x => x.id === taskId && x.by === id);
    if (!t) return '未找到可撤换的任务。';
    if (t.done) return `任务已结束（${t.status}），无需撤换。`;
    const before = t.status; giveBack(s, t);
    t.done = true; t.endDay = s.day | 0; t.reports = []; t.carry = 0;
    t.status = (t.known === '已发令' && t.phase === 'order') ? '已撤销' : '已改派';
    t.known = t.status;
    const by = P(s, id), v = VV();
    if (v.note) v.note(s, id, `已${t.status === '已改派' ? '改派' : '撤销'}任务「${t.label || t.kind}」，原经办人${P(s, t.agent) && P(s, t.agent).name || t.agent}${before}；在途粮草已退回本部。`, '发令者撤换任务。', by && by.at || t.to);
    if (s.duties.length > 90) prune(s);
    return `已${t.status}：${t.label || t.kind}。${t.status === '已改派' ? '原经办人停办，粮草守恒退回。' : '尚未接令，予以撤销。'}`;
  }

  G.Duty15 = { options, send, tick, cancel };
})(typeof globalThis !== 'undefined' ? globalThis : window);
