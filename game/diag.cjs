// check20.js
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')

const memory = new Map()
global.localStorage = {
  getItem: k => (memory.has(String(k)) ? memory.get(String(k)) : null),
  setItem: (k, v) => { memory.set(String(k), String(v)) },
  removeItem: k => { memory.delete(String(k)) },
  clear: () => { memory.clear() }
}

require('./load19')

function loadScript(name) {
  const file = path.join(__dirname, name)
  if (!fs.existsSync(file)) throw new Error('缺少模块：' + name)
  const beforeGlobals = new Set(Object.keys(globalThis))
  const beforeBattleStep = globalThis.Battle19 && globalThis.Battle19.step
  const beforeBridgeOrder = globalThis.Bridge19 && globalThis.Bridge19.order
  const beforeBattleKeys = globalThis.Battle19 ? Object.keys(globalThis.Battle19).sort().join(',') : ''
  const beforeBridgeKeys = globalThis.Bridge19 ? Object.keys(globalThis.Bridge19).sort().join(',') : ''
  vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: file })
  const added = Object.keys(globalThis).filter(k => !beforeGlobals.has(k))
  const changed = []
  if (globalThis.Battle19 && globalThis.Battle19.step !== beforeBattleStep) changed.push('Battle19.step')
  if (globalThis.Bridge19 && globalThis.Bridge19.order !== beforeBridgeOrder) changed.push('Bridge19.order')
  if (globalThis.Battle19 && Object.keys(globalThis.Battle19).sort().join(',') !== beforeBattleKeys) changed.push('Battle19.keys')
  if (globalThis.Bridge19 && Object.keys(globalThis.Bridge19).sort().join(',') !== beforeBridgeKeys) changed.push('Bridge19.keys')
  return { name, added, changed }
}

const loads = ['intel20.js', 'brain20.js', 'adapter20.js'].map(loadScript)
const Intel20 = globalThis.Intel20
const Brain20 = globalThis.Brain20

const P77 = 'p77'
const ARMY = 'a19'
const PLAYER = 'nobu'
const MARCH_TIMEOUT = 160
const BATTLE_TIMEOUT = 640

const plain = v => JSON.parse(JSON.stringify(v))
const armyOf = s => (s && Array.isArray(s.armies) ? s.armies.find(a => a && String(a.id) === ARMY) : null) || null

function isPureJSON(v, seen) {
  seen = seen || new Set()
  if (v === null) return true
  const t = typeof v
  if (t === 'string' || t === 'boolean') return true
  if (t === 'number') return Number.isFinite(v)
  if (t !== 'object') return false
  if (seen.has(v)) return false
  seen.add(v)
  if (Array.isArray(v)) return v.every(x => isPureJSON(x, seen))
  const proto = Object.getPrototypeOf(v)
  if (proto !== Object.prototype && proto !== null) return false
  return Object.keys(v).every(k => isPureJSON(v[k], seen))
}

function deepEqualJSON(a, b) {
  try {
    assert.deepEqual(plain(a), plain(b))
    return true
  } catch (_) {
    return false
  }
}

function lastArchive(s, minFinish) {
  const arr = (s && s.battleArchive19) || []
  for (let i = arr.length - 1; i >= 0; i--) {
    const b = arr[i]
    if (!b || !b.bridge19 || String(b.bridge19.place) !== P77) continue
    if (minFinish != null && Number(b.bridge19.finishedTick) < Number(minFinish)) continue
    return b
  }
  return null
}

function diag(s, extra) {
  if (!s) return JSON.stringify({ extra: extra || null }, null, 2)
  const a = armyOf(s)
  const live = s.battles19 && s.battles19[P77]
  return JSON.stringify({
    time17: s.time17,
    day: s.day,
    army: a ? { id: a.id, at: a.at, men: a.men, task: a.task, retreat: a.retreat, battle19: a.battle19 } : null,
    p77: live ? {
      tick: live.tick,
      result: live.result,
      d20: live.d20,
      units: (live.units || []).map(u => ({ id: u.id, side: u.side, men: u.men, manual: u.manual, present: u.present })),
      flags: (live.flags || []).slice(0, 12).map(f => ({ id: f.id, unit: f.unit, men: f.men, seg: f.seg, lost: f.lost, task: f.task, present: f.present })),
      walls: (live.walls || []).map(w => ({ name: w.name, hp: w.hp, max: w.max }))
    } : null,
    extra: extra || null
  }, null, 2)
}

function makeReport(mode) {
  const passed = []
  const uncovered = []
  return {
    mode, passed, uncovered,
    pass(name, detail) { passed.push({ name, detail: detail == null ? '' : String(detail) }) },
    uncovered(name, why) { uncovered.push({ name, why: String(why) }) }
  }
}

function sideCounts(b) {
  const out = { A: 0, D: 0 }
  for (const f of b.flags || []) {
    const u = (b.units || []).find(x => x && String(x.id) === String(f.unit))
    if (u && (u.side === 'A' || u.side === 'D')) out[u.side]++
  }
  return out
}

function makeTracker() {
  const maps = { A: new Map(), D: new Map() }
  return {
    maps,
    mapOf(side) { return maps[side] }
  }
}

function validateD20(b, label, exact) {
  assert.ok(b && b.d20 && typeof b.d20 === 'object', `${label}：缺少 b.d20`)
  const d = b.d20
  assert.ok(d.camp && typeof d.camp === 'object', `${label}：缺少 d20.camp`)
  assert.ok(d.move && typeof d.move === 'object', `${label}：缺少 d20.move`)
  for (const side of ['A', 'D']) {
    const c = Number(d.camp[side])
    assert.ok(Number.isInteger(c) && c >= 1 && c <= 12, `${label}：d20.camp.${side} 非法：${d.camp[side]}`)
    const m = Number(d.move[side])
    assert.ok(Number.isInteger(m), `${label}：d20.move.${side} 应为带符号整数：${d.move[side]}`)
  }
  assert.ok(Number.isFinite(Number(d.hour)) && Number(d.hour) >= 0, `${label}：d20.hour 非法：${d.hour}`)
  if (exact) {
    assert.deepEqual(
      { camp: plain(d.camp), move: plain(d.move), hour: Number(d.hour) },
      { camp: { A: 1, D: 12 }, move: { A: 0, D: 0 }, hour: 0 },
      `${label}：b.d20 初始值不符`
    )
  }
}

function validateFlags(b, label) {
  for (const f of b.flags || []) {
    assert.ok(
      Number.isInteger(Number(f.seg)) && Number(f.seg) >= 1 && Number(f.seg) <= 12,
      `${label}：旗${f.id} seg 非法：${f.seg}`
    )
    assert.equal(typeof f.lost, 'boolean', `${label}：旗${f.id} lost 应为布尔`)
  }
}

