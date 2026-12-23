(() => {
  'use strict';
  const G = globalThis, K = 'inquiry15', STR = String;
  const REL = /认识|相识|相熟|熟识|引见|介绍|朋友|同僚|同乡|同门|师从|弟子|主从|家臣|部下|上司|亲戚|兄弟|父子|夫妻|夫妇|嫁|娶|掌柜|伙计|东家|同伴|同行|结拜|盟友|敌对/;
  const MIL = /军|兵|战|防|驻|城|粮道|调兵|行军|攻城|守城/;
  const sid = (a, b) => a != null && b != null && STR(a) === STR(b);
  const findP = (s, id) => (s && Array.isArray(s.people) ? s.people : []).find(p => p && sid(p.id, id));
  const list = q => q && Array.isArray(q.heard) ? q.heard : [];
  const pack = (...a) => a.map(x => encodeURIComponent(JSON.stringify(x))).join('|');
  const unpack = k => STR(k).split('|').map(x => JSON.parse(decodeURIComponent(x)));
  const pkey = (a, b) => { let x = STR(a), y = STR(b); if (x > y) { const t = x; x = y; y = t; } return pack(x, y); };
  function h(t) { let n = 2166136261; t = STR(t); for (let i = 0; i < t.length; i++) { n ^= t.charCodeAt(i); n = Math.imul(n, 16777619); } return (n >>> 0).toString(36); }
  function state(s) {
    if (!s || typeof s !== 'object') return null;
    let x = s[K];
    if (!x || typeof x !== 'object' || Array.isArray(x)) x = s[K] = {};
    for (const k of ['done', 'given', 'met']) if (!x[k] || typeof x[k] !== 'object' || Array.isArray(x[k])) x[k] = {};
    x.v = 1; return x;
  }
  const dk = (t, a, b, x) => pack('D', STR(t), STR(a), STR(b), STR(x));
  const mark = (x, k) => { x.done[k] = 1; };
  const fmt = (s, d) => {
    if (d == null || d === '') return '某日';
    try { return G.Run14 && typeof Run14.date === 'function' ? Run14.date(d) : STR(d) + '日'; }
    catch (e) { return STR(d) + '日'; }
  };
  const roleOf = (s, id) => { try { return G.V15 && typeof V15.role === 'function' ? (V15.role(s, id) || '') : ''; } catch (e) { return ''; } };
  const rand = s => { try { const r = G.V15 && typeof V15.rand === 'function' ? Number(V15.rand(s)) : 0.5; return isFinite(r) ? Math.min(0.999999, Math.max(0, r)) : 0.5; } catch (e) { return 0.5; } };
  const secretMsg = m => !!(m && (m.private === true || m.secret === true || ['家账', '密事', '隐私'].includes(m.topic) || (m.topic === '军令' && m.private !== false)));
  const safe = m => !!(m && typeof m.text === 'string' && m.text && !secretMsg(m));
  const mkey = m => m.id != null ? STR(m.id) : 'h' + h([m.day, m.topic, m.at, m.text].join('\u0001'));
  const fromName = (m, name) => {
    if (!m || !name) return false;
    const t = STR(m.text || ''), n = STR(name);
    return t.startsWith('据' + n + '：') || t.startsWith('据' + n + '（') || STR(m.source || '') === n;
  };
  function hasInfo(o, m) {
    const t = m && m.text;
    if (!t) return false;
    return list(o).some(k => {
      if (!k || typeof k.text !== 'string') return false;
      if (sid(k.id, m.id) || k.text === t) return true;
      return k.text.endsWith('：' + t) || k.text.includes('：' + t + '（');
    });
  }
  function give(s, x, to, text, why, at) {
    const k = 'G|' + STR(to) + '|' + h(text);
    if (x.given[k]) return false;
    x.given[k] = 1;
    if (G.V15 && typeof V15.note === 'function') { V15.note(s, to, text, why, at); return true; }
    const p = findP(s, to);
    if (p) {
      p.heard = p.heard || [];
      const day = Number(s.day) || 0;
      p.heard.unshift({ id: 'inq15-' + h(text + why), day, heard: day, at: at || p.at, topic: '问询', private: false, text, why, source: '问询', level: 1 });
    }
    return true;
  }
  function knownSet(s, id) {
    const out = new Set(), p = findP(s, id);
    if (!p) return out;
    if (G.V15 && typeof V15.known === 'function') { try { (V15.known(s, id) || []).forEach(x => out.add(STR(x))); } catch (e) {} }
    if (p.at != null) out.add(STR(p.at));
    (p.roads || []).forEach(r => { if (Array.isArray(r)) r.forEach(x => out.add(STR(x))); });
    return out;
  }
  function tags(s, text) {
    const t = STR(text || ''), all = [];
    for (const [k, type] of [['places', 'place'], ['people', 'people'], ['orgs', 'org'], ['armies', 'army'], ['homes', 'home']]) {
      for (const x of s[k] || []) if (x && x.name) all.push({ type, id: x.id, name: STR(x.name) });
    }
    all.sort((a, b) => b.name.length - a.name.length);
    const out = [], seen = new Set();
    for (const x of all) {
      if (!x.name || t.indexOf(x.name) < 0) continue;
      const k = x.type + ':' + STR(x.id);
      if (seen.has(k)) continue;
      seen.add(k); out.push({ k, type: x.type, id: x.id, name: x.name });
    }
    return out;
  }
  const pairTags = (arr, p, q) => arr.filter(e => !(e.type === 'people' && (sid(e.id, p.id) || sid(e.id, q.id))));
  const dateTag = m => ({ k: 'date:' + STR(m.day) + ':' + (m.topic || '见闻'), type: 'date', id: m.day, name: m.topic || '见闻' });
  function buildGroups(s, owner, other, p, q, from) {
    const map = new Map();
    for (const m of list(owner)) {
      if (!safe(m) || fromName(m, from) || hasInfo(other, m)) continue;
      let ts = pairTags(tags(s, m.text), p, q);
      if (!ts.length) ts = [dateTag(m)];
      for (const t of ts) {
        let g = map.get(t.k);
        if (!g) { g = { tag: t, items: [] }; map.set(t.k, g); }
        if (!g.items.includes(m)) g.items.push(m);
      }
    }
    return map;
  }
  function matchTag(s, m, tk, p, q) {
    const ts = pairTags(tags(s, m.text), p, q);
    if (tk.startsWith('date:')) return !ts.length && 'date:' + STR(m.day) + ':' + (m.topic || '见闻') === tk;
    return ts.some(t => t.k === tk);
  }
  function collectTag(s, owner, other, p, q, from, tk) {
    const out = [];
    for (const m of list(owner)) {
      if (!safe(m) || fromName(m, from) || hasInfo(other, m)) continue;
      if (matchTag(s, m, tk, p, q)) out.push(m);
    }
    return out;
  }
  const fpOf = items => h(items.map(mkey).sort().join('\u0001'));
  const pn = (s, id) => { const x = (s.places || []).find(p => p && sid(p.id, id)); return x ? x.name : STR(id || '未知'); };
  const orgName = (s, id) => { const o = (s.orgs || []).find(x => x && sid(x.id, id)); return o ? o.name : ''; };
  const hasEdge = (rs, a, b) => (rs || []).some(r => Array.isArray(r) && r.length >= 2 && ((sid(r[0], a) && sid(r[1], b)) || (sid(r[0], b) && sid(r[1], a))));
  const touches = (ks, roads, a, b) => ks.has(STR(a)) || ks.has(STR(b)) || (roads || []).some(r => Array.isArray(r) && (r.some(x => sid(x, a)) || r.some(x => sid(x, b))));
  function knows(s, a, b) {
    if (sid(a, b)) return false;
    if (G.Circles14 && typeof Circles14.knows === 'function') { try { return !!Circles14.knows(s, a, b); } catch (e) {} }
    const p = findP(s, a), q = findP(s, b);
    if (!p || !q || !sid(p.at, q.at)) return false;
    if (p.home && sid(p.home, q.home)) return true;
    if (p.org && sid(p.org, q.org)) return true;
    if (p.army && sid(p.army, q.army)) return true;
    const x = state(s);
    return !!(x && x.met[pkey(p.id, q.id)]);
  }
  function meet(s, a, b) {
    if (G.Circles14 && typeof Circles14.met === 'function') { try { if (Circles14.met(s, a, b)) return true; } catch (e) {} }
    const x = state(s);
    if (x) x.met[pkey(a, b)] = 1;
    return true;
  }
  function officialFacts(s, q) {
    const arr = [];
    for (const r of s.people || []) {
      if (!r || !sid(r.at, q.at)) continue;
      const role = roleOf(s, r.id), post = r.post || '';
      if (!role && !post) continue;
      arr.push({ id: r.id, name: r.name || STR(r.id), role: role || post, org: orgName(s, r.org) });
    }
    const fp = h(JSON.stringify(arr.map(e => [STR(e.id), e.name, e.role, e.org])));
    return { list: arr, fp };
  }
  function milFacts(s, q, p) {
    const role = roleOf(s, q.id);
    const armies = (s.armies || []).filter(a => a && sid(a.at, q.at) && (a.men == null || a.men > 0));
    const msgs = list(q).filter(m => safe(m) && !fromName(m, p.name) && MIL.test(STR(m.topic || '') + STR(m.text || '')));
    const secret = list(q).some(m => secretMsg(m) && MIL.test(STR(m.topic || '') + STR(m.text || '')));
    const fp = h(JSON.stringify([role, armies.map(a => [STR(a.id), a.name, a.men, a.org]), msgs.map(mkey)]));
    return { role, armies, msgs, secret, fp };
  }
  function relationKnown(s, p, q, r) {
    for (const k of list(p)) {
      const t = STR(k && k.text || '');
      if (!REL.test(t) || t.indexOf(STR(r.name)) < 0) continue;
      if (t.indexOf(STR(q.name)) >= 0 || STR(k.source || '').includes(STR(q.name)) || STR(k.why || '').includes(STR(q.name))) return true;
    }
    return false;
  }
  function options(s, id) {
    const p = findP(s, id);
    if (!p || p.at == null) return [];
    const x = state(s);
    if (!x) return [];
    const out = [], seen = new Set();
    const add = (q, oid, group, label) => {
      const z = STR(oid);
      if (seen.has(z)) return;
      seen.add(z); out.push({ id: oid, to: q.id, group, label });
    };
    for (const q of s.people || []) {
      if (!q || sid(q.id, id) || !sid(q.at, p.at) || !knows(s, id, q.id)) continue;
      for (const [tk, g] of buildGroups(s, q, p, p, q, p.name)) {
        const fp = fpOf(g.items), key = dk('ask', p.id, q.id, tk + '|' + fp);
        if (x.done[key]) continue;
        const day = g.items.reduce((d, m) => Math.max(d, m.day == null ? -1 : Number(m.day)), -1);
        const label = (g.tag.type === 'date' ? '问' + q.name + '：' + g.tag.name : '请' + q.name + '介绍' + g.tag.name) + (day >= 0 ? '（' + fmt(s, day) + '）' : '');
        add(q, pack('ask', q.id, tk, fp), g.tag.type === 'date' ? '问询' : '请介绍', label);
      }
      for (const [tk, g] of buildGroups(s, p, q, p, q, q.name)) {
        const fp = fpOf(g.items), key = dk('tell', p.id, q.id, tk + '|' + fp);
        if (x.done[key]) continue;
        const day = g.items.reduce((d, m) => Math.max(d, m.day == null ? -1 : Number(m.day)), -1);
        add(q, pack('tell', q.id, tk, fp), '交流', '向' + q.name + '说起' + g.tag.name + (day >= 0 ? '（' + fmt(s, day) + '）' : ''));
      }
      const pk = knownSet(s, id), qk = knownSet(s, q.id), pr = p.roads || [], qr = q.roads || [], rseen = new Set();
      for (const r of qr) {
        if (!Array.isArray(r) || r.length < 2) continue;
        const a = r[0], b = r[1], ek = pkey(a, b);
        if (rseen.has(ek) || hasEdge(pr, a, b) || !touches(pk, pr, a, b)) continue;
        rseen.add(ek);
        if (x.done[dk('road', p.id, q.id, ek)]) continue;
        add(q, pack('road', q.id, a, b), '问路', '向' + q.name + '问' + pn(s, a) + '到' + pn(s, b) + '的路');
      }
      rseen.clear();
      for (const r of pr) {
        if (!Array.isArray(r) || r.length < 2) continue;
        const a = r[0], b = r[1], ek = pkey(a, b);
        if (rseen.has(ek) || hasEdge(qr, a, b) || !touches(qk, qr, a, b)) continue;
        rseen.add(ek);
        if (x.done[dk('roadtell', p.id, q.id, ek)]) continue;
        add(q, pack('roadtell', q.id, a, b), '问路', '告诉' + q.name + '从' + pn(s, a) + '到' + pn(s, b) + '的路');
      }
      const of = officialFacts(s, q);
      if (of.list.length && !x.done[dk('off', p.id, q.id, of.fp)]) add(q, pack('off', q.id, of.fp), '官员军情', '向' + q.name + '打听本地官员');
      const mf = milFacts(s, q, p);
      if ((mf.role || mf.armies.length || mf.msgs.length || mf.secret) && !x.done[dk('army', p.id, q.id, mf.fp)]) add(q, pack('army', q.id, mf.fp), '官员军情', '向' + q.name + '打听本地军情');
      for (const r of s.people || []) {
        if (!r || sid(r.id, p.id) || sid(r.id, q.id) || !sid(r.at, p.at)) continue;
        if (!knows(s, q.id, r.id) || knows(s, p.id, r.id)) continue;
        if (relationKnown(s, p, q, r) && !x.done[dk('intro', p.id, q.id, r.id)]) add(q, pack('intro', q.id, r.id), '引见', '请' + q.name + '引见' + r.name);
      }
      const gkey = dk('gintro', p.id, q.id, STR(Number(s.day) || 0));
      if (!x.done[gkey] && (s.people || []).some(r => r && !sid(r.id, p.id) && !sid(r.id, q.id) && sid(r.at, p.at) && knows(s, q.id, r.id) && !knows(s, p.id, r.id))) {
        add(q, pack('gintro', q.id), '引见', '请' + q.name + '代为引见相识');
      }
    }
    return out;
  }
  function act(s, id, key) {
    const p = findP(s, id);
    if (!p) return '无法执行：人物不存在。';
    const x = state(s);
    if (!x) return '无法执行：状态不可用。';
    let a;
    try { a = unpack(key); } catch (e) { return '无法执行：询问内容不存在。'; }
    if (!Array.isArray(a)) return '无法执行：询问内容不存在。';
    const type = STR(a[0]), q = findP(s, a[1]);
    if (!q) return '无法执行：对方不存在。';
    if (!sid(p.at, q.at)) return '对方不在同一地点，无法当面询问。';
    if (!knows(s, id, q.id)) return '你与对方并不相识，无法询问。';
    if (type === 'ask' || type === 'tell') {
      const tk = STR(a[2]), fp = STR(a[3]), k = dk(type, p.id, q.id, tk + '|' + fp), ask = type === 'ask';
      if (x.done[k]) return '此事已经问过，对方没有更多可说的。';
      const items = ask ? collectTag(s, q, p, p, q, p.name, tk) : collectTag(s, p, q, p, q, q.name, tk);
      if (!items.length) return '对方没有新的说法，或此事你已知道。';
      if (fpOf(items) !== fp) return '情况已有变化，请重新询问。';
      if (ask) {
        const shown = [];
        for (const m of items) {
          give(s, x, p.id, '据' + q.name + '：' + m.text, '向' + q.name + '询问。', p.at || q.at);
          if (shown.length < 3) shown.push(q.name + '说「' + m.text + '」（' + fmt(s, m.day) + '）');
        }
        mark(x, k);
        const bm = collectTag(s, p, q, p, q, q.name, tk);
        let tail = '';
        if (bm.length && give(s, x, q.id, '据' + p.name + '：' + bm[0].text, '交谈中听' + p.name + '提起。', q.at || p.at)) tail = ' ' + q.name + '也听到了你的说法。';
        return shown.join(' ') + (items.length > 3 ? ' 另有' + (items.length - 3) + '条。' : '') + tail;
      }
      const told = items.slice(0, 2).map(m => m.text).join('」「');
      for (const m of items) give(s, x, q.id, '据' + p.name + '：' + m.text, '交谈中听' + p.name + '提起。', q.at || p.at);
      const rel = collectTag(s, q, p, p, q, p.name, tk).slice(0, 2);
      for (const m of rel) give(s, x, p.id, '据' + q.name + '：' + m.text, '向' + q.name + '询问。', p.at || q.at);
      const any = list(q).filter(m => safe(m) && !fromName(m, p.name) && matchTag(s, m, tk, p, q));
      const sec = list(q).some(m => secretMsg(m) && !fromName(m, p.name) && matchTag(s, m, tk, p, q));
      let reply;
      if (rel.length) reply = q.name + '说「' + rel[0].text + '」' + (rel[1] ? '，又提到「' + rel[1].text + '」' : '');
      else if (any.length) reply = q.name + '说「这事我也听说过。」';
      else if (sec) reply = q.name + '说「这涉及私密，我不便透露。」';
      else reply = q.name + '说「头回听说。」';
      mark(x, k);
      return '你向' + q.name + '提起「' + told + '」。' + reply;
    }
    if (type === 'road' || type === 'roadtell') {
      const A = a[2], B = a[3], ek = pkey(A, B), k = dk(type, p.id, q.id, ek), ask = type === 'road';
      if (x.done[k]) return '这条路已经问过。';
      const giver = ask ? q : p, learner = ask ? p : q;
      if (!Array.isArray(giver.roads)) giver.roads = [];
      if (!Array.isArray(learner.roads)) learner.roads = [];
      if (!hasEdge(giver.roads, A, B)) return giver.name + '说「这条路我不清楚。」';
      if (hasEdge(learner.roads, A, B)) return '这条路已经知道了。';
      learner.roads.push([A, B]);
      const txt = '从' + pn(s, A) + '可以到' + pn(s, B) + '。';
      give(s, x, learner.id, '据' + giver.name + '：' + txt, ask ? '向' + giver.name + '问路。' : '听' + giver.name + '指路。', learner.at || giver.at);
      mark(x, k);
      return ask ? q.name + '说「' + txt + '这条路我晓得。」' : '你告诉' + q.name + '从' + pn(s, A) + '到' + pn(s, B) + '的路，' + q.name + '记住了。';
    }
    if (type === 'off') {
      const fp = STR(a[2]), k = dk('off', p.id, q.id, fp);
      if (x.done[k]) return '此事已经打听过了。';
      const of = officialFacts(s, q);
      if (of.fp !== fp) return '情况已有变化，请重新打听。';
      if (!of.list.length) return q.name + '说「本地没有听说有受封的官员。」';
      const txt = '本地官员：' + of.list.map(e => e.name + '（' + e.role + (e.org ? '·' + e.org : '') + '）').join('、') + '。';
      give(s, x, p.id, '据' + q.name + '：' + txt, '向' + q.name + '打听本地官员。', q.at);
      mark(x, k);
      return q.name + '说「' + txt + '」';
    }
    if (type === 'army') {
      const fp = STR(a[2]), k = dk('army', p.id, q.id, fp);
      if (x.done[k]) return '此事已经打听过了。';
      const mf = milFacts(s, q, p);
      if (mf.fp !== fp) return '情况已有变化，请重新打听。';
      const lines = [];
      if (mf.role) lines.push('我是' + mf.role + '。');
      if (mf.armies.length) {
        const atxt = '本地驻军：' + mf.armies.map(a => (orgName(s, a.org) ? orgName(s, a.org) + '部' : '') + (a.name || '') + '（' + (a.men == null ? '人数不详' : a.men + '人') + '）').join('、') + '。';
        lines.push(atxt);
        give(s, x, p.id, '据' + q.name + '：' + atxt, '向' + q.name + '打听本地军情。', q.at);
      }
      for (const m of mf.msgs) if (!hasInfo(p, m)) { lines.push(m.text); give(s, x, p.id, '据' + q.name + '：' + m.text, '向' + q.name + '打听军情。', q.at); }
      mark(x, k);
      if (lines.length) return q.name + '说「' + lines.join(' ') + '」' + (mf.secret ? ' ' + q.name + '不肯多谈军务机密。' : '');
      if (mf.msgs.length) return q.name + '说「这些你已听说过了。」';
      if (mf.secret) return q.name + '说「军务上的事，我不便透露。」';
      return q.name + '说「本地没见到驻军，别处军情我不清楚。」';
    }
    if (type === 'intro') {
      const r = findP(s, a[2]);
      if (!r || sid(r.id, p.id) || sid(r.id, q.id)) return '无法执行：对方不存在。';
      const k = dk('intro', p.id, q.id, r.id);
      if (x.done[k]) return '此事已经问过。';
      if (!sid(r.at, p.at)) return r.name + '不在本地，眼下无法引见。';
      if (knows(s, p.id, r.id)) { mark(x, k); return '你已与' + r.name + '相识。'; }
      if (!knows(s, q.id, r.id)) { mark(x, k); return q.name + '说「我与' + r.name + '并不相识。」'; }
      meet(s, p.id, r.id);
      give(s, x, p.id, '经' + q.name + '引见，与' + r.name + '相识。', '请' + q.name + '引见。', p.at);
      give(s, x, r.id, '经' + q.name + '引见，与' + p.name + '相识。', '经' + q.name + '引见。', r.at);
      mark(x, k);
      return q.name + '引见' + r.name + '，你们相识了。';
    }
    if (type === 'gintro') {
      const k = dk('gintro', p.id, q.id, STR(Number(s.day) || 0));
      if (x.done[k]) return q.name + '说「今日已代为引见过了。」';
      const cs = (s.people || []).filter(r => r && !sid(r.id, p.id) && !sid(r.id, q.id) && sid(r.at, p.at) && knows(s, q.id, r.id) && !knows(s, p.id, r.id));
      if (!cs.length) return q.name + '说「眼下没有合适的人可引见。」';
      const r = cs[Math.floor(rand(s) * cs.length)];
      meet(s, p.id, r.id);
      give(s, x, p.id, '经' + q.name + '引见，与' + r.name + '相识。', '请' + q.name + '代为引见。', p.at);
      give(s, x, r.id, '经' + q.name + '引见，与' + p.name + '相识。', '经' + q.name + '引见。', r.at);
      mark(x, k);
      return q.name + '为你引见' + r.name + '，你们相识了。';
    }
    return '无法执行：未知询问。';
  }
  G.Inquiry15 = { options, act };
})()
