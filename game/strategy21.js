// Strategy21.js
globalThis.Strategy21 = (() => {
  'use strict'
  const num = v => Number.isFinite(+v) ? +v : 0
  const P = (s, id) => (s.people || []).find(p => p && p.id === id)
  const O = (s, id) => (s.orgs || []).find(o => o && o.id === id)
  const L = (s, id) => (s.places || []).find(n => n && n.id === id)
  const audit = (s, e) => { (s.audit21 ??= []).push(e) }
  const dayOf = s => { const n = +s.day; return Number.isFinite(n) ? n | 0 : 0 }
  const ATTACK_MIN = 200

  function houseDaimyo(s, orgId) {
    return (s.people || []).find(p => p && p.org === orgId && p.rank15 === '大名' && !p.absent) || null
  }
  function playerOrg(s, pid) {
    if (pid == null || pid === '') return ''
    const p = P(s, pid)
    if (p && p.org) return p.org
    const o = O(s, pid)
    if (o) return o.id
    return String(pid)
  }
  function edgeDays(s, a, b) {
    const r = (s.roads || []).find(r => r && ((r.a === a && r.b === b) || (r.a === b && r.b === a)))
    return r ? Math.max(1, Math.floor(num(r.days) || 1)) : 1
  }
  function pathDays(s, path) {
    let d = 0
    for (let i = 0; i < path.length - 1; i++) d += edgeDays(s, path[i], path[i + 1])
    return d
  }
  function route(s, D, from, to) {
    try { return globalThis.V15?.path ? (globalThis.V15.path(s, D, from, to) || []) : [] } catch (_) { return [] }
  }
  function pacted(s, D, ownerOrg) {
    const tD = houseDaimyo(s, ownerOrg)
    if (!tD) return false
    try { return !!(globalThis.Treaty15?.coop && globalThis.Treaty15.coop(s, D.id, tD.id)) } catch (_) { return false }
  }
  function armyPending(s, aid) {
    return (s.cmd14?.orders || []).some(o => o && o.army === aid)
  }
  function safeActions(s, D) {
    try { return globalThis.Command14?.actions ? (globalThis.Command14.actions(s, D.id) || []) : [] } catch (_) { return [] }
  }
  function findAct(acts, cmd, aid, arg) {
    const key = cmd + '|' + aid + '|' + (arg || '')
    for (const o of acts || []) if (o && o.id === key) return o
    return null
  }
  function tryOrder(s, D, a, cmd, arg, acts) {
    if (!a || armyPending(s, a.id)) return false
    const opt = findAct(acts, cmd, a.id, arg || '')
    if (!opt) return false
    let res = ''
    try { res = String(globalThis.Command14.act(s, D.id, opt.id) || '') } catch (_) { return false }
    if (!res || res.includes('传令失败')) return false
    const applied = !!(a.command && a.command.cmd === cmd && (cmd !== 'march' || a.command.dest === arg))
    const queued = (s.cmd14?.orders || []).some(o => o && o.army === a.id)
    return applied || queued
  }
  function supplyAt(s, org, a) {
    let src = 0
    const dep = s.depots?.[a.at]
    if (dep && dep.org === org.id) src += Math.max(0, Math.floor(num(dep.grain)))
    if (a.at === org.at) src += Math.max(0, Math.floor(num(org.grain)))
    return src
  }
  function marchSupplyOk(s, org, a, path) {
    const men = Math.max(0, Math.floor(num(a.men)))
    if (men <= 0 || path.length < 2) return false
    const travel = pathDays(s, path)
    if (travel > 8) return false
    const have = Math.max(0, Math.floor(num(a.grain)))
    const total = have + supplyAt(s, org, a)
    const eff = Math.min(men * 8, total)
    return eff >= men * (travel + 3) && total >= men * 3
  }
  function chooseTarget(s, org, D, a) {
    const foes = Array.isArray(org.foes) ? org.foes : []
    if (!foes.length) return null
    const cand = []
    for (const pl of s.places || []) {
      if (!pl || !pl.owner || pl.owner === org.id) continue
      if (!foes.includes(pl.owner)) continue
      if (!(pl.city || pl.town)) continue
      if (pacted(s, D, pl.owner)) continue
      const path = route(s, D, a.at, pl.id)
      if (path.length < 2) continue
      cand.push({ pl, path })
    }
    if (!cand.length) return null
    const city = cand.filter(c => c.pl.city)
    const list = city.length ? city : cand
    list.sort((x, y) => {
      const dx = pathDays(s, x.path), dy = pathDays(s, y.path)
      if (dx !== dy) return dx - dy
      if (x.path.length !== y.path.length) return x.path.length - y.path.length
      const px = num(x.pl.pop), py = num(y.pl.pop)
      if (px !== py) return px - py
      return String(x.pl.id).localeCompare(String(y.pl.id))
    })
    return list[0]
  }
  function warNeighbor(s, org, D, a, skipOrg) {
    const ownPlaces = (s.places || []).filter(n => n && n.owner === org.id)
    const set = new Set()
    for (const n of ownPlaces) {
      for (const r of s.roads || []) {
        if (!r) continue
        const other = r.a === n.id ? r.b : r.b === n.id ? r.a : null
        if (!other) continue
        const pl = L(s, other)
        if (!pl || !pl.owner || pl.owner === org.id) continue
        const to = O(s, pl.owner)
        if (!to || to.kind !== '武家') continue
        if (skipOrg && (to.id === skipOrg || pl.owner === skipOrg)) continue
        if (!houseDaimyo(s, pl.owner)) continue
        if (Array.isArray(org.foes) && org.foes.includes(pl.owner)) continue
        if (pacted(s, D, pl.owner)) continue
        const path = route(s, D, a.at, pl.id)
        if (path.length < 2) continue
        set.add(pl.id)
      }
    }
    if (!set.size) return null
    const arr = [...set].map(id => L(s, id)).filter(Boolean)
    arr.sort((x, y) => (x.city ? 0 : 1) - (y.city ? 0 : 1) || num(x.pop) - num(y.pop) || String(x.id).localeCompare(String(y.id)))
    return arr[0] || null
  }
  function declareWar(s, org, D, pl, d) {
    const target = O(s, pl.owner)
    if (!target || target.id === org.id) return false
    org.foes ??= []
    target.foes ??= []
    let changed = false
    if (!org.foes.includes(target.id)) { org.foes.push(target.id); changed = true }
    if (!target.foes.includes(org.id)) { target.foes.push(org.id); changed = true }
    if (changed) {
      s.events ??= []
      s.events.push({
        day: d, at: org.at, org: org.id, topic: '外交',
        text: (org.name || org.id) + '向' + (target.name || target.id) + '宣战',
        why: '接壤且无在战之敌，大名决意扩张。', actors: [D.id]
      })
    }
    return true
  }
  function computeThreat(s, org) {
    const foes = Array.isArray(org.foes) ? org.foes : []
    const set = new Set()
    for (const n of s.places || []) {
      if (!n || n.owner !== org.id) continue
      for (const r of s.roads || []) {
        if (!r) continue
        const other = r.a === n.id ? r.b : r.b === n.id ? r.a : null
        if (!other) continue
        const pl = L(s, other)
        if (pl && pl.owner && pl.owner !== org.id && foes.includes(pl.owner)) { set.add(n.id); break }
      }
    }
    return set
  }
  function guardAim(s, D, d) {
    try {
      if (!s.aim15) s.aim15 = { v: 1, seq: 0, by: {}, seen: {}, idle: {}, last: {}, trDay: -1, trN: 0 }
      const st = s.aim15
      st.by ??= {}
      const cur = st.by[D.id]
      if (!cur || cur.source !== 'manual') {
        st.by[D.id] = { kind: '驻守', to: D.at, mode: 'active', source: 'manual', since: d, next: d, tries: 0, fails: 0, miss: 0, pending: null, last: null }
      }
    } catch (_) {}
    try {
      if (globalThis.Duty15?.cancel) {
        for (const t of (s.duties || []).slice()) {
          if (!t || t.done || t.by !== D.id) continue
          if (t.kind === '驻守' || t.kind === '进取') globalThis.Duty15.cancel(s, D.id, t.id)
        }
      }
    } catch (_) {}
  }
  function prep(s, org, D, threat, d) {
    if (!globalThis.Camp15?.options || !globalThis.Camp15?.act) return
    const officers = (s.people || []).filter(p => p && p.org === org.id && !p.absent && p.at && (p.army || (p.rank15 && p.rank15 !== '大名')))
    officers.sort((a, b) => (b.army ? 1 : 0) - (a.army ? 1 : 0) || String(a.id).localeCompare(String(b.id)))
    let haul = false, fort = false
    for (const p of officers) {
      if (s.trips?.some(t => t.person === p.id) || s.duties?.some(t => !t.done && t.agent === p.id)) continue
      const atPl = L(s, p.at)
      if (!atPl || atPl.owner !== org.id) continue
      let src = 0
      if (p.at === org.at) src += Math.max(0, Math.floor(num(org.grain)))
      const dep = s.depots?.[p.at]
      if (dep && dep.org === org.id) src += Math.max(0, Math.floor(num(dep.grain)))
      if (src < 100 || (p.at === org.at && src < 500)) continue
      let opts = []
      try { opts = globalThis.Camp15.options(s, p.id) || [] } catch (_) { opts = [] }
      if (!opts.length) continue
      if (!fort && threat.has(p.at)) {
        const fo = opts.find(o => o && typeof o.id === 'string' && o.id.startsWith('f|'))
        if (fo) {
          let res = ''
          try { res = String(globalThis.Camp15.act(s, p.id, fo.id) || '') } catch (_) { res = '' }
          if (res.startsWith('已抽调')) { fort = true; continue }
        }
      }
      if (!haul) {
        const hs = []
        for (const o of opts) {
          if (!o || typeof o.id !== 'string' || !o.id.startsWith('h|')) continue
          const parts = o.id.split('|')
          if (parts.length < 3) continue
          const from = parts[1], to = parts.slice(2).join('|')
          if (from !== p.at || to === from) continue
          const dst = L(s, to)
          if (!dst || dst.owner !== org.id) continue
          if ((s.camp15?.tasks || []).some(t => t && !t.done && t.org === org.id && t.kind === 'haul' && t.from === from && t.to === to)) continue
          hs.push({ o, to })
        }
        hs.sort((a, b) => {
          const ta = threat.has(a.to) ? 0 : 1, tb = threat.has(b.to) ? 0 : 1
          if (ta !== tb) return ta - tb
          const ga = num(s.depots?.[a.to]?.grain), gb = num(s.depots?.[b.to]?.grain)
          return ga - gb || String(a.to).localeCompare(String(b.to))
        })
        if (hs.length) {
          let res = ''
          try { res = String(globalThis.Camp15.act(s, p.id, hs[0].o.id) || '') } catch (_) { res = '' }
          if (res.startsWith('已抽调')) haul = true
        }
      }
      if (haul && fort) break
    }
  }
  function probeScore(s, D, to, pd, d) {
    const recent = pd && pd[to] != null && d - pd[to] < 30
    const reg = !!(D.register && D.register[to])
    return (reg ? 10 : 0) + (recent ? 5 : 0)
  }
  function explore(s, org, D, d, state) {
    if (!globalThis.Duty15?.options || !globalThis.Duty15?.send) return
    state.lastProbe ??= {}
    const last = state.lastProbe[org.id]
    if (last != null && d - last < 5) return
    let opts = []
    try { opts = globalThis.Duty15.options(s, D.id) || [] } catch (_) { return }
    const pd = (state.probeDay && state.probeDay[org.id]) || {}
    const cand = opts.filter(o => o && o.kind === '探访' && (pd[o.to] == null || d - pd[o.to] >= 30))
    if (!cand.length) return
    cand.sort((a, b) => probeScore(s, D, a.to, pd, d) - probeScore(s, D, b.to, pd, d) || String(a.to).localeCompare(String(b.to)) || String(a.agent).localeCompare(String(b.agent)))
    const pick = cand[0]
    let res = ''
    try {
      res = String(globalThis.Duty15.send(s, D.id, { kind: pick.kind, agent: pick.agent, to: pick.to, label: pick.label }) || '')
    } catch (_) { return }
    if (res.startsWith('已发令')) {
      state.lastProbe[org.id] = d
      state.probeDay ??= {}
      state.probeDay[org.id] ??= {}
      state.probeDay[org.id][pick.to] = d
    }
  }
  function orgTick(s, org, D, skipOrg, d, state) {
    guardAim(s, D, d)
    const acts = safeActions(s, D)
    const armies = (s.armies || []).filter(a => a && a.org === org.id)
    if (armies.length) {
      const armed = armies.filter(a => !a.retreat && num(a.men) >= 1)
      const main = armed.slice().sort((x, y) => num(y.men) - num(x.men) || String(x.id).localeCompare(String(y.id)))[0] || null
      const threat = computeThreat(s, org)
      let launched = false, declared = false
      const sorted = armies.slice().sort((x, y) => num(y.men) - num(x.men) || String(x.id).localeCompare(String(y.id)))
      for (const a of sorted) {
        if (!a || a.retreat || num(a.men) <= 0) continue
        if (armyPending(s, a.id)) continue
        const cmd = a.command?.cmd || ''
        if (cmd === 'march' || cmd === 'back') continue
        const atPl = L(s, a.at)
        const atOwn = !!(atPl && atPl.owner === org.id)
        const men = Math.max(0, Math.floor(num(a.men)))
        const grain = Math.max(0, num(a.grain))
        if (a.at !== a.base && grain < men * 2) {
          if (tryOrder(s, D, a, 'back', '', acts)) continue
        }
        let acted = false
        if (atOwn && !launched && men >= ATTACK_MIN) {
          let canGo = true
          if (a !== main && threat.has(a.at)) {
            const defHere = armed.filter(x => x && x.at === a.at && num(x.men) >= 80).length
            if (defHere <= 1) canGo = false
          }
          if (canGo) {
            const pick = chooseTarget(s, org, D, a)
            if (pick && pick.path.length > 1 && marchSupplyOk(s, org, a, pick.path)) {
              if (tryOrder(s, D, a, 'march', pick.pl.id, acts)) {
                launched = true
                acted = true
                audit(s, { day: d, org: org.id, kind: '出征', army: a.id, n: men, at: a.at, from: a.at, to: pick.pl.id, men, grain: Math.floor(grain) })
              }
            } else if (!pick && !declared) {
              const wp = warNeighbor(s, org, D, a, skipOrg)
              if (wp && findAct(acts, 'march', a.id, wp.id)) {
                const path = route(s, D, a.at, wp.id)
                if (path.length > 1 && marchSupplyOk(s, org, a, path)) {
                  declareWar(s, org, D, wp, d)
                  if (tryOrder(s, D, a, 'march', wp.id, acts)) {
                    launched = true
                    acted = true
                    declared = true
                    audit(s, { day: d, org: org.id, kind: '出征', army: a.id, n: men, at: a.at, from: a.at, to: wp.id, men, grain: Math.floor(grain) })
                  } else {
                    declared = true
                  }
                }
              }
            }
          }
        }
        if (acted) continue
        if (!cmd || cmd === 'auto' || (cmd !== 'hold' && cmd !== 'march' && cmd !== 'back')) {
          tryOrder(s, D, a, 'hold', '', acts)
        }
      }
      prep(s, org, D, threat, d)
    }
    explore(s, org, D, d, state)
  }
  function tick(s, playerId) {
    if (!s || typeof s !== 'object') return s
    for (const k of ['places', 'people', 'orgs', 'armies', 'homes', 'roads', 'events']) if (!Array.isArray(s[k])) s[k] = []
    const st = s.strategy21State || (s.strategy21State = { day: -1, player: null })
    const d = dayOf(s)
    const pk = String(playerId ?? '')
    if (st.day === d && st.player === pk) return s
    if (!s.cmd14 && globalThis.Command14?.init) { try { globalThis.Command14.init(s) } catch (_) {} }
    const skipOrg = playerOrg(s, playerId)
    for (const org of s.orgs || []) {
      if (!org || org.kind !== '武家') continue
      const D = houseDaimyo(s, org.id)
      if (!D) continue
      if (skipOrg && (org.id === skipOrg || D.id === skipOrg || D.org === skipOrg)) continue
      orgTick(s, org, D, skipOrg, d, st)
    }
    st.day = d
    st.player = pk
    return s
  }
  return { tick }
})()