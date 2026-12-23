// 测试20/cadre21.js
// 近畿统一长测：人才提拔编军(Cadre21)、招募训练(Drill21)、Bot战略(Strategy21)。
// 只处理己方组织；事件写入 s.audit21；各 tick 按 s.day 幂等。
(function () {
  'use strict';

  const num = (v, d = 0) => { const n = +v; return Number.isFinite(n) ? n : d; };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dayOf = s => Math.trunc(num(s && s.day, 0));
  const P = (s, id) => (s.people || []).find(p => p && p.id === id);
  const PL = (s, id) => (s.places || []).find(n => n && n.id === id);
  const ORG = (s, id) => (s.orgs || []).find(o => o && o.id === id);
  const AUDIT_MAX = 12000;

  function ensure(s) {
    if (!s || typeof s !== 'object') return s;
    for (const k of ['places', 'orgs', 'people', 'armies', 'roads', 'homes', 'trips', 'duties', 'offices']) {
      if (!Array.isArray(s[k])) s[k] = [];
    }
    if (!Array.isArray(s.events)) s.events = [];
    if (!Array.isArray(s.audit21)) s.audit21 = [];
    return s;
  }
  function log(s, e) {
    if (!Array.isArray(s.audit21)) s.audit21 = [];
    s.audit21.push(e);
    if (s.audit21.length > AUDIT_MAX) s.audit21.splice(0, s.audit21.length - AUDIT_MAX);
  }
  const isHouse = o => !!(o && Array.isArray(o.foes));
  const houses = s => (s.orgs || []).filter(isHouse);
  const role = (s, id) => { try { return globalThis.V15 && V15.role ? V15.role(s, id) : ''; } catch (_) { return ''; } };
  const knows = (s, a, b) => { try { return !!(globalThis.Circles14 && Circles14.knows && Circles14.knows(s, a, b)); } catch (_) { return false; } };
  const met = (s, a, b) => { try { return !!(globalThis.Circles14 && Circles14.met && Circles14.met(s, a, b)); } catch (_) { return false; } };
  const bridge = (s, a) => { try { return !!(globalThis.Bridge19 && Bridge19.controlsArmy && Bridge19.controlsArmy(s, a)); } catch (_) { return false; } };
  const isBusy = (s, id) => (s.trips || []).some(t => t && t.person === id) ||
    (s.duties || []).some(t => t && !t.done && t.agent === id) ||
    (s.offices || []).some(x => x && x.agent === id && (!x.done || x.accept));
  const daimyo = (s, oid) => (s.people || []).find(p => p && p.org === oid && p.rank15 === '大名') ||
    (s.people || []).find(p => p && p.org === oid && p.head && !p.post && !p.seat) || null;

  function roadDist(s, from, to) {
    if (from === to) return 0;
    const roads = s.roads || [];
    const dist = new Map([[from, 0]]), seen = new Set(), q = [[0, from]];
    while (q.length) {
      q.sort((a, b) => a[0] - b[0]);
      const [d, u] = q.shift();
      if (seen.has(u)) continue;
      seen.add(u);
      if (u === to) return d;
      for (const r of roads) {
        if (!r) continue;
        let v = null;
        if (r.a === u) v = r.b; else if (r.b === u) v = r.a; else continue;
        if (!PL(s, v)) continue;
        const nd = d + Math.max(1, Math.trunc(num(r.days, 1)));
        if (!dist.has(v) || nd < dist.get(v)) { dist.set(v, nd); q.push([nd, v]); }
      }
    }
    return Infinity;
  }

  // ===== Cadre21：人才提拔与独立编军 =====
  const Cadre21 = (() => {
    const ARMY_CAP = 24;
    const DAY_ARMY_MAX = 2;
    const TOTAL_DIV = 3000;
    const PLACE_DIV = 5000;
    const NEW_OFFICER_CAP = 48;

    function init(s) {
      const st = (s.cadre21 && typeof s.cadre21 === 'object') ? s.cadre21 : (s.cadre21 = {});
      st.day = Number.isFinite(+st.day) ? Math.trunc(+st.day) : -1;
      st.seq = Number.isFinite(+st.seq) ? Math.trunc(+st.seq) : 0;
      st.raised = st.raised && typeof st.raised === 'object' && !Array.isArray(st.raised) ? st.raised : {};
      st.raisedAt = st.raisedAt && typeof st.raisedAt === 'object' && !Array.isArray(st.raisedAt) ? st.raisedAt : {};
      return st;
    }
    function officerName(s) {
      let n = 1 + (s.people || []).filter(p => p && (p.post === '军官' || p.job === '军官')).length;
      while ((s.people || []).some(p => p && p.name === '军官' + n)) n++;
      return '军官' + n;
    }
    function officialsAt(s, oid, at) {
      return (s.people || []).filter(p => p && p.org === oid && p.at === at && p.post && p.post !== '粮吏' && !p.army);
    }
    function pickExisting(s, oid, at) {
      const offs = officialsAt(s, oid, at);
      if(offs.length<=1){
        const reserve=offs.find(p=>p.raised21&&!p.dead19&&!p.absent&&!isBusy(s,p.id)&&!p.rank15)
        if(reserve&&!s.people.some(p=>p.org===oid&&p.rank15==='大名'&&p.at===at))return reserve
        return null
      } // 保留至少一名本地属官办理驿传
      const cands = offs.filter(p => !p.rank15 && !p.seat && !p.head && !p.absent && !p.dead19 && !isBusy(s, p.id));
      cands.sort((a, b) => {
        const ra = String(a.id).startsWith('c14_off_') ? 0 : String(a.id).startsWith('clerk_') ? 1 : 2;
        const rb = String(b.id).startsWith('c14_off_') ? 0 : String(b.id).startsWith('clerk_') ? 1 : 2;
        return ra - rb || String(a.id).localeCompare(String(b.id));
      });
      return cands[0] || null;
    }
    function authorizerAt(s, oid, at) {
      return (s.people || []).find(p => p && p.org === oid && p.at === at && !p.dead19 && !p.absent && p.rank15 && role(s, p.id) &&
        (p.rank15 === '大名' || p.seat === at)) || null;
    }
    function makeNewPerson(s, st, oid, at) {
      let id;
      do { id = 'c21_' + oid + '_' + at + '_' + (++st.seq); } while (P(s, id));
      const p = { id, name: officerName(s), at, job: '军官', org: oid, home: '', head: false,
        post: '军官', heard: [], roads: [], follow: '', army: '' };
      const n = PL(s, at);
      p.roads = (n && Array.isArray(n.links) ? n.links : []).filter(x => PL(s, x)).map(x => [at, x]);
      s.people.push(p);
      return p;
    }
    function nextArmyId(s, st) {
      let id;
      do { id = 'a21_' + (++st.seq); } while ((s.armies || []).some(a => a && a.id === id));
      return id;
    }
    function appoint(s,st,o,at,day) {
      const existing = pickExisting(s, o.id, at);
      let officer = existing, fromPop = false;
      if (!officer) {
        const cities = (s.places || []).filter(n => n && n.city && n.owner === o.id);
        const totalPop = cities.reduce((n, x) => n + Math.max(0, num(x.pop)), 0);
        const totalCap = Math.min(NEW_OFFICER_CAP, Math.max(1, Math.floor(totalPop / TOTAL_DIV)));
        const place = PL(s, at);
        const placeCap = Math.max(1, Math.floor(Math.max(0, num(place && place.pop)) / PLACE_DIV));
        const onDuty=s.people.filter(p=>p.org===o.id&&p.raised21&&!p.dead19&&p.army&&s.armies.some(a=>a.id===p.army&&!a.dispersed19&&!a.merged21&&a.task!=='覆没'))
        const usedTotal = onDuty.length;
        const usedAt = onDuty.filter(p=>p.raised21===at).length;
        if (usedTotal >= totalCap || usedAt >= placeCap) return null;
        if ((s.people || []).length >= 6000) return null;
        officer = makeNewPerson(s, st, o.id, at);
        officer.raised21=at
        st.raised[o.id] = (st.raised[o.id]||0) + 1;
        st.raisedAt[at] = (st.raisedAt[at]||0) + 1;
        fromPop = true;
      }
      return {officer,fromPop}
    }
    function arrange(s, st, o, at, auth, day) {
      const appointment=appoint(s,st,o,at,day)
      if(!appointment)return null
      const {officer,fromPop}=appointment
      const aid = nextArmyId(s, st);
      let an = (officer.name || '新军') + '队', k = 2;
      while ((s.armies || []).some(a => a && a.name === an)) an = (officer.name || '新军') + '队' + (k++);
      const a = { id: aid, name: an, org: o.id, at, base: at, men: 0, grain: 0, rest: 0,
        hunger: 0, history: [], retreat: false, task: '驻守', command: { cmd: 'hold' }, drill21: 0 };
      s.armies.push(a);
      officer.army = aid;
      officer.at = at;
      if (!Array.isArray(officer.roads)) officer.roads = [];
      if (officer.post !== '军官') { officer.job = '军官'; officer.post = '军官'; }
      if (auth && auth.id !== officer.id) met(s, auth.id, officer.id);
      const lord = daimyo(s, o.id);
      if (lord && lord.id !== officer.id) {
          met(s,lord.id,officer.id)
          if(lord.at===at)(lord.lastOfficer??={})[officer.id]={day:s.day,at}
        }
      log(s, { day, org: o.id, kind: '提拔', army: aid, n: 1, at, id: officer.id,
        name: officer.name, source: fromPop ? '人口' : '旧员' });
      log(s, { day, org: o.id, kind: '组军', army: aid, n: 0, at, men: 0, grain: 0,
        officer: officer.id, mode: '零兵' });
      return a;
    }
    function runOrg(s, st, o, day) {
      const cities = (s.places || []).filter(n => n && n.city && n.owner === o.id);
      if (!cities.length) return;
      // 已有部队若无军官，用本地旧员补任
      for (const a of (s.armies || []).filter(x => x && x.org === o.id)) {
        if(a.merged21||a.dispersed19||a.task==='覆没')continue; if (a.base == null) a.base = o.at || a.at;
        if ((s.people || []).some(p => p && p.army === a.id)) continue;
        const place=cities.find(n=>n.id===a.at)
        if(!place||a.battle19?.active||a.retreat||s.battles19?.[a.at]||s.war15?.hold?.[a.at])continue
        const auth=authorizerAt(s,o.id,a.at)||(place.admin21===o.id&&daimyo(s,o.id))
        if(!auth||auth.dead19||auth.absent)continue
        const appointment=appoint(s,st,o,a.at,day)
        if(!appointment)continue
        const off=appointment.officer
        off.army=a.id;off.post=off.job='军官';a.reportKey=null
        if(auth.at===a.at)met(s,auth.id,off.id)
        log(s,{day,org:o.id,kind:'提拔',mode:'补任',army:a.id,n:1,at:a.at,id:off.id,name:off.name,source:appointment.fromPop?'人口':'旧员'})
      }
      const own = (s.armies || []).filter(x => x && x.org === o.id && !x.dispersed19 && x.task!=='覆没'&&!x.merged21);
      if(!own.length&&!cities.some(n=>n.admin21===o.id))return;
      if (own.length >= ARMY_CAP) return;
      const need = cities.filter(n => !own.some(a => (a.at === n.id || a.base===n.id)&&a.task!=='覆没'&&!a.dispersed19)&&!s.war15?.hold?.[n.id]&&!s.battles19?.[n.id]);
      need.sort((x, y) => num(y.pop) - num(x.pop) || String(x.id).localeCompare(String(y.id)));
      let made = 0, total = own.length;
      for (const n of need) {
        if (made >= DAY_ARMY_MAX || total >= ARMY_CAP) break;
        const auth = authorizerAt(s,o.id,n.id) || (n.admin21===o.id && daimyo(s,o.id));
        if(auth?.dead19||auth?.absent)continue;
        if (!auth) continue; // 无本地在任授权者则不空降不可指挥的新军
        if (!arrange(s, st, o, n.id, auth, day)) continue;
        made++; total++;
      }
    }
    function tick(s) {
      if (!s || typeof s !== 'object') return s;
      ensure(s);
      const st = init(s);
      const day = dayOf(s);
      if (st.day === day) return s;
      for (const o of houses(s)) if (o && o.id) runOrg(s, st, o, day);
      st.day = day;
      return s;
    }
    return { tick };
  })();

  // ===== Drill21：征募与训练 =====
  globalThis.Cadre21=Cadre21;
})();