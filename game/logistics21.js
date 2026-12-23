// 测试21/logistics21.js
globalThis.Logistics21 = (() => {
  'use strict'

  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0 }
  const int = v => Math.floor(num(v))
  const same = (a, b) => a != null && b != null && String(a) === String(b)
  const cmp = (a, b) => {
    const x = String(a && a.id), y = String(b && b.id)
    return x < y ? -1 : x > y ? 1 : 0
  }

  const RESERVE_DAYS = 24
  const TARGET_DAYS = 24
  const PASSES = [1, 4, 8, 24]
  const OPEN = new Set(['待回应', '已求缓'])
  // 应急耕作按“每人每日毛产2份、先扣自身消耗1份”计，净产上限1份。
  const GROSS_PER_FARMER = 2
  const FARMER_CONSUMPTION = 1
  const NET_PER_FARMER = GROSS_PER_FARMER - FARMER_CONSUMPTION

  function state(s) {
    let st = s.logistics21
    if (!st || typeof st !== 'object' || Array.isArray(st)) st = s.logistics21 = {}
    return st
  }

  function daimyoOf(s, org) {
    const p = (s.people || []).find(q =>
      q && same(q.org, org.id) && q.rank15 === '大名' && !q.absent)
    if (!p) return null
    if (globalThis.V15 && typeof globalThis.V15.role === 'function') {
      try { if (!globalThis.V15.role(s, p.id)) return null } catch (_) {}
    }
    return p
  }

  function placeOf(s, id) {
    return (s.places || []).find(n => n && same(n.id, id)) || null
  }

  function homesAt(s, orgId, at) {
    return (s.homes || [])
      .filter(h => h && same(h.at, at) && h.group && Array.isArray(h.ties) && (h.ties.some(t => same(t, orgId)) || s.war15?.hold?.[at]?.org===orgId))
      .sort(cmp)
  }

  function mouths(h) {
    return Math.max(0, num(h.pop) - Math.max(0, num(h.enlisted17)))
  }

  function farmCapacity(s, place, homes) {
    if (homes.length) {
      let cap = 0
      for (const h of homes) {
        const pop = Math.max(0, int(h.pop))
        const enlisted = Math.min(pop, Math.max(0, int(h.enlisted17)))
        const busy = Math.max(0, int(s.camp15 && s.camp15.busy && s.camp15.busy[h.id]))
        cap += Math.max(0, pop - enlisted - busy) * NET_PER_FARMER
      }
      return cap
    }
    if (!place || num(place.pop) <= 0) return 0
    return Math.floor(Math.max(0, num(place.pop))) * NET_PER_FARMER
  }

  function localSecure(homes) {
    for (const h of homes) {
      const m = mouths(h)
      if (m > 0 && (num(h.grain) < m || num(h.hunger) > 0)) return false
    }
    return true
  }

  function openOrderAmount(s, h) {
    let total = 0
    for (const o of s.orders || []) {
      if (o && same(o.home, h.id) && OPEN.has(o.status)) total += Math.max(0, num(o.amount))
    }
    return total
  }

  function surplus(s, h) {
    const reserve = RESERVE_DAYS * Math.max(0, num(h.pop)) + openOrderAmount(s, h)
    return Math.max(0, Math.floor(num(h.grain) - reserve))
  }

  function tick(s) {
    if (!s || typeof s !== 'object') return s
    const d = int(s.day)
    const st = state(s)
    if (st.day === d) return s
    st.day = d

    if (!Array.isArray(s.audit21)) s.audit21 = []
    const audit = s.audit21
    const record = e => audit.push(Object.assign({ day: d }, e))

    const orgs = (s.orgs || []).filter(o => o && o.id != null).slice().sort(cmp)
    const places = s.places || []
    const armies = s.armies || []

    for (const org of orgs) {
      if (!daimyoOf(s, org)) continue

      const ownedPlaces = places.filter(n => n && same(n.owner, org.id)).sort(cmp)
      const capByPlace = new Map()

      // 1. 本地户口应急耕作：只在口粮低于当日所需时补缺口，不形成囤积。
      for (const pl of ownedPlaces) {
        const hs = homesAt(s, org.id, pl.id)
        const cap = 0 // 唯一生产口为原有秋收
        const data = { homes: hs, cap, used: 0 }
        capByPlace.set(String(pl.id), data)
        if (!hs.length) continue

        let made = 0
        const items = []
        for (const h of hs) {
          const need = Math.max(0, mouths(h) - int(h.grain))
          if (need > 0) {
            const take = Math.min(need, Math.max(0, cap - data.used))
            if (take > 0) {
              h.grain = num(h.grain) + take
              data.used += take
              made += take
              items.push({ home: h.id, n: take })
              if (num(h.grain) >= mouths(h)) h.hunger = 0
            }
          } else if (num(h.hunger) > 0 && num(h.grain) >= mouths(h)) {
            h.hunger = 0
          }
        }
        if (made > 0) {
          const e = {
            org: org.id, kind: '生产', target: 'home', place: pl.id,
            n: made, grain: made, laborCap: cap, laborUsed: data.used,
            homes: items.length, items,
            basis: '本地剩余人口应急耕作，净产已扣耕者自身口粮，只补当日缺口'
          }
          if (items.length === 1) e.home = items[0].home
          record(e)
        }
      }

      // 2. 军队补给：现有随粮、仓/仓场、本地余粮，最后才是受限应急耕作。
      const list = armies
        .filter(a => a && same(a.org, org.id) && !a.dispersed19 && !a.battle19?.active && int(a.men) > 0)
        .sort(cmp)
      if (!list.length) continue

      const summaries = new Map()
      for (const a of list) {
        summaries.set(String(a.id), {
          before: num(a.grain),
          depot: 0,
          orgGrain: 0,
          home: 0,
          homeItems: new Map(),
          prod: 0,
          prodPlace: null
        })
      }

      const fill = (a, passCap) => {
        const sm = summaries.get(String(a.id))
        const men = int(a.men)
        if (!sm || men <= 0) return

        const at = a.at
        const pl = placeOf(s, at)
        const own = !!(pl && same(pl.owner, org.id))
        const capData = capByPlace.get(String(at))
        const target = Math.min(TARGET_DAYS, passCap) * men
        let want = Math.max(0, Math.floor(target - num(a.grain)))
        if (want <= 0) return

        // 2.1 本地仓场
        let dep = s.depots && s.depots[at]
        if (typeof dep === 'number' && Number.isFinite(dep) && (own || same(at, org.at))) {
          dep = s.depots[at] = { org: org.id, grain: Math.max(0, dep) }
        }
        if (dep && typeof dep === 'object' && (!dep.org || same(dep.org, org.id))) {
          if (same(dep.org, org.id) || own || same(at, org.at)) {
            const q = Math.min(want, Math.max(0, int(dep.grain)))
            if (q > 0) {
              dep.grain = Math.max(0, num(dep.grain) - q)
              a.grain = num(a.grain) + q
              sm.depot += q
              want -= q
            }
          }
        }

        // 2.2 本阵所在组织的仓粮
        if (want > 0 && own && same(at, org.at)) {
          const q = Math.min(want, Math.max(0, int(org.grain)))
          if (q > 0) {
            org.grain = Math.max(0, num(org.grain) - q)
            a.grain = num(a.grain) + q
            sm.orgGrain += q
            want -= q
          }
        }

        // 2.3 本地户口余粮征粮：保留 24 日口粮及未结请粮单。
        if (want > 0 && own && capData && capData.homes.length) {
          for (const h of capData.homes) {
            if (want <= 0) break
            const q = Math.min(want, surplus(s, h))
            if (q <= 0) continue
            h.grain = Math.max(0, num(h.grain) - q)
            a.grain = num(a.grain) + q
            sm.home += q
            sm.homeItems.set(h.id, (sm.homeItems.get(h.id) || 0) + q)
            want -= q
          }
        }

        // 2.4 最后才用本地剩余劳力应急耕作，且本地户口无断粮时方可给军队。
        if (want > 0 && own && capData) {
          const left = Math.max(0, capData.cap - capData.used)
          if (left > 0 && localSecure(capData.homes)) {
            const q = Math.min(want, left)
            if (q > 0) {
              capData.used += q
              a.grain = num(a.grain) + q
              sm.prod += q
              sm.prodPlace = at
              want -= q
            }
          }
        }
      }

      for (const passCap of PASSES) {
        const ordered = list.slice().sort((a, b) => {
          const da = int(a.men) > 0 ? num(a.grain) / int(a.men) : Infinity
          const db = int(b.men) > 0 ? num(b.grain) / int(b.men) : Infinity
          if (da !== db) return da - db
          return cmp(a, b)
        })
        for (const a of ordered) fill(a, passCap)
      }

      for (const a of list) {
        const sm = summaries.get(String(a.id))
        if (!sm) continue
        const after = num(a.grain)

        if (sm.depot > 0) {
          record({
            org: org.id, kind: '补给', source: 'depot', army: a.id, place: a.at,
            n: sm.depot, grain: sm.depot, men: int(a.men), before: sm.before, after
          })
        }
        if (sm.orgGrain > 0) {
          record({
            org: org.id, kind: '补给', source: 'org', army: a.id, place: a.at,
            n: sm.orgGrain, grain: sm.orgGrain, men: int(a.men), before: sm.before, after
          })
        }
        if (sm.home > 0) {
          const items = Array.from(sm.homeItems, ([home, n]) => ({ home, n }))
          const e = {
            org: org.id, kind: '征粮', source: 'home', army: a.id, place: a.at,
            n: sm.home, grain: sm.home, men: int(a.men),
            homes: items.length, items, before: sm.before, after
          }
          if (items.length === 1) e.home = items[0].home
          record(e)
        }
        if (sm.prod > 0) {
          record({
            org: org.id, kind: '生产', target: 'army', army: a.id, place: sm.prodPlace,
            n: sm.prod, grain: sm.prod, men: int(a.men), before: sm.before, after,
            basis: '本地剩余人口应急耕作，净产已扣耕者自身口粮，只补驻军缺口'
          })
        }
      }
    }

    return s
  }

  return { tick }
})()
