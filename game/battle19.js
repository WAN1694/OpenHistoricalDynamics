;(function (root) {
  'use strict';

  var PHASES = ['晨', '午', '晚', '夜'];
  var TASKS = ['attack', 'guard', 'raid', 'intercept', 'escort', 'support'];
  var TASK_LABEL = {
    attack: '主攻',
    guard: '守备',
    raid: '掠夺',
    intercept: '截击',
    escort: '护送',
    support: '支援'
  };
  var OPS = ['assign', 'recall', 'ration', 'auto'];
  var OP_LABEL = {
    assign: '派遣',
    recall: '撤回',
    ration: '配粮',
    auto: '委任'
  };
  var LAYERS = ['栅', '内城', '天守'];
  var WALL_STATUS = {
    intact: '完好',
    damaged: '受损',
    broken: '已破'
  };
  var SIDE_NAME = { A: '攻方', D: '守方' };
  var DEFAULT_WALL_MAX = 100;
  
  var BRAIN_LOCK = new WeakSet();

  function isObj(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  function clone(v) {
    if (v === undefined) return undefined;
    return JSON.parse(JSON.stringify(v));
  }

  function num(v, d) {
    var n = Number(v);
    return Number.isFinite(n) ? n : d;
  }

  function round2(v) {
    return Math.round(num(v, 0) * 100) / 100;
  }

  function phaseOf(tick) {
    return ((Math.floor(num(tick, 0)) % 4) + 4) % 4;
  }

  function dayOf(tick) {
    return Math.floor(num(tick, 0) / 4);
  }

  function normPlace(v) {
    if (v == null) return '';
    if (isObj(v)) {
      if (v.id != null) return String(v.id);
      if (v.name != null) return String(v.name);
      return '';
    }
    return String(v);
  }

  function logEvent(b, kind, text, extra) {
    var tick = b.tick;
    var e = {
      tick: tick,
      day: dayOf(tick),
      phase: PHASES[phaseOf(tick)],
      kind: kind,
      text: String(text)
    };
    if (extra) {
      for (var k in extra) {
        if (!Object.prototype.hasOwnProperty.call(extra, k)) continue;
        if (k === 'tick' || k === 'day' || k === 'phase' || k === 'kind' || k === 'text') continue;
        e[k] = extra[k];
      }
    }
    b.log.push(e);
    return e;
  }

  function externalText(x) {
    if (typeof x === 'string') return x;
    if (isObj(x)) {
      if (x.text != null) return String(x.text);
      if (x.msg != null) return String(x.msg);
      try {
        return JSON.stringify(x);
      } catch (_) {
        return String(x);
      }
    }
    return String(x);
  }

  function rnd(b) {
    var x = (b._rng >>> 0) || 1;
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    if (!x) x = 1;
    b._rng = x;
    return x / 4294967296;
  }

  function pendingOf(b) {
    var a = b.pending19;
    if (!a) {
      a = [];
      b.pending19 = a;
    }
    return a;
  }

  function takePending(b) {
    var a = b.pending19 || [];
    b.pending19 = [];
    return a.slice();
  }

  function unitById(b, id) {
    for (var i = 0; i < b.units.length; i++) {
      if (b.units[i].id === id) return b.units[i];
    }
    return null;
  }

  function flagById(b, id) {
    for (var i = 0; i < b.flags.length; i++) {
      if (b.flags[i].id === id) return b.flags[i];
    }
    return null;
  }

  function flagsOfUnit(b, uid) {
    var out = [];
    for (var i = 0; i < b.flags.length; i++) {
      if (b.flags[i].unit === uid) out.push(b.flags[i]);
    }
    return out;
  }

  function syncUnitMen(b, uid) {
    var u = unitById(b, uid);
    if (!u) return;
    var total = 0;
    for (var i = 0; i < b.flags.length; i++) {
      if (b.flags[i].unit === uid) total += Math.max(0, Math.floor(num(b.flags[i].men, 0)));
    }
    u.men = total;
  }

  function canonLayer(name) {
    var s = String(name == null ? '' : name).trim();
    if (!s) return '';
    var low = s.toLowerCase();
    if (s === '栅' || s === '栅栏' || low === 'fence') return '栅';
    if (s === '内城' || low === 'inner' || low === 'innerwall') return '内城';
    if (s === '天守' || low === 'keep') return '天守';
    return '';
  }

  function normWallEntry(raw, fallbackName) {
    var trial = false;
    var why = [];
    var hp;
    var max;

    if (typeof raw === 'number') {
      max = DEFAULT_WALL_MAX;
      hp = raw;
      trial = true;
      why.push('缺max');
    } else if (isObj(raw)) {
      var mx = raw.max;
      if (mx == null) mx = raw.hpMax;
      if (mx == null) mx = raw.maxHp;
      if (mx == null) {
        max = DEFAULT_WALL_MAX;
        trial = true;
        why.push('缺max');
      } else {
        max = Number(mx);
        if (!Number.isFinite(max) || max <= 0) {
          max = DEFAULT_WALL_MAX;
          trial = true;
          why.push('max非法');
        }
      }

      var h = raw.hp;
      if (h == null) h = raw.hpNow;
      if (h == null) h = raw.now;
      if (h == null) {
        hp = max;
        trial = true;
        why.push('缺hp');
      } else {
        hp = Number(h);
        if (!Number.isFinite(hp)) {
          hp = max;
          trial = true;
          why.push('hp非法');
        }
      }

      if (raw.trial || raw.deprecated) {
        trial = true;
        why.push('标记试设或废弃');
      }
    } else {
      max = DEFAULT_WALL_MAX;
      hp = max;
      trial = true;
      why.push('条目不可识别');
    }

    hp = Math.max(0, Math.min(max, hp));
    return {
      wall: {
        name: fallbackName || '',
        hp: hp,
        max: max
      },
      trial: trial,
      why: why.join('，')
    };
  }

  function pickKeyed(obj) {
    var out = [];
    var keys = Object.keys(obj || {});
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var cn = canonLayer(k);
      if (!cn) continue;
      var v = obj[k];
      if (v == null) continue;
      if (isObj(v)) {
        var cp = Object.assign({}, v);
        cp.name = cn;
        out.push(cp);
      } else {
        out.push({ name: cn, hp: v });
      }
    }
    return out;
  }

  function normalizeCastle(input, place) {
    if (!input) {
      return {
        walls: [],
        meta: {
          has: false,
          name: place || '',
          trial: false,
          why: '',
          targets: []
        }
      };
    }

    var src = null;
    var name = place || '';
    var trial = false;
    var why = [];
    var targets = [];

    if (input === true) {
      trial = true;
      why.push('未提供城防初始值，按试设三层各100');
      src = null;
    } else if (Array.isArray(input)) {
      src = input;
    } else if (isObj(input)) {
      if (input.name != null) name = String(input.name);
      if (input.label != null && input.name == null) name = String(input.label);
      if (input.trial || input.deprecated) {
        trial = true;
        why.push('入口标记试设或废弃');
      }
      if (Array.isArray(input.targets)) {
        targets = input.targets.map(function (x) { return String(x); });
      }
      if (Array.isArray(input.walls)) {
        src = input.walls;
      } else if (Array.isArray(input.layers)) {
        src = input.layers;
      } else if (isObj(input.walls)) {
        src = pickKeyed(input.walls);
      } else if (isObj(input.layers)) {
        src = pickKeyed(input.layers);
      } else {
        var keyed = pickKeyed(input);
        if (keyed.length) src = keyed;
      }
    } else {
      trial = true;
      why.push('城防配置不可识别');
      src = null;
    }

    if (!src || !src.length) {
      if (input !== true && !(input && input.trial)) return {walls:[],meta:{has:false,name:name,targets:[]}};
      src = [
        { name: '栅' },
        { name: '内城' },
        { name: '天守' }
      ];
    }

    var found = {};
    for (var i = 0; i < src.length; i++) {
      var raw = src[i];
      var rawName = isObj(raw) ? (raw.name != null ? raw.name : (raw.label != null ? raw.label : raw.id)) : '';
      var cn = canonLayer(rawName);
      if (!cn) {
        trial = true;
        why.push('未知或无名城防层' + (rawName == null ? '' : '：' + rawName));
        continue;
      }
      if (found[cn]) {
        trial = true;
        why.push('重复城防层：' + cn);
        continue;
      }
      var r = normWallEntry(raw, cn);
      r.wall.name = cn;
      found[cn] = r;
      if (r.trial) {
        trial = true;
        why.push(cn + '：' + r.why);
      }
    }

    var walls = [];
    for (var j = 0; j < LAYERS.length; j++) {
      var layer = LAYERS[j];
      if (found[layer]) {
        walls.push(found[layer].wall);
      } else {
        trial = true;
        why.push('缺少' + layer);
        var rr = normWallEntry({ name: layer, hp: DEFAULT_WALL_MAX, max: DEFAULT_WALL_MAX }, layer);
        walls.push(rr.wall);
      }
    }

    return {
      walls: walls,
      meta: {
        has: true,
        name: name,
        trial: trial,
        why: why.filter(Boolean).join('；'),
        targets: targets
      }
    };
  }

  function wallStatus(w) {
    if (!w || num(w.hp, 0) <= 0) return 'broken';
    if (num(w.hp, 0) >= num(w.max, 0)) return 'intact';
    return 'damaged';
  }





  function dailyOf(b) {
    var day = dayOf(b.tick);
    var d = b._daily;
    if (!d || d.day !== day) {
      d = {
        day: day,
        casualties: { A: 0, D: 0 },
        casualtiesByFlag: {},
        orders: [],
        majority: [],
        raids: [],
        wallsTouched: []
      };
      b._daily = d;
    }
    return d;
  }

  function hasPendingFlag(pending, flagIds, types, unitId, op) {
    if (!pending) return false;
    for (var i = 0; i < pending.length; i++) {
      var entry = pending[i];
      var c = entry && entry.cmd ? entry.cmd : null;
      if (!c) continue;
      if (types.indexOf(c.op) < 0) continue;
      if (op === 'auto') {
        if (c.unit === unitId) return true;
        continue;
      }
      if (!Array.isArray(c.ids)) continue;
      for (var j = 0; j < c.ids.length; j++) {
        if (flagIds.indexOf(c.ids[j]) >= 0) return true;
      }
    }
    return false;
  }

  function siteById(b,id){return (b.sites19||[]).find(x=>x.id===id)}
  function reveal19(b,id,side,v){
    b.sites19 ||= []
    let site=siteById(b,id)
    if(!site){
      site={id,kind:v==null?'field':'village',known:[],clash:false,v:v??null,label:v==null?'阵前':['甲村','乙村','丙村','丁村'][v]}
      b.sites19.push(site)
    }
    if(!site.known.includes(side))site.known.push(side)
    return site
  }
  function normalizeTarget(b,task,raw,side){
    if(task==='raid')return {ok:true,target:b.place}
    const seg = strictSeg20(raw)
    if(task==='attack'||task==='guard')return {ok:true,target:seg||b.place}
    if(seg){
      const found=(b.sites19||[]).find(s=>s.segment===seg && s.known.includes(side) && (task==='support'?s.clash:s.kind==='village'))
      if(!found)return {ok:false,reason:task==='support'?'此段没有已报交锋':'此段没有已知村庄'}
      return {ok:true,target:found.id}
    }
    const site=siteById(b,raw)
    if(!site?.known.includes(side))return {ok:false,reason:'尚无该处确报'}
    if(task==='support'?!site.clash:site.kind!=='village')return {ok:false,reason:'须指定仍在交战的地点，或截护已知村庄'}
    return {ok:true,target:site.id}
  }


  function normFlagIds(b, unit, rawIds, allIfEmpty, requireMen) {
    var list = rawIds == null ? [] : rawIds;
    if (!Array.isArray(list)) return { ok: false, reason: 'ids须为数组' };

    var flags = [];
    var ids = [];
    var seen = {};

    if (!list.length) {
      if (!allIfEmpty) return { ok: false, reason: '缺少旗号' };
      for (var i = 0; i < b.flags.length; i++) {
        var ff = b.flags[i];
        if (ff.unit !== unit.id) continue;
        if (ff.present === false) continue;
        if (requireMen && num(ff.men, 0) <= 0) continue;
        if (seen[ff.id]) continue;
        seen[ff.id] = true;
        flags.push(ff);
        ids.push(ff.id);
      }
      if (!flags.length) return { ok: false, reason: '部曲无可用旗' };
      return { ok: true, flags: flags, ids: ids };
    }

    for (var j = 0; j < list.length; j++) {
      var fid = String(list[j]);
      var fl = flagById(b, fid);
      if (!fl) return { ok: false, reason: '旗不存在：' + fid };
      if (fl.unit !== unit.id) return { ok: false, reason: '旗' + fid + '不属于部曲' + unit.id };
      if (fl.present === false) return { ok: false, reason: '旗' + fid + '已不在场' };
      if (requireMen && num(fl.men, 0) <= 0) return { ok: false, reason: '旗' + fid + '无实员' };
      if (seen[fid]) continue;
      seen[fid] = true;
      flags.push(fl);
      ids.push(fid);
    }

    if (!flags.length) return { ok: false, reason: '缺少可用旗号' };
    return { ok: true, flags: flags, ids: ids };
  }





  function orderRecord(b, raw, ok, reason, source) {
    var c = isObj(raw) ? raw : {};
    var ids = Array.isArray(c.ids) ? c.ids.map(function (x) { return String(x); }) : [];
    var actor = c.actor != null ? String(c.actor) : (source === 'brain' ? '电脑' : '玩家');
    return {
      tick: b.tick,
      day: dayOf(b.tick),
      phase: PHASES[phaseOf(b.tick)],
      source: source,
      actor: actor,
      op: c.op == null ? '' : String(c.op),
      unit: c.unit == null ? '' : String(c.unit),
      ids: ids,
      task: c.task == null ? '' : String(c.task),
      target: c.target == null ? '' : String(c.target),
      ration: c.ration === undefined ? null : c.ration,
      manual: c.manual === true,
      ok: !!ok,
      reason: reason || ''
    };
  }

  function recordRejected(b, raw, reason, source) {
    var rec = orderRecord(b, raw, false, reason, source || 'player');
    dailyOf(b).orders.push(rec);
    logEvent(
      b,
      '拒令',
      rec.actor + '对部曲' + (rec.unit || '?') + '的' + (OP_LABEL[rec.op] || rec.op || '命令') +
        '被拒：' + reason,
      {
        actor: rec.actor,
        op: rec.op,
        unit: rec.unit,
        ids: rec.ids,
        task: rec.task,
        target: rec.target,
        ration: rec.ration,
        manual: rec.manual,
        reason: reason,
        source: rec.source
      }
    );
    return rec;
  }



  function settleOrder(b, raw, source, opts) {
    opts = opts || {};
    var v = validateCommand(b, raw, {
      source: source,
      pending: null,
      manualStart: opts.manualStart || null
    });

    if (!v.ok) {
      return { ok: false, reason: recordRejected(b, raw, v.reason, source).reason };
    }

    applyValidated(b, v.cmd);
    dailyOf(b).orders.push(orderRecord(b, v.cmd, true, '', source));
    logEvent(
      b,
      '令行',
      v.cmd.actor + '：' + describeCmd(v.cmd),
      {
        actor: v.cmd.actor,
        op: v.cmd.op,
        unit: v.cmd.unit,
        ids: v.cmd.ids,
        task: v.cmd.task,
        target: v.cmd.target,
        ration: v.cmd.ration,
        manual: v.cmd.manual,
        source: source
      }
    );
    return { ok: true, reason: '' };
  }

  // 只校验入队，不写 b.log、不改 b；防止玩家当段意图被 Brain19.plan 看到。


  function recoverBroken(b, tick) {
    for (var i = 0; i < b.flags.length; i++) {
      var fl = b.flags[i];
      if (!fl.brokenUntil || fl.brokenUntil > tick) continue;
      fl.brokenUntil = 0;
      var u = unitById(b, fl.unit);
      if (fl.present !== false && u && u.present && num(fl.men, 0) > 0) {
        logEvent(
          b,
          '恢复',
          '旗' + fl.id + '破损四段到期，恢复可用（不补人，余' + fl.men + '人）。',
          { unit: fl.unit, ids: [fl.id], side: u.side }
        );
      }
    }
  }

  function moraleCounts(flags) {
    var c = [0, 0, 0];
    for (var i = 0; i < flags.length; i++) {
      var fl = flags[i];
      if (fl.present === false || num(fl.men, 0) <= 0) continue;
      var m = Math.max(0, Math.min(2, Math.floor(num(fl.morale, 0))));
      c[m]++;
    }
    return c;
  }



  function applyMajority(b, tick, reason) {
    var sides = ['A', 'D'];
    var data = {};
    var changed = false;
    var checks = {
      tick: tick,
      day: dayOf(tick),
      phase: PHASES[phaseOf(tick)],
      reason: reason || '',
      before: {},
      after: {},
      threshold: { A: -1, D: -1 },
      changed: false
    };

    var s;
    for (s = 0; s < sides.length; s++) {
      var side = sides[s];
      var flags = activeFlags(b, side);
      var before = moraleCounts(flags);
      var total = flags.length;
      var threshold = -1;
      if (total > 0) {
        var le0 = before[0];
        var le1 = before[1];
        if (le0 * 2 > total) threshold = 0;
        else if (le1 * 2 > total) threshold = 1;
      }
      data[side] = { flags: flags, threshold: threshold };
      checks.before[side] = before.slice();
      checks.threshold[side] = threshold;
      if(threshold>=0){
        const d=dailyOf(b);
        if(!d.rout)d.rout={A:false,D:false};
        d.rout[side]=true;
      }
    }

    // 两侧阈值均已按同点快照取样，再分别压低。
    for (s = 0; s < sides.length; s++) {
      var sdSide = sides[s];
      var sd = data[sdSide];
      if (sd.threshold >= 0) {
        for (var i = 0; i < sd.flags.length; i++) {
          if (sd.flags[i].morale > sd.threshold) {
            sd.flags[i].morale = sd.threshold;
            changed = true;
          }
        }
      }
      checks.after[sdSide] = moraleCounts(sd.flags);
    }

    checks.changed = changed;
    if (changed) {
      dailyOf(b).majority.push(clone(checks));
      logEvent(
        b,
        '士气',
        '士气过半检查（' + (reason || '') + '）：攻方[' + checks.before.A.join(',') + ']→[' +
          checks.after.A.join(',') + ']，守方[' + checks.before.D.join(',') + ']→[' +
          checks.after.D.join(',') + ']。',
        { reason: reason || '', before: checks.before, after: checks.after }
      );
    }

    return checks;
  }



  function taskQuality(fl) {
    if (fl.task === 'attack') return 1.05;
    if (fl.task === 'support') return 0.9;
    if (fl.task === 'raid') return 0.9;
    if (fl.task === 'escort') return 0.95;
    return 1;
  }

  function exposure(fl) {
    if (fl.task === 'attack') return 1.05;
    if (fl.task === 'support') return 0.8;
    if (fl.task === 'escort') return 0.9;
    if (fl.task === 'raid') return 0.9;
    return 1;
  }

  function groupStats(flags) {
    var men = 0;
    var power = 0;
    var details = [];
    for (var i = 0; i < flags.length; i++) {
      var fl = flags[i];
      var mf = [0.45, 0.75, 1.0][Math.max(0, Math.min(2, Math.floor(num(fl.morale, 0))))];
      var q = mf * taskQuality(fl) * (1 + 0.002 * num(fl.drill21,0));
      var p = num(fl.men, 0) * q;
      men += num(fl.men, 0);
      power += p;
      details.push({ flag: fl.id, men: fl.men, power: round2(p) });
    }
    return { flags: flags, men: men, power: power, details: details };
  }

























  function sideIncap(b, side, tick) {
    var units = [];
    var i;
    for (i = 0; i < b.units.length; i++) {
      if (b.units[i].side === side && b.units[i].present) units.push(b.units[i]);
    }
    if (!units.length) {
      return { eval: false, incap: false, capable: 0, flags: [] };
    }

    var flags = activeFlags(b, side);
    if (!flags.length) {
      return { eval: true, incap: true, capable: 0, flags: [] };
    }

    var capable = 0;
    for (i = 0; i < flags.length; i++) {
      var fl = flags[i];
      if (num(fl.brokenUntil, 0) <= tick && num(fl.morale, 0) > 0) capable++;
    }
    return {
      eval: true,
      incap: capable === 0,
      capable: capable,
      flags: flags
    };
  }

  function finishBattle(b, winner, reason) {
    if (b.result) return b.result;
    b.result = {
      winner: winner == null ? null : winner,
      reason: String(reason || '')
    };
    logEvent(
      b,
      '结局',
      (b.result.winner ? SIDE_NAME[b.result.winner] + '胜' : '无胜方') + '：' + b.result.reason + '。',
      { winner: b.result.winner, reason: b.result.reason }
    );
    return b.result;
  }

  function checkOutcome(b, tick) {
    if (b.result) return b.result;

    var a = sideIncap(b, 'A', tick);
    var d = sideIncap(b, 'D', tick);

    if (a.eval && d.eval && a.incap && d.incap) {
      return finishBattle(b, null, '双方失去作战能力');
    }

    if (a.eval && a.incap && !d.eval) return finishBattle(b, 'D', '攻方失能，围困解除');
    var keep = b.walls && b.walls.length >= 3 ? b.walls[2] : null;
    if (keep && num(keep.hp, 0) <= 0 && a.eval && a.capable > 0 && !d.capable &&
        activeFlags(b,'A').some(f=>canFight(f,tick)&&!f.engaged20&&!f.search20&&f.task==='attack'&&f.seg===SEG_MAX20)) {
      return finishBattle(b, 'A', '攻陷城池');
    }

    if (a.eval && d.eval) {
      if (a.incap) return finishBattle(b, 'D', '全面溃败');
      if (d.incap) {
        if (!keep) return finishBattle(b, 'A', '全面溃败');
        // 守军战败，攻方继续面对尚未攻破的城防。保留原有旗、伤势和命令。
        for (const u of b.units.filter(u=>u.side==='D'&&u.present)) {
          u.present=false;
          for(const f of flagsOfUnit(b,u.id)){ f.present=false; f.task=null; f.target=null }
          logEvent(b,'败退',u.id+' 失去作战能力，守军撤离，城防仍在。',{side:'D',unit:u.id});
        }
      }
    }

    return null;
  }

  function commandPresence(b,tick,s) {
    const roster=s?.bridge19meta?.[b.place]?.units
    if(!roster)return
    const involved=new Set()
    for(const c of b.contacts){
      if(c.tick!==tick)continue
      for(const side of ['A','D']) for(const id of c[side]?.flags||[])involved.add(id)
    }
    const tested=new Set()
    for(const u of b.units){
      const rec=roster[u.id]
      if(!rec||!u.present)continue
      const flags=flagsOfUnit(b,u.id).filter(f=>involved.has(f.id))
      if(!flags.length)continue
      const here=p=>p.at===b.place&&p.org===rec.org&&!p.dead19&&!p.absent&&!(p.woundedUntil19>tick)&&(!p.army||p.army===u.id)
      const local=s.people.filter(here)
      const leader=local.find(p=>p.id===rec.leaderId)
      const lord=local.find(p=>p.rank15==='大名')
      for(const p of new Set([leader,lord])){
        if(!p||tested.has(p.id))continue
        tested.add(p.id)
        const extra={side:u.side,unit:u.id,person:p.id}
        const rallied=flags.filter(f=>f.men&&f.morale===1&&!(f.brokenUntil>tick)&&!f.missed19)
        if(rallied.length&&p.rallyDay19!==dayOf(tick)){
          p.rallyDay19=dayOf(tick)
          rallied.forEach(f=>f.morale=2)
          logEvent(b,'提振',p.name+'亲临，提振'+rallied.length+'旗。',extra)
        }
        // 试设伤亡抽签，独立于战斗随机序列。
        let h=b.seed^Math.imul(tick+1,2654435761)
        for(const ch of String(p.id))h=Math.imul(h^ch.charCodeAt(0),16777619)
        const draw=((h^(h>>>16))>>>0)%200
        if(draw>=15)continue
        if(draw<3){p.dead19={tick,place:b.place};p.army=null}
        else p.woundedUntil19=tick+8
        logEvent(b,'将领',p.name+'亲临交战，'+(p.dead19?'阵亡':'负伤，离阵八段'),extra)
        if(p===leader){
          const deputy=local.find(q=>here(q)&&(q.rank15||q.post==='属官')&&!Object.values(roster).some(x=>x.leaderId===q.id))
          rec.leaderId=deputy?.id||''
          u.leader=deputy?.name||'暂无主将'
          logEvent(b,'指挥交接',u.id+' · '+(deputy?u.leader+'接掌':'暂缺，部曲依令行动'),extra)
        }
      }
    }
  }



  function feedPhase(b, ctx, phaseIndex) {
    var S = root.Supply19;
    var u;
    var i;

    if (!S || typeof S.feed !== 'function') {
      for (u = 0; u < b.units.length; u++) {
        var unit0 = b.units[u];
        if (!unit0.present) continue;
        if (!flagsOfUnit(b, unit0.id).some(function (fl) {
          return fl.present !== false && num(fl.men, 0) > 0;
        })) continue;
        logEvent(b, '补给缺口', '未接入 Supply19.feed，未扣除人餐。', {
          unit: unit0.id,
          meal: PHASES[phaseIndex]
        });
      }
      return;
    }

    for (u = 0; u < b.units.length; u++) {
      var unit = b.units[u];
      if (!unit.present) continue;
      var hasFlag = false;
      for (i = 0; i < b.flags.length; i++) {
        if (b.flags[i].unit === unit.id && b.flags[i].present !== false && num(b.flags[i].men, 0) > 0) {
          hasFlag = true;
          break;
        }
      }
      if (!hasFlag) continue;

      try {
        var logs = S.feed(b, unit, phaseIndex);
        if (Array.isArray(logs)) {
          for (i = 0; i < logs.length; i++) {
            var x = logs[i];
            var extra = { unit: unit.id, meal: PHASES[phaseIndex], source: 'Supply19' };
            if (isObj(x)) extra = Object.assign(extra, x);
            logEvent(b, '补给', externalText(x), extra);
          }
        }
      } catch (e) {
        logEvent(b, '补给异常', 'Supply19.feed异常：' + (e && e.message ? e.message : e), {
          unit: unit.id,
          meal: PHASES[phaseIndex]
        });
      }
    }
  }



  function ensureMorningSnapshot(b) {
    var day = dayOf(b.tick);
    if (b._snapshotDay === day) return null;
    for (var i = 0; i < b.snapshots.length; i++) {
      if (b.snapshots[i].day === day) {
        b._snapshotDay = day;
        return null;
      }
    }

    var snap = {
      sites19:clone(b.sites19||[]),
      day: day,
      tick: b.tick,
      phase: '晨',
      place: b.place,
      seed: b.seed,
      castle: clone(b.castle),
      units: clone(b.units),
      flags: clone(b.flags),
      walls: clone(b.walls),
      // 完整接触记录留在战场档案，晨间快照只附昨日至当晨的记录。
      contacts: clone(b.contacts.filter(contact => contact.day >= day - 1)),
      morale: {
        A: moraleCounts(activeFlags(b, 'A')),
        D: moraleCounts(activeFlags(b, 'D'))
      }
    };

    b.snapshots.push(snap);
    b._snapshotDay = day;

    logEvent(
      b,
      '晨间快照',
      '保存第' + day + '日开令前快照：部曲' + b.units.length + '，旗' + b.flags.length +
        '，城防' + b.walls.length + '层。',
      { day: day }
    );

    return snap;
  }

  function foodSummary(b, snap, d) {
    var snapUnit = {};
    var start = 0;
    var i;

    if (snap && Array.isArray(snap.units)) {
      for (i = 0; i < snap.units.length; i++) {
        var su = snap.units[i];
        snapUnit[su.id] = num(su.food, 0);
        start += num(su.food, 0);
      }
    }

    var arrivals = 0;
    var end = 0;
    for (i = 0; i < b.units.length; i++) {
      var u = b.units[i];
      end += num(u.food, 0);
      if (!Object.prototype.hasOwnProperty.call(snapUnit, u.id)) {
        arrivals += num(u.foodAtJoin != null ? u.foodAtJoin : u.food, 0);
      }
    }

    var raidReported = 0;
    if (d && Array.isArray(d.raids)) {
      for (i = 0; i < d.raids.length; i++) raidReported += num(d.raids[i].food, 0);
    }

    return {
      start: start,
      arrivals: arrivals,
      end: end,
      consumed: start + arrivals - end,
      net: end - start,
      raidReported: raidReported,
      note: 'consumed=start+arrivalFood-end；正数为净消耗，负数为净流入。'
    };
  }

  function writeReport(b, tick) {
    var day = dayOf(tick);
    var i;

    for (i = 0; i < b.reports.length; i++) {
      if (b.reports[i].day === day) return b.reports[i];
    }

    var snap = null;
    for (i = 0; i < b.snapshots.length; i++) {
      if (b.snapshots[i].day === day) {
        snap = b.snapshots[i];
        break;
      }
    }

    var d = b._daily && b._daily.day === day ? b._daily : {
      casualties: { A: 0, D: 0 },
      casualtiesByFlag: {},
      orders: [],
      majority: [],
      raids: [],
      wallsTouched: []
    };

    var walls = [];
    for (i = 0; i < b.walls.length; i++) {
      var w = b.walls[i];
      var sw = null;
      if (snap && Array.isArray(snap.walls)) {
        for (var j = 0; j < snap.walls.length; j++) {
          if (snap.walls[j].name === w.name) {
            sw = snap.walls[j];
            break;
          }
        }
      }
      walls.push({
        name: w.name,
        before: sw ? num(sw.hp, 0) : null,
        after: num(w.hp, 0),
        max: num(w.max, 0),
        status: wallStatus(w),
        statusLabel: WALL_STATUS[wallStatus(w)],
        changed: sw ? num(sw.hp, 0) !== num(w.hp, 0) : null,
        touched: d.wallsTouched.indexOf(w.name) >= 0
      });
    }

    var arrivals = [];
    for (i = 0; i < b.units.length; i++) {
      var u = b.units[i];
      if (dayOf(u.arrivedTick) !== day) continue;
      arrivals.push({
        id: u.id,
        side: u.side,
        men: u.men,
        leader: u.leader,
        foodAtJoin: u.foodAtJoin,
        tick: u.arrivedTick,
        manual: !!u.manual
      });
    }

    var broken = [];
    for (i = 0; i < b.flags.length; i++) {
      var fl = b.flags[i];
      if (fl.present === false || num(fl.men, 0) <= 0) continue;
      if (num(fl.brokenUntil, 0) > tick) {
        broken.push({
          id: fl.id,
          unit: fl.unit,
          men: fl.men,
          morale: fl.morale,
          brokenUntil: fl.brokenUntil
        });
      }
    }

    var contactsToday = [];
    for (i = 0; i < b.contacts.length; i++) {
      if (b.contacts[i].day === day) contactsToday.push(clone(b.contacts[i]));
    }

    var report = {
      day: day,
      tick: tick,
      place: b.place,
      ended: !!b.result,
      result: b.result ? clone(b.result) : null,
      hasMorningSnapshot: !!snap,
      casualties: clone(d.casualties),
      casualtiesByFlag: clone(d.casualtiesByFlag),
      broken: broken,
      morale: {
        start: snap ? clone(snap.morale) : null,
        end: {
          A: moraleCounts(activeFlags(b, 'A')),
          D: moraleCounts(activeFlags(b, 'D'))
        },
        majority: clone(d.majority),
        rest: clone(d.rest||null)
      },
      walls: walls,
      food: foodSummary(b, snap, d),
      arrivals: {
        count: arrivals.length,
        list: arrivals
      },
      orders: clone(d.orders),
      raids: clone(d.raids),
      contactsToday: contactsToday,
      flags: {
        start: snap ? snap.flags.length : null,
        end: b.flags.length
      }
    };

    report.ready = {};
    for (var sd of ['A','D']) {
      report.ready[sd] = activeFlags(b,sd).filter(f=>f.men>0 && f.morale>0 &&
        !(f.brokenUntil>tick+1) && !(f.cooldownUntil>tick+1)).length;
    }
    b.reports.push(report);
    b._reportDay = day;

    logEvent(
      b,
      b.result ? '战报' : '日终',
      '第' + day + '日报告：A战损' + report.casualties.A + '，D战损' + report.casualties.D +
        '，城防' + (walls.length ? walls.map(function (x) {
          return x.name + x.statusLabel;
        }).join('、') : '无') + '。',
      { day: day, ended: !!b.result }
    );

    return report;
  }



  function rest19(b,tick){
    const d=dailyOf(b);
    if(d.rest||b.result)return;
    d.rest={};
    for(const side of ['A','D']){
      const r=d.rest[side]={routed:!!d.rout?.[side],raised:[],short:[]};
      const flags=activeFlags(b,side);
      if(!flags.length)continue;
      for(const f of flags){
        const meal=f.meal19;
        if(!meal||meal.day!==d.day||!meal.morning||!meal.evening){r.short.push(f.id);continue}
        if(!r.routed&&f.morale<2&&f.men>0){f.morale++;r.raised.push(f.id)}
      }
      logEvent(b,'日终士气',SIDE_NAME[side]+(r.routed?'今日曾半数带溃，暂停恢复。':'两餐足额后恢复一级 '+r.raised.length+' 旗。')+' 未足两餐 '+r.short.length+' 旗。',{side,ids:r.raised.slice()});
    }
  }



  // 扩展接口：主动退兵按部曲处理；Bridge 可循环调用撤出整方。
  function retreat(b, unitId, reason) {
    if (!b || typeof b !== 'object') return { ok: false, reason: '战场无效' };
    if (b.result) return { ok: false, reason: '战场已结束' };

    var uid = String(unitId == null ? '' : unitId);
    var u = unitById(b, uid);
    if (!u) return { ok: false, reason: '部曲不存在：' + uid };
    if (!u.present) return { ok: false, reason: '部曲已离场：' + uid };

    dailyOf(b);
    u.present = false;

    var flags = flagsOfUnit(b, uid);
    for (var i = 0; i < flags.length; i++) {
      flags[i].present = false;
      flags[i].task = null;
      flags[i].target = null;
    }

    var why = reason == null ? '主动退兵' : String(reason);
    logEvent(b, '主动退兵', SIDE_NAME[u.side] + '部曲' + uid + '退兵：' + why + '。', {
      side: u.side,
      unit: uid,
      reason: why
    });

    applyMajority(b, b.tick, '退兵后');

    var aPresent = false;
    var dPresent = false;
    for (var j = 0; j < b.units.length; j++) {
      var uu = b.units[j];
      if (!uu.present) continue;
      if (uu.side === 'A') aPresent = true;
      if (uu.side === 'D') dPresent = true;
    }

    if (!aPresent && !dPresent) {
      finishBattle(b, null, '主动退兵');
    } else if (!aPresent && dPresent) {
      finishBattle(b, 'D', '主动退兵');
    } else if (!dPresent && aPresent && !b.walls.length) {
      finishBattle(b, 'A', '主动退兵');
    }

    if (!b.result) checkOutcome(b, b.tick);
    if (b.result) writeReport(b, b.tick);

    return { ok: true, reason: '' };
  }

// battle19.js
// 174 战斗闭包替换片段：以下为原 IIFE 内新增及同名替换函数；原文件其余结构、Bridge19、Turn17、存档与日志保留。

var SEG_MIN20 = 1;
var SEG_MAX20 = 12;
var EXT_OPS20 = ['hqMove', 'flagMove', 'flagSearch', 'flagHold', 'flagAttack', 'flagSupport'];
var BRAIN_PLAN20 = { active: false, b: null, manual: null, attempts: 0 };

function clampSeg20(v) {
  var n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return null;
  return Math.max(SEG_MIN20, Math.min(SEG_MAX20, n));
}

function strictSeg20(v) {
  if (v === null || v === undefined || v === '') return null;
  var n = Math.floor(Number(v));
  if (!Number.isFinite(n) || n < SEG_MIN20 || n > SEG_MAX20) return null;
  return n;
}

function flagSide20(b, fl) {
  if (!fl) return '';
  var u = unitById(b, fl.unit);
  return u ? u.side : '';
}

function initFlag20(b, f, side) {
  var sd = side;
  if (!sd) {
    var u = unitById(b, f.unit);
    sd = u ? u.side : 'A';
  }
  if (!b.d20) {
    b.d20 = { camp: { A: SEG_MIN20, D: SEG_MAX20 }, move: { A: 0, D: 0 }, hour: 0 };
  }
  var camp = b.d20.camp && b.d20.camp[sd] != null ? b.d20.camp[sd] : (sd === 'D' ? SEG_MAX20 : SEG_MIN20);
  f.seg = clampSeg20(camp);
  f.lost = false;
  f.routed20 = false;
  f.nightReturn20 = false;
  f.carried20 = null;
  f.dest20 = null;
  f.search20 = null;
  f.hold20 = false;
  f.pinned20 = false;
  f.engaged20 = false;
  return f;
}

function init20(b) {
  if (!b || typeof b !== 'object') return b;
  if (!isObj(b.d20)) {
    b.d20 = { camp: { A: SEG_MIN20, D: SEG_MAX20 }, move: { A: 0, D: 0 }, hour: 0 };
  } else {
    if (!isObj(b.d20.camp)) b.d20.camp = { A: SEG_MIN20, D: SEG_MAX20 };
    if (!isObj(b.d20.move)) b.d20.move = { A: 0, D: 0 };
    b.d20.camp.A = clampSeg20(b.d20.camp.A) || SEG_MIN20;
    b.d20.camp.D = clampSeg20(b.d20.camp.D) || SEG_MAX20;
    if (!Number.isFinite(Number(b.d20.move.A))) b.d20.move.A = 0;
    if (!Number.isFinite(Number(b.d20.move.D))) b.d20.move.D = 0;
    if (!Number.isFinite(Number(b.d20.hour))) b.d20.hour = 0;
  }
  if (!Array.isArray(b.flags)) b.flags = [];
  for (var i = 0; i < b.flags.length; i++) {
    var f = b.flags[i];
    if (!f) continue;
    if (!Number.isFinite(Number(f.seg))) {
      initFlag20(b, f);
      continue;
    }
    f.seg = clampSeg20(f.seg) || f.seg;
    if (f.lost === undefined) f.lost = false;
    else f.lost = !!f.lost;
    if (f.routed20 === undefined) f.routed20 = false;
    if (f.nightReturn20 === undefined) f.nightReturn20 = false;
    if (f.carried20 === undefined) f.carried20 = null;
    if (f.dest20 === undefined) f.dest20 = null;
    if (f.search20 === undefined) f.search20 = null;
    if (f.hold20 === undefined) f.hold20 = false;
    if (f.pinned20 === undefined) f.pinned20 = false;
    if (f.engaged20 === undefined) f.engaged20 = false;
  }
  return b;
}

function create(opts) {
  opts = isObj(opts) ? opts : {};
  var tick = Number.isFinite(Number(opts.tick)) ? Math.floor(Number(opts.tick)) : 0;
  var seed = Number.isFinite(Number(opts.seed)) ? (Math.floor(Number(opts.seed)) >>> 0) : 1;
  var place = normPlace(opts.place);
  var cs = normalizeCastle(opts.castle, place);

  var b = {
    place: place,
    tick: tick,
    seed: seed,
    units: [],
    flags: [],
    walls: cs.walls,
    log: [],
    snapshots: [],
    reports: [],
    result: null,
    castle: cs.meta,
    contacts: [],
    meta: {
      createdTick: tick,
      trialCastle: cs.meta.trial,
      castleWhy: cs.meta.why
    },
    _rng: (seed >>> 0) || 1,
    _snapshotDay: null,
    _reportDay: null,
    _daily: null,
    _seenSides: { A: false, D: false }
  };
  init20(b);

  logEvent(
    b,
    '建场',
    '在' + (place || '未详地点') + '建立战场，时刻' + tick + '（' + PHASES[phaseOf(tick)] + '），城防' +
      (cs.walls.length ? '三层' : '无') + '。',
    { place: place }
  );

  if (cs.meta.has && cs.meta.trial) {
    logEvent(b, '试设', '城防初始数据按试设处理：' + (cs.meta.why || '配置不完整') + '。', { trial: true });
  }

  return b;
}

function join(b, spec) {
  if (!b || typeof b !== 'object') return { ok: false, reason: '战场无效' };
  if (b.result) return { ok: false, reason: '战场已结束' };
  if (!isObj(spec)) return { ok: false, reason: '加入参数须为对象' };
  init20(b);

  var id = spec.id == null ? '' : String(spec.id).trim();
  if (!id) return { ok: false, reason: '部曲缺少id' };
  if (unitById(b, id)) return { ok: false, reason: '部曲id重复：' + id };

  var side = spec.side === 'A' || spec.side === 'D' ? spec.side : '';
  if (!side) return { ok: false, reason: 'side须为A或D' };

  var men = Math.floor(Number(spec.men));
  if (!Number.isFinite(men) || men <= 0) return { ok: false, reason: 'men须为正整数' };

  var food = Math.floor(Number(spec.food));
  if (!Number.isFinite(food) || food < 0) return { ok: false, reason: 'food须为非负人餐' };

  var leader = '';
  if (spec.leader != null) {
    if (isObj(spec.leader)) {
      leader = String(spec.leader.id != null ? spec.leader.id : (spec.leader.name != null ? spec.leader.name : ''));
    } else {
      leader = String(spec.leader);
    }
  }

  var manual = !!spec.manual;
  var flags = [];
  var left = men;
  var idx = 0;

  while (left > 0) {
    idx++;
    var n = Math.min(100, left);
    var fid = id + '#' + idx;
    while (flagById(b, fid)) {
      idx++;
      fid = id + '#' + idx;
    }
    var flag = {
      id: fid,
      unit: id,
      men: n,
      morale: 2,
      ration: 2,
      brokenUntil: 0,
      task: null,
      target: null,
      present: true,
      cooldownUntil: 0
    };
    initFlag20(b, flag, side);
    flags.push(flag);
    left -= n;
  }

  var unit = {
    id: id,
    side: side,
    men: men,
    food: food,
    leader: leader,
    manual: manual,
    present: true,
    auto: false,
    arrivedTick: b.tick,
    foodAtJoin: food,
    flags: flags.map(function (f) { return f.id; })
  };

  b.units.push(unit);
  for (var i = 0; i < flags.length; i++) b.flags.push(flags[i]);
  b._seenSides[side] = true;

  logEvent(
    b,
    '到援',
    SIDE_NAME[side] + '部曲' + id + '（' + (leader || '未署名') + '）到达' + (b.place || '战场') +
      '：' + men + '人，分为' + flags.length + '面旗，携粮' + food + '人餐。',
    {
      side: side,
      unit: id,
      ids: flags.map(function (f) { return f.id; }),
      men: men,
      food: food
    }
  );

  return { ok: true, unit: unit, flags: flags };
}

function canFight(fl, tick) {
  return !!fl &&
    fl.present !== false &&
    num(fl.men, 0) > 0 &&
    num(fl.morale, 0) > 0 &&
    num(fl.brokenUntil, 0) <= tick &&
    !fl.lost &&
    !fl.routed20 &&
    !fl.carried20;
}

function activeFlags(b, side) {
  var out = [];
  for (var i = 0; i < b.flags.length; i++) {
    var fl = b.flags[i];
    if (fl.present === false || num(fl.men, 0) <= 0) continue;
    if (fl.lost || fl.routed20 || fl.carried20) continue;
    var u = unitById(b, fl.unit);
    if (!u || !u.present || u.side !== side) continue;
    out.push(fl);
  }
  return out;
}

function isManualUnit20(u, manualStart) {
  if (!u) return false;
  if (manualStart && Object.prototype.hasOwnProperty.call(manualStart, u.id)) {
    return !!manualStart[u.id];
  }
  return !!u.manual;
}

function mainSideManual20(b, side, manualStart) {
  var any = false;
  var anyAuto = false;
  for (var i = 0; i < b.units.length; i++) {
    var u = b.units[i];
    if (!u || u.side !== side || !u.present) continue;
    any = true;
    if (!isManualUnit20(u, manualStart)) anyAuto = true;
  }
  return any && !anyAuto;
}

function validateCommand(b, raw, opts) {
  opts = opts || {};
  var pending = Array.isArray(opts.pending) ? opts.pending : null;
  var source = opts.source || 'player';

  function fail(reason) {
    return { ok: false, reason: reason };
  }

  if (!isObj(raw)) return fail('命令须为对象');
  if (!b || !Array.isArray(b.units)) return fail('战场无效');
  if (b.result) return fail('战场已结束');

  var op = raw.op == null ? '' : String(raw.op);
  if (OPS.indexOf(op) < 0 && EXT_OPS20.indexOf(op) < 0) return fail('未知操作：' + op);

  var uid = raw.unit == null ? '' : String(raw.unit);
  var unit = null;
  if (uid) {
    unit = unitById(b, uid);
    if (!unit) return fail('部曲不存在：' + uid);
  }

  var needUnit = OPS.indexOf(op) >= 0 ||
    op === 'flagMove' || op === 'flagSearch' || op === 'flagHold' ||
    op === 'flagAttack' || op === 'flagSupport' ||
    (op === 'hqMove' && !!uid);

  if (needUnit) {
    if (!uid) return fail('缺少部曲');
    if (!unit) return fail('部曲不存在：' + uid);
    if (!unit.present) return fail('部曲已离场：' + uid);
  }

  if (source === 'brain') {
    if (unit) {
      if (isManualUnit20(unit, opts.manualStart)) return fail('电脑不得指挥手动部曲');
    } else if (op === 'hqMove' && opts.manualStart) {
      var sd0 = raw.side === 'A' || raw.side === 'D' ? raw.side : '';
      if (sd0 && mainSideManual20(b, sd0, opts.manualStart)) return fail('电脑不得指挥手动部曲');
    }
  }

  var actor = raw.actor != null ? String(raw.actor) : (source === 'brain' ? '电脑' : '玩家');
  var phase = phaseOf(b.tick);

  if (op === 'assign') {
    if (phase === 3) return fail('夜间不收派遣令');

    var task = raw.task == null ? '' : String(raw.task);
    if (TASKS.indexOf(task) < 0) return fail('未知任务：' + task);

    var gotIds = normFlagIds(b, unit, raw.ids, false, true);
    if (!gotIds.ok) return fail(gotIds.reason);

    var gotTarget = normalizeTarget(b, task, raw.target, unit.side);
    if (!gotTarget.ok) return fail(gotTarget.reason);

    if (hasPendingFlag(pending, gotIds.ids,
      ['assign', 'recall', 'flagMove', 'flagSearch', 'flagHold', 'flagAttack', 'flagSupport'], unit.id, op)) {
      return fail('旗本段已有命令未结算');
    }

    for (var i = 0; i < gotIds.flags.length; i++) {
      var fl = gotIds.flags[i];
      if (fl.search20) return fail('旗' + fl.id + '搜寻中，不能派遣');
      if (fl.lost || fl.routed20 || fl.carried20) return fail('旗' + fl.id + '溃散或失联，不能行动');
      if (fl.task !== null) return fail('旗' + fl.id + '任务中，只能先撤回');
      if (num(fl.brokenUntil, 0) > b.tick) return fail('旗' + fl.id + '破损未恢复');
      if (num(fl.morale, 0) <= 0) return fail('旗' + fl.id + '士气俯倒，不能行动');
      if (num(fl.men, 0) <= 0) return fail('旗' + fl.id + '无实员');
      if (num(fl.cooldownUntil, 0) > b.tick) return fail('旗' + fl.id + '撤回后须下一段再派');
    }

    return {
      ok: true,
      cmd: {
        op: 'assign',
        unit: unit.id,
        ids: gotIds.ids,
        task: task,
        target: gotTarget.target,
        actor: actor
      }
    };
  }

  if (op === 'recall') {
    var rIds = normFlagIds(b, unit, raw.ids, false, false);
    if (!rIds.ok) return fail(rIds.reason);

    if (hasPendingFlag(pending, rIds.ids,
      ['assign', 'recall', 'flagMove', 'flagSearch', 'flagHold', 'flagAttack', 'flagSupport'], unit.id, op)) {
      return fail('旗本段已有命令未结算');
    }

    for (var j = 0; j < rIds.flags.length; j++) {
      if (rIds.flags[j].search20) return fail('旗' + rIds.flags[j].id + '搜寻中，不能撤回');
      if (rIds.flags[j].lost || rIds.flags[j].routed20 || rIds.flags[j].carried20) {
        return fail('旗' + rIds.flags[j].id + '溃散或失联，不能撤回');
      }
      if (rIds.flags[j].task === null) return fail('旗' + rIds.flags[j].id + '无任务可撤');
    }

    return {
      ok: true,
      cmd: {
        op: 'recall',
        unit: unit.id,
        ids: rIds.ids,
        actor: actor
      }
    };
  }

  if (op === 'ration') {
    if (raw.ration === undefined || raw.ration === null || raw.ration === '') {
      return fail('缺少配粮数');
    }
    var ration = Number(raw.ration);
    if (ration !== 0 && ration !== 1 && ration !== 2) {
      return fail('配粮须为0、1、2');
    }

    var qIds = normFlagIds(b, unit, raw.ids, true, true);
    if (!qIds.ok) return fail(qIds.reason);

    if (hasPendingFlag(pending, qIds.ids, ['ration'], unit.id, op)) {
      return fail('旗本段已有配粮命令未结算');
    }

    return {
      ok: true,
      cmd: {
        op: 'ration',
        unit: unit.id,
        ids: qIds.ids,
        ration: ration,
        actor: actor
      }
    };
  }

  if (op === 'auto') {
    if (hasPendingFlag(pending, [], ['auto'], unit.id, op)) {
      return fail('部曲本段已有委任命令未结算');
    }
    return {
      ok: true,
      cmd: {
        op: 'auto',
        unit: unit.id,
        ids: [],
        manual: raw.manual === true,
        actor: actor
      }
    };
  }

  if (op === 'hqMove') {
    if (phase === 3) return fail('夜间不收本阵移动令');
    var side = raw.side === 'A' || raw.side === 'D' ? raw.side : (unit ? unit.side : '');
    if (!side) return fail('本阵移动须指定阵营');
    if (unit && unit.side !== side) return fail('部曲与阵营不符');

    var mode = '';
    if (raw.dir === 'advance' || raw.dir === 'retreat') mode = raw.dir;
    if (typeof raw.advance === 'boolean') mode = raw.advance ? 'advance' : 'retreat';
    else if (typeof raw.advance === 'string' && (raw.advance === 'advance' || raw.advance === 'retreat')) mode = raw.advance;

    var rawNum = null;
    if (raw.steps != null) rawNum = raw.steps;
    else if (typeof raw.advance === 'number') rawNum = raw.advance;
    else if (raw.n != null) rawNum = raw.n;
    else if (raw.delta != null) rawNum = raw.delta;

    if (rawNum === null || rawNum === undefined || rawNum === '') return fail('缺少移动步数');
    var adv = Math.floor(Number(rawNum));
    if (!Number.isFinite(adv)) return fail('移动步数无效');
    if (mode === 'retreat') adv = -Math.abs(adv);
    else if (mode === 'advance') adv = Math.abs(adv);
    if (adv === 0) return fail('移动步数须为非零');

    if (pending) {
      for (var pi = 0; pi < pending.length; pi++) {
        var pc = pending[pi] && pending[pi].cmd;
        if (pc && pc.op === 'hqMove' && pc.side === side) return fail('本阵本段已有移动令未结算');
      }
    }

    var cur = b.d20 ? b.d20.camp[side] : (side === 'A' ? SEG_MIN20 : SEG_MAX20);
    var delta = side === 'A' ? adv : -adv;
    var target = Math.max(SEG_MIN20, Math.min(SEG_MAX20, cur + delta));
    if (target === cur) return fail('本阵已无法向该方向移动');

    return {
      ok: true,
      cmd: {
        op: 'hqMove',
        side: side,
        steps: adv,
        move: target - cur,
        actor: actor
      }
    };
  }

  if (op === 'flagMove') {
    if (phase === 3) return fail('夜间不收移动令');
    var mvIds = normFlagIds(b, unit, raw.ids, false, true);
    if (!mvIds.ok) return fail(mvIds.reason);

    var rawTo = raw.seg != null ? raw.seg : (raw.to != null ? raw.to : (raw.dest != null ? raw.dest : (raw.d != null ? raw.d : null)));
    if (isObj(rawTo) && rawTo.d != null) rawTo = rawTo.d;
    var segN = strictSeg20(rawTo);
    if (segN == null) return fail('目标段须为1..12');

    if (hasPendingFlag(pending, mvIds.ids,
      ['assign', 'recall', 'flagMove', 'flagSearch', 'flagHold', 'flagAttack', 'flagSupport'], unit.id, op)) {
      return fail('旗本段已有命令未结算');
    }

    for (var mi = 0; mi < mvIds.flags.length; mi++) {
      var mf = mvIds.flags[mi];
      if (mf.search20) return fail('旗' + mf.id + '搜寻中，不能移动');
      if (mf.lost || mf.routed20 || mf.carried20) return fail('旗' + mf.id + '溃散或失联，不能行动');
      if (num(mf.brokenUntil, 0) > b.tick) return fail('旗' + mf.id + '破损未恢复');
      if (num(mf.morale, 0) <= 0) return fail('旗' + mf.id + '士气不足，不能行动');
      if (num(mf.men, 0) <= 0) return fail('旗' + mf.id + '无实员');
    }

    return {
      ok: true,
      cmd: { op: 'flagMove', unit: unit.id, ids: mvIds.ids, seg: segN, actor: actor }
    };
  }

  if (op === 'flagSearch') {
    if (phase === 3) return fail('夜间不收搜寻令');
    var srIds = normFlagIds(b, unit, raw.ids, false, true);
    if (!srIds.ok) return fail(srIds.reason);

    var rawEnd = raw.endSeg != null ? raw.endSeg : (raw.end != null ? raw.end : (raw.seg != null ? raw.seg : (raw.to != null ? raw.to : raw.d)));
    if (isObj(rawEnd) && rawEnd.d != null) rawEnd = rawEnd.d;
    var endSeg = strictSeg20(rawEnd);
    if (endSeg == null) return fail('搜寻终点须为1..12');
    if (endSeg === b.d20.camp[unit.side]) return fail('搜寻终点不能是本阵');

    if (hasPendingFlag(pending, srIds.ids,
      ['assign', 'recall', 'flagMove', 'flagSearch', 'flagHold', 'flagAttack', 'flagSupport'], unit.id, op)) {
      return fail('旗本段已有命令未结算');
    }

    for (var si = 0; si < srIds.flags.length; si++) {
      var sf = srIds.flags[si];
      if (sf.search20) return fail('旗' + sf.id + '已在搜寻');
      if (sf.lost || sf.routed20 || sf.carried20) return fail('旗' + sf.id + '溃散或失联，不能搜寻');
      if (num(sf.brokenUntil, 0) > b.tick) return fail('旗' + sf.id + '破损未恢复');
      if (num(sf.morale, 0) <= 0) return fail('旗' + sf.id + '士气不足，不能搜寻');
      if (num(sf.men, 0) <= 0) return fail('旗' + sf.id + '无实员');
      if (num(sf.cooldownUntil, 0) > b.tick) return fail('旗' + sf.id + '冷却中');
      if (sf.task !== null) return fail('旗' + sf.id + '非空闲，不能搜寻');
      if (clampSeg20(sf.seg) !== b.d20.camp[unit.side]) return fail('旗' + sf.id + '不在本阵，不能出发搜寻');
    }

    return {
      ok: true,
      cmd: { op: 'flagSearch', unit: unit.id, ids: srIds.ids, endSeg: endSeg, actor: actor }
    };
  }

  if (op === 'flagHold') {
    var hIds = normFlagIds(b, unit, raw.ids, false, true);
    if (!hIds.ok) return fail(hIds.reason);

    if (hasPendingFlag(pending, hIds.ids,
      ['assign', 'recall', 'flagMove', 'flagSearch', 'flagHold', 'flagAttack', 'flagSupport'], unit.id, op)) {
      return fail('旗本段已有命令未结算');
    }

    for (var hi = 0; hi < hIds.flags.length; hi++) {
      var hf = hIds.flags[hi];
      if (hf.search20) return fail('旗' + hf.id + '搜寻中，不能固守');
      if (hf.lost || hf.routed20 || hf.carried20) return fail('旗' + hf.id + '溃散或失联，不能行动');
      if (num(hf.brokenUntil, 0) > b.tick) return fail('旗' + hf.id + '破损未恢复');
      if (num(hf.morale, 0) <= 0) return fail('旗' + hf.id + '士气不足，不能行动');
      if (num(hf.men, 0) <= 0) return fail('旗' + hf.id + '无实员');
    }

    return {
      ok: true,
      cmd: { op: 'flagHold', unit: unit.id, ids: hIds.ids, actor: actor }
    };
  }

  if (op === 'flagAttack') {
    if (phase === 3) return fail('夜间不收攻墙令');
    if (unit.side !== 'A') return fail('只有攻方可下达攻墙令');
    if (!b.walls || !b.walls.length) return fail('无城防可攻');

    var atIds = normFlagIds(b, unit, raw.ids, false, true);
    if (!atIds.ok) return fail(atIds.reason);

    if (hasPendingFlag(pending, atIds.ids,
      ['assign', 'recall', 'flagMove', 'flagSearch', 'flagHold', 'flagAttack', 'flagSupport'], unit.id, op)) {
      return fail('旗本段已有命令未结算');
    }

    for (var ai = 0; ai < atIds.flags.length; ai++) {
      var af = atIds.flags[ai];
      if (af.search20) return fail('旗' + af.id + '搜寻中，不能攻墙');
      if (af.lost || af.routed20 || af.carried20) return fail('旗' + af.id + '溃散或失联，不能行动');
      if (num(af.brokenUntil, 0) > b.tick) return fail('旗' + af.id + '破损未恢复');
      if (num(af.morale, 0) <= 0) return fail('旗' + af.id + '士气不足，不能行动');
      if (num(af.men, 0) <= 0) return fail('旗' + af.id + '无实员');
    }

    return {
      ok: true,
      cmd: { op: 'flagAttack', unit: unit.id, ids: atIds.ids, target: b.place, actor: actor }
    };
  }

  if (op === 'flagSupport') {
    if (phase === 3) return fail('夜间不收支援令');
    var spIds = normFlagIds(b, unit, raw.ids, false, true);
    if (!spIds.ok) return fail(spIds.reason);

    var rawTgt = raw.target != null ? raw.target : raw.site;
    var tgt = isObj(rawTgt)
      ? (rawTgt.id != null ? String(rawTgt.id) : (rawTgt.site != null ? String(rawTgt.site) : ''))
      : (rawTgt == null ? '' : String(rawTgt));
    if (!tgt) return fail('缺少支援目标');

    if (tgt !== b.place) {
      var site = siteById(b, tgt);
      if (!site) return fail('尚无该处确报：' + tgt);
      if (!Array.isArray(site.known) || site.known.indexOf(unit.side) < 0) {
        return fail('尚无该处确报：' + tgt);
      }
    }

    if (hasPendingFlag(pending, spIds.ids,
      ['assign', 'recall', 'flagMove', 'flagSearch', 'flagHold', 'flagAttack', 'flagSupport'], unit.id, op)) {
      return fail('旗本段已有命令未结算');
    }

    for (var qi = 0; qi < spIds.flags.length; qi++) {
      var qf = spIds.flags[qi];
      if (qf.search20) return fail('旗' + qf.id + '搜寻中，不能支援');
      if (qf.lost || qf.routed20 || qf.carried20) return fail('旗' + qf.id + '溃散或失联，不能行动');
      if (num(qf.brokenUntil, 0) > b.tick) return fail('旗' + qf.id + '破损未恢复');
      if (num(qf.morale, 0) <= 0) return fail('旗' + qf.id + '士气不足，不能行动');
      if (num(qf.men, 0) <= 0) return fail('旗' + qf.id + '无实员');
    }

    return {
      ok: true,
      cmd: { op: 'flagSupport', unit: unit.id, ids: spIds.ids, target: tgt, actor: actor }
    };
  }

  return fail('未知操作：' + op);
}

function applyValidated(b, cmd) {
  var i;
  if (cmd.op === 'assign') {
    for (i = 0; i < cmd.ids.length; i++) {
      var fl = flagById(b, cmd.ids[i]);
      if (!fl) continue;
      fl.task = cmd.task;
      fl.target = cmd.target;
      fl.dest20 = strictSeg20(cmd.target);
      if(cmd.task==='raid'){
        const v=Math.floor(rnd(b)*4), key=b.place+'#v'+v;
        b.sites19 ||= [];
        if(!siteById(b,key))b.sites19.push({id:key,v,kind:'village',label:['甲村','乙村','丙村','丁村'][v],segment:2+3*v,known:[],clash:false});
        fl.target=key;
      }
      fl.hold20 = false;
    }
    return;
  }

  if (cmd.op === 'recall') {
    for (i = 0; i < cmd.ids.length; i++) {
      var rf = flagById(b, cmd.ids[i]);
      if (!rf) continue;
      rf.task = rf.seg===b.d20.camp[flagSide20(b,rf)]?null:'return';
      rf.target = null;
      rf.cooldownUntil = b.tick + 1;
      rf.dest20 = null;
      rf.hold20 = false;
    }
    return;
  }

  if (cmd.op === 'ration') {
    for (i = 0; i < cmd.ids.length; i++) {
      var qf = flagById(b, cmd.ids[i]);
      if (!qf) continue;
      qf.ration = cmd.ration;
    }
    return;
  }

  if (cmd.op === 'auto') {
    var u = unitById(b, cmd.unit);
    if (!u) return;
    u.manual = cmd.manual === true;
    u.auto = !u.manual;
    return;
  }

  if (cmd.op === 'hqMove') {
    if (b.d20) b.d20.move[cmd.side] = cmd.move;
    return;
  }

  if (cmd.op === 'flagMove') {
    for (i = 0; i < cmd.ids.length; i++) {
      var mf = flagById(b, cmd.ids[i]);
      if (!mf) continue;
      mf.dest20 = cmd.seg;
      mf.hold20 = false;
    }
    return;
  }

  if (cmd.op === 'flagSearch') {
    var su = unitById(b, cmd.unit);
    var ssd = su ? su.side : '';
    for (i = 0; i < cmd.ids.length; i++) {
      var sf = flagById(b, cmd.ids[i]);
      if (!sf) continue;
      sf.search20 = { side: ssd, endSeg: cmd.endSeg, phase: 'out', startedTick: b.tick, carried: [] };
      sf.dest20 = null;
      sf.hold20 = false;
    }
    return;
  }

  if (cmd.op === 'flagHold') {
    for (i = 0; i < cmd.ids.length; i++) {
      var hf = flagById(b, cmd.ids[i]);
      if (!hf) continue;
      hf.hold20 = true;
      hf.dest20 = null;
    }
    return;
  }

  if (cmd.op === 'flagAttack') {
    for (i = 0; i < cmd.ids.length; i++) {
      var af = flagById(b, cmd.ids[i]);
      if (!af) continue;
      af.task = 'attack';
      af.target = cmd.target != null ? cmd.target : b.place;
      af.dest20 = null;
      af.hold20 = false;
    }
    return;
  }

  if (cmd.op === 'flagSupport') {
    for (i = 0; i < cmd.ids.length; i++) {
      var pf = flagById(b, cmd.ids[i]);
      if (!pf) continue;
      pf.task = 'support';
      pf.target = cmd.target;
      pf.dest20 = null;
      pf.hold20 = false;
    }
  }
}

function describeCmd(c) {
  var ids = Array.isArray(c.ids) && c.ids.length ? '[' + c.ids.join(',') + ']' : '[]';
  if (c.op === 'assign') return '部曲' + c.unit + '旗' + ids + ' → ' + TASK_LABEL[c.task] + '@' + c.target;
  if (c.op === 'recall') return '部曲' + c.unit + '旗' + ids + '撤回任务';
  if (c.op === 'ration') return '部曲' + c.unit + '旗' + ids + '配粮' + c.ration + '餐';
  if (c.op === 'auto') return '部曲' + c.unit + (c.manual ? '收回委任，改为手动' : '委任电脑');
  if (c.op === 'hqMove') {
    return SIDE_NAME[c.side] + '本阵' + (c.steps > 0 ? '推进' : '后撤') + Math.abs(c.steps) + '段（余' + c.move + '）';
  }
  if (c.op === 'flagMove') return '部曲' + c.unit + '旗' + ids + ' → 段' + c.seg;
  if (c.op === 'flagSearch') return '部曲' + c.unit + '旗' + ids + ' 自本阵搜寻至段' + c.endSeg;
  if (c.op === 'flagHold') return '部曲' + c.unit + '旗' + ids + ' 就地固守';
  if (c.op === 'flagAttack') return '部曲' + c.unit + '旗' + ids + ' → 攻墙@' + c.target;
  if (c.op === 'flagSupport') return '部曲' + c.unit + '旗' + ids + ' → 支援@' + c.target;
  return String(c.op || '未知命令');
}

function order(b, cmd) {
  if (cmd === undefined && BRAIN_PLAN20.active && BRAIN_PLAN20.b && isObj(b) && b !== BRAIN_PLAN20.b) {
    cmd = b;
    b = BRAIN_PLAN20.b;
  }
  if (!b || typeof b !== 'object') return { ok: false, reason: '战场无效' };
  if (b.result) return { ok: false, reason: '战场已结束' };
  init20(b);

  var src = BRAIN_PLAN20.active && b === BRAIN_PLAN20.b ? 'brain' : 'player';
  var manualStart = src === 'brain' ? BRAIN_PLAN20.manual : null;
  if (src === 'brain') BRAIN_PLAN20.attempts++;

  var pending = pendingOf(b);
  var v = validateCommand(b, cmd, { source: src, pending: pending, manualStart: manualStart });
  if (!v.ok) {
    pending.push({
      reject: true,
      raw: isObj(cmd) ? clone(cmd) : cmd,
      reason: v.reason,
      source: src
    });
    return { ok: false, reason: v.reason };
  }

  pending.push({ cmd: v.cmd, source: src });
  return { ok: true, reason: '' };
}

function queueBrain20(b, cmd, manualStart) {
  var pending = pendingOf(b);
  var v = validateCommand(b, cmd, { source: 'brain', pending: pending, manualStart: manualStart });
  if (!v.ok) {
    pending.push({
      reject: true,
      raw: isObj(cmd) ? clone(cmd) : cmd,
      reason: v.reason,
      source: 'brain'
    });
    return { ok: false, reason: v.reason };
  }
  pending.push({ cmd: v.cmd, source: 'brain' });
  return { ok: true, reason: '' };
}

function brainPlan20(b, ctx, tick, manualStart) {
  var Bra = root.Brain20;
  if (!Bra || typeof Bra.plan !== 'function') {
    logEvent(b, '电脑缺口', '未接入 Brain20.plan，按无电脑令处理。', {});
    return;
  }

  var api = { order: order, log: logEvent, rnd: rnd };
  BRAIN_PLAN20.active = true;
  BRAIN_PLAN20.b = b;
  BRAIN_PLAN20.manual = manualStart;
  BRAIN_PLAN20.attempts = 0;

  var ret = null;
  try {
    ret = Bra.plan(b, ctx, api);
  } catch (e) {
    logEvent(b, '电脑异常', 'Brain20.plan异常：' + (e && e.message ? e.message : e), { source: 'Brain20' });
    ret = null;
  } finally {
    BRAIN_PLAN20.active = false;
    BRAIN_PLAN20.b = null;
    BRAIN_PLAN20.manual = null;
  }

  if (BRAIN_PLAN20.attempts === 0 && ret) {
    var list = null;
    if (Array.isArray(ret)) list = ret;
    else if (isObj(ret) && Array.isArray(ret.orders)) list = ret.orders;
    if (list) {
      for (var i = 0; i < list.length; i++) queueBrain20(b, list[i], manualStart);
    }
  }
}

function notifyLoss20(b, fl, beforeMen, loss, api) {
  var I = root.Intel20;
  if (!I || typeof I.loss !== 'function') return;
  try {
    I.loss(b, fl, beforeMen, loss, api);
  } catch (e) {
    logEvent(b, '情报异常', 'Intel20.loss异常：' + (e && e.message ? e.message : e),
      { unit: fl.unit, ids: [fl.id] });
  }
}

function enemyMainLine20(b, enemySide) {
  var best = null;
  for (var i = 0; i < b.flags.length; i++) {
    var fl = b.flags[i];
    if (!fl || flagSide20(b, fl) !== enemySide) continue;
    if (fl.present === false || num(fl.men, 0) <= 0) continue;
    if (fl.lost || fl.routed20 || fl.carried20) continue;
    if (fl.task !== 'attack') continue;
    var seg = clampSeg20(fl.seg);
    if (seg == null) continue;
    if (best == null) best = seg;
    else if (enemySide === 'A') best = Math.max(best, seg);
    else best = Math.min(best, seg);
  }
  if (best == null) {
    return b.d20.camp[enemySide] != null ? b.d20.camp[enemySide] : (enemySide === 'D' ? SEG_MAX20 : SEG_MIN20);
  }
  return best;
}

function applyRoutLanding20(b, fl, landing, tick, cause) {
  var side = flagSide20(b, fl);
  if (!side) return null;
  var enemy = side === 'A' ? 'D' : 'A';
  var ownCamp = b.d20.camp[side];
  var enemyCamp = b.d20.camp[enemy];
  var enemyMain = enemyMainLine20(b, enemy);
  var s = clampSeg20(landing) || ownCamp;

  var mirror = side === 'D';
  var sp = mirror ? (SEG_MIN20 + SEG_MAX20 - s) : s;
  var hp = mirror ? (SEG_MIN20 + SEG_MAX20 - ownCamp) : ownCamp;
  var ep = mirror ? (SEG_MIN20 + SEG_MAX20 - enemyMain) : enemyMain;
  var ehp = mirror ? (SEG_MIN20 + SEG_MAX20 - enemyCamp) : enemyCamp;
  ep = Math.max(SEG_MIN20, Math.min(SEG_MAX20, ep));

  var cls;
  var hqAtOrPast = hp >= ep;
  if (hqAtOrPast) cls = sp < ep ? 'camp' : 'lost';
  else if (sp <= hp) cls = 'camp';
  else if (sp < ep) cls = 'night';
  else cls = 'lost';

  fl.routed20 = true;
  fl.task = null;
  fl.target = null;
  fl.dest20 = null;
  fl.hold20 = false;
  fl.search20 = null;
  fl.carried20 = null;
  fl.pinned20 = false;

  if (cls === 'camp') {
    fl.seg = ownCamp;
    fl.routed20 = false;
    fl.lost = false;
    fl.nightReturn20 = false;
    if (!fl.missed19) fl.morale = Math.max(1, num(fl.morale, 0)); else fl.routed20 = true;
    logEvent(b, '溃散', '旗' + fl.id + '溃散后落回本阵。', {
      side: side, unit: fl.unit, ids: [fl.id], cause: cause || '士气到底'
    });
  } else if (cls === 'night') {
    fl.seg = s;
    fl.lost = false;
    fl.nightReturn20 = true;
    logEvent(b, '溃散', '旗' + fl.id + '溃散至段' + s + '，本阵与敌主攻之间，夜归。', {
      side: side, unit: fl.unit, ids: [fl.id], cause: cause || '士气到底'
    });
  } else {
    fl.seg = s;
    fl.lost = true;
    fl.nightReturn20 = false;
    logEvent(b, '溃散失联', '旗' + fl.id + '溃散失联于段' + s + '。', {
      side: side, unit: fl.unit, ids: [fl.id], hidden28: true, cause: cause || '士气到底'
    });
  }

  var u = unitById(b, fl.unit);
  if (u) u.men = u.men;
  return cls;
}

function routFlag20(b, fl, tick, api, cause) {
  if (!fl || num(fl.men, 0) <= 0) return null;
  if (fl.routed20 || fl.lost || fl.carried20) return null;
  var side = flagSide20(b, fl);
  if (!side) return null;
  var cur = clampSeg20(fl.seg);
  if (cur == null) cur = b.d20.camp[side];
  var dist = 1 + Math.floor(rnd(b) * 3);
  var landing = side === 'A' ? Math.max(SEG_MIN20, cur - dist) : Math.min(SEG_MAX20, cur + dist);
  if (fl.search20) cancelSearch20(b, fl, tick, '旗溃散');
  return applyRoutLanding20(b, fl, landing, tick, cause || '士气到底');
}

function checkRout20(b, tick, api) {
  var list = b.flags.slice();
  for (var i = 0; i < list.length; i++) {
    var fl = list[i];
    if (!fl || fl.present === false || num(fl.men, 0) <= 0) continue;
    if (fl.routed20 || fl.lost || fl.carried20) continue;
    if (num(fl.morale, 0) <= 0) routFlag20(b, fl, tick, api, '士气到底');
  }
}

function applySideLoss20(b, group, ratio, tick, side, api, where) {
  var flags = group.flags;
  if (!flags.length || group.men <= 0) return 0;

  var totalLoss = Math.min(group.men, Math.floor(group.men * ratio + 1e-9));
  if (totalLoss <= 0) return 0;

  var parts = [];
  var sumW = 0;
  var i;
  for (i = 0; i < flags.length; i++) {
    var fl0 = flags[i];
    var w = Math.max(1, num(fl0.men, 0) * exposure(fl0));
    sumW += w;
    parts.push({ fl: fl0, w: w, loss: 0, rem: 0 });
  }

  var assigned = 0;
  for (i = 0; i < parts.length; i++) {
    var p = parts[i];
    var exact = totalLoss * p.w / sumW;
    p.loss = Math.min(p.fl.men, Math.floor(exact));
    p.rem = exact - Math.floor(exact);
    assigned += p.loss;
  }

  var guard = 0;
  while (assigned < totalLoss && guard < 10000) {
    guard++;
    var best = null;
    for (i = 0; i < parts.length; i++) {
      var q = parts[i];
      if (q.loss >= q.fl.men) continue;
      if (!best || q.rem > best.rem || (q.rem === best.rem && q.fl.id < best.fl.id)) best = q;
    }
    if (!best) break;
    best.loss++;
    best.rem -= 1;
    assigned++;
  }

  var d = dailyOf(b);
  var actualTotal = 0;

  for (i = 0; i < parts.length; i++) {
    var part = parts[i];
    var fl = part.fl;
    var before = num(fl.men, 0);
    var loss = Math.min(before, part.loss);
    if (loss <= 0) continue;

    fl.men = before - loss;
    actualTotal += loss;

    var cumBefore = num(d.casualtiesByFlag[fl.id], 0);
    d.casualties[side] += loss;
    d.casualtiesByFlag[fl.id] = cumBefore + loss;

    notifyLoss20(b, fl, before, loss, api);

    var frac = loss / before;
    var dayBase = before + cumBefore;
    var dayFrac = dayBase > 0 ? (cumBefore + loss) / dayBase : 0;
    var drop = 0;
    if (fl.men <= 0) drop = 2;
    else if (frac >= 0.35 || dayFrac >= 0.35) drop = 2;
    else if (frac >= 0.15 || dayFrac >= 0.15) drop = 1;
    if (drop > 0) fl.morale = Math.max(0, num(fl.morale, 0) - drop);

    if (fl.men <= 0) {
      fl.morale = 0;
      fl.task = null;
      fl.target = null;
      fl.dest20 = null;
      if (fl.search20) cancelSearch20(b, fl, tick, '旗覆灭');
    } else if ((frac >= 0.15 || dayFrac >= 0.15) && num(fl.brokenUntil, 0) <= tick) {
      fl.brokenUntil = tick + 4;
      fl.task = null;
      fl.target = null;
      fl.dest20 = null;
      if (fl.search20) cancelSearch20(b, fl, tick, '旗破损');
      logEvent(
        b,
        '破旗',
        '旗' + fl.id + '交锋破损，四段后仅恢复可用（余' + fl.men + '人，不补人）。',
        { unit: fl.unit, ids: [fl.id], side: side, until: tick + 4 }
      );
    }

    syncUnitMen(b, fl.unit);
  }

  return actualTotal;
}

function engage20(b, tick, where, flagsA, flagsD, api, engagedPhase) {
  var A = [];
  var D = [];
  var i;
  for (i = 0; i < flagsA.length; i++) if (canFight(flagsA[i], tick)) A.push(flagsA[i]);
  for (i = 0; i < flagsD.length; i++) if (canFight(flagsD[i], tick)) D.push(flagsD[i]);
  if (!A.length || !D.length) return null;

  if (engagedPhase) {
    for (i = 0; i < A.length; i++) { engagedPhase[A[i].id] = true; A[i].engaged20 = true; }
    for (i = 0; i < D.length; i++) { engagedPhase[D[i].id] = true; D[i].engaged20 = true; }
  }

  var ga = groupStats(A);
  var gd = groupStats(D);
  if (ga.power <= 0 || gd.power <= 0) return null;

  var scale = 0.08 + 0.10 * rnd(b);
  var sumPower = ga.power + gd.power;
  var ratioA = Math.max(0, Math.min(0.35, scale * (0.35 + 0.65 * gd.power / sumPower)));
  var ratioD = Math.max(0, Math.min(0.35, scale * (0.35 + 0.65 * ga.power / sumPower)));

  var lossA = applySideLoss20(b, ga, ratioA, tick, 'A', api, where);
  var lossD = applySideLoss20(b, gd, ratioD, tick, 'D', api, where);

  var afterA = 0;
  var afterD = 0;
  for (i = 0; i < A.length; i++) afterA += num(A[i].men, 0);
  for (i = 0; i < D.length; i++) afterD += num(D[i].men, 0);

  var rec = {
    tick: tick,
    day: dayOf(tick),
    phase: PHASES[phaseOf(tick)],
    kind: '接触',
    target: where,
    A: {
      men: ga.men,
      power: round2(ga.power),
      loss: lossA,
      afterMen: afterA,
      flags: A.map(function (f) { return f.id; })
    },
    D: {
      men: gd.men,
      power: round2(gd.power),
      loss: lossD,
      afterMen: afterD,
      flags: D.map(function (f) { return f.id; })
    }
  };

  b.contacts.push(rec);
  logEvent(
    b,
    '接触',
    '接触@' + where + '：攻方' + ga.men + '→' + afterA + '（损' + lossA + '），守方' +
      gd.men + '→' + afterD + '（损' + lossD + '）。',
    {
      target: where,
      lossA: lossA,
      lossD: lossD,
      flagsA: rec.A.flags,
      flagsD: rec.D.flags
    }
  );

  return rec;
}

function releaseCarried20(b, carrier, tick) {
  if (!carrier || !carrier.search20) return;
  var list = (carrier.search20.carried || []).slice();
  for (var i = 0; i < list.length; i++) {
    var cf = flagById(b, list[i]);
    if (!cf) continue;
    cf.carried20 = null;
    cf.seg = clampSeg20(carrier.seg) || cf.seg;
    cf.routed20 = true;
    cf.lost = false;
    cf.nightReturn20 = false;
    applyRoutLanding20(b, cf, cf.seg, tick, '随队旗失散');
  }
  carrier.search20.carried = [];
}

function cancelSearch20(b, fl, tick, why) {
  if (!fl || !fl.search20) return;
  releaseCarried20(b, fl, tick);
  fl.search20 = null;
  fl.dest20 = null;
  logEvent(b, '搜寻中止', '旗' + fl.id + '搜寻中止：' + (why || '') + '。', {
    side: flagSide20(b, fl), unit: fl.unit, ids: [fl.id]
  });
}

function pickup20(b, searchFlag, tick) {
  var s = searchFlag.search20;
  if (!s) return [];
  if (!Array.isArray(s.carried)) s.carried = [];
  var side = s.side || flagSide20(b, searchFlag);
  var found = [];
  var seg = clampSeg20(searchFlag.seg);

  for (var i = 0; i < b.flags.length; i++) {
    var f = b.flags[i];
    if (!f || f === searchFlag) continue;
    if (f.present === false || num(f.men, 0) <= 0) continue;
    if (!f.routed20 || f.carried20) continue;
    if (flagSide20(b, f) !== side) continue;
    if (clampSeg20(f.seg) !== seg) continue;
    if (s.carried.indexOf(f.id) >= 0) continue;

    f.carried20 = searchFlag.id;
    f.lost = false;
    f.nightReturn20 = false;
    f.task = null;
    f.target = null;
    f.dest20 = null;
    f.hold20 = false;
    f.routed20 = true;
    f.seg = seg;
    s.carried.push(f.id);
    found.push(f.id);
    logEvent(b, '搜救', '旗' + searchFlag.id + '在段' + seg + '找到走散旗' + f.id + '，随队带回。', {
      side: side, unit: searchFlag.unit, ids: [f.id]
    });
  }
  return found;
}

function finishSearch20(b, fl, tick, reason) {
  if (!fl || !fl.search20) return [];
  var s = fl.search20;
  var side = s.side || flagSide20(b, fl);
  var hq = (b.d20.camp && b.d20.camp[side]) || clampSeg20(fl.seg) || SEG_MIN20;
  var carried = (s.carried || []).slice();

  for (var i = 0; i < carried.length; i++) {
    var cf = flagById(b, carried[i]);
    if (!cf) continue;
    cf.carried20 = null;
    cf.routed20 = false;
    cf.lost = false;
    cf.nightReturn20 = false;
    cf.task = null;
    cf.target = null;
    cf.dest20 = null;
    cf.hold20 = false;
    cf.seg = hq;
    cf.morale = Math.max(1, num(cf.morale, 0));
  }

  fl.search20 = null;
  fl.seg = hq;
  fl.task = null;
  fl.target = null;
  fl.dest20 = null;
  fl.hold20 = false;
  fl.cooldownUntil = Math.max(num(fl.cooldownUntil, 0), num(b.tick, 0) + 1);

  logEvent(b, '归营', '搜寻旗' + fl.id + '归营，带回' + carried.length + '旗（' + (reason || '返回') + '）。', {
    side: side, unit: fl.unit, ids: [fl.id].concat(carried)
  });
  return carried;
}

function safeSiteSeg20(b, site) {
  if (!site) return null;
  var got = null;
  if (typeof villageSeg20 === 'function') {
    try {
      got = villageSeg20(b, site);
    } catch (e) {
      logEvent(b, '村段异常', 'villageSeg20异常：' + (e && e.message ? e.message : e), { site: site.id });
    }
  }
  var seg = strictSeg20(got);
  if (seg == null) seg = strictSeg20(site.segment);
  if (seg == null) return null;
  site.segment = seg;
  return seg;
}

function intendedNext20(b, fl, tick) {
  if (!fl || fl.present === false || num(fl.men, 0) <= 0 || num(fl.morale, 0) <= 0) return null;
  if (fl.lost || fl.routed20 || fl.carried20) return null;
  if (num(fl.brokenUntil, 0) > tick) return null;

  var cur = clampSeg20(fl.seg);
  if (cur == null) return null;
  if (fl.pinned20) return null;

  if (fl.search20) {
    var s = fl.search20;
    var sd = s.side || flagSide20(b, fl);
    var hq = (b.d20.camp && b.d20.camp[sd]) || cur;
    var target = s.phase === 'out' ? strictSeg20(s.endSeg) : strictSeg20(hq);
    if (target == null || cur === target) return null;
    return cur + (target > cur ? 1 : -1);
  }

  if(fl.task==='return'){
    const home=b.d20.camp[flagSide20(b,fl)];
    return cur===home?null:cur+Math.sign(home-cur);
  }
  if (fl.dest20 != null) {
    var dst = clampSeg20(fl.dest20);
    if (dst == null || cur === dst) return null;
    return cur + (dst > cur ? 1 : -1);
  }

  if (fl.hold20) return null;
  if (!fl.task) return null;

  var side = flagSide20(b, fl);
  if (!side) return null;

  var tgt = null;
  if (fl.task === 'attack') {
    tgt = side === 'A' ? SEG_MAX20 : (b.d20.camp ? b.d20.camp.A : SEG_MIN20);
  } else if (fl.task === 'guard') {
    tgt = b.d20.camp ? b.d20.camp[side] : cur;
  } else if (fl.task === 'raid' || fl.task === 'support' || fl.task === 'intercept' || fl.task === 'escort') {
    var site = siteById(b, fl.target);
    if (site) tgt = safeSiteSeg20(b, site);
    else if (fl.target === b.place) tgt = b.d20.camp ? b.d20.camp[side] : null;
  }

  if (tgt == null) return null;
  tgt = clampSeg20(tgt);
  if (tgt == null || cur === tgt) return null;
  return cur + (tgt > cur ? 1 : -1);
}

function moveCamps20(b, tick) {
  var sides = ['A', 'D'];
  for (var si = 0; si < sides.length; si++) {
    var side = sides[si];
    var enemy = side === 'A' ? 'D' : 'A';
    var mv = Math.floor(Number(b.d20.move[side] || 0));
    if (!mv) continue;

    var dir = mv > 0 ? 1 : -1;
    var cur = b.d20.camp[side];
    var next = cur + dir;
    var blocked = '';

    if (next < SEG_MIN20 || next > SEG_MAX20) blocked = '边界';
    else if (side === 'A' ? next >= b.d20.camp.D : next <= b.d20.camp.A) blocked = '敌本阵';
    else {
      for (var i = 0; i < b.flags.length; i++) {
        var f = b.flags[i];
        if (!f || f.present === false || num(f.men, 0) <= 0) continue;
        if (flagSide20(b, f) !== enemy) continue;
        if (clampSeg20(f.seg) === next) { blocked = '敌旗'; break; }
      }
    }

    if (blocked) {
      b.d20.move[side] = 0;
      (b.d20.stop22 ||= {})[side] = '行军受阻，停在第' + cur + '段';
      logEvent(b, '本阵', SIDE_NAME[side] + '本阵推进受阻（' + blocked + '），停止于段' + cur + '。', {
        side: side, seg: cur, reason: blocked
      });
      continue;
    }

    for (var escort of b.flags) {
      if (escort && escort.seg === cur && !escort.task && !escort.lost && !escort.routed20 &&
          !escort.carried20 && !escort.search20 && !escort.hold20 && escort.dest20 == null &&
          flagSide20(b,escort) === side) escort.seg = next;
    }
    b.d20.camp[side] = next;
    b.d20.move[side] = mv > 0 ? mv - 1 : mv + 1;
    logEvent(b, '本阵', SIDE_NAME[side] + '本阵移至段' + next +
      (b.d20.move[side] ? '（余' + b.d20.move[side] + '）' : '（到达）') + '。', {
      side: side, seg: next, remain: b.d20.move[side]
    });
  }
}

function moveFlags20(b, tick) {
  var i, j;
  var segSides = {};

  for (i = 0; i < b.flags.length; i++) {
    var f0 = b.flags[i];
    if (!f0) continue;
    f0.pinned20 = false;
    if (f0.present === false || num(f0.men, 0) <= 0) continue;
    if (f0.lost || f0.routed20 || f0.carried20) continue;
    if (num(f0.morale, 0) <= 0 || num(f0.brokenUntil, 0) > tick) continue;
    var sd0 = flagSide20(b, f0);
    if (!sd0) continue;
    var sg0 = clampSeg20(f0.seg);
    if (sg0 == null) continue;
    if (!segSides[sg0]) segSides[sg0] = { A: 0, D: 0 };
    segSides[sg0][sd0]++;
  }
  for (i = 0; i < b.flags.length; i++) {
    var ff = b.flags[i];
    if (!ff) continue;
    var sg = clampSeg20(ff.seg);
    if (sg != null && segSides[sg] && segSides[sg].A > 0 && segSides[sg].D > 0) ff.pinned20 = true;
  }

  var movers = [];
  for (i = 0; i < b.flags.length; i++) {
    var fl = b.flags[i];
    if (!fl) continue;
    if (fl.present === false || num(fl.men, 0) <= 0) continue;
    if (fl.lost || fl.routed20 || fl.carried20) continue;
    var oldSeg = clampSeg20(fl.seg);
    if (oldSeg == null) continue;
    var nextSeg = intendedNext20(b, fl, tick);
    if (nextSeg == null || nextSeg === oldSeg) continue;
    nextSeg = clampSeg20(nextSeg);
    if (nextSeg == null || nextSeg === oldSeg) continue;
    movers.push({ fl: fl, old: oldSeg, next: nextSeg, side: flagSide20(b, fl), revert: false });
  }

  var crossPairs = [];
  var seenPair = {};
  for (i = 0; i < movers.length; i++) {
    var mi = movers[i];
    if (!mi.side) continue;
    for (j = i + 1; j < movers.length; j++) {
      var mj = movers[j];
      if (!mj.side || mj.side === mi.side) continue;
      if (mi.old === mj.next && mi.next === mj.old) {
        mi.revert = true;
        mj.revert = true;
        var key = mi.fl.id + '|' + mj.fl.id;
        if (!seenPair[key]) {
          seenPair[key] = true;
          crossPairs.push([mi.fl, mj.fl]);
        }
      }
    }
  }

  for (i = 0; i < movers.length; i++) {
    var m = movers[i];
    m.fl.seg = m.revert ? m.old : m.next;
  }

  for (i = 0; i < b.flags.length; i++) {
    var sf = b.flags[i];
    if (!sf || !sf.search20) continue;
    var s = sf.search20;
    if (!Array.isArray(s.carried)) s.carried = [];

    for (j = 0; j < s.carried.length; j++) {
      var cf = flagById(b, s.carried[j]);
      if (cf) cf.seg = clampSeg20(sf.seg);
    }

    pickup20(b, sf, tick);

    var side = s.side || flagSide20(b, sf);
    var hq = (b.d20.camp && b.d20.camp[side]) || clampSeg20(sf.seg);
    if (s.phase === 'out' && clampSeg20(sf.seg) === strictSeg20(s.endSeg)) {
      s.phase = 'back';
    } else if (s.phase === 'back' && clampSeg20(sf.seg) === clampSeg20(hq)) {
      finishSearch20(b, sf, tick, '返回本阵');
    }
  }

  return crossPairs;
}

function hitWalls20(b, tick, engagedPhase) {
  if (!b.walls || !b.walls.length) return null;

  var attackers = [];
  var men = 0;
  for (var i = 0; i < b.flags.length; i++) {
    var fl = b.flags[i];
    var u = unitById(b, fl.unit);
    if (!u || !u.present || u.side !== 'A') continue;
    if (!canFight(fl, tick)) continue;
    if (engagedPhase && engagedPhase[fl.id]) continue;
    if (fl.search20) continue;
    if (fl.task !== 'attack') continue;
    if (clampSeg20(fl.seg) !== SEG_MAX20) continue;
    attackers.push(fl);
    men += num(fl.men, 0);
  }
  if (!attackers.length || men <= 0) return null;

  var wall = null;
  for (var w = 0; w < b.walls.length; w++) {
    if (num(b.walls[w].hp, 0) > 0) {
      wall = b.walls[w];
      break;
    }
  }
  if (!wall) return null;

  var dmg = Math.floor(men / 20 * (0.8 + 0.4 * rnd(b)));
  if (dmg <= 0) return null;

  var before = num(wall.hp, 0);
  var actual = Math.min(before, dmg);
  wall.hp = Math.max(0, before - actual);

  var d = dailyOf(b);
  if (d.wallsTouched.indexOf(wall.name) < 0) d.wallsTouched.push(wall.name);

  var rec = {
    tick: tick,
    day: dayOf(tick),
    phase: PHASES[phaseOf(tick)],
    kind: '城防',
    target: String(b.place || ''),
    wall: wall.name,
    before: before,
    after: wall.hp,
    damage: actual,
    status: wallStatus(wall),
    flags: attackers.map(function (f) { return f.id; }),
    men: men
  };
  b.contacts.push(rec);

  logEvent(
    b,
    wallStatus(wall) === 'broken' ? '破城防' : '攻城墙',
    '主攻' + wall.name + '：' + before + '→' + wall.hp + '（' + WALL_STATUS[wallStatus(wall)] +
      '），参攻' + attackers.length + '旗' + men + '人。',
    {
      wall: wall.name,
      before: before,
      after: wall.hp,
      status: wallStatus(wall),
      ids: rec.flags,
      men: men
    }
  );

  return rec;
}

function stepHour20(b, tick, ctx, api, engagedPhase) {
  moveCamps20(b, tick);
  var crossPairs = moveFlags20(b, tick);
  for(const f of b.flags)if(f.task==='return'&&f.seg===b.d20.camp[flagSide20(b,f)])f.task=null;
  var i;

  var groups = {};
  for (i = 0; i < b.flags.length; i++) {
    var fl = b.flags[i];
    if (!fl || !canFight(fl, tick)) continue;
    var seg = clampSeg20(fl.seg);
    if (seg == null) continue;
    var sd = flagSide20(b, fl);
    if (!sd) continue;
    if (!groups[seg]) groups[seg] = { A: [], D: [] };
    groups[seg][sd].push(fl);
  }

  for(const site of b.sites19||[]){
    const g=groups[site.segment];
    site.clash=!!(g?.A.length&&g?.D.length);
  }
  var keys = Object.keys(groups);
  for (i = 0; i < keys.length; i++) {
    var g = groups[keys[i]];
    if (g.A.length && g.D.length) {
      engage20(b, tick, '段' + keys[i], g.A, g.D, api, engagedPhase);
    }
  }

  for (i = 0; i < crossPairs.length; i++) {
    var pair = crossPairs[i];
    if (!canFight(pair[0], tick) || !canFight(pair[1], tick)) continue;
    var where = '对穿段' + pair[0].seg + '/' + pair[1].seg;
    if (flagSide20(b, pair[0]) === 'A') {
      engage20(b, tick, where, [pair[0]], [pair[1]], api, engagedPhase);
    } else {
      engage20(b, tick, where, [pair[1]], [pair[0]], api, engagedPhase);
    }
  }

  applyMajority(b, tick, '交锋后');
  checkRout20(b, tick, api);

  if (typeof raidHour20 === 'function') {
    try {
      raidHour20(b, ctx);
    } catch (e) {
      logEvent(b, '劫掠异常', 'raidHour20异常：' + (e && e.message ? e.message : e), { source: '177' });
    }
  }

  if (root.Intel20 && typeof root.Intel20.tick === 'function') {
    try {
      root.Intel20.tick(b, api);
    } catch (e) {
      logEvent(b, '情报异常', 'Intel20.tick异常：' + (e && e.message ? e.message : e), { source: 'Intel20' });
    }
  }
}

function runPhase20(b, tick, ctx, api) {
  var engagedPhase = b.d20.engaged22 || (b.d20.engaged22 = {});
  var i;
  for (i = 0; i < b.flags.length; i++) {
    if (!b.flags[i] || b.d20.sub22) continue;
    b.flags[i].engaged20 = false;
  }

  for (var h = b.d20.sub22 || 0; h < 6; h++) {
    if (b.result) break;
    if(h && !ctx.hourly22)root.Intel20?.observe(b);
    b.d20.hour = num(b.d20.hour, 0) + 1;
    stepHour20(b, tick, ctx, api, engagedPhase);
    b.d20.sub22 = h + 1;
    if (ctx.hourly22 && !b.result && h < 5) return;
  }
  b.d20.sub22 = 0;
  delete b.d20.engaged22;

  if (!b.result) {
    try {
      commandPresence(b, tick, ctx.s);
    } catch (e) {
      logEvent(b, '将领异常', 'commandPresence异常：' + (e && e.message ? e.message : e), {});
    }
  }

  if (!b.result) hitWalls20(b, tick, engagedPhase);
  if (!b.result) {
    applyMajority(b, tick, '战后');
    checkRout20(b, tick, api);
  }
  if (!b.result) checkOutcome(b, tick);
}

function nightPhase20(b, tick, ctx, api) {
  b.d20.return22 = {A:0,D:0};
  if (typeof raidNight20 === 'function') {
    try {
      raidNight20(b, ctx);
    } catch (e) {
      logEvent(b, '劫掠异常', 'raidNight20异常：' + (e && e.message ? e.message : e), { source: '177' });
    }
  }

  var list = b.flags.slice();
  var i;

  for (i = 0; i < list.length; i++) {
    var sf = list[i];
    if (sf && sf.search20) finishSearch20(b, sf, tick, '夜间回军');
  }

  for (i = 0; i < list.length; i++) {
    var fl = list[i];
    if (!fl || fl.present === false) continue;
    if (fl.lost || fl.carried20) continue;

    var home22 = flagSide20(b, fl);
    if (home22 && fl.men > 0 && unitById(b,fl.unit).present !== false) {
      fl.seg = b.d20.camp[home22];
      b.d20.return22[home22]++;
    }
    if (fl.routed20 && !fl.lost) {
      var side = flagSide20(b, fl);
      if (side) {
        fl.seg = b.d20.camp[side];
        fl.routed20 = false;
        fl.nightReturn20 = false;
        if (!fl.missed19) fl.morale = Math.max(1, num(fl.morale, 0)); else fl.routed20 = true;
        logEvent(b, '夜归', '旗' + fl.id + '夜间归回本阵段' + fl.seg + '。', {
          side: side, unit: fl.unit, ids: [fl.id]
        });
      }
    }

    fl.task = null;
    fl.target = null;
    fl.dest20 = null;
    fl.hold20 = false;
    fl.pinned20 = false;
    fl.engaged20 = false;
  }

  for(const side22 of ['A','D'])if(b.d20.move[side22]){
    (b.d20.stop22 ||= {})[side22]='入夜止步，未到目标';
  }
  b.d20.move.A = 0;
  b.d20.move.D = 0;

  if (root.Intel20 && typeof root.Intel20.night === 'function') {
    try {
      root.Intel20.night(b);
    } catch (e) {
      logEvent(b, '情报异常', 'Intel20.night异常：' + (e && e.message ? e.message : e), { source: 'Intel20' });
    }
  }

  logEvent(b, '夜归', '夜间归队：攻方' + b.d20.return22.A + '旗，守方' + b.d20.return22.D + '旗。失联旗留在原地。', {});
}

function step(b, ctx) {
  if (!b || typeof b !== 'object') return b;
  if (b.result) return b;
  ctx = isObj(ctx) ? ctx : {};
  init20(b);

  var tick = b.tick;
  var p = phaseOf(tick);

  recoverBroken(b, tick);
  dailyOf(b);
  if (p === 0) ensureMorningSnapshot(b);

  var pendingPlayer = takePending(b);
  var manualStart = {};
  var i;
  for (i = 0; i < b.units.length; i++) {
    manualStart[b.units[i].id] = !!b.units[i].manual;
  }

  var api = { order: order, log: logEvent, rnd: rnd };

  if (root.Intel20 && typeof root.Intel20.observe === 'function') {
    try {
      root.Intel20.observe(b);
    } catch (e) {
      logEvent(b, '情报异常', 'Intel20.observe异常：' + (e && e.message ? e.message : e), { source: 'Intel20' });
    }
  }

  if (!b.d20.sub22) brainPlan20(b, ctx, tick, manualStart);
  var pendingBrain = takePending(b);

  var k;
  for (k = 0; k < pendingPlayer.length; k++) {
    var q = pendingPlayer[k];
    if (!q) continue;
    if (q.reject) {
      recordRejected(b, q.raw, q.reason, q.source || 'player');
    } else if (q.cmd) {
      settleOrder(b, q.cmd, q.source || 'player', { manualStart: manualStart });
    }
  }

  for (i = 0; i < b.units.length; i++) {
    manualStart[b.units[i].id] = !!b.units[i].manual;
  }

  for (k = 0; k < pendingBrain.length; k++) {
    var qb = pendingBrain[k];
    if (!qb) continue;
    if (qb.reject) {
      recordRejected(b, qb.raw, qb.reason, qb.source || 'brain');
    } else if (qb.cmd) {
      settleOrder(b, qb.cmd, qb.source || 'brain', { manualStart: manualStart });
    }
  }

  if (!b.d20.sub22 && (p === 0 || p === 2)) {
    feedPhase(b, ctx, p);
    applyMajority(b, tick, '餐后');
    checkRout20(b, tick, api);
  }

  if (p === 1 || p === 2) {
    runPhase20(b, tick, ctx, api);
    if (b.d20.sub22 && !b.result) return b;
  }

  if (p === 3) {
    nightPhase20(b, tick, ctx, api);
    rest19(b, tick);
  }

  if (p === 3 || b.result) writeReport(b, tick);
  b.tick = tick + 1;
  return b;
}

// 须删除的旧函数（同名旧版或已废弃的旧战斗链）：
// create、join、order、validateCommand、applyValidated、describeCmd、step、canFight、activeFlags、planBrain、
// resolveCombat、resolveMain、resolveRaid、resolveEscort、executeRaid、rollContact、resolveEngagement、
// applySideLoss、hitWalls、clearTasks、discover19、flagsAtTask、markUsed、dedupeFlags、isCastleTarget。
// 保留：logEvent、rnd、pendingOf、takePending、unitById、flagById、flagsOfUnit、syncUnitMen、normalizeTarget、
// siteById、reveal19、normFlagIds、hasPendingFlag、orderRecord、recordRejected、settleOrder、recoverBroken、
// applyMajority、moraleCounts、taskQuality、exposure、groupStats、feedPhase、ensureMorningSnapshot、writeReport、
// rest19、commandPresence、sideIncap、finishBattle、checkOutcome、dayOf、phaseOf、dailyOf、wallStatus。
// battle19.js
  // 177 劫掠闭包片段：白天逐时搜寻，入夜按净人数限运。
  // 只记当日待运量，不建村仓/营仓、不跨日结转；单人运力按1人餐/人。
  var RAID20_CARRY_PER_MAN = 1;

  function raidLedger20(b) {
    var L = b.raid20;
    if (!isObj(L)) L = b.raid20 = {};
    if (!isObj(L.pending)) L.pending = {};
    return L;
  }

  function raidVillageIndex20(b, site) {
    if (site && site.v !== undefined && site.v !== null && site.v !== '') {
      var v = Number(site.v);
      if (Number.isFinite(v)) return Math.floor(v);
    }
    var m = /#v(\d+)\s*$/.exec(String(site && site.id != null ? site.id : ''));
    if (m) return Number(m[1]);
    var list = Array.isArray(b && b.sites19) ? b.sites19 : [];
    var n = 0;
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s || s.kind !== 'village') continue;
      if (s === site || String(s.id) === String(site && site.id)) return n;
      n++;
    }
    return 0;
  }

  function villageSeg20(b, site) {
    if (typeof site === 'string') site = siteById(b, site);
    if (!isObj(site)) return 1;
    var seg = Math.floor(num(site.segment, 0));
    if (seg < 1 || seg > 12) {
      var d = Math.floor(num(site.d, 0));
      if (d >= 1 && d <= 12) {
        seg = d;
      } else {
        var v = raidVillageIndex20(b, site);
        seg = 2 + 3 * (((v % 4) + 4) % 4); // v0..v3 → 2、5、8、11 段
      }
    }
    site.segment = seg;
    return seg;
  }

  function raidEffective20(b, tick, seg) {
    var out = { A: 0, D: 0 };
    for (var i = 0; i < b.flags.length; i++) {
      var f = b.flags[i];
      if (!f || f.present === false) continue;
      if (!canFight(f, tick)) continue;
      if (Math.floor(num(f.seg, -1)) !== seg) continue;
      var u = unitById(b, f.unit);
      if (!u || !u.present || (u.side !== 'A' && u.side !== 'D')) continue;
      out[u.side] += Math.max(0, Math.floor(num(f.men, 0)));
    }
    return out;
  }

  function raidSideOrder20(b, site, hour) {
    var h = (num(b.seed, 0) >>> 0) ^
      Math.imul(Math.floor(num(b.tick, 0)) + 1, 2654435761) ^
      Math.imul(Math.floor(num(hour, 0)) + 1, 2246822519);
    var s = String(site && site.id != null ? site.id : '');
    for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return ((h >>> 0) & 1) ? ['D', 'A'] : ['A', 'D'];
  }

  function raidCallSide20(b, ctx, site, side, flags, L, tick) {
    var S = root.Supply19;
    if (!S || typeof S.raid !== 'function') {
      logEvent(b, '劫掠缺口', '未接入 Supply19.raid，未执行劫掠。', {
        side: side, target: site.id, ids: flags.map(function (f) { return f.id; })
      });
      return;
    }
    if (!isObj(ctx) || !ctx.s) {
      logEvent(b, '劫掠缺口', '缺少战略状态 ctx.s，未执行劫掠。', {
        side: side, target: site.id, ids: flags.map(function (f) { return f.id; })
      });
      return;
    }

    var st;
    try {
      st = typeof S.state === 'function' ? S.state(ctx.s) : null;
    } catch (e) {
      logEvent(b, '劫掠异常', 'Supply19.state异常：' + (e && e.message ? e.message : e), {
        side: side, target: site.id
      });
      return;
    }
    if (!st || !st.servedTick) {
      logEvent(b, '劫掠缺口', 'Supply19 户册状态不可用，未执行劫掠。', {
        side: side, target: site.id
      });
      return;
    }

    var snap = [];
    var seenUnit = Object.create(null);
    var i;
    for (i = 0; i < flags.length; i++) {
      var uid = flags[i].unit;
      if (seenUnit[uid]) continue;
      seenUnit[uid] = true;
      var su = unitById(b, uid);
      if (su) snap.push({ u: su, food: su.food });
    }

    var day = dayOf(tick);
    var changed = [];
    var si = st.siteIndex ? st.siteIndex[String(b.place)] : undefined;
    if (si === undefined) {
      for (i = 0; i < st.siteIds.length; i++) {
        if (String(st.siteIds[i]) === String(b.place)) { si = i; break; }
      }
    }
    function lockToday(hid) {
      var old = st.servedTick[hid];
      if (old === tick) return;
      if (Math.floor(old / 4) === day) {
        changed.push({ hid: hid, old: old });
        st.servedTick[hid] = tick;
      }
    }
    if (si !== undefined && si !== null && si >= 0 && st.starts) {
      var a = st.starts[si];
      var z = st.starts[si + 1];
      for (var hid = a; hid < z; hid++) lockToday(hid);
      var co = st.coIndex && st.coIndex[si] ? st.coIndex[si] : [];
      for (var ci = 0; ci < co.length; ci++) lockToday(co[ci]);
    }

    var v = ((raidVillageIndex20(b, site) % 4) + 4) % 4;
    var callCtx = Object.assign({}, ctx, {
      place: b.place,
      v: v,
      missChance: 0
    });

    var res = {};
    var failed = false;
    try {
      res = S.raid(b, flags.slice(), callCtx) || {};
    } catch (e) {
      failed = true;
      logEvent(b, '劫掠异常', 'Supply19.raid异常：' + (e && e.message ? e.message : e), {
        side: side, target: site.id, ids: flags.map(function (f) { return f.id; })
      });
    } finally {
      for (i = 0; i < snap.length; i++) snap[i].u.food = snap[i].food;
      for (i = 0; i < changed.length; i++) st.servedTick[changed[i].hid] = changed[i].old;
    }
    if (failed) return;

    var found = Math.max(0, Math.floor(num(res.found, 0)));
    var food = Math.max(0, Math.floor(num(res.food, 0)));
    var bankrupt = Math.max(0, Math.floor(num(res.bankrupt, 0)));
    if (found <= 0 && food <= 0) return;

    var p = L.pending[site.id];
    if (!isObj(p)) p = L.pending[site.id] = { A: 0, D: 0 };
    p[side] = Math.max(0, Math.floor(num(p[side], 0))) + food;

    logEvent(
      b,
      '劫掠',
      SIDE_NAME[side] + '在' + (site.label || site.id) + '（' + site.id + '，段' +
        villageSeg20(b, site) + '）搜寻：交付' + found + '户，得粮' + food +
        '人餐，转待运；破产待佃' + bankrupt + '户；该侧当日累计待运' + p[side] +
        '人餐（当日同户仅一次）。',
      {
        side: side,
        unit: flags[0].unit,
        ids: flags.map(function (f) { return f.id; }),
        target: site.id,
        hour: Math.floor(num(b.d20 && b.d20.hour, 0)),
        found: found,
        food: food,
        bankrupt: bankrupt,
        pending: p[side],
        hids: Array.isArray(res.hids) ? res.hids.slice() : [],
        source: 'Supply19.raid'
      }
    );
  }

  function raidHour20(b, ctx) {
    if (!b || typeof b !== 'object' || b.result) return;
    if (!Array.isArray(b.flags)) return;
    var p = phaseOf(b.tick);
    if (p !== 1 && p !== 2) return; // 仅午、晚白昼小步

    var hour = Math.floor(num(b.d20 && b.d20.hour, 0));
    var L = raidLedger20(b);
    var callKey = String(b.tick) + ':' + p + ':' + hour;
    if (L.lastHourKey === callKey) return;
    L.lastHourKey = callKey;

    var tick = b.tick;
    var sites = Array.isArray(b.sites19) ? b.sites19 : [];
    for (var i = 0; i < sites.length; i++) {
      var site = sites[i];
      if (!site || site.kind !== 'village') continue;
      var seg = villageSeg20(b, site);
      var groups = { A: [], D: [] };
      for (var j = 0; j < b.flags.length; j++) {
        var fl = b.flags[j];
        if (!fl || fl.task !== 'raid') continue;
        if (String(fl.target) !== String(site.id)) continue;
        if (fl.present === false || num(fl.men, 0) <= 0) continue;
        if (!canFight(fl, tick)) continue;
        if (Math.floor(num(fl.seg, -1)) !== seg) continue;
        var u = unitById(b, fl.unit);
        if (!u || !u.present || (u.side !== 'A' && u.side !== 'D')) continue;
        groups[u.side].push(fl);
      }
      if (!groups.A.length && !groups.D.length) continue;

      var order = raidSideOrder20(b, site, hour);
      for (var oi = 0; oi < order.length; oi++) {
        var side = order[oi];
        if (!groups[side].length) continue;
        raidCallSide20(b, ctx, site, side, groups[side], L, tick);
        if (b.result) return;
      }
    }
  }

  function raidUnitMen20(b, u) {
    var total = 0;
    for (var i = 0; i < b.flags.length; i++) {
      var f = b.flags[i];
      if (!f || f.unit !== u.id || f.present === false) continue;
      total += Math.max(0, Math.floor(num(f.men, 0)));
    }
    if (total > 0) return total;
    return Math.max(0, Math.floor(num(u.men, 0)));
  }

  function raidCreditSide20(b, side, amount) {
    amount = Math.max(0, Math.floor(num(amount, 0)));
    if (amount <= 0) return 0;
    var units = [];
    var weights = [];
    var totalW = 0;
    var i;
    for (i = 0; i < b.units.length; i++) {
      var u = b.units[i];
      if (!u || !u.present || u.side !== side) continue;
      var w = raidUnitMen20(b, u);
      if (w <= 0) continue;
      units.push(u);
      weights.push(w);
      totalW += w;
    }
    if (!units.length || totalW <= 0) return 0;

    var parts = [];
    var assigned = 0;
    for (i = 0; i < units.length; i++) {
      var exact = amount * weights[i] / totalW;
      var base = Math.floor(exact);
      parts.push({ u: units[i], add: base, rem: exact - base });
      assigned += base;
    }
    var left = amount - assigned;
    while (left > 0) {
      var best = -1;
      for (i = 0; i < parts.length; i++) {
        if (parts[i].rem < 0) continue;
        if (best < 0 || parts[i].rem > parts[best].rem ||
            (parts[i].rem === parts[best].rem && String(parts[i].u.id) < String(parts[best].u.id))) {
          best = i;
        }
      }
      if (best < 0) break;
      parts[best].add++;
      parts[best].rem = -1;
      left--;
    }

    var credited = 0;
    for (i = 0; i < parts.length; i++) {
      if (!parts[i].add) continue;
      var oldFood = Number(parts[i].u.food);
      if (!Number.isFinite(oldFood) || oldFood < 0) oldFood = 0;
      parts[i].u.food = oldFood + parts[i].add;
      credited += parts[i].add;
    }
    return credited;
  }

  function raidNightLog20(b, site, seg, side, before, eff, net, cap, got) {
    var lost = Math.max(0, before - got);
    logEvent(
      b,
      '夜运',
      '夜运 ' + SIDE_NAME[side] + '@' + (site.label || site.id) + '（' + site.id + '，段' +
        seg + '）：待运' + before + '人餐；当地实员攻' + eff.A + '/守' + eff.D +
        '，净员' + net + '，限运' + cap + '；实到营' + got + '，未运回' + lost +
        '（散失，不结转）。',
      {
        side: side,
        target: site.id,
        segment: seg,
        pendingBefore: before,
        effective: { A: eff.A, D: eff.D },
        net: net,
        capacity: cap,
        arrived: got,
        remaining: lost,
        lost: lost,
        carryPerMan: RAID20_CARRY_PER_MAN,
        source: 'raidNight20'
      }
    );
  }

  function raidNight20(b, ctx) {
    if (!b || typeof b !== 'object' || b.result) return;
    var tick = b.tick;
    if (phaseOf(tick) !== 3) return;
    var day = dayOf(tick);
    var L = raidLedger20(b);
    if (L.settledDay === day) return;
    L.settledDay = day;

    var keys = Object.keys(L.pending || {});
    if (!keys.length) return;
    keys.sort();
    for (var ki = 0; ki < keys.length; ki++) {
      var siteId = keys[ki];
      var p = L.pending[siteId];
      var beforeA = Math.max(0, Math.floor(num(p && p.A, 0)));
      var beforeD = Math.max(0, Math.floor(num(p && p.D, 0)));
      delete L.pending[siteId];

      var site = siteById(b, siteId);
      if (!site || site.kind !== 'village') {
        logEvent(b, '夜运', '待运地点' + siteId + '已不在村点册：攻方' + beforeA +
          '、守方' + beforeD + '人餐未运（散失，不结转）。', {
          target: siteId,
          pendingA: beforeA,
          pendingD: beforeD,
          arrivedA: 0,
          arrivedD: 0,
          lostA: beforeA,
          lostD: beforeD
        });
        continue;
      }

      var seg = villageSeg20(b, site);
      var eff = raidEffective20(b, tick, seg);
      var netA = Math.max(0, eff.A - eff.D);
      var netD = Math.max(0, eff.D - eff.A);
      var capA = Math.floor(netA * RAID20_CARRY_PER_MAN);
      var capD = Math.floor(netD * RAID20_CARRY_PER_MAN);
      var wantA = Math.min(beforeA, capA);
      var wantD = Math.min(beforeD, capD);
      var gotA = wantA > 0 ? raidCreditSide20(b, 'A', wantA) : 0;
      var gotD = wantD > 0 ? raidCreditSide20(b, 'D', wantD) : 0;

      if (beforeA > 0) raidNightLog20(b, site, seg, 'A', beforeA, eff, netA, capA, gotA);
      if (beforeD > 0) raidNightLog20(b, site, seg, 'D', beforeD, eff, netD, capD, gotD);
    }
  }
  root.Battle19 = {
    create: create,
    join: join,
    order: order,
    step: step,
    retreat: retreat,
    wallStatus: wallStatus,
    phaseOf: phaseOf,
    dayOf: dayOf
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);


