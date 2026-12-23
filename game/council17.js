(function (g) {
  'use strict';
  const P = (s, id) => (s.people || []).find(p => p.id === id);
  const N = (s, id) => { const p = P(s, id); return p && p.name || id || ''; };
  const PL = (s, id) => { const n = (s.places || []).find(x => x.id === id); return n && n.name || id || ''; };
  const ACT = ['在场', '待传', '已出发', '已到'];
  function M(s) {
    const m = s.council17 || (s.council17 = { seq: 0, gen: {}, retry: [] });
    m.seq = m.seq | 0; m.gen = m.gen || {}; m.retry = m.retry || [];
    return m;
  }
  const TG = (op, h, id, home, gen) => ['c17', op, h, id, home || '-', gen].join('|');
  function S(s, t) {
    try { return g.Trip17 && g.Trip17.send ? g.Trip17.send(s, t) || null : null; }
    catch (e) { return null; }
  }
  function note(s, id, text, why, at) { const v = g.V15; if (v && v.note) v.note(s, id, text, why, at); }
  function kind(s, id) { const v = g.V15; return v && v.role && v.role(s, id) ? '领主' : '属官'; }
  function busy(s, p) {
    if (!p || p.absent || s.trips.some(t=>t.person===p.id)) return true;
    if ((s.duties || []).some(t => !t.done && t.agent === p.id)) return true;
    const l = s.treaty15 && s.treaty15.letters;
    return !!(l && l.some(x => x.carrier === p.id && ['carrying', 'waiting', 'stalled'].includes(x.status)));
  }
  function other(s, id, host) {
    for (const k in s.councils || {}) {
      if (k === host) continue;
      const c = s.councils[k];
      if (c && c.guests && c.guests.some(x => x.id === id && ACT.includes(x.state))) return true;
    }
    return false;
  }
  function cold(s, h, id) {
    const r = s.duty15 && s.duty15.rel, v = r && r[h + '|' + id];
    return typeof v === 'number' && v < 0;
  }
  function why(s, c, p, h) {
    if (!p) return '此人已不在';
    if (p.absent) return '其人不在';
    if (p.army) return '正领兵在外';
    if ((s.duties || []).some(t => !t.done && t.agent === p.id)) return '正有差遣在身';
    if (other(s, p.id, c.host)) return '已应他人之会';
    if (busy(s, p)) return '另有信务或差遣';
    if (h && p.org && h.org && p.org !== h.org) return '各有其主，不便赴会';
    if (cold(s, c.host, p.id)) return '素不相睦，辞谢';
    return '';
  }
  function ret(s, p, home, host, whyTxt) {
    if (!p || !home || p.at === home) return true;
    const m = M(s), tr = S(s, { from: p.at, to: home, by: p.id, org: p.org || '', kind: kind(s, p.id), person: p.id, tag: TG('ret', '', p.id, home, 0) });
    if (tr) { note(s, p.id, '起程返回' + PL(s, home) + '。', whyTxt || '集会已散。', p.at); return true; }
    if (!m.retry.some(x => x.guest === p.id && x.home === home)) m.retry.push({ guest: p.id, home, host: host || '' });
    note(s, p.id, '暂候道路返回' + PL(s, home) + '。', '返任行程未能启程。', p.at);
    return false;
  }
  function decline(s, c, x, p, reason) {
    const m = M(s), gen = m.gen[c.host + '|' + x.id];
    if (!p || p.at === c.at) {
      x.state = '不能赴会';
      note(s, c.host, N(s, x.id) + '不能赴会：' + reason + '。', '当面或已确定不能赴会。', c.at);
      return;
    }
    const tr = S(s, { from: p.at, to: c.at, by: p.id, org: p.org || '', kind: '信使', person: '', tag: TG('rep', c.host, x.id, '-', gen) });
    if (tr) {
      x.state = '未回音';
      note(s, p.id, '已托信使回覆' + N(s, c.host) + '：' + reason + '，不能赴会。', '回信在途。', p.at);
    } else {
      x.state = '不能赴会';
      note(s, c.host, N(s, x.id) + '不能赴会：' + reason + '。', '回信未能送出，按已知情形记。', c.at);
    }
  }
  function shut(s, c, reason) {
    let here = 0, back = 0, on = 0, wait = 0, fail = 0;
    for (const x of c.guests) {
      const p = P(s, x.id);
      if (x.state === '在场') {
        here++;
        if (p) {
          if (x.home && p.at !== x.home) { ret(s, p, x.home, c.host, reason) ? back++ : fail++; }
          else note(s, x.id, '集会已散，就地返任。', reason, c.at);
        }
      } else if (x.state === '已到') {
        here++;
        if (p) { ret(s, p, x.home, c.host, reason) ? back++ : fail++; }
      } else if (x.state === '已出发') on++;
      else if (x.state === '待传') wait++;
    }
    if (s.councils) delete s.councils[c.host];
    note(s, c.host, '集会已散。', reason, c.at);
    return { here, back, on, wait, fail };
  }
  function invite(s, id, ids) {
    const h = P(s, id);
    if(!h||!V15.role(s,id)||s.trips.some(t=>t.person===id))return '目前不能召集。';
    if (h.absent) return '召集人当前不在。';
    if (!h.at) return '召集人不在可集会之处。';
    if (!Array.isArray(ids) || !ids.length) return '请指定受邀者。';
    s.councils = s.councils || {};
    let c = s.councils[id];
    if (c && c.stage === '评定') return '评定已开始，不再增邀；可先散会再议。';
    if (c && h.at !== c.at) return '主持人已离开集会地，请先散会。';
    if (!c) c = s.councils[id] = { host: id, at: h.at, stage: '召集', guests: [] };
    const m = M(s), seen = new Set(), stat = { add: 0, here: 0, sent: 0, no: 0, bad: 0, skip: 0 };
    for (const gid of ids) {
      if (seen.has(gid)) continue;
      seen.add(gid);
      if (gid === id) { stat.skip++; continue; }
      const p = P(s, gid);
      if (!p || !Circles14.knows(s,id,gid) || (p.org!==h.org&&p.at!==h.at)) { stat.skip++; continue; }
      const old = c.guests.find(x => x.id === gid);
      if (old && ACT.includes(old.state)) { stat.skip++; continue; }
      if (old) c.guests.splice(c.guests.indexOf(old), 1);
      const home = p.at;
      if (!home || (p.at===c.at&&(busy(s,p)||other(s,gid,id)))) {
        c.guests.push({ id: gid, state: '不能赴会', home: home || '' });
        stat.bad++; continue;
      }
      if (p.at === c.at) {
        c.guests.push({ id: gid, state: '在场', home });
        stat.here++; stat.add++;
        note(s, gid, N(s, id) + '当面邀请，就地与会。', '同地面邀。', c.at);
        continue;
      }
      const gen = ++m.seq;
      m.gen[id + '|' + gid] = gen;
      const tr = S(s, { from: c.at, to: p.at, by: id, org: h.org || '', kind: '信使', person: '', tag: TG('inv', id, gid, '-', gen) });
      if (tr) {
        c.guests.push({ id: gid, state: '待传', home });
        stat.sent++; stat.add++;
        note(s, id, '已遣信使往' + PL(s, home) + '邀' + N(s, gid) + '。', '邀请信在途。', c.at);
      } else {
        c.guests.push({ id: gid, state: '未回音', home });
        stat.no++; stat.add++;
        note(s, id, '往' + PL(s, home) + '邀' + N(s, gid) + '的信使未能派出。', '暂列未回音。', c.at);
      }
    }
    return '已召集于' + PL(s, c.at) + '：新增' + stat.add + '人，在场' + stat.here + '，待传' + stat.sent +
      (stat.no ? '，未回音' + stat.no : '') + (stat.bad ? '，不能赴会' + stat.bad : '') +
      (stat.skip ? '，略过' + stat.skip : '') + '。';
  }
  function open(s, id) {
    const c = s.councils && s.councils[id];
    if (!c) return '尚未召集，无可开议。';
    if (c.stage === '评定') return '评定已在进行。';
    const h = P(s, c.host);
    if (!h || h.absent || h.at !== c.at) return '主持人不在集会地，无法开议。';
    const n = c.guests.filter(x => x.state === '在场' || x.state === '已到').length;
    if (!n) return '尚无人到会，不能开议。';
    c.stage = '评定';
    note(s, c.host, '评定开议，到会' + n + '人。', '按已到人员开议。', c.at);
    return '评定开始，到会' + n + '人；未到者仍可续到。';
  }
  function close(s, id) {
    const c = s.councils && s.councils[id];
    if (!c) return '当前没有集会可散。';
    const r = shut(s, c, '主持人宣布散会。');
    return '已散会：到会' + r.here + '人，返任' + r.back + '人' +
      (r.fail ? '，暂候启程' + r.fail + '人' : '') +
      (r.on ? '，在途' + r.on + '人抵达后折返' : '') +
      (r.wait ? '，未送达邀请' + r.wait + '人予以取消' : '') + '。';
  }
  function tick(s) {
    const m = M(s), cs = s.councils || {};
    for (const k of Object.keys(cs)) {
      const c = cs[k], h = P(s, c.host);
      if (!h || h.absent || h.at !== c.at) shut(s, c, '主持人已离席。');
    }
    const q = m.retry.slice();
    m.retry.length = 0;
    for (const r of q) {
      const p = P(s, r.guest);
      if (!p || p.at === r.home) continue;
      const tr = S(s, { from: p.at, to: r.home, by: p.id, org: p.org || '', kind: kind(s, p.id), person: p.id, tag: TG('ret', '', p.id, r.home, 0) });
      if (tr) note(s, p.id, '起程返回' + PL(s, r.home) + '。', '补办返任行程。', p.at);
      else m.retry.push(r);
    }
  }
  function arrive(s, trip) {
    if (!trip || typeof trip.tag !== 'string') return;
    const q = trip.tag.split('|');
    if (q.length < 6 || q[0] !== 'c17') return;
    const op = q[1], host = q[2], gid = q[3], home = q[4], gen = q[5];
    const m = M(s), c = s.councils && s.councils[host];
    const x = c && c.guests && c.guests.find(z => z.id === gid);
    const same = String(m.gen[host + '|' + gid]) === String(gen);
    const p = P(s, gid), h = P(s, host);
    if (op === 'ret') {
      if (p && p.at === home) note(s, gid, '已返任回到' + PL(s, home) + '。', '散会后返任抵达。', home);
      return;
    }
    if (op === 'go') {
      if (c && x && same) {
        if (x.state === '已到') return;
        if (x.state === '已出发') {
          x.state = '已到';
          note(s, host, N(s, gid) + '已到' + PL(s, c.at) + '。', '赴会者抵达。', c.at);
          return;
        }
      }
      if (p && home !== '-') {
        if (p.at === home) note(s, gid, '集会已散，已就地返任。', '原赴会行程抵达时集会已散。', p.at);
        else ret(s, p, home, host, '抵达时集会已散，折返。');
      }
      return;
    }
    if (!c || !x) {
      if (op === 'inv' && p && same) note(s, gid, N(s, host) + '的召集已取消，不必赴会。', '信使抵达时集会已散。', p.at);
      return;
    }
    if (!h || h.absent || h.at !== c.at) {
      if (op === 'inv' && p && same) note(s, gid, N(s, host) + '已离席，集会取消，不必赴会。', '信使抵达时主持人已不在。', p.at);
      return;
    }
    if (op === 'inv') {
      if (!same || x.state !== '待传') return;
      if(!p||p.at!==trip.to){x.state='未回音';return}
      for(const e of trip.route)if(!p.roads.some(r=>r.includes(e.a)&&r.includes(e.b)))p.roads.push([e.a,e.b])
      const r = why(s, c, p, h);
      if (r) { decline(s, c, x, p, r); return; }
      if (p.at === c.at) {
        x.state = '已到';
        note(s, host, N(s, gid) + '已在' + PL(s, c.at) + '，到会。', '赴会者就在当地。', c.at);
        return;
      }
      const tr = S(s, { from: p.at, to: c.at, by: gid, org: p.org || h.org || '', kind: kind(s, gid), person: gid, tag: TG('go', host, gid, x.home, gen) });
      if (tr) {
        x.state = '已出发';
        note(s, gid, '应' + N(s, host) + '之召，起程赴' + PL(s, c.at) + '。', '邀请信已送达。', p.at);
      } else decline(s, c, x, p, '行程未能启程');
      return;
    }
    if (op === 'rep') {
      if (!same || x.state !== '未回音') return;
      x.state = '不能赴会';
      note(s, host, N(s, gid) + '回信辞谢，不能赴会。', '拒绝回信已送达。', c.at);
    }
  }
  g.Council17 = { invite, open, close, tick, arrive };
})(globalThis);