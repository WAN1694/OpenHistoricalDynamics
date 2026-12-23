;(function (root) {
  'use strict';

  const SIDES = ['A', 'D'];
  const TASKS = ['attack', 'guard', 'raid', 'intercept', 'escort', 'support'];
  const WALL_ORDER = Object.freeze({ '栅': 0, '内城': 1, '天守': 2 });
  const TASK_LABEL = Object.freeze({
    attack: '主攻', guard: '守备', raid: '掠夺',
    intercept: '截击', escort: '护送', support: '增援'
  });

  const isObj = v => v !== null && typeof v === 'object';
  const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
  const int = (v, d = 0) => Math.trunc(num(v, d));
  const clampInt = (v, lo, hi, d = 0) => Math.max(lo, Math.min(hi, int(v, d)));
  const phaseOf = tick => ((int(tick) % 4) + 4) % 4;
  const otherSide = side => side === 'A' ? 'D' : side === 'D' ? 'A' : null;
  const label = task => TASK_LABEL[task] || String(task || '待命');

  function clone(v) {
    if (Array.isArray(v)) return v.map(clone);
    if (isObj(v)) {
      const out = {};
      for (const k of Object.keys(v)) out[k] = clone(v[k]);
      return out;
    }
    return v;
  }

  function optNum(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  // 只接受“已报接触”。不接受敌方当段任务、目标等未执行意图字段。
  // 约定形状：
  // { tick, kind:'contact'|'sighting'|'reported-contact', side:'A'|'D',
  //   enemyFlag, enemySide, activity?, target?, men?, morale? }
  function extractContacts(b, side) {
    const now = int(b.tick);
    const found = new Map();

    const consider = r => {
      if (!isObj(r)) return;
      const kind = r.kind ?? r.type ?? r.event;
      if (kind !== 'contact' && kind !== 'sighting' && kind !== 'reported-contact') return;

      const observer = r.observerSide ?? r.side ?? r.forSide;
      if (observer !== side) return;

      const raw = r.enemyFlag ?? r.enemyId ?? r.enemy ?? r.flagId;
      const enemyId = isObj(raw) ? raw.id : raw;
      if (enemyId === null || enemyId === undefined || enemyId === '') return;

      const enemySide = r.enemySide ?? otherSide(side);
      if (enemySide !== 'A' && enemySide !== 'D') return;
      if (enemySide === side) return;

      const rtick = r.tick === null || r.tick === undefined ? now : int(r.tick, now);
      if (rtick > now) return;

      const id = String(enemyId);
      const prev = found.get(id);
      if (prev && prev.tick > rtick) return;

      const activityRaw = r.activity ?? r.observedTask ?? r.reportedTask;
      const activity = typeof activityRaw === 'string' && activityRaw ? activityRaw : null;
      const targetRaw = r.observedTarget ?? r.reportedTarget ?? r.target;

      found.set(id, {
        id,
        side: enemySide,
        activity,
        target: targetRaw === null || targetRaw === undefined || targetRaw === ''
          ? null : String(targetRaw),
        men: optNum(r.men),
        morale: optNum(r.morale),
        tick: rtick
      });
    };

    for(const r of b.contacts||[]){
      if (r.tick < now-3) continue;
      for(const id of r[otherSide(side)]?.flags||[]) consider({kind:'contact',side,tick:r.tick,enemyFlag:id,target:r.target});
    }
    for(const r of b.log||[]){
      if (r.tick < now-2 || r.kind!=='劫掠' || !r.found || r.side!==otherSide(side)) continue;
      for(const id of r.ids||[]) consider({kind:'contact',side,tick:r.tick,enemyFlag:id,target:r.target,activity:'raid'});
    }
    if (Array.isArray(b.reports)) for (const r of b.reports) consider(r);
    if (Array.isArray(b.log)) for (const r of b.log) consider(r);

    return Array.from(found.values()).sort((a, b) =>
      a.id < b.id ? -1 : a.id > b.id ? 1 : 0
    );
  }

  function visibleReport(r, side, now) {
    if (!isObj(r)) return false;
    const audience = r.side ?? r.forSide ?? r.observerSide;
    if (audience && audience !== side && audience !== 'public' && audience !== 'all') return false;
    if (r.private && r.private !== side) return false;
    if (r.tick !== null && r.tick !== undefined && int(r.tick, now) > now) return false;
    return true;
  }

  function visibleLog(e, side, now) {
    if (!isObj(e)) return false;
    const audience = e.audience ?? e.side ?? e.forSide;
    if (audience && audience !== side && audience !== 'public' && audience !== 'all') return false;
    if (e.private && e.private !== side) return false;
    if (e.tick !== null && e.tick !== undefined && int(e.tick, now) > now) return false;
    return true;
  }

  function reportForView(r) {
    const out = clone(r);
    for (const k of ['orders', 'plan', 'intent', 'enemyIntent', 'enemyPlan', 'ai']) {
      if (Object.prototype.hasOwnProperty.call(out, k)) delete out[k];
    }
    return out;
  }

  // 同结构脱敏投影：保留 b 的顶层键；seed=null，snapshots 不暴露。
  // 己方单位/旗完整；敌方只出现“已报接触”的旗，且 task 留空，仅保留 activity。
  function view(b, side) {
    if (!b || typeof b !== 'object') return null;
    if (side !== 'A' && side !== 'D') {
      throw new RangeError('Brain19.view: side must be A or D');
    }

    const now = int(b.tick);
    const ownUnits = (Array.isArray(b.units) ? b.units : [])
      .filter(u => isObj(u) && u.present !== false && u.side === side)
      .map(clone);
    const ownUnitIds = new Set(ownUnits.map(u => String(u.id)));

    const ownFlags = (Array.isArray(b.flags) ? b.flags : [])
      .filter(f => isObj(f) && ownUnitIds.has(String(f.unit)))
      .map(f => {
        const c = clone(f);
        c.side = side;
        return c;
      });
    const ownFlagIds = new Set(ownFlags.map(f => String(f.id)));

    const contacts = extractContacts(b, side);
    const observed = contacts
      .filter(c => !ownFlagIds.has(c.id))
      .map(c => ({
        id: c.id,
        unit: null,
        men: c.men,
        morale: c.morale,
        ration: null,
        brokenUntil: null,
        task: null,
        target: c.target,
        side: c.side,
        observed: true,
        activity: c.activity,
        reportedTick: c.tick
      }));

    const log = (Array.isArray(b.log) ? b.log : [])
      .filter(e => e && (e.side===side || ownUnitIds.has(String(e.unit))) && visibleLog(e, side, now))
      .map(clone);

    for(const c of b.contacts||[]){
      const mine=c[side]
      if(!mine?.flags?.length)continue
      const label=(b.sites19||[]).find(x=>x.id===c.target&&x.known.includes(side))?.label||'阵前'
      log.push({tick:c.tick,side,kind:'交锋',text:label+'交锋，我方 '+mine.flags.join('、')+' 折损 '+mine.loss+' 人。'})
    }
    log.sort((x,y)=>x.tick-y.tick)
    const reports = (Array.isArray(b.reports) ? b.reports : [])
      .filter(r => visibleReport(r, side, now))
      .map(r=>({day:r.day,walls:clone(r.walls||[]),result:clone(r.result||null),
        loss:r.casualties?.[side],ready:r.ready?.[side],rest:clone(r.morale?.rest?.[side]||null)}));

    return {
      place: b.place,
      tick: b.tick,
      seed: null,
      units: ownUnits,
      sites19:(b.sites19||[]).filter(x=>x.known.includes(side)).map(x=>({...x,known:[side]})),
      flags: ownFlags.concat(observed),
      walls: (Array.isArray(b.walls) ? b.walls : []).filter(isObj).map(clone),
      log,
      snapshots: [],
      reports,
      result: b.result && typeof b.result === 'object' ? clone(b.result) : (b.result ?? null)
    };
  }

  function contactsFromView(v, side) {
    const out = [];
    for (const f of (Array.isArray(v.flags) ? v.flags : [])) {
      if (!isObj(f) || !f.observed || f.side === side) continue;
      out.push({
        id: String(f.id),
        side: f.side,
        activity: f.activity ?? null,
        target: f.target ?? null,
        men: f.men ?? null,
        morale: f.morale ?? null,
        tick: f.reportedTick ?? int(v.tick)
      });
    }
    out.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    return out;
  }

  const isBusy = f => !!f && f.task !== null && f.task !== undefined && f.task !== '';
  const isBroken = (f, tick) => !!f && num(f.brokenUntil) > int(tick);
  const isActionable = (f, tick) =>
    !!f && f.present !== false && num(f.cooldownUntil,0)<=tick && num(f.men) > 0 && !isBroken(f, tick) && !isBusy(f) && num(f.morale, 2) > 0;

  function affordableRation(food, men) {
    const f = num(food);
    const m = num(men);
    if (!(f > 0) || !(m > 0)) return 0;
    if (f >= m * 2) return 2;
    if (f >= m) return 1;
    return 0;
  }

  function orderedWalls(walls) {
    return (Array.isArray(walls) ? walls : [])
      .map((w, i) => ({ w, i }))
      .filter(x => isObj(x.w))
      .sort((a, b) => {
        const ra = WALL_ORDER[a.w.name];
        const rb = WALL_ORDER[b.w.name];
        const ka = ra === undefined ? 99 : ra;
        const kb = rb === undefined ? 99 : rb;
        return ka - kb || a.i - b.i;
      })
      .map(x => x.w);
  }

  // 总指挥视图：只有己方非 manual 部曲汇总、公开城防、已报接触；无旗号。
  function makeTopView(v, side) {
    const now = int(v.tick);
    const ownUnits = (v.units || [])
      .filter(u => isObj(u) && u.side === side && !u.manual);

    const byUnit = new Map();
    for (const f of (v.flags || [])) {
      if (!isObj(f) || f.observed) continue;
      const key = String(f.unit);
      if (!byUnit.has(key)) byUnit.set(key, []);
      byUnit.get(key).push(f);
    }

    const units = ownUnits.map(u => {
      const fs = byUnit.get(String(u.id)) || [];
      let ready = 0;
      let readyMen = 0;
      let totalMen = 0;
      const busyByTask = {};
      for (const f of fs) {
        const men = Math.max(0, num(f.men));
        totalMen += men;
        if (isActionable(f, now)) {
          ready += 1;
          readyMen += men;
        }
        if (isBusy(f)) {
          const t = String(f.task);
          busyByTask[t] = (busyByTask[t] || 0) + 1;
        }
      }
      return {
        id: u.id,
        food: num(u.food),
        ready,
        readyMen,
        men: fs.length ? totalMen : Math.max(0, num(u.men)),
        flags: fs.length,
        busyByTask
      };
    });

    return {
      side,
      tick: v.tick,
      phase: phaseOf(v.tick),
      place: v.place,
      sites19:v.sites19||[],escortSite:v.flags.find(f=>!f.observed&&f.task==='raid'&&f.target!==v.place)?.target,
      walls: (v.walls || []).filter(isObj).map(w => ({
        name: w.name, hp: num(w.hp), max: num(w.max)
      })),
      units,
      contacts: contactsFromView(v, side).filter(c => c.side !== side)
    };
  }

  // 部曲指挥视图：只有本部旗、部曲粮、上令、上令目标、实际接触。
  function makeUnitView(v, side, unitSummary, goals, rationCap) {
    const now = int(v.tick);
    const flags = (v.flags || [])
      .filter(f => isObj(f) && !f.observed && String(f.unit) === String(unitSummary.id))
      .map(f=>({...clone(f),expired:f.task==='support'&&!v.sites19.some(x=>x.id===f.target&&x.clash)}));

    const targets = new Set(
      (goals || [])
        .map(g => g && g.target !== null && g.target !== undefined ? String(g.target) : null)
        .filter(Boolean)
    );
    const contacts = contactsFromView(v, side)
      .filter(c => targets.has(c.id) || (c.target && targets.has(c.target)));

    const phase = phaseOf(now);
    return {
      tick: v.tick,
      phase,
      side,
      unit: unitSummary.id,
      food: unitSummary.food,
      rationCap,
      goals: (goals || []).map(g => ({ ...g })),
      flags,
      contacts,
      allowAssign: phase !== 3
    };
  }

  function buildDemands(top) {
    const units = top.units || [];
    const totalReady = units.reduce((n, u) => n + num(u.ready), 0);
    const walls = orderedWalls(top.walls);
    const intact = walls.filter(w => num(w.hp) > 0);
    const wall = intact[0] || null;
    const place = top.place === null || top.place === undefined || top.place === ''
      ? 'field' : String(top.place);
    const mainTarget = place;

    const contacts = (top.contacts || []).filter(c => c && c.side && c.side !== top.side);
    const raiders = contacts.filter(c => c.activity === 'raid');
    const anyDamaged = walls.some(w => num(w.max) > 0 && num(w.hp) < num(w.max));
    const engaged = contacts.length > 0 || anyDamaged;

    const demands = [];
    const mainTask = top.side === 'A' ? 'attack' : 'guard';
    demands.push({
      code: 'main',
      task: mainTask,
      target: mainTarget,
      priority: 100,
      desired: Math.max(1, Math.ceil(totalReady * 0.6)),
      reason: top.side === 'A'
        ? (wall ? '主攻最外层未破城防' : '野战主攻')
        : (wall ? '守备最外层城防' : '野战守备')
    });

    for(const raidSite of top.sites19.filter(x=>x.kind==='village'&&raiders.some(r=>r.target===x.id))){
      demands.push({
        code: 'intercept',
        task: 'intercept',
        target: raidSite.id,
        priority: 120,
        desired: 1,
        reason: '已报敌队劫掠，派旗截击'
      });
    }

    for(const clash of top.sites19.filter(x=>x.clash&&totalReady>=4)){
      demands.push({
        code: 'support',
        task: 'support',
        target: clash.id,
        priority: 90,
        desired: 1,
        reason: '增援交战处'
      });
    }

    if (totalReady >= 3) {
      demands.push({
        code: 'raid',
        task: 'raid',
        target: place,
        priority: 60,
        desired: 1,
        reason: '有余力时搜寻并劫掠真实户群'
      });
    }

    const raidOwners = units.filter(u =>
      num(u.busyByTask && u.busyByTask.raid) > 0
    );
    if (raidOwners.length && top.escortSite) {
      demands.push({
        code: 'escort',
        task: 'escort',
        target: top.escortSite,
        priority: 55,
        desired: 1,
        reason: '护送已派出的掠夺队'
      });
    }

    return {
      demands,
      intactCount: intact.length,
      contactCount: contacts.length,
      totalReady,
      mainTarget
    };
  }

  function topPlan(top) {
    const units = top.units || [];
    const phase = phaseOf(top.tick);
    const now = int(top.tick);
    const actor = 'computer:' + top.side + ':top';

    const rationByUnit = new Map();
    const goalsByUnit = new Map();
    for (const u of units) {
      const key = String(u.id);
      rationByUnit.set(key, affordableRation(u.food, u.men));
      goalsByUnit.set(key, []);
    }

    const log = [];
    const unmet = [];

    if (phase === 3) {
      log.push({
        tick: now,
        phase,
        kind: 'wait',
        side: top.side,
        scope: 'top',
        actor,
        reason: '夜间不派新任务，仅核对配粮',
        text: '夜间不派新任务，仅核对配粮。'
      });
      return { goalsByUnit, rationByUnit, log, unmet };
    }

    const plan = buildDemands(top);
    const demands = plan.demands
      .map((d, i) => ({ ...d, _i: i }))
      .sort((a, b) => b.priority - a.priority || a._i - b._i);

    const capacity = new Map();
    const orderedUnits = units
      .map((u, i) => ({ u, i }))
      .sort((a, b) => num(b.u.ready) - num(a.u.ready) || a.i - b.i)
      .map(x => x.u);

    for (const u of orderedUnits) {
      capacity.set(String(u.id), Math.max(0, int(u.ready)));
    }

    for (const d of demands) {
      let left = Math.max(0, int(d.desired));
      let got = 0;

      for (const u of orderedUnits) {
        if (left <= 0) break;
        const key = String(u.id);
        const cap = capacity.get(key) || 0;
        if (cap <= 0) continue;

        const quota = Math.min(cap, left);
        if (quota <= 0) continue;

        const ration = rationByUnit.get(key) ?? 0;
        goalsByUnit.get(key).push({
          unit: u.id,
          task: d.task,
          target: d.target,
          quota,
          priority: d.priority,
          ration,
          reason: d.reason,
          code: d.code
        });
        capacity.set(key, cap - quota);
        left -= quota;
        got += quota;
      }

      if (left > 0) {
        unmet.push({
          task: d.task,
          target: d.target,
          need: Math.max(1, int(d.desired)),
          allocated: got,
          reason: plan.totalReady === 0 ? '无空闲可用旗' : '可用旗不足',
          code: d.code
        });
      }
    }

    const known = {
      walls: plan.intactCount,
      contacts: plan.contactCount,
      ready: plan.totalReady
    };

    for (const u of units) {
      for (const g of (goalsByUnit.get(String(u.id)) || [])) {
        log.push({
          tick: now,
          phase,
          kind: 'goal',
          side: top.side,
          scope: 'top',
          actor,
          unit: g.unit,
          task: g.task,
          target: g.target,
          quota: g.quota,
          ration: g.ration,
          priority: g.priority,
          reason: g.reason,
          known: { ...known },
          text: '上级目标：' + g.unit + ' → ' + label(g.task) + ' ' + g.target +
            '（配额' + g.quota + '旗，配粮' + g.ration + '餐）'
        });
      }
    }

    for (const m of unmet) {
      log.push({
        tick: now,
        phase,
        kind: 'unmet',
        side: top.side,
        scope: 'top',
        actor,
        unit: null,
        task: m.task,
        target: m.target,
        need: m.need,
        allocated: m.allocated,
        reason: m.reason,
        known: { ...known },
        text: '未满足需求：' + label(m.task) + ' ' + (m.target ?? '') +
          '（需' + m.need + '旗，已派' + m.allocated + '旗，' + m.reason + '）'
      });
    }

    return { goalsByUnit, rationByUnit, log, unmet };
  }

  function unitPlan(input) {
    const now = int(input.tick);
    const phase = phaseOf(now);
    const actor = 'computer:' + input.side + ':' + input.unit;
    const orders = [];
    const log = [];
    const unmet = [];
    const flags = (Array.isArray(input.flags) ? input.flags : []).map(clone);
    const food = num(input.food);
    const rationCap = clampInt(input.rationCap, 0, 2, 0);
    const known = {
      food,
      rationCap,
      contacts: Array.isArray(input.contacts) ? input.contacts.length : 0
    };

    const goals = (Array.isArray(input.goals) ? input.goals : [])
      .map((g, i) => ({ g, i }))
      .sort((a, b) => num(b.g && b.g.priority) - num(a.g && a.g.priority) || a.i - b.i)
      .map(x => x.g);

    const emitOrder = (f, op, task, target, ration, reason) => {
      const cmd = {
        unit: input.unit,
        ids: [f.id],
        op,
        task: task ?? null,
        target: target ?? null,
        ration: ration ?? null,
        actor
      };
      orders.push(cmd);
      const from = op === 'recall'
        ? { fromTask: f.task ?? null, fromTarget: f.target ?? null }
        : {};
      log.push({
        tick: now,
        phase,
        kind: op,
        side: input.side,
        scope: 'unit',
        actor,
        unit: input.unit,
        flag: f.id,
        op,
        task: cmd.task,
        target: cmd.target,
        ration: cmd.ration,
        reason,
        known: { ...known },
        ...from,
        text: op === 'assign'
          ? '派旗：' + input.unit + '/' + f.id + ' → ' + label(task) + ' ' + target +
            '（配粮' + cmd.ration + '餐）'
          : op === 'recall'
            ? '撤回：' + input.unit + '/' + f.id + '（原' + label(f.task) + ' ' +
              (f.target ?? '') + '；' + reason + '）'
            : '配粮：' + input.unit + '/' + f.id + ' → ' + cmd.ration + '餐（' + reason + '）'
      });
    };

    const noteUnmet = (g, allocated, reason) => {
      const item = {
        task: g && g.task ? g.task : null,
        target: g && g.target !== undefined && g.target !== null ? String(g.target) : null,
        need: g ? Math.max(0, int(g.quota)) : 0,
        allocated,
        reason
      };
      unmet.push(item);
      log.push({
        tick: now,
        phase,
        kind: 'unmet',
        side: input.side,
        scope: 'unit',
        actor,
        unit: input.unit,
        task: item.task,
        target: item.target,
        need: item.need,
        allocated,
        reason,
        known: { ...known },
        text: '部曲未满足：' + label(item.task) + ' ' + (item.target ?? '') +
          '（需' + item.need + '旗，已派' + allocated + '旗，' + reason + '）'
      });
    };

    if(food>0)for(const f of flags)if(f.expired)emitOrder(f,'recall',null,null,null,'原处已无交锋，撤回支援旗')
    // 断粮：只撤回任务中旗，空闲置粮归零，不直接改派。
    if (food <= 0) {
      for (const f of flags) {
        if (isBusy(f)) {
          emitOrder(f, 'recall', null, null, null, '断粮，撤回任务中旗队');
        } else if (clampInt(f.ration, 0, 2, 0) !== 0) {
          emitOrder(f, 'ration', null, null, 0, '断粮，配粮归零');
        }
      }
      for (const g of goals) noteUnmet(g, 0, '断粮，未派旗');
      return { orders, log, unmet };
    }

    const assigned = new Set();
    const pool = flags
      .map((f, i) => ({ f, i }))
      .filter(x => isActionable(x.f, now))
      .sort((a, b) => {
        const sa = num(a.f.men) * (1 + Math.max(0, num(a.f.morale, 2)));
        const sb = num(b.f.men) * (1 + Math.max(0, num(b.f.morale, 2)));
        return sb - sa || a.i - b.i;
      });

    if (input.allowAssign !== false) {
      for (const g of goals) {
        const quota = Math.max(0, int(g && g.quota));
        if (quota <= 0) continue;
        if (!g || !TASKS.includes(g.task)) {
          noteUnmet(g, 0, '任务类型无效');
          continue;
        }
        if (g.target === null || g.target === undefined || String(g.target) === '') {
          noteUnmet(g, 0, '目标缺失');
          continue;
        }

        const target = String(g.target);
        let done = 0;
        while (done < quota && pool.length) {
          const f = pool.shift().f;
          const ration = clampInt(g.ration ?? rationCap, 0, 2, 0);
          emitOrder(f, 'assign', g.task, target, ration, g.reason || '奉上级目标');
          assigned.add(String(f.id));
          done += 1;
        }
        if (done < quota) noteUnmet(g, done, '可行动旗不足');
      }
    } else {
      for (const g of goals) noteUnmet(g, 0, '夜间不派新任务');
    }

    // 空闲置粮：任务中旗不动；已派旗随 assign 带配粮；其余空闲旗单独配粮。
    for (const f of flags) {
      if (f.present === false || !f.men) continue;
      const current = clampInt(f.ration, 0, 2, 0);
      if (current !== rationCap) {
        emitOrder(f, 'ration', null, null, rationCap, '空闲置粮');
      }
    }

    return { orders, log, unmet };
  }

  function planForSide(b, side) {
    const v = view(b, side);
    const top = makeTopView(v, side);
    const tp = topPlan(top);

    const orders = [];
    const log = tp.log.slice();

    for (const u of top.units) {
      const key = String(u.id);
      const goals = tp.goalsByUnit.get(key) || [];
      const rationCap = tp.rationByUnit.get(key) ?? 0;
      const uv = makeUnitView(v, side, u, goals, rationCap);
      const result = unitPlan(uv);
      orders.push(...result.orders);
      log.push(...result.log);
    }

    return { orders, log };
  }

  // options.sideOrder 仅用于对照测试；默认 ['A','D']。
  // 无论计算顺序如何，内部两侧都读同一段初 b，最终按 A→D 固定归并。
  function plan(b, options) {
    if (!isObj(b)) return { orders: [], log: [] };
    if (b.result) return { orders: [], log: [] };

    const sideOrder = [];
    if (isObj(options) && Array.isArray(options.sideOrder)) {
      for (const s of options.sideOrder) {
        if ((s === 'A' || s === 'D') && !sideOrder.includes(s)) sideOrder.push(s);
      }
    }
    for (const s of SIDES) {
      if (!sideOrder.includes(s)) sideOrder.push(s);
    }

    const results = {};
    for (const side of sideOrder) results[side] = planForSide(b, side);

    const orders = [];
    const log = [];
    for (const side of SIDES) {
      const r = results[side];
      if (!r) continue;
      orders.push(...r.orders);
      log.push(...r.log);
    }
    return { orders, log };
  }

  root.Brain19 = { plan, view };
})(typeof globalThis !== 'undefined' ? globalThis : this);