function validateView(view, b, side, tracker, label) {
  assert.ok(isPureJSON(view), `${label}：view 不是纯JSON`)
  for (const k of ['side', 'place', 'tick', 'hour', 'camp', 'flags', 'units', 'walls', 'sites', 'mail', 'pending', 'log', 'enemies']) {
    assert.ok(Object.prototype.hasOwnProperty.call(view, k), `${label}：view 缺少字段 ${k}`)
  }
  assert.equal(view.side, side, `${label}：side 不符`)
  assert.equal(String(view.place), String(b.place), `${label}：place 不符`)
  assert.ok(Number.isFinite(Number(view.tick)), `${label}：tick 非数值`)
  assert.ok(Number.isFinite(Number(view.hour)), `${label}：hour 非数值`)
  if (b.d20) assert.equal(Number(view.hour), Number(b.d20.hour), `${label}：view.hour 应等于 b.d20.hour`)
  assert.ok(view.camp && Number.isInteger(Number(view.camp.segment)), `${label}：camp.segment 非整数`)
  assert.ok(Number(view.camp.segment) >= 1 && Number(view.camp.segment) <= 12, `${label}：camp.segment 越界`)
  if (b.d20 && b.d20.camp) {
    assert.equal(Number(view.camp.segment), Number(b.d20.camp[side]), `${label}：camp.segment 与 b.d20.camp 不符`)
  }
  for (const k of ['flags', 'units', 'walls', 'sites', 'mail', 'pending', 'log', 'enemies']) {
    assert.ok(Array.isArray(view[k]), `${label}：${k} 不是数组`)
  }

  const enemy = side === 'A' ? 'D' : 'A'
  const counts = sideCounts(b)
  const enemyTotal = counts[enemy] || 0
  const enemyUnitIds = new Set()
  const enemyFlagIds = new Set()
  for (const u of b.units || []) {
    if (u && u.side === enemy && u.id != null) enemyUnitIds.add(String(u.id))
  }
  for (const f of b.flags || []) {
    const u = (b.units || []).find(x => x && String(x.id) === String(f.unit))
    if (u && u.side === enemy && f.id != null) enemyFlagIds.add(String(f.id))
  }

  for (const f of view.flags) {
    assert.ok(f && typeof f === 'object' && !Array.isArray(f), `${label}：flags 项非对象`)
    if (f.id != null) {
      const rf = (b.flags || []).find(x => x && String(x.id) === String(f.id))
      if (rf) {
        const u = (b.units || []).find(x => x && String(x.id) === String(rf.unit))
        assert.ok(u && u.side === side, `${label}：view.flags 含非己方旗 ${f.id}`)
      }
    }
    if (f.seg != null) {
      assert.ok(Number.isInteger(Number(f.seg)) && Number(f.seg) >= 1 && Number(f.seg) <= 12, `${label}：flags.seg 非法`)
    }
    if (f.lost != null) assert.equal(typeof f.lost, 'boolean', `${label}：flags.lost 非布尔`)
  }

  for (const u of view.units) {
    assert.ok(u && typeof u === 'object' && !Array.isArray(u), `${label}：units 项非对象`)
    if (u.id != null) {
      const ru = (b.units || []).find(x => x && String(x.id) === String(u.id))
      if (ru) assert.equal(ru.side, side, `${label}：view.units 含非己方部曲 ${u.id}`)
    }
  }

  const hist = tracker.mapOf(side)
  const seenSeg = new Set()
  let zeroCount = 0
  for (const e of view.enemies) {
    assert.ok(e && typeof e === 'object' && !Array.isArray(e), `${label}：enemies 项非对象`)
    const keys = Object.keys(e).sort()
    assert.deepEqual(keys, ['count', 'observedHour', 'segment'], `${label}：敌情字段应仅含 segment,count,observedHour，实际 ${keys.join(',')}`)
    const seg = Number(e.segment)
    const cnt = Number(e.count)
    const oh = Number(e.observedHour)
    assert.ok(Number.isInteger(seg) && seg >= 1 && seg <= 12, `${label}：enemy.segment 非法 ${e.segment}`)
    assert.ok(Number.isInteger(cnt) && cnt >= 0, `${label}：enemy.count 非法 ${e.count}`)
    assert.ok(Number.isFinite(oh) && oh >= 0, `${label}：enemy.observedHour 非法 ${e.observedHour}`)
    assert.ok(cnt <= enemyTotal, `${label}：段${seg} 敌旗数 ${cnt} 超过敌方总旗数 ${enemyTotal}`)
    if (b.d20) assert.ok(oh <= Number(b.d20.hour), `${label}：段${seg} 观察时刻 ${oh} 晚于当前小时 ${b.d20.hour}`)
    assert.ok(!seenSeg.has(seg), `${label}：enemies 中段${seg}重复`)
    seenSeg.add(seg)
    if (cnt === 0) zeroCount++
    const prev = hist.get(seg)
    if (prev) {
      assert.ok(oh >= prev.observedHour, `${label}：段${seg} 旧报覆盖新报 ${prev.observedHour}→${oh}`)
      if (oh === prev.observedHour) {
        assert.equal(cnt, prev.count, `${label}：段${seg} 同一观察时刻旗数变化 ${prev.count}→${cnt}`)
      } else {
        hist.set(seg, { observedHour: oh, count: cnt })
      }
    } else {
      hist.set(seg, { observedHour: oh, count: cnt })
    }
  }
  for (const [seg] of hist) {
    assert.ok(seenSeg.has(seg), `${label}：历史敌情段${seg}丢失（应保留至新观察覆盖）`)
  }

  const serialized = JSON.stringify(view)
  for (const id of enemyUnitIds) {
    if (id.length >= 3 && !String(b.place).includes(id)) {
      assert.ok(!serialized.includes(id), `${label}：view 泄露敌方部曲标识 ${id}`)
    }
  }
  for (const id of enemyFlagIds) {
    if (id.length >= 3) assert.ok(!serialized.includes(id), `${label}：view 泄露敌方旗号 ${id}`)
  }

  return { entries: view.enemies.length, zeros: zeroCount }
}

function makeIntelProbe() {
  const orig = {}
  const names = ['observe', 'tick', 'loss', 'night']
  for (const n of names) orig[n] = Intel20[n]
  const perBattle = new WeakMap()
  const lossArgs = []
  const calls = { observe: 0, tick: 0, loss: 0, night: 0 }

  function record(b, type, extra) {
    if (!b || typeof b !== 'object') return
    let arr = perBattle.get(b)
    if (!arr) {
      arr = []
      perBattle.set(b, arr)
    }
    arr.push(Object.assign({
      type,
      tick: Number(b.tick),
      hour: b.d20 ? Number(b.d20.hour) : null
    }, extra || {}))
  }

  Intel20.observe = function (b) {
    calls.observe++
    record(b, 'observe')
    return orig.observe.apply(this, arguments)
  }
  Intel20.tick = function (b, api) {
    calls.tick++
    record(b, 'tick')
    return orig.tick.apply(this, arguments)
  }
  Intel20.loss = function (b, f, beforeMen, loss, api) {
    calls.loss++
    const before = Number(beforeMen)
    const l = Number(loss)
    const okF = !!(b && f && Array.isArray(b.flags) && b.flags.indexOf(f) >= 0)
    lossArgs.push({
      b, f, beforeMen: before, loss: l, okF,
      tick: b ? Number(b.tick) : null,
      hour: b && b.d20 ? Number(b.d20.hour) : null
    })
    record(b, 'loss', { fid: f && f.id, beforeMen: before, loss: l })
    return orig.loss.apply(this, arguments)
  }
  Intel20.night = function (b) {
    calls.night++
    record(b, 'night')
    return orig.night.apply(this, arguments)
  }

  return {
    calls, lossArgs, record,
    eventsOf(b) { return perBattle.get(b) || [] },
    restore() { for (const n of names) Intel20[n] = orig[n] }
  }
}

