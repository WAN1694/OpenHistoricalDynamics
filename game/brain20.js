// brain20.js
;(function (root) {
  'use strict';

  var VERSION = 20;
  var SIDES = ['A', 'D'];
  var TASKS = ['attack', 'guard', 'raid', 'intercept', 'escort', 'support'];
  var TASK_LABEL = {
    attack: '主攻',
    guard: '守备',
    raid: '劫掠',
    intercept: '截击',
    escort: '护送',
    support: '增援'
  };

  function isObj(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  function num(v, d) {
    var n = Number(v);
    return Number.isFinite(n) ? n : d;
  }

  function optNum(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function int(v, d) {
    var n = Number(v);
    return Number.isFinite(n) ? Math.trunc(n) : d;
  }

  function clampInt(v, lo, hi, d) {
    return Math.max(lo, Math.min(hi, int(v, d)));
  }

  function str(v) {
    return v === null || v === undefined ? '' : String(v);
  }

  function sideOf(v) {
    return isObj(v) && (v.side === 'A' || v.side === 'D') ? v.side : null;
  }

  function phaseOfTick(tick) {
    return ((int(tick, 0) % 4) + 4) % 4;
  }

  function actorOf(side) {
    return '电脑:' + side;
  }

  function segOf(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = Number(v);
    return Number.isFinite(n) ? Math.trunc(n) : null;
  }

  function isBusy(f) {
    return !!f && f.task !== null && f.task !== undefined && f.task !== '';
  }

  function strength(f) {
    return f.men * (1 + Math.max(0, f.morale));
  }

  function isActionable(f, tick, pendingMove) {
    return !!f &&
      f.present !== false &&
      f.lost !== true &&
      f.men > 0 &&
      f.morale > 0 &&
      f.brokenUntil <= tick &&
      f.cooldownUntil <= tick &&
      !isBusy(f) &&
      !pendingMove.has(f.id) &&
      f.selectable !== false &&
      f.available !== false &&
      f.returning !== true &&
      f.atCamp !== false;
  }

  function makeLog(ctx, kind, text, extra) {
    var e = {
      tick: ctx.tick,
      phase: ctx.phase,
      side: ctx.side,
      kind: kind,
      text: String(text == null ? '' : text)
    };
    if (isObj(extra)) {
      var keys = Object.keys(extra);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (k === 'tick' || k === 'phase' || k === 'side' || k === 'kind' || k === 'text') continue;
        e[k] = extra[k];
      }
    }
    return e;
  }

  function parsePending(view, side) {
    var move = new Set();
    var ration = new Map();

    function addOne(raw) {
      if (!isObj(raw)) return;
      if (raw.reject === true || raw.ok === false) return;
      var cmd = isObj(raw.cmd) ? raw.cmd : raw;
      if (!isObj(cmd)) return;
      var cs = cmd.side || raw.side;
      if ((cs === 'A' || cs === 'D') && cs !== side) return;
      var op = cmd.op === null || cmd.op === undefined ? '' : String(cmd.op);
      if (!op || op === 'auto') return;
      var ids = [];
      if (Array.isArray(cmd.ids)) ids = cmd.ids;
      else if (cmd.flagId !== null && cmd.flagId !== undefined) ids = [cmd.flagId];
      else if (cmd.id !== null && cmd.id !== undefined) ids = [cmd.id];
      for (var i = 0; i < ids.length; i++) {
        var id = str(ids[i]);
        if (!id) continue;
        if (op === 'ration') ration.set(id, clampInt(cmd.ration, 0, 2, 0));
        else if (op === 'assign' || op === 'recall') move.add(id);
      }
    }

    function consume(value, depth) {
      if (depth > 4 || value === null || value === undefined) return;
      if (Array.isArray(value)) {
        for (var i = 0; i < value.length; i++) consume(value[i], depth + 1);
        return;
      }
      if (!isObj(value)) return;
      if (value.reject === true || value.ok === false) return;
      if ((value.side === 'A' || value.side === 'D') && value.side !== side) return;
      if (isObj(value.cmd)) {
        addOne(value);
        return;
      }
      if (Array.isArray(value.orders)) {
        consume(value.orders, depth + 1);
        return;
      }
      if (Array.isArray(value.pending)) {
        consume(value.pending, depth + 1);
        return;
      }
      if (value.op !== null && value.op !== undefined) {
        addOne(value);
        return;
      }
      var keys = Object.keys(value);
      for (var j = 0; j < keys.length; j++) {
        var k = keys[j];
        if (k === 'A' && side !== 'A') continue;
        if (k === 'D' && side !== 'D') continue;
        if (k === 'status' || k === 'reason') continue;
        var child = value[k];
        if (Array.isArray(child) || isObj(child)) consume(child, depth + 1);
      }
    }

    consume(view && view.pending, 0);
    return { move: move, ration: ration };
  }

  function normalizeEnemies(view) {
    var out = [];
    var bySeg = new Map();
    var arr = Array.isArray(view && view.enemies) ? view.enemies : [];
    for (var i = 0; i < arr.length; i++) {
      var e = arr[i];
      if (!isObj(e)) continue;
      var segment = segOf(e.segment);
      if (segment === null) continue;
      var count = Math.max(0, Math.floor(num(e.count, 0)));
      if (count <= 0) continue;
      var observed = optNum(e.observedHour);
      var prev = bySeg.get(segment);
      if (!prev) {
        var rec = { segment: segment, count: count, observedHour: observed };
        bySeg.set(segment, rec);
        out.push(rec);
      } else if (observed !== null && (prev.observedHour === null || observed >= prev.observedHour)) {
        prev.count = count;
        prev.observedHour = observed;
      } else if (observed === null && prev.observedHour === null) {
        prev.count = Math.max(prev.count, count);
      }
    }
    out.sort(function (a, b) { return a.segment - b.segment; });
    return out;
  }

  function normalizeView(view) {
    if (!isObj(view)) return null;
    var side = sideOf(view);
    if (!side) return null;

    var tick = int(view.tick, 0);
    var phase = phaseOfTick(tick);
    var hour = optNum(view.hour);
    var place = view.place === null || view.place === undefined ? '' : String(view.place);
    var campSeg = segOf(isObj(view.camp) ? view.camp.segment : null);

    var walls = [];
    var rawWalls = Array.isArray(view.walls) ? view.walls : [];
    for (var wi = 0; wi < rawWalls.length; wi++) {
      var w = rawWalls[wi];
      if (!isObj(w)) continue;
      walls.push({
        name: str(w.name),
        hp: num(w.hp, 0),
        max: num(w.max, 0)
      });
    }

    var units = [];
    var unitsById = new Map();
    var rawUnits = Array.isArray(view.units) ? view.units : [];
    for (var ui = 0; ui < rawUnits.length; ui++) {
      var uraw = rawUnits[ui];
      if (!isObj(uraw)) continue;
      if (uraw.side !== null && uraw.side !== undefined && uraw.side !== side) continue;
      var uid = str(uraw.id);
      if (!uid || unitsById.has(uid)) continue;
      var foodNum = optNum(uraw.food);
      var unit = {
        id: uid,
        side: side,
        manual: uraw.manual === true,
        foodKnown: foodNum !== null,
        food: foodNum === null ? 0 : Math.max(0, foodNum),
        men: Math.max(0, num(uraw.men, 0))
      };
      units.push(unit);
      unitsById.set(uid, unit);
    }

    if (!units.length && Array.isArray(view.flags)) {
      for (var fi0 = 0; fi0 < view.flags.length; fi0++) {
        var fraw0 = view.flags[fi0];
        if (!isObj(fraw0)) continue;
        if (fraw0.side !== null && fraw0.side !== undefined && fraw0.side !== side) continue;
        var uid0 = str(fraw0.unit);
        if (!uid0 || unitsById.has(uid0)) continue;
        var created = {
          id: uid0,
          side: side,
          manual: false,
          foodKnown: false,
          food: 0,
          men: 0
        };
        units.push(created);
        unitsById.set(uid0, created);
      }
    }

    var flags = [];
    var flagsById = new Map();
    var flagsByUnit = new Map();
    var rawFlags = Array.isArray(view.flags) ? view.flags : [];
    for (var fi = 0; fi < rawFlags.length; fi++) {
      var raw = rawFlags[fi];
      if (!isObj(raw)) continue;
      if (raw.side !== null && raw.side !== undefined && raw.side !== side) continue;
      if (raw.observed === true) continue;
      var fid = str(raw.id);
      if (!fid || flagsById.has(fid)) continue;
      var fuid = str(raw.unit);
      if (!unitsById.has(fuid)) continue;
      var menRaw = raw.men !== undefined && raw.men !== null ? raw.men : raw.menKnown;
      var flag = {
        id: fid,
        unit: fuid,
        side: side,
        men: Math.max(0, num(menRaw, 0)),
        morale: num(raw.morale, 2),
        ration: clampInt(raw.ration, 0, 2, 2),
        task: raw.task === null || raw.task === undefined || raw.task === '' ? null : String(raw.task),
        target: raw.target === null || raw.target === undefined || raw.target === '' ? null : String(raw.target),
        present: raw.present !== false,
        lost: raw.lost === true,
        seg: segOf(raw.seg !== undefined ? raw.seg : (raw.segment !== undefined ? raw.segment : raw.pos)),
        brokenUntil: num(raw.brokenUntil, 0),
        cooldownUntil: num(raw.cooldownUntil, 0),
        returning: raw.returning === true,
        atCamp: raw.atCamp === true ? true : (raw.atCamp === false ? false : null),
        selectable: raw.selectable !== false,
        available: raw.available !== false
      };
      flags.push(flag);
      flagsById.set(fid, flag);
      if (!flagsByUnit.has(fuid)) flagsByUnit.set(fuid, []);
      flagsByUnit.get(fuid).push(flag);
    }

    var sites = [];
    var sitesById = new Map();
    var rawSites = Array.isArray(view.sites) ? view.sites : [];
    for (var si = 0; si < rawSites.length; si++) {
      var sraw = rawSites[si];
      if (!isObj(sraw)) continue;
      var sid = str(sraw.id);
      if (!sid || sitesById.has(sid)) continue;
      var kind = sraw.kind === null || sraw.kind === undefined ? '' : String(sraw.kind);
      if (!kind) kind = sraw.v === null || sraw.v === undefined ? 'field' : 'village';
      var site = {
        id: sid,
        kind: kind,
        label: sraw.label === null || sraw.label === undefined ? sid : String(sraw.label),
        segment: segOf(sraw.segment !== undefined ? sraw.segment : (sraw.seg !== undefined ? sraw.seg : sraw.pos)),
        clash: sraw.clash === true,
        v: sraw.v
      };
      sites.push(site);
      sitesById.set(sid, site);
    }

    return {
      side: side,
      tick: tick,
      hour: hour,
      phase: phase,
      place: place,
      campSeg: campSeg,
      walls: walls,
      units: units,
      unitsById: unitsById,
      flags: flags,
      flagsById: flagsById,
      flagsByUnit: flagsByUnit,
      sites: sites,
      sitesById: sitesById,
      enemies: normalizeEnemies(view),
      pending: parsePending(view, side)
    };
  }

  function topLayer(ctx) {
    var side = ctx.side;
    var tick = ctx.tick;
    var phase = ctx.phase;
    var actor = actorOf(side);
    var goalsByUnit = new Map();
    var demands = [];
    var unmet = [];
    var logs = [];
    var seq = 0;

    var units = ctx.units
      .filter(function (u) { return u.manual !== true; })
      .sort(function (a, b) { return a.id.localeCompare(b.id); });

    for (var ui = 0; ui < units.length; ui++) {
      goalsByUnit.set(units[ui].id, []);
    }

    var capacities = new Map();
    var totalReady = 0;
    for (var ci = 0; ci < units.length; ci++) {
      var cu = units[ci];
      var cap = 0;
      var cflags = ctx.flagsByUnit.get(cu.id) || [];
      for (var cfi = 0; cfi < cflags.length; cfi++) {
        if (isActionable(cflags[cfi], tick, ctx.pending.move)) cap++;
      }
      capacities.set(cu.id, cap);
      totalReady += cap;
    }

    if (phase === 3) {
      logs.push(makeLog(ctx, 'wait', '夜间不下派；仅保留已过期支援撤回与配粮核对。', {
        scope: 'top',
        actor: actor
      }));
      return { goalsByUnit: goalsByUnit, demands: demands, unmet: unmet, logs: logs, totalReady: totalReady };
    }

    if (!units.length) {
      logs.push(makeLog(ctx, 'wait', '无受电脑指挥的部曲，本阶段不决策。', {
        scope: 'top',
        actor: actor
      }));
      return { goalsByUnit: goalsByUnit, demands: demands, unmet: unmet, logs: logs, totalReady: totalReady };
    }

    function addDemand(code, task, target, priority, desired, reason) {
      if (TASKS.indexOf(task) < 0) return;
      var tgt = target === null || target === undefined ? '' : String(target);
      if (!tgt) return;
      var des = Math.max(0, int(desired, 0));
      if (des <= 0) return;
      demands.push({
        code: code || task,
        task: task,
        target: tgt,
        priority: num(priority, 0),
        desired: des,
        reason: String(reason || ''),
        _i: seq++
      });
    }

    var mainTarget = ctx.place;
    var mainTask = side === 'A' ? 'attack' : 'guard';
    var intact = 0;
    for (var wi = 0; wi < ctx.walls.length; wi++) {
      if (ctx.walls[wi].hp > 0) intact++;
    }

    var nearCampFlags = 0;
    if (ctx.campSeg !== null) {
      for (var ei = 0; ei < ctx.enemies.length; ei++) {
        var en = ctx.enemies[ei];
        if (Math.abs(en.segment - ctx.campSeg) <= 2) nearCampFlags += en.count;
      }
    }

    // 主需求始终指向战场据点 place。敌旗计数只表示该段旗数，绝不当作敌本阵。
    var mainDesired = totalReady > 0 ? Math.max(1, Math.ceil(totalReady * 0.6)) : 0;
    if (side === 'D' && nearCampFlags > 0) mainDesired = totalReady;
    addDemand(
      'main', mainTask, mainTarget, 100, mainDesired,
      (side === 'A' ? '主攻' : '守备') + '据点' + (mainTarget || '') +
        (intact > 0 ? '，尚有' + intact + '层城防' : '，野战')
    );

    // A 本阵±2段有敌旗计数：留兵守营；只作威胁估计，不判断敌本阵。
    if (side === 'A' && ctx.campSeg !== null && nearCampFlags > 0) {
      var guardNeed = Math.min(2, Math.max(1, Math.ceil(nearCampFlags / 2)));
      addDemand(
        'campGuard', 'guard', mainTarget, 116, guardNeed,
        '本阵±2段已报敌旗' + nearCampFlags + '面（仅计数），留兵守营'
      );
    }

    // 已知村落段有敌旗计数：派旗截击。目标仍为村落 site.id，不把段号或计数当敌本阵。
    var villageBySegment = new Map();
    for (var si = 0; si < ctx.sites.length; si++) {
      var s = ctx.sites[si];
      if (s.kind !== 'village' || s.segment === null) continue;
      if (!villageBySegment.has(s.segment)) villageBySegment.set(s.segment, []);
      villageBySegment.get(s.segment).push(s);
    }

    var interceptTargets = new Set();
    for (var ej = 0; ej < ctx.enemies.length; ej++) {
      var enemy = ctx.enemies[ej];
      var list = villageBySegment.get(enemy.segment) || [];
      for (var li = 0; li < list.length; li++) {
        var vs = list[li];
        if (vs.clash === true) continue;
        if (interceptTargets.has(vs.id)) continue;
        interceptTargets.add(vs.id);
        var near = ctx.campSeg !== null && Math.abs(enemy.segment - ctx.campSeg) <= 3;
        var need = Math.min(2, Math.max(1, Math.ceil(enemy.count / 2)));
        addDemand(
          'intercept', 'intercept', vs.id, near ? 122 : 118, need,
          '已报段' + enemy.segment + '有敌旗' + enemy.count + '面（计数，非本阵），' +
            vs.label + '受威胁，派旗截击'
        );
        break;
      }
    }

    for (var sj = 0; sj < ctx.sites.length; sj++) {
      var clashSite = ctx.sites[sj];
      if (clashSite.clash !== true) continue;
      addDemand('support', 'support', clashSite.id, 96, 1, clashSite.label + '仍有交锋，派旗增援');
    }

    if (totalReady >= 3) {
      addDemand('raid', 'raid', mainTarget, 60, 1, '有余力时搜寻并劫掠村户');
    }

    var raidSites = new Set();
    for (var rfi = 0; rfi < ctx.flags.length; rfi++) {
      var rflag = ctx.flags[rfi];
      if (rflag.task !== 'raid' || !rflag.target || rflag.target === mainTarget) continue;
      var rs = ctx.sitesById.get(rflag.target);
      if (rs && rs.kind === 'village') raidSites.add(rs.id);
    }
    var raidIds = Array.from(raidSites).sort();
    for (var ri = 0; ri < raidIds.length; ri++) {
      addDemand('escort', 'escort', raidIds[ri], 55, 1, '护送已派出的掠夺旗');
    }

    var orderedDemands = demands.slice().sort(function (a, b) {
      return b.priority - a.priority || a._i - b._i;
    });
    var orderedUnits = units.slice().sort(function (a, b) {
      var ca = capacities.get(a.id) || 0;
      var cb = capacities.get(b.id) || 0;
      return cb - ca || a.id.localeCompare(b.id);
    });

    for (var di = 0; di < orderedDemands.length; di++) {
      var d = orderedDemands[di];
      var left = d.desired;
      var got = 0;
      for (var oj = 0; oj < orderedUnits.length; oj++) {
        if (left <= 0) break;
        var ou = orderedUnits[oj];
        var ocap = capacities.get(ou.id) || 0;
        if (ocap <= 0) continue;
        var take = Math.min(ocap, left);
        goalsByUnit.get(ou.id).push({
          unit: ou.id,
          task: d.task,
          target: d.target,
          quota: take,
          priority: d.priority,
          reason: d.reason,
          code: d.code
        });
        capacities.set(ou.id, ocap - take);
        left -= take;
        got += take;
      }
      if (left > 0) {
        var miss = {
          scope: 'top',
          side: side,
          code: d.code,
          task: d.task,
          target: d.target,
          need: d.desired,
          allocated: got,
          reason: totalReady === 0 ? '无空闲可用旗' : '可用旗不足'
        };
        unmet.push(miss);
        logs.push(makeLog(
          ctx, 'unmet',
          '未满足：' + (TASK_LABEL[d.task] || d.task) + '@' + d.target +
            '（需' + d.desired + '旗，派' + got + '旗，' + miss.reason + '）。',
          miss
        ));
      }
    }

    return { goalsByUnit: goalsByUnit, demands: demands, unmet: unmet, logs: logs, totalReady: totalReady };
  }

  function allocateRations(unit, flags, pendingRation, priorityFlags) {
    var targets = new Map();
    var eligible = [];
    var fixedCost = 0;
    var i;

    for (i = 0; i < flags.length; i++) {
      var f = flags[i];
      if (f.present === false || f.lost === true || f.men <= 0) continue;
      if (pendingRation.has(f.id)) {
        fixedCost += clampInt(pendingRation.get(f.id), 0, 2, 0) * f.men;
        continue;
      }
      eligible.push(f);
    }

    var food = Math.max(0, unit.food);
    var budget = Math.max(0, Math.floor(food - fixedCost));
    var sumMen = 0;
    var minMen = Infinity;
    for (i = 0; i < eligible.length; i++) {
      sumMen += eligible[i].men;
      if (eligible[i].men < minMen) minMen = eligible[i].men;
    }
    if (!eligible.length) {
      return {
        targets: targets, mode: 'none', fed: 0, zero: 0,
        eligibleCount: 0, sumMen: 0, minMen: 0, budget: budget, fixedCost: fixedCost
      };
    }
    if (budget <= 0) {
      for (i = 0; i < eligible.length; i++) targets.set(eligible[i].id, 0);
      return {
        targets: targets, mode: 'zero', fed: 0, zero: eligible.length,
        eligibleCount: eligible.length, sumMen: sumMen, minMen: minMen,
        budget: budget, fixedCost: fixedCost
      };
    }
    if (budget >= sumMen * 2) {
      for (i = 0; i < eligible.length; i++) targets.set(eligible[i].id, 2);
      return {
        targets: targets, mode: 'full', fed: eligible.length, zero: 0,
        eligibleCount: eligible.length, sumMen: sumMen, minMen: minMen,
        budget: budget, fixedCost: fixedCost, cost: sumMen * 2
      };
    }
    if (budget >= sumMen) {
      for (i = 0; i < eligible.length; i++) targets.set(eligible[i].id, 1);
      return {
        targets: targets, mode: 'limited', fed: eligible.length, zero: 0,
        eligibleCount: eligible.length, sumMen: sumMen, minMen: minMen,
        budget: budget, fixedCost: fixedCost, cost: sumMen
      };
    }

    var sorted = eligible.slice().sort(function (a, b) {
      var pa = isBusy(a) || priorityFlags.has(a.id) ? 0 : 1;
      var pb = isBusy(b) || priorityFlags.has(b.id) ? 0 : 1;
      return pa - pb || a.men - b.men || a.id.localeCompare(b.id);
    });

    var rem = budget;
    var fed = 0;
    var zero = 0;
    var cost = 0;
    for (i = 0; i < sorted.length; i++) {
      var sf = sorted[i];
      if (sf.men > 0 && sf.men <= rem) {
        targets.set(sf.id, 1);
        rem -= sf.men;
        cost += sf.men;
        fed++;
      } else {
        targets.set(sf.id, 0);
        zero++;
      }
    }
    var mode = zero > 0 ? (fed > 0 ? 'partial' : 'zero') : 'limited';
    return {
      targets: targets,
      mode: mode,
      fed: fed,
      zero: zero,
      eligibleCount: eligible.length,
      sumMen: sumMen,
      minMen: minMen,
      budget: budget,
      fixedCost: fixedCost,
      cost: cost
    };
  }

  function lowerUnit(ctx, unit, goals) {
    var side = ctx.side;
    var uid = unit.id;
    var now = ctx.tick;
    var phase = ctx.phase;
    var actor = actorOf(side);
    var orders = [];
    var logs = [];
    var unmet = [];
    var unitFlags = (ctx.flagsByUnit.get(uid) || []).slice();
    var pendingMove = ctx.pending.move;
    var pendingRation = ctx.pending.ration;
    var used = new Set();
    var assignedNow = new Set();
    var starving = unit.foodKnown && unit.food <= 0;
    var goalList = Array.isArray(goals) ? goals : [];
    var i;

    function log(kind, text, extra) {
      logs.push(makeLog(ctx, kind, text, Object.assign({ scope: 'unit', unit: uid }, extra || {})));
    }

    // 1) 撤回：支援目标已无交锋；断粮收队。
    for (i = 0; i < unitFlags.length; i++) {
      var f = unitFlags[i];
      if (f.present === false || f.lost === true || f.returning === true) continue;
      if (used.has(f.id) || pendingMove.has(f.id)) continue;
      if (f.task === 'support') {
        var site = f.target ? ctx.sitesById.get(f.target) : null;
        if (!site || site.clash !== true) {
          orders.push({ unit: uid, ids: [f.id], op: 'recall', actor: actor });
          used.add(f.id);
          log('recall', '旗' + f.id + '原支援处已无交锋，撤回。', {
            flag: f.id,
            reason: '原处已无交锋'
          });
        }
      }
    }

    if (starving) {
      for (i = 0; i < unitFlags.length; i++) {
        var sf = unitFlags[i];
        if (sf.present === false || sf.lost === true || sf.returning === true) continue;
        if (used.has(sf.id) || pendingMove.has(sf.id)) continue;
        if (!isBusy(sf)) continue;
        orders.push({ unit: uid, ids: [sf.id], op: 'recall', actor: actor });
        used.add(sf.id);
        log('recall', '断粮，旗' + sf.id + '撤回。', {
          flag: sf.id,
          reason: '断粮收队'
        });
      }
    }

    // 2) 派令：夜晚不派，断粮不派。
    if (phase === 3) {
      for (i = 0; i < goalList.length; i++) {
        var ng = goalList[i];
        unmet.push({
          scope: 'unit',
          task: ng && ng.task || null,
          target: ng && ng.target || null,
          need: ng ? ng.quota : 0,
          allocated: 0,
          reason: '夜间不派新任务',
          code: ng && ng.code || null
        });
      }
    } else if (starving) {
      for (i = 0; i < goalList.length; i++) {
        var sg = goalList[i];
        var sm = {
          scope: 'unit',
          task: sg && sg.task || null,
          target: sg && sg.target || null,
          need: sg ? sg.quota : 0,
          allocated: 0,
          reason: '断粮，未派旗',
          code: sg && sg.code || null
        };
        unmet.push(sm);
        log(
          'unmet',
          '断粮未派：' + (TASK_LABEL[sm.task] || sm.task || '') + '@' + (sm.target || '') +
            '（需' + sm.need + '旗）。',
          sm
        );
      }
    } else {
      var pool = unitFlags.filter(function (f) {
        return isActionable(f, now, pendingMove) && !used.has(f.id);
      });
      pool.sort(function (a, b) {
        return strength(b) - strength(a) || a.id.localeCompare(b.id);
      });

      var pi = 0;
      for (i = 0; i < goalList.length; i++) {
        var g = goalList[i];
        var quota = Math.max(0, int(g && g.quota, 0));
        if (quota <= 0) continue;
        var task = g && g.task !== null && g.task !== undefined ? String(g.task) : '';
        var target = g && g.target !== null && g.target !== undefined ? String(g.target) : '';
        if (TASKS.indexOf(task) < 0 || !target) {
          var bad = {
            scope: 'unit',
            task: task || null,
            target: target || null,
            need: quota,
            allocated: 0,
            reason: '任务或目标无效',
            code: g && g.code || null
          };
          unmet.push(bad);
          log('unmet', '部曲未满足：任务或目标无效。', bad);
          continue;
        }

        var done = 0;
        while (done < quota && pi < pool.length) {
          var pf = pool[pi++];
          if (!pf || used.has(pf.id) || pendingMove.has(pf.id) ||
              !isActionable(pf, now, pendingMove)) continue;
          orders.push({
            unit: uid,
            ids: [pf.id],
            op: 'assign',
            task: task,
            target: target,
            actor: actor
          });
          used.add(pf.id);
          assignedNow.add(pf.id);
          done++;
          log(
            'assign',
            '派旗' + pf.id + ' → ' + (TASK_LABEL[task] || task) + '@' + target +
              '（' + (g.reason || '奉上级目标') + '）。',
            { flag: pf.id, task: task, target: target, reason: g.reason || '' }
          );
        }

        if (done < quota) {
          var miss = {
            scope: 'unit',
            task: task,
            target: target,
            need: quota,
            allocated: done,
            reason: '可行动旗不足',
            code: g.code || null
          };
          unmet.push(miss);
          log(
            'unmet',
            '部曲未满足：' + (TASK_LABEL[task] || task) + '@' + target +
              '（需' + quota + '旗，派' + done + '旗）。',
            miss
          );
        }
      }
    }

    // 3) 配粮：按实员逐旗发得起的整餐，绝不因总量不足把全部旗一起归零。
    if (unit.foodKnown) {
      var alloc = allocateRations(unit, unitFlags, pendingRation, assignedNow);
      for (i = 0; i < unitFlags.length; i++) {
        var rf = unitFlags[i];
        if (rf.present === false || rf.lost === true || rf.men <= 0) continue;
        if (pendingRation.has(rf.id)) continue;
        if (!alloc.targets.has(rf.id)) continue;
        var rationTarget = alloc.targets.get(rf.id);
        if (rationTarget === rf.ration) continue;
        orders.push({
          unit: uid,
          ids: [rf.id],
          op: 'ration',
          ration: rationTarget,
          actor: actor
        });
      }

      if (alloc.mode === 'partial') {
        log(
          'ration',
          '配粮不足：' + alloc.fed + '旗限一餐，' + alloc.zero + '旗停发（粮' +
            unit.food + '，全一餐需' + alloc.sumMen + '）。',
          { reason: '限餐/停发', fed: alloc.fed, zero: alloc.zero, food: unit.food }
        );
      } else if (alloc.mode === 'zero') {
        log(
          'ration',
          '库存不足：' + alloc.eligibleCount + '旗均无完整一餐可发（粮' +
            unit.food + '，最小整旗需' + alloc.minMen + '）。',
          { reason: '库存不足', fed: 0, zero: alloc.eligibleCount, food: unit.food }
        );
      } else if (alloc.mode === 'limited') {
        log(
          'ration',
          '配粮限餐：' + alloc.fed + '旗各一餐（粮' + unit.food + '不足全两餐）。',
          { reason: '限餐', fed: alloc.fed, zero: 0, food: unit.food }
        );
      }
    }

    return { orders: orders, logs: logs, unmet: unmet };
  }

  // 纯决策入口：只能接收 Intel20.view 遮蔽视图，不接触 b、Intel20 或命令接口。
  function decide(view) {
    var ctx = normalizeView(view);
    if (!ctx) {
      return {
        side: null,
        tick: 0,
        hour: null,
        phase: 3,
        orders: [],
        log: [{
          scope: 'view',
          kind: 'error',
          text: 'Brain20.decide 需要合法的 Intel20.view 遮蔽视图。'
        }],
        unmet: []
      };
    }

    var top = topLayer(ctx);
    var orders = [];
    var log = top.logs.slice();
    var unmet = top.unmet.slice();

    var units = ctx.units.slice().sort(function (a, b) {
      return a.id.localeCompare(b.id);
    });

    for (var i = 0; i < units.length; i++) {
      var u = units[i];
      if (u.manual === true) continue;
      var goals = top.goalsByUnit.get(u.id) || [];
      var low = lowerUnit(ctx, u, goals);
      var oj;
      for (oj = 0; oj < low.orders.length; oj++) orders.push(low.orders[oj]);
      var lj;
      for (lj = 0; lj < low.logs.length; lj++) log.push(low.logs[lj]);
      var uj;
      for (uj = 0; uj < low.unmet.length; uj++) unmet.push(low.unmet[uj]);
    }

    return {
      side: ctx.side,
      tick: ctx.tick,
      hour: ctx.hour,
      phase: ctx.phase,
      orders: orders,
      log: log,
      unmet: unmet
    };
  }

  function logExtra(entry, side) {
    var extra = {
      side: side,
      actor: actorOf(side),
      source: 'Brain20'
    };
    if (!isObj(entry)) return extra;
    var keys = ['scope', 'unit', 'flag', 'task', 'target', 'need', 'allocated', 'reason', 'code', 'food', 'fed', 'zero'];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (entry[k] !== undefined && entry[k] !== null) extra[k] = entry[k];
    }
    return extra;
  }

  // 总入口：只取双方遮蔽视图，调用 decide，再按原 order(b,cmd) 格式转交命令。
  function plan(b, ctx, api) {
    var out = { sides: {}, orders: [], rejected: [], log: [] };
    if (!api || typeof api.order !== 'function') return out;

    var I = root.Intel20;
    function safeLog(kind, text, extra) {
      if (typeof api.log !== 'function') return;
      try {
        api.log(b, kind, text, extra || {});
      } catch (_) {}
    }

    if (!I || typeof I.view !== 'function') {
      safeLog('电脑缺口', '未接入 Intel20.view，Brain20不决策。', { source: 'Brain20' });
      return out;
    }

    // 两侧先取视图、先决策，再统一下令；避免先下的一侧影响另一侧本阶段所见。
    var prepared = [];
    for (var si = 0; si < SIDES.length; si++) {
      var side = SIDES[si];
      var view = null;
      try {
        view = I.view(b, side);
      } catch (e) {
        safeLog('电脑异常', 'Intel20.view(' + side + ')异常：' + (e && e.message ? e.message : e), {
          side: side,
          source: 'Brain20'
        });
        continue;
      }
      if (!view) continue;

      var dec = null;
      try {
        dec = root.Brain20.decide(view);
      } catch (e2) {
        safeLog('电脑异常', 'Brain20.decide(' + side + ')异常：' + (e2 && e2.message ? e2.message : e2), {
          side: side,
          source: 'Brain20'
        });
        continue;
      }
      if (!dec || dec.side !== side) {
        safeLog('电脑异常', 'Brain20.decide(' + side + ')返回的side不一致，跳过。', {
          side: side,
          source: 'Brain20'
        });
        continue;
      }
      prepared.push({ side: side, dec: dec });
    }

    for (var pi = 0; pi < prepared.length; pi++) {
      var item = prepared[pi];
      var ps = item.side;
      var pd = item.dec;
      out.sides[ps] = pd;

      var logs = Array.isArray(pd.log) ? pd.log : [];
      for (var li = 0; li < logs.length; li++) {
        var entry = logs[li];
        if (!isObj(entry)) continue;
        out.log.push(entry);
        safeLog('电脑', entry.text === null || entry.text === undefined ? '' : String(entry.text), logExtra(entry, ps));
      }

      var orders = Array.isArray(pd.orders) ? pd.orders : [];
      for (var oi = 0; oi < orders.length; oi++) {
        var cmd = orders[oi];
        if (!isObj(cmd)) continue;
        var res = null;
        var threw = false;
        try {
          res = api.order(b, cmd);
        } catch (e3) {
          threw = true;
          res = {
            ok: false,
            reason: 'Brain20转交命令异常：' + (e3 && e3.message ? e3.message : e3)
          };
        }
        out.orders.push(cmd);
        if (threw || !res || res.ok !== true) {
          out.rejected.push({
            side: ps,
            cmd: cmd,
            reason: res && res.reason ? String(res.reason) : '未知拒因'
          });
          if (threw) {
            safeLog('电脑异常', 'Brain20转交命令异常：' + (res && res.reason || ''), {
              side: ps,
              source: 'Brain20'
            });
          }
        }
      }
    }

    return out;
  }

  function topPlan(view) {
    var ctx = normalizeView(view);
    if (!ctx) return null;
    var top = topLayer(ctx);
    var goals = {};
    for (var i = 0; i < ctx.units.length; i++) {
      var u = ctx.units[i];
      if (u.manual === true) continue;
      var list = top.goalsByUnit.get(u.id) || [];
      goals[u.id] = list.map(function (g) {
        return {
          unit: g.unit,
          task: g.task,
          target: g.target,
          quota: g.quota,
          priority: g.priority,
          reason: g.reason,
          code: g.code
        };
      });
    }
    return {
      side: ctx.side,
      tick: ctx.tick,
      hour: ctx.hour,
      phase: ctx.phase,
      totalReady: top.totalReady,
      demands: top.demands.map(function (d) {
        return {
          code: d.code,
          task: d.task,
          target: d.target,
          priority: d.priority,
          desired: d.desired,
          reason: d.reason
        };
      }),
      goalsByUnit: goals,
      unmet: top.unmet.map(function (x) { return Object.assign({}, x); }),
      log: top.logs.slice()
    };
  }

  root.Brain20 = {
    VERSION: VERSION,
    plan: plan,
    decide: decide,
    topPlan: topPlan
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
