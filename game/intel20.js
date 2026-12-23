// intel20.js
;(function (root) {
  'use strict';

  var VERSION = 20;
  var MAIL_MAX = 240;
  var LOG_MAX = 160;
  var SIDES = ['A', 'D'];
  var TASK_LABEL = {
    attack: '主攻',
    guard: '守备',
    raid: '劫掠',
    intercept: '截击',
    escort: '护送',
    support: '支援',
    search: '搜救'
  };
  var OP_LABEL = {
    assign: '派遣',
    recall: '归队',
    ration: '配粮',
    auto: '委任'
  };

  function isObj(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  function num(v, d) {
    var n = Number(v);
    return Number.isFinite(n) ? n : d;
  }

  function int(v, d) {
    var n = Number(v);
    return Number.isFinite(n) ? Math.trunc(n) : d;
  }

  function clone(v) {
    if (v === undefined) return undefined;
    return JSON.parse(JSON.stringify(v));
  }

  function toSeg(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) return null;
    n = Math.trunc(n);
    return n >= 1 && n <= 12 ? n : null;
  }

  function flagSeg(flag) {
    return flag ? toSeg(flag.seg) : null;
  }

  function hash32(text) {
    var h = 2166136261 >>> 0;
    var s = String(text == null ? '' : text);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    h ^= h >>> 16;
    h = Math.imul(h, 2246822507) >>> 0;
    h ^= h >>> 13;
    return h >>> 0;
  }

  function hash01(text) {
    return hash32(text) / 4294967296;
  }

  function campSeg(b, side) {
    var d = b && b.d20 && b.d20.camp ? b.d20.camp[side] : null;
    var s = Math.trunc(num(d, 0));
    return s >= 1 && s <= 12 ? s : 0;
  }

  function hourOf(b) {
    return Math.trunc(num(b && b.d20 ? b.d20.hour : 0, 0)) + 12 * Math.floor(tickOf(b)/4);
  }

  function tickOf(b) {
    return Math.trunc(num(b ? b.tick : 0, 0));
  }

  function unitById(b, id) {
    var arr = b && b.units;
    if (!Array.isArray(arr)) return null;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] && String(arr[i].id) === String(id)) return arr[i];
    }
    return null;
  }

  function unitOf(b, flag) {
    if (!flag || flag.unit == null) return null;
    return unitById(b, flag.unit);
  }

  function ensure(b) {
    if (!b || typeof b !== 'object') throw new TypeError('Intel20 需要战场对象');
    var I = b.intel20;
    if (I && I.version === VERSION) {
      if (!isObj(I.known)) I.known = { A: {}, D: {} };
      if (!isObj(I.known.A)) I.known.A = {};
      if (!isObj(I.known.D)) I.known.D = {};
      if (!isObj(I.flagKnown)) I.flagKnown = { A: {}, D: {} };
      if (!isObj(I.flagKnown.A)) I.flagKnown.A = {};
      if (!isObj(I.flagKnown.D)) I.flagKnown.D = {};
      if (!Array.isArray(I.messages)) I.messages = [];
      if (!isObj(I.couriers)) I.couriers = {};
      if (!isObj(I.mail)) I.mail = { A: [], D: [] };
      if (!Array.isArray(I.mail.A)) I.mail.A = [];
      if (!Array.isArray(I.mail.D)) I.mail.D = [];
      if (!isObj(I.logs)) I.logs = { A: [], D: [] };
      if (!Array.isArray(I.logs.A)) I.logs.A = [];
      if (!Array.isArray(I.logs.D)) I.logs.D = [];
      if (!isObj(I.scoutActive)) I.scoutActive = { A: null, D: null };
      if (I.nextMailId == null) I.nextMailId = 1;
      if (I.nextMsgId == null) I.nextMsgId = 1;
      if (I.lastFlagObserveKey === undefined) I.lastFlagObserveKey = null;
      return I;
    }

    I = {
      version: VERSION,
      messages: [],
      known: { A: {}, D: {} },
      flagKnown: { A: {}, D: {} },
      couriers: {},
      mail: { A: [], D: [] },
      logs: { A: [], D: [] },
      scoutActive: { A: null, D: null },
      nextMailId: 1,
      nextMsgId: 1,
      lastFlagObserveKey: null
    };
    b.intel20 = I;
    return I;
  }

  function countEnemyAt(b, observerSide, segment) {
    var seg = toSeg(segment);
    if (seg == null) return 0;
    var enemySide = observerSide === 'A' ? 'D' : 'A';
    var arr = Array.isArray(b && b.flags) ? b.flags : [];
    var count = 0;
    for (var i = 0; i < arr.length; i++) {
      var fl = arr[i];
      if (!fl || fl.present === false) continue;
      if (num(fl.men, 0) <= 0) continue;
      if (flagSeg(fl) !== seg) continue;
      var u = unitOf(b, fl);
      if (!u || u.present === false || u.side !== enemySide) continue;
      count++;
    }
    return count;
  }

  function observeRange(b, side, origin) {
    var out = [];
    var o = toSeg(origin);
    if (o == null) return out;
    var lo = Math.max(1, o - 2);
    var hi = Math.min(12, o + 2);
    for (var s = lo; s <= hi; s++) {
      out.push({ segment: s, count: countEnemyAt(b, side, s) });
    }
    return out;
  }

  function applyObservation(I, side, items, obsHour, replaceEqual) {
    var known = I.known[side] || (I.known[side] = {});
    var h = int(obsHour, 0);
    var arr = Array.isArray(items) ? items : [];
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i];
      if (!it) continue;
      var seg = toSeg(it.segment);
      if (seg == null) continue;
      var prev = known[seg];
      var newer = !prev || (replaceEqual
        ? h >= num(prev.observedHour, -Infinity)
        : h > num(prev.observedHour, -Infinity));
      if (newer) {
        known[seg] = {
          count: Math.max(0, Math.trunc(num(it.count, 0))),
          observedHour: h
        };
      }
    }
  }

  function directObserve(b, I, side) {
    var cs = campSeg(b, side);
    if (!cs) return;
    applyObservation(I, side, observeRange(b, side, cs), hourOf(b), true);
  }

  function courierOf(I, flagId) {
    var k = 'k_' + String(flagId == null ? '' : flagId);
    var c = I.couriers[k];
    if (!c) {
      c = { state: 'ready', msgId: null };
      I.couriers[k] = c;
    }
    return c;
  }

  function releaseCourier(I, flagId, msgId) {
    var c = I.couriers['k_' + String(flagId == null ? '' : flagId)];
    if (c && c.msgId === msgId && c.state === 'out') {
      c.state = 'ready';
      c.msgId = null;
    }
  }

  function snapshotFlag(f, b) {
    var tick = tickOf(b);
    var brokenUntil = Math.max(0, Math.trunc(num(f.brokenUntil, 0)));
    var cooldownUntil = Math.max(0, Math.trunc(num(f.cooldownUntil, 0)));
    return {
      men: Math.max(0, Math.trunc(num(f.men, 0))),
      morale: Math.max(0, Math.min(2, Math.trunc(num(f.morale, 2)))),
      ration: Math.max(0, Math.min(2, Math.trunc(num(f.ration, 2)))),
      broken: brokenUntil > tick,
      brokenUntil: brokenUntil,
      cooling: cooldownUntil > tick,
      cooldownUntil: cooldownUntil,
      task: f.task == null ? null : String(f.task),
      target: f.target == null ? null : String(f.target)
    };
  }

  function buildRoute(from, to) {
    var f = toSeg(from);
    var t = toSeg(to);
    if (f == null || t == null) return [];
    var route = [f];
    var cur = f;
    while (cur !== t) {
      cur += cur < t ? 1 : -1;
      route.push(cur);
    }
    return route;
  }

  function observationText(segment, count, obsHour) {
    var seg = toSeg(segment);
    var c = Math.max(0, Math.trunc(num(count, 0)));
    var h = int(obsHour, 0);
    return '第' + (seg == null ? '?' : seg) + '段' +
      (c > 0 ? '见敌旗' + c + '面' : '未见敌旗') +
      '（观察第' + h + '时）';
  }

  function pushLog(I, b, side, kind, text) {
    var arr = I.logs[side] || (I.logs[side] = []);
    arr.push({
      tick: tickOf(b),
      hour: hourOf(b),
      kind: String(kind == null ? '军报' : kind),
      text: String(text == null ? '' : text)
    });
    while (arr.length > LOG_MAX) arr.shift();
  }

  function addMail(I, side, data) {
    var arr = I.mail[side] || (I.mail[side] = []);
    var item = {
      id: 'm' + (I.nextMailId++),
      read: false,
      source: String(data && data.source != null ? data.source : ''),
      observedTick: int(data && data.observedTick, 0),
      arrivedTick: int(data && data.arrivedTick, 0),
      segment: int(data && data.segment, 0),
      text: String(data && data.text != null ? data.text : '')
    };
    arr.push(item);
    while (arr.length > MAIL_MAX) arr.shift();
    return item;
  }

  function pendingLabel(c) {
    var op = c && c.op != null ? String(c.op) : '';
    if (op === 'assign') return TASK_LABEL[c.task] || '派遣';
    if (op === 'recall') return '归队';
    if (op === 'ration') return '配粮' + (c.ration == null ? '' : String(c.ration) + '餐');
    if (op === 'auto') return c.manual ? '改为手动' : '委任';
    return OP_LABEL[op] || op || '命令';
  }

  function pendingForSide(b, side) {
    var list = [];
    var ids = {};
    var qs = [];
    if (Array.isArray(b.pending19)) qs = b.pending19;
    else if (Array.isArray(b.pending20)) qs = b.pending20;

    for (var i = 0; i < qs.length; i++) {
      var q = qs[i];
      if (!q || !isObj(q.cmd)) continue;
      var c = q.cmd;
      var uid = c.unit == null ? '' : String(c.unit);
      var u = unitById(b, uid);
      if (!u || u.side !== side) continue;
      var op = c.op == null ? '' : String(c.op);
      var flagIds = Array.isArray(c.ids) ? c.ids.map(function (x) { return String(x); }) : [];
      list.push({
        op: op,
        unit: uid,
        ids: flagIds.slice(),
        task: c.task == null ? null : String(c.task),
        target: c.target == null ? null : String(c.target),
        label: pendingLabel(c)
      });
      for (var j = 0; j < flagIds.length; j++) ids[flagIds[j]] = true;
    }
    return { list: list, ids: ids };
  }

  function createReportMessage(I, b, side, flag, camp, items, obsHour, obsTick) {
    var src = flagSeg(flag);
    if (src == null || !camp || src === camp) return null;
    var route = buildRoute(src, camp);
    if (route.length <= 1) return null;
    var msg = {
      id: 'p' + (I.nextMsgId++),
      kind: 'report',
      side: side,
      flagId: String(flag.id),
      origin: src,
      dest: camp,
      route: route,
      pos: 0,
      obsHour: int(obsHour, 0),
      obsTick: int(obsTick, 0),
      segments: clone(items || []),
      village22:flag.task==='raid' && (b.sites19||[]).some(x=>x.id===flag.target && x.segment===src)?flag.target:null,
      snapshot: snapshotFlag(flag, b),
      sentTick: int(obsTick, 0),
      status: 'active'
    };
    I.messages.push(msg);
    return msg;
  }

  function observe(b) {
    var I = ensure(b);
    var h = hourOf(b);
    var tk = tickOf(b);
    var s;
    for (s = 0; s < SIDES.length; s++) directObserve(b, I, SIDES[s]);

    var key = tk + ':' + h;
    if (I.lastFlagObserveKey === key) {
      return { ok: true, hour: h, dispatched: 0 };
    }
    I.lastFlagObserveKey = key;

    var dispatched = 0;
    var flags = Array.isArray(b.flags) ? b.flags : [];
    for (s = 0; s < SIDES.length; s++) {
      var side = SIDES[s];
      var camp = campSeg(b, side);
      if (!camp) continue;
      for (var i = 0; i < flags.length; i++) {
        var fl = flags[i];
        if (!fl || fl.id == null || fl.present === false) continue;
        if (num(fl.men, 0) <= 0) continue;
        if (fl.lost === true) continue;
        var u = unitOf(b, fl);
        if (!u || u.present === false || u.side !== side) continue;
        var src = flagSeg(fl);
        if (src == null || src === camp) continue;
        var c = courierOf(I, fl.id);
        if (c.state !== 'ready') continue;
        var items = observeRange(b, side, src);
        var msg = createReportMessage(I, b, side, fl, camp, items, h, tk);
        if (msg) {
          c.state = 'out';
          c.msgId = msg.id;
          dispatched++;
        }
      }
    }
    return { ok: true, hour: h, dispatched: dispatched };
  }

  function deliverReport(I, b, msg) {
    var side = msg.side;
    const site=(b.sites19||[]).find(x=>x.id===msg.village22);
    if(site&&!site.known.includes(side))site.known.push(side);
    var h = int(msg.obsHour, 0);
    var tk = int(msg.obsTick, 0);
    var nowTick = tickOf(b);
    var fk = I.flagKnown[side] || (I.flagKnown[side] = {});
    var prevFk = fk[msg.flagId];
    if (!prevFk || h > num(prevFk.observedHour, -Infinity)) {
      fk[msg.flagId] = {
        segment: toSeg(msg.origin),
        observedHour: h,
        observedTick: tk,
        snapshot: clone(msg.snapshot || {})
      };
    }

    var known = I.known[side] || (I.known[side] = {});
    var items = Array.isArray(msg.segments) ? msg.segments : [];
    var brief = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it) continue;
      var seg = toSeg(it.segment);
      if (seg == null) continue;
      var cnt = Math.max(0, Math.trunc(num(it.count, 0)));
      var prev = known[seg];
      if (!prev || h > num(prev.observedHour, -Infinity)) {
        known[seg] = { count: cnt, observedHour: h };
      }
      var text = observationText(seg, cnt, h);
      addMail(I, side, {
        source: '旗' + msg.flagId,
        observedTick: tk,
        arrivedTick: nowTick,
        segment: seg,
        text: text
      });
      brief.push(text);
    }

    pushLog(
      I, b, side, '军报',
      '收到旗' + msg.flagId + '自第' + msg.origin + '段军报：' + brief.join('；') + '。'
    );
    msg.status = 'delivered';
    releaseCourier(I, msg.flagId, msg.id);
  }

  function deliverScout(I, b, msg) {
    if (!msg.obs) {
      dropMessage(I, msg, 'noObservation');
      return;
    }
    var side = msg.side;
    var seg = toSeg(msg.obs.segment);
    var cnt = Math.max(0, Math.trunc(num(msg.obs.count, 0)));
    var h = int(msg.obs.observedHour, 0);
    var tk = int(msg.obs.observedTick, 0);
    var known = I.known[side] || (I.known[side] = {});
    if (seg != null) {
      var prev = known[seg];
      if (!prev || h > num(prev.observedHour, -Infinity)) {
        known[seg] = { count: cnt, observedHour: h };
      }
      var text = observationText(seg, cnt, h);
      addMail(I, side, {
        source: '探查',
        observedTick: tk,
        arrivedTick: tickOf(b),
        segment: seg,
        text: text
      });
      pushLog(I, b, side, '探查', '探查第' + seg + '段：' + text + '。');
    }
    msg.status = 'delivered';
    if (I.scoutActive[side] === msg.id) I.scoutActive[side] = null;
  }

  function dropMessage(I, msg, reason) {
    msg.status = 'missed';
    msg.reason = String(reason || '');
    if (msg.kind === 'scout' && I.scoutActive[msg.side] === msg.id) {
      I.scoutActive[msg.side] = null;
    }
    if (msg.kind === 'report') releaseCourier(I, msg.flagId, msg.id);
  }

  function advanceMessage(I, b, msg, api) {
    if (!msg || msg.status !== 'active') return;
    if (!Array.isArray(msg.route) || msg.route.length <= 1) {
      dropMessage(I, msg, 'emptyRoute');
      return;
    }

    if (msg.kind === 'report') {
      if (msg.pos < msg.route.length - 1) msg.pos++;
      if (msg.pos >= msg.route.length - 1) {
        if (campSeg(b, msg.side) === msg.dest) deliverReport(I, b, msg);
        else dropMessage(I, msg, 'missedCamp');
      }
      return;
    }

    if (msg.kind === 'scout') {
      if (msg.pos < msg.route.length - 1) msg.pos++;
      var cur = msg.route[msg.pos];
      if (!msg.observed && cur === msg.dest) {
        msg.obs = {
          segment: msg.dest,
          count: countEnemyAt(b, msg.side, msg.dest),
          observedHour: hourOf(b),
          observedTick: tickOf(b)
        };
        msg.observed = true;
      }
      if (msg.pos >= msg.route.length - 1) {
        if (msg.observed && campSeg(b, msg.side) === msg.origin) deliverScout(I, b, msg);
        else dropMessage(I, msg, 'missedCamp');
      }
    }
  }

  function tick(b, api) {
    var I = ensure(b);
    var s;
    for (s = 0; s < SIDES.length; s++) directObserve(b, I, SIDES[s]);

    var list = I.messages.slice();
    var remain = [];
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (!m || m.status !== 'active') continue;
      advanceMessage(I, b, m, api || {});
      if (m.status === 'active') remain.push(m);
    }
    I.messages = remain;
    return { ok: true, hour: hourOf(b), active: remain.length };
  }

  function loss(b, flag, beforeMen, lossCount, api) {
    var I = ensure(b);
    if (!flag || flag.id == null) return { ok: false, reason: '旗无效', messengerLost: false };
    var before = Math.max(0, Math.trunc(num(beforeMen, 0)));
    var lost = Math.max(0, Math.trunc(num(lossCount, 0)));
    if (before <= 0 || lost <= 0) return { ok: true, messengerLost: false };

    var c = courierOf(I, flag.id);
    if (c.state !== 'ready') return { ok: true, messengerLost: false };

    var chance = Math.min(1, lost / before);
    var r;
    if (api && typeof api.rnd === 'function') {
      r = Number(api.rnd(b));
      if (!Number.isFinite(r)) r = 0.5;
    } else {
      r = hash01(String(flag.id) + '|' + tickOf(b) + '|' + hourOf(b) + '|' + before + '|' + lost);
    }

    if (chance >= 1 || r < chance) {
      c.state = 'dead';
      c.msgId = null;
      return { ok: true, messengerLost: true };
    }
    return { ok: true, messengerLost: false };
  }

  function night(b) {
    var I = ensure(b);
    for (var i = 0; i < I.messages.length; i++) {
      var m = I.messages[i];
      if (!m || m.status !== 'active') continue;
      if (m.kind === 'report') releaseCourier(I, m.flagId, m.id);
      m.status = 'cancelled';
    }
    I.messages = [];
    I.scoutActive = { A: null, D: null };
    var keys = Object.keys(I.couriers || {});
    for (var k = 0; k < keys.length; k++) {
      var c = I.couriers[keys[k]];
      if (!c) continue;
      c.state = 'ready';
      c.msgId = null;
    }
    I.lastFlagObserveKey = null;
    return { ok: true };
  }

  function scout(b, side, to) {
    if (side !== 'A' && side !== 'D') return { ok: false, reason: 'side须为A或D' };
    var I = ensure(b);
    var target = toSeg(to);
    if (target == null) return { ok: false, reason: '探查段须为1—12' };
    var origin = campSeg(b, side);
    if (!origin) return { ok: false, reason: '本阵段未知，无法派探查' };

    var activeId = I.scoutActive[side];
    if (activeId) {
      var found = null;
      for (var i = 0; i < I.messages.length; i++) {
        if (I.messages[i] && I.messages[i].id === activeId) {
          found = I.messages[i];
          break;
        }
      }
      if (found && found.status === 'active') {
        return { ok: false, reason: '本阵信使未归，须待回报' };
      }
      I.scoutActive[side] = null;
    }

    var h = hourOf(b);
    var tk = tickOf(b);
    if (target === origin) {
      var cnt0 = countEnemyAt(b, side, target);
      applyObservation(I, side, [{ segment: target, count: cnt0 }], h, false);
      var text0 = observationText(target, cnt0, h);
      addMail(I, side, {
        source: '探查',
        observedTick: tk,
        arrivedTick: tk,
        segment: target,
        text: text0
      });
      pushLog(I, b, side, '探查', '探查第' + target + '段：' + text0 + '。');
      return { ok: true, reason: '' };
    }

    var out = buildRoute(origin, target);
    var back = buildRoute(target, origin);
    var route = out.concat(back.slice(1));
    var msg = {
      id: 'p' + (I.nextMsgId++),
      kind: 'scout',
      side: side,
      origin: origin,
      dest: target,
      route: route,
      pos: 0,
      observed: false,
      obs: null,
      sentTick: tk,
      status: 'active'
    };
    I.messages.push(msg);
    I.scoutActive[side] = msg.id;
    pushLog(I, b, side, '探查', '已派信使探查第' + target + '段。');
    return { ok: true, reason: '' };
  }

  function receive(b, side, id) {
    if (side !== 'A' && side !== 'D') return { ok: false, reason: 'side须为A或D' };
    var I = ensure(b);
    var arr = I.mail[side] || [];
    if (id == null || id === '') {
      for (var i = 0; i < arr.length; i++) {
        if (arr[i]) arr[i].read = true;
      }
      return { ok: true, reason: '' };
    }
    var key = String(id);
    for (var j = 0; j < arr.length; j++) {
      if (arr[j] && String(arr[j].id) === key) {
        arr[j].read = true;
        return { ok: true, reason: '' };
      }
    }
    return { ok: false, reason: '无此军报：' + key };
  }

  function wallStatusOf(wall) {
    var hp = num(wall && wall.hp, 0);
    var max = num(wall && wall.max, 0);
    if (hp <= 0) return 'broken';
    if (hp >= max) return 'intact';
    return 'damaged';
  }

  function optTrunc(v, lo, hi) {
    var n = Number(v);
    if (!Number.isFinite(n)) return null;
    n = Math.trunc(n);
    if (lo != null) n = Math.max(lo, n);
    if (hi != null) n = Math.min(hi, n);
    return n;
  }

  function flagView(b, I, side, f, u, pendingIds) {
    if (!f || f.present === false || !u || u.present === false) return null;
    var id = String(f.id);
    var camp = campSeg(b, side);
    var t = tickOf(b);
    var aSeg = flagSeg(f);
    var actualMen = Math.max(0, Math.trunc(num(f.men, 0)));
    var local = !!(f.lost !== true && aSeg != null && aSeg === camp && actualMen > 0);
    var kr = I.flagKnown[side] ? I.flagKnown[side][id] : null;

    if (actualMen <= 0 && !kr) {
      if (f.task == null && f.lost !== true) return null;
    }

    var positionKnown = false;
    var segment = null;
    var reportTick = null;
    var atCamp = false;
    var men = null;
    var morale = null;
    var ration = null;
    var broken = false;
    var brokenUntil = 0;
    var cooling = false;
    var cooldownUntil = 0;

    if (local) {
      positionKnown = true;
      segment = camp;
      atCamp = true;
      reportTick = null;
      men = actualMen;
      morale = Math.max(0, Math.min(2, Math.trunc(num(f.morale, 2))));
      ration = Math.max(0, Math.min(2, Math.trunc(num(f.ration, 2))));
      brokenUntil = Math.max(0, Math.trunc(num(f.brokenUntil, 0)));
      cooldownUntil = Math.max(0, Math.trunc(num(f.cooldownUntil, 0)));
      broken = brokenUntil > t;
      cooling = cooldownUntil > t;
    } else if (kr) {
      segment = toSeg(kr.segment);
      if (segment != null) {
        positionKnown = true;
        atCamp = segment === camp;
        reportTick = Math.max(0, Math.trunc(num(kr.observedTick, 0)));
      }
      var s = kr.snapshot || {};
      men = optTrunc(s.men, 0, null);
      morale = optTrunc(s.morale, 0, 2);
      ration = optTrunc(s.ration, 0, 2);
      broken = !!s.broken;
      brokenUntil = Math.max(0, Math.trunc(num(s.brokenUntil, 0)));
      cooling = !!s.cooling;
      cooldownUntil = Math.max(0, Math.trunc(num(s.cooldownUntil, 0)));
    }

    var task = f.search20?'search':f.task == null ? null : String(f.task);
    var target = task==='raid'||f.target == null ? null : String(f.target);
    var pending = !!(pendingIds && pendingIds[id]);
    var lostContact = f.lost === true;

    return {
      id: id,
      unit: String(f.unit),
      side: side,
      observed: false,
      men: men,
      morale: morale,
      ration: ration,
      positionKnown: positionKnown,
      atCamp: positionKnown ? atCamp : false,
      segment: positionKnown ? segment : null,
      reportTick: positionKnown ? reportTick : null,
      broken: broken,
      brokenUntil: brokenUntil,
      cooling: cooling,
      cooldownUntil: cooldownUntil,
      task: task,
      target: target,
      dispatched: !!(task || pending || lostContact),
      pending: pending,
      returning: false,
      lostContact: lostContact
    };
  }

  function view(b, side) {
    if (side !== 'A' && side !== 'D') throw new RangeError('Intel20.view: side须为A或D');
    var I = ensure(b);
    var camp = campSeg(b, side);
    var pendingInfo = pendingForSide(b, side);

    var flags = [];
    var srcFlags = Array.isArray(b.flags) ? b.flags : [];
    for (var i = 0; i < srcFlags.length; i++) {
      var f = srcFlags[i];
      if (!f || f.id == null) continue;
      var u = unitOf(b, f);
      if (!u || u.present === false || u.side !== side) continue;
      var fv = flagView(b, I, side, f, u, pendingInfo.ids);
      if (fv) flags.push(fv);
    }
    flags.sort(function (a, c) { return String(a.id).localeCompare(String(c.id)); });

    var units = [];
    var srcUnits = Array.isArray(b.units) ? b.units : [];
    for (var j = 0; j < srcUnits.length; j++) {
      var un = srcUnits[j];
      if (!un || un.side !== side || un.present === false) continue;
      units.push({
        id: String(un.id),
        leader: un.leader == null ? '' : String(un.leader),
        men: Math.max(0, Math.trunc(num(un.men, 0))),
        food: Math.max(0, Math.trunc(num(un.food, 0))),
        manual: un.manual === true
      });
    }

    var walls = [];
    var srcWalls = Array.isArray(b.walls) ? b.walls : [];
    for (var w = 0; w < srcWalls.length; w++) {
      var wall = srcWalls[w] || {};
      walls.push({
        name: wall.name == null ? '' : String(wall.name),
        hp: num(wall.hp, 0),
        max: num(wall.max, 0),
        status: wallStatusOf(wall)
      });
    }

    var sites = [];
    var srcSites = Array.isArray(b.sites19) ? b.sites19 : [];
    for (var si = 0; si < srcSites.length; si++) {
      var site = srcSites[si];
      if (!site || !Array.isArray(site.known) || site.known.indexOf(side) < 0) continue;
      var so = {
        id: String(site.id),
        kind: site.kind == null ? 'field' : String(site.kind),
        label: site.label == null ? '' : String(site.label),
        segment: toSeg(site.segment),
        clash: !!site.clash
      };
      if (site.v != null) so.v = site.v;
      sites.push(so);
    }
    sites.sort(function (a, c) { return String(a.id).localeCompare(String(c.id)); });

    var enemies = [];
    var known = I.known[side] || {};
    var keys = Object.keys(known).map(function (x) { return Number(x); })
      .filter(function (n) { return n >= 1 && n <= 12; })
      .sort(function (a, c) { return a - c; });
    for (var k = 0; k < keys.length; k++) {
      var seg = keys[k];
      var rec = known[seg] || {};
      enemies.push({
        segment: seg,
        count: Math.max(0, Math.trunc(num(rec.count, 0))),
        observedHour: int(rec.observedHour, 0)
      });
    }

    return {
      side: side,
      place: b.place == null ? '' : String(b.place),
      tick: tickOf(b),
      hour: b.d20?.hour || 0, observationClock: hourOf(b),
      camp: { segment: camp, moving:b.d20?.move?.[side]?{dir:b.d20.move[side]>0?'advance':'retreat',remaining:Math.abs(b.d20.move[side])}:null,
        stop:b.d20?.stop22?.[side]||'', returned:b.d20?.return22?.[side] },
      flags: flags,
      units: units,
      walls: walls,
      sites: sites,
      mail: clone(I.mail[side] || []),
      pending: clone(pendingInfo.list),
      log: clone(I.logs[side] || []),
      enemies: enemies
    };
  }

  root.Intel20 = {
    VERSION: VERSION,
    observe: observe,
    tick: tick,
    loss: loss,
    night: night,
    view: view,
    scout: scout,
    receive: receive
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