function makeBrainProbe(intelProbe, tracker) {
  const origPlan = Brain20.plan
  const origDecide = Brain20.decide
  const captures = []
  const orderViolations = []
  const apiViolations = []
  let activeB = null

  Brain20.plan = function (b, ctx, api) {
    const ev = intelProbe.eventsOf(b)
    const last = ev[ev.length - 1]
    if (!last || last.type !== 'observe' || last.tick !== Number(b.tick)) {
      orderViolations.push({ place: b && b.place, tick: b && b.tick, last: last || null })
    }
    if (!api || typeof api.order !== 'function' || typeof api.log !== 'function' || typeof api.rnd !== 'function') {
      apiViolations.push({ place: b && b.place, tick: b && b.tick, keys: api ? Object.keys(api) : null })
    }
    activeB = b
    intelProbe.record(b, 'plan')
    try {
      return origPlan.apply(this, arguments)
    } finally {
      activeB = null
    }
  }

  Brain20.decide = function (view) {
    const cap = {
      side: view && view.side,
      place: activeB && activeB.place != null ? String(activeB.place) : null,
      view: null, pure: null, equal: null, error: null, validated: false
    }
    try {
      cap.pure = isPureJSON(view)
      cap.view = JSON.parse(JSON.stringify(view))
      if (activeB && view && typeof view === 'object') {
        const fresh = Intel20.view(activeB, view.side)
        cap.equal = deepEqualJSON(view, fresh)
      }
      if (activeB && String(activeB.place) === P77 && view && (view.side === 'A' || view.side === 'D')) {
        validateView(view, activeB, view.side, tracker, `Brain20.decide@${view.side}`)
        cap.validated = true
      }
    } catch (err) {
      cap.error = String((err && err.message) || err)
    }
    captures.push(cap)
    return origDecide.apply(this, arguments)
  }

  return {
    captures, orderViolations, apiViolations,
    restore() {
      Brain20.plan = origPlan
      Brain20.decide = origDecide
    }
  }
}

function runScenario(mode, report) {
  const manual = mode === 'player'
  const intelProbe = makeIntelProbe()
  const tracker = makeTracker()
  const brainProbe = makeBrainProbe(intelProbe, tracker)
  const firstDecide = { A: null, D: null }
  const sawBeyondCamp = { A: false, D: false }
  let s = null
  let b = null
  let phases = 0
  let battleSteps = 0
  let lossCalls = 0
  let viewChecks = 0

  try {
    assert.ok(Intel20, 'intel20.js 未定义 globalThis.Intel20')
    for (const fn of ['observe', 'tick', 'loss', 'night', 'view', 'scout', 'receive']) {
      assert.equal(typeof Intel20[fn], 'function', `Intel20.${fn} 未提供`)
    }
    assert.ok(Brain20, 'brain20.js 未定义 globalThis.Brain20')
    assert.equal(typeof Brain20.plan, 'function', 'Brain20.plan 未提供')
    assert.equal(typeof Brain20.decide, 'function', 'Brain20.decide 未提供')
    const adapterLoad = loads[2]
    assert.ok(adapterLoad.added.length > 0 || adapterLoad.changed.length > 0, 'adapter20.js 未注册接口或替换函数')
    report.pass(
      '模块加载与接口',
      loads.map(l => `${l.name}${l.added.length ? '[' + l.added.join(',') + ']' : ''}${l.changed.length ? '{' + l.changed.join(',') + '}' : ''}`).join('；')
    )

    s = globalThis.V15.start(73)
    assert.ok(s && Array.isArray(s.armies), '真实开局 V15.start(73) 失败')
    const id = PLAYER
    const a0 = armyOf(s)
    assert.ok(a0, '开局缺少信长本阵 a19')
    assert.equal(a0.at, 'p80', '开局 a19 应在清洲 p80')
    report.pass('真实开局', `day=${s.day} time17=${s.time17} a19@p80`)

    const wanted = 'march|a19|p77'
    const available = (globalThis.Command14.actions(s, id) || [])
      .filter(o => o && o.group === '军令')
      .map(o => o.id)
    assert.ok(available.includes(wanted), `开局无合法军令 ${wanted}；当前=${JSON.stringify(available)}\n${diag(s)}`)
    const msg = globalThis.Command14.act(s, id, wanted)
    assert.ok(!String(msg).startsWith('传令失败'), `合法进军令被拒：${msg}\n${diag(s)}`)
    report.pass('合法进军令', `${wanted} → ${msg}`)

    const arrived = () => {
      const a = armyOf(s)
      return !!((a && a.at === P77) || (s.battles19 && s.battles19[P77]) || lastArchive(s))
    }
    let n = 0
    while (n < MARCH_TIMEOUT && !arrived()) {
      const preTick = s.time17
      globalThis.Turn17.step(s, id)
      phases++
      assert.equal(s.time17, preTick + 1, `进军阶段世界时钟应+1：${preTick}→${s.time17}\n${diag(s)}`)
      assert.equal(s.day, Math.floor(s.time17 / 4), `day 与 time17 不同步\n${diag(s)}`)
      if(n===8)console.log(JSON.stringify(s.battles19.p204?.log?.slice(-2)), Object.keys(s.battles19.p204||{}));if(false)console.log(n,armyOf(s)?.at,armyOf(s)?.task,armyOf(s)?.command?.route, Object.keys(s.battles19||{})); n++
    }
    assert.ok(arrived(), `进军 p77 超时\n${diag(s)}`)
    report.pass('抵达冈崎p77', `动态等待${n}阶段，time17=${s.time17}`)

    let m = 0
    while (m < MARCH_TIMEOUT && !(s.battles19 && s.battles19[P77])) {
      const preTick = s.time17
      globalThis.Turn17.step(s, id)
      phases++
      assert.equal(s.time17, preTick + 1, `抵达后世界时钟应+1：${preTick}→${s.time17}\n${diag(s)}`)
      assert.equal(s.day, Math.floor(s.time17 / 4), `day 与 time17 不同步\n${diag(s)}`)
      m++
    }
    b = s.battles19 && s.battles19[P77]
    assert.ok(b, `抵达后未形成 p77 战场\n${diag(s)}`)
    const meta = s.bridge19meta && s.bridge19meta[P77]
    const startTick = meta && Number.isFinite(Number(meta.startedTick)) ? Number(meta.startedTick) : Math.max(0, s.time17 - 1)
    report.pass('p77战场形成', `tick=${b.tick} units=${(b.units || []).map(u => u.id + ':' + u.side).join(',')}`)

    validateD20(b, `${mode} 建场`, true)
    validateFlags(b, `${mode} 建场`)
    report.pass('b.d20/f.seg/f.lost 初始化', 'camp={A:1,D:12}, move={A:0,D:0}, hour=0')

    const obsEventsBefore = intelProbe.eventsOf(b).filter(e => e.type === 'observe').length
    const callsBefore = Object.assign({}, intelProbe.calls)
    const d20Before = plain(b.d20)
    for (const side of ['A', 'D']) {
      const v = Intel20.view(b, side)
      validateView(v, b, side, tracker, `[${mode}] 建场未观察 view(${side})`)
      assert.equal(intelProbe.eventsOf(b).filter(e => e.type === 'observe').length, obsEventsBefore, 'Intel20.view 不应触发 observe')
      assert.deepEqual(plain(b.d20), d20Before, 'Intel20.view 不应修改 b.d20')
      if (obsEventsBefore === 0) {
        assert.equal(v.enemies.length, 0, `[${mode}] 建场尚未 observe，view(${side}).enemies 应为空（无报告不画）`)
      }
    }
    assert.deepEqual(intelProbe.calls, callsBefore, 'Intel20.view 不应触发 observe/tick/loss/night')
    report.pass('无报告不画与只读视图', '建场未 observe 时 enemies 为空，view 不触发状态推进')

    const u = (b.units || []).find(x => x && String(x.id) === ARMY)
    assert.ok(u, `p77 战场缺少 a19\n${diag(s)}`)
    const ids = Array.isArray(u.flags) ? u.flags.slice() : (u.flags != null ? [u.flags] : [])
    assert.ok(ids.length > 0, `a19 无旗号可下令\n${diag(s)}`)
    const order = manual
      ? { place: P77, unit: ARMY, op: 'assign', ids, task: 'attack', target: P77 }
      : { place: P77, unit: ARMY, op: 'auto', manual: false }
    const res = globalThis.Bridge19.order(s, order)
    assert.ok(res && res.ok, `合法战场指令被拒：${res && res.reason}\n${diag(s)}`)
    report.pass(manual ? '玩家战场指令' : 'Bot托管切换', JSON.stringify(order))

    while (battleSteps < BATTLE_TIMEOUT) {
      if (lastArchive(s, startTick)) break
      const livePre = s.battles19 && s.battles19[P77]
      const preTick = s.time17
      const prePhase = ((preTick % 4) + 4) % 4
      const preD20 = livePre && livePre.d20 ? plain(livePre.d20) : null
      const preFlags = new Map()
      if (livePre) {
        for (const f of livePre.flags || []) {
          preFlags.set(String(f.id), { men: Number(f.men), present: f.present, task: f.task, seg: f.seg, lost: f.lost })
        }
      }
      const preEventsLen = livePre ? intelProbe.eventsOf(livePre).length : 0
      const preLossLen = intelProbe.lossArgs.length
      const preUnitCount = livePre ? (livePre.units || []).length : 0

      globalThis.Turn17.step(s, id)
      phases++
      battleSteps++

      assert.equal(s.time17, preTick + 1, `[${mode}] 世界时钟应每阶段+1：${preTick}→${s.time17}\n${diag(s)}`)
      assert.equal(s.day, Math.floor(s.time17 / 4), `[${mode}] day 与 time17 不同步\n${diag(s)}`)

      const livePost = s.battles19 && s.battles19[P77]
      const archived = lastArchive(s, startTick)

      if (livePre) {
        const events = intelProbe.eventsOf(livePre).slice(preEventsLen)
        const countType = t => events.filter(e => e.type === t).length
        assert.equal(countType('observe'), 1, `[${mode}] 每阶段应 observe 1次，实际${countType('observe')}\n${diag(s)}`)
        assert.equal(countType('plan'), 1, `[${mode}] 每阶段应 Brain20.plan 1次，实际${countType('plan')}\n${diag(s)}`)
        const ov = brainProbe.orderViolations.filter(v => String(v.place) === P77)
        assert.equal(ov.length, 0, `[${mode}] observe 必须在 Brain20.plan 之前\n${JSON.stringify(ov)}`)
        const av = brainProbe.apiViolations.filter(v => String(v.place) === P77)
        assert.equal(av.length, 0, `[${mode}] Brain20.plan 的 api 应含 order/log/rnd\n${JSON.stringify(av)}`)

        if (livePost) {
          validateD20(livePost, `[${mode}] 阶段${s.time17}`)
          validateFlags(livePost, `[${mode}] 阶段${s.time17}`)
          const expectedDelta = (prePhase === 1 || prePhase === 2) ? 6 : 0
          assert.equal(
            Number(livePost.d20.hour) - Number(preD20.hour), expectedDelta,
            `[${mode}] d20.hour 每小步+1：phase=${prePhase} 应+${expectedDelta}，实际 ${preD20.hour}→${livePost.d20.hour}\n${diag(s)}`
          )
          assert.equal(
            Number(livePost.tick) - Number(livePre.tick), 1,
            `[${mode}] 每世界阶段战场只应 step 一次：tick ${livePre.tick}→${livePost.tick}\n${diag(s)}`
          )
          if (prePhase === 1 || prePhase === 2) {
            assert.equal(countType('tick'), 6, `[${mode}] 午/晚六小步应调用 Intel20.tick 6次，实际${countType('tick')}\n${diag(s)}`)
          } else {
            assert.equal(countType('tick'), 0, `[${mode}] 晨/夜不应有小步 Intel20.tick，实际${countType('tick')}\n${diag(s)}`)
          }
          if (prePhase === 3) {
            assert.equal(countType('night'), 1, `[${mode}] 夜归应调用 Intel20.night 1次，实际${countType('night')}\n${diag(s)}`)
            for (const f of livePost.flags || []) {
              if (f.present !== false && f.lost !== true) {
                assert.equal(f.task, null, `[${mode}] 夜归未失联旗${f.id}应解除任务，实际${f.task}\n${diag(s)}`)
              }
            }
          } else {
            assert.equal(countType('night'), 0, `[${mode}] 非夜阶段不应调用 Intel20.night\n${diag(s)}`)
          }
        } else if (archived) {
          assert.ok(archived, `[${mode}] 战场消失但无归档\n${diag(s)}`)
        }

        const stepLoss = intelProbe.lossArgs.slice(preLossLen).filter(x => x.b === livePre)
        for (const call of stepLoss) {
          assert.ok(call.okF, `[${mode}] Intel20.loss 旗不属于战场\n${diag(s)}`)
          assert.ok(Number.isFinite(call.beforeMen) && call.beforeMen >= 0, `[${mode}] Intel20.loss beforeMen 非法`)
          assert.ok(Number.isFinite(call.loss) && call.loss >= 0, `[${mode}] Intel20.loss loss 非法`)
          assert.ok(call.loss <= call.beforeMen, `[${mode}] Intel20.loss loss 大于 beforeMen`)
        }
        const sumByFlag = new Map()
        for (const call of stepLoss) {
          const fid = call.f && call.f.id != null ? String(call.f.id) : ''
          sumByFlag.set(fid, (sumByFlag.get(fid) || 0) + call.loss)
        }
        for (const [fid, pre] of preFlags) {
          const f = (livePre.flags || []).find(x => x && String(x.id) === fid)
          if (!f) continue
          const delta = Number(pre.men) - Number(f.men)
          assert.ok(delta >= 0, `[${mode}] 旗${fid}兵力回升 ${pre.men}→${f.men}\n${diag(s)}`)
          const sum = sumByFlag.get(fid) || 0
          assert.equal(sum, delta, `[${mode}] 旗${fid}实际战损${delta}与 Intel20.loss 合计${sum}不符\n${diag(s)}`)
        }
        lossCalls += stepLoss.length
      }

      if (livePost) {
        const d20Snap = plain(livePost.d20)
        const flagSnap = (livePost.flags || []).map(f => [f.id, f.men, f.seg, f.lost, f.task])
        for (const side of ['A', 'D']) {
          const v1 = Intel20.view(livePost, side)
          const v2 = Intel20.view(livePost, side)
          assert.ok(deepEqualJSON(v1, v2), `[${mode}] Intel20.view(${side}) 两次结果不一致\n${diag(s)}`)
          validateView(v1, livePost, side, tracker, `[${mode}] t${s.time17} view(${side})`)
          viewChecks++
          for (const e of v1.enemies) {
            if (Math.abs(Number(e.segment) - Number(v1.camp.segment)) > 2) sawBeyondCamp[side] = true
          }
        }
        assert.deepEqual(plain(livePost.d20), d20Snap, `[${mode}] Intel20.view 修改了 b.d20`)
        assert.deepEqual((livePost.flags || []).map(f => [f.id, f.men, f.seg, f.lost, f.task]), flagSnap, `[${mode}] Intel20.view 修改了旗状态`)
        if (livePre && (livePost.units || []).length !== preUnitCount) {
          report.pass('新增援初始化', `units ${preUnitCount}→${(livePost.units || []).length}`)
        }
      }

      if (archived) break
    }

    const finished = lastArchive(s, startTick)
    assert.ok(finished, `[${mode}] p77 战场在 ${BATTLE_TIMEOUT} 阶段内未结束\n${diag(s)}`)
    const br = finished.bridge19 || {}
    report.pass('战场结束（不裁决胜负）', `winner=${br.winner} reason=${br.reason} finishedTick=${br.finishedTick} occupant=${br.occupant}`)

    const uEnd = (finished.units || []).find(x => x && String(x.id) === ARMY)
    assert.ok(uEnd, `[${mode}] 归档战场缺少 a19\n${diag(s)}`)
    assert.equal(uEnd.manual, manual, `[${mode}] a19.manual 应为 ${manual}\n${diag(s)}`)

    const logs = Array.isArray(finished.log) ? finished.log : []
    const commandLogged = logs.some(e => e && e.kind === '令行' && e.op === 'assign' && String(e.unit) === ARMY)
    assert.ok(commandLogged, `[${mode}] 战场日志未见 a19 的 assign 令\n${diag(s)}`)
    if (manual) {
      const playerLogged = logs.some(e => e && e.kind === '令行' && e.op === 'assign' && String(e.unit) === ARMY && e.source === 'player')
      assert.ok(playerLogged, `[${mode}] 玩家指令未以 source=player 入账\n${diag(s)}`)
    }
    report.pass(manual ? '玩家指令入账' : 'Bot决策入账', manual ? 'source=player' : 'a19.manual=false 且存在 assign 令行')

    const caps = brainProbe.captures.filter(c => c.place === P77)
    assert.ok(caps.length > 0, `[${mode}] Brain20.decide 未被调用\n${diag(s)}`)
    for (const cap of caps) {
      assert.equal(cap.pure, true, `[${mode}] Brain20.decide 收到非纯JSON视图`)
      assert.equal(cap.error, null, `[${mode}] Brain20.decide 视图校验失败：${cap.error}`)
      if (cap.equal !== null) {
        assert.equal(cap.equal, true, `[${mode}] Brain20.decide 视图与 Intel20.view(${cap.side}) 不一致`)
      }
      assert.equal(cap.validated, true, `[${mode}] Brain20.decide 视图未通过遮蔽校验`)
      if ((cap.side === 'A' || cap.side === 'D') && !firstDecide[cap.side]) firstDecide[cap.side] = cap.view
    }
    report.pass('Brain20.decide 仅收遮蔽视图', `${caps.length}次调用，均与 Intel20.view 同源且为纯JSON`)

    let firstChecks = 0
    for (const side of ['A', 'D']) {
      const v = firstDecide[side]
      if (!v) continue
      firstChecks++
      const camp = Number(v.camp.segment)
      const expected = []
      for (let sgm = Math.max(1, camp - 2); sgm <= Math.min(12, camp + 2); sgm++) expected.push(sgm)
      const actual = v.enemies.map(e => Number(e.segment)).sort((a, b) => a - b)
      assert.deepEqual(actual, expected, `[${mode}] 首次 ${side} 本阵观察应逐段记录 ${expected.join(',')}（含空段），实际 ${actual.join(',')}`)
      for (const e of v.enemies) {
        assert.equal(Number(e.count), 0, `[${mode}] 首次 ${side} 视图不应看到远处敌旗，段${e.segment} count=${e.count}`)
      }
      report.pass(`首次敌情（${side}）`, `camp=${camp} 段=${v.enemies.map(e => e.segment + ':' + e.count).join(',')}`)
    }
    assert.ok(firstChecks > 0, `[${mode}] 未捕获到首次 Brain20.decide 视图`)
    report.pass('敌情遮蔽与去旧', `viewChecks=${viewChecks}，lossCalls=${lossCalls}，敌情仅含 segment/count/observedHour，历史段未丢失`)

    if (sawBeyondCamp.A || sawBeyondCamp.D) {
      report.pass('百人队观察扩展', `A=${sawBeyondCamp.A} D=${sawBeyondCamp.D} 曾出现超出本阵±2段的敌情段`)
    } else {
      report.uncovered('百人队观察扩展', '观测期内未出现超出本阵±2段的敌情段')
    }
    report.uncovered('信使在途延迟与断信', '黑盒相位视图未直接控制信使抵达/损失时刻；已验证本阵即时±2、含空段与历史保留')
    report.uncovered('Board20 敌旗显示/悬停时间', 'Node 无 UI 附件，深墨居中、不分组、默认不显示时间未覆盖')
    report.uncovered('scout/receive 行为', '仅核对 Intel20.scout/receive 存在，未发起额外探查以免改世界')
    report.uncovered('存读/多战场并行/劫掠闭包', '本脚本只做冈崎单场进军冒烟与敌情断言')

    return {
      phases,
      time17: s.time17,
      day: s.day,
      result: {
        winner: br.winner,
        reason: br.reason,
        occupant: br.occupant,
        finishedTick: br.finishedTick
      }
    }
  } catch (err) {
    if (s && !err._withDiag) {
      err.message = String(err.message || err) + `\n[${mode}] 失败现场：\n` + diag(s, { phases })
      err._withDiag = true
    }
    throw err
  } finally {
    brainProbe.restore()
    intelProbe.restore()
  }
}

function main() {
  const summaries = []
  const failures = []
  for (const mode of ['player', 'bot']) {
    const report = makeReport(mode)
    try {
      const out = runScenario(mode, report)
      summaries.push({
        mode,
        phases: out.phases,
        time17: out.time17,
        result: out.result,
        passed: report.passed.length,
        uncovered: report.uncovered.length
      })
      console.log(`\n[${mode}] PASS=${report.passed.length} UNCOVERED=${report.uncovered.length} phases=${out.phases} time17=${out.time17}`)
      console.log('  战场结果（不预设胜负）：' + JSON.stringify(out.result))
      for (const p of report.passed) {
        console.log(`  通过：${p.name}${p.detail ? ' — ' + p.detail : ''}`)
      }
      for (const u of report.uncovered) {
        console.log(`  未覆盖：${u.name} — ${u.why}`)
      }
    } catch (err) {
      failures.push({ mode, error: String((err && err.message) || err) })
      console.error(`\n[${mode}] FAIL\n${String((err && err.stack) || err)}`)
    }
  }
  if (failures.length) {
    console.error(`\n失败场景：${failures.map(x => x.mode).join(',')}`)
    process.exitCode = 1
  } else {
    const unc = summaries.reduce((n, x) => n + x.uncovered, 0)
    console.log(`\n无断言失败；未覆盖合计 ${unc} 项。未覆盖不等于通过。摘要：` + JSON.stringify(summaries))
  }
}

main()

