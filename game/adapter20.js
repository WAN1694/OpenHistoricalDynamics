// adapter20.js
;(function (root) {
  'use strict';

  const SEG_MIN = 1;
  const SEG_MAX = 12;

  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const num = (v, d) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : (d == null ? 0 : d);
  };

  function cloneJson(v) {
    try { return JSON.parse(JSON.stringify(v)); } catch (_) { return null; }
  }
  function fail(reason) {
    return { ok: false, reason: String(reason || '未详') };
  }
  function succeed(message) {
    return message != null
      ? { ok: true, reason: '', message: String(message) }
      : { ok: true, reason: '' };
  }
  function normalizeResult(r, fallback) {
    if (!isObj(r)) return fail(fallback || '操作未返回结果。');
    if (r.ok === true) {
      const out = { ok: true, reason: r.reason != null ? String(r.reason) : '' };
      if (r.message != null) out.message = String(r.message);
      return out;
    }
    return { ok: false, reason: String(r.reason || fallback || '操作未成功。') };
  }

  function bridge19() { return root.Bridge19 || null; }
  function intel20() { return root.Intel20 || null; }

  function nowTick(s) {
    const t = Number(s && s.time17);
    if (Number.isFinite(t)) return Math.trunc(t);
    return Math.trunc(num(s && s.day, 0) * 4);
  }
  function worldPhase(s) {
    const t = nowTick(s);
    return ((t % 4) + 4) % 4;
  }

  function personOf(s, id) {
    if (!s || !Array.isArray(s.people) || id == null) return null;
    for (const p of s.people) if (p && String(p.id) === String(id)) return p;
    return null;
  }
  function orgOfPerson(s, id) {
    const p = personOf(s, id);
    return p && p.org ? String(p.org) : '';
  }
  function armyOf(s, id) {
    if (!s || !Array.isArray(s.armies) || id == null) return null;
    for (const a of s.armies) if (a && String(a.id) === String(id)) return a;
    return null;
  }

  function playerInfo(s) {
    const B = bridge19();
    if (B && typeof B.player === 'function') {
      try {
        const p = B.player(s);
        if (p) return { id: String(p.id || ''), org: String(p.org || '') };
      } catch (_) {}
    }
    let id = '';
    let org = '';
    if (s && s.player19) {
      id = String(s.player19);
      org = String(s.playerOrg || s.player19Org || '');
    } else if (s && s.player && typeof s.player === 'object') {
      id = String(s.player.id || '');
      org = String(s.player.org || '');
    }
    if (!id && s) id = String(s.playerId || s.player19 || '');
    if (!org && s) org = String(s.playerOrg || s.player19Org || '');
    const p = personOf(s, id);
    if (p && p.org) org = String(p.org);
    return { id, org };
  }

  function metaOf(s, place) {
    const m = s && s.bridge19meta;
    return m && place != null ? (m[String(place)] || null) : null;
  }

  function isHandle(ref) {
    return isObj(ref) && ref.place != null && Object.keys(ref).length === 1;
  }
  function handleFor(place) {
    return Object.freeze({ place: String(place) });
  }
  function resolveBattle(s, ref) {
    if (!s || !s.battles19 || ref == null) return null;
    if (typeof ref === 'string' || typeof ref === 'number') {
      return s.battles19[String(ref)] || null;
    }
    if (!isObj(ref) || ref.place == null) return null;
    const key = String(ref.place);
    const cur = s.battles19[key] || null;
    if (!cur) return null;
    if (ref === cur) return cur;
    if (isHandle(ref)) return cur;
    return null;
  }

  function sideFor(s, meta, org) {
    if (!meta || !org) return '';
    const units = meta.units;
    if (units && typeof units === 'object') {
      for (const key of Object.keys(units)) {
        const rec = units[key];
        if (!rec) continue;
        if (String(rec.org) === String(org) && (rec.side === 'A' || rec.side === 'D')) {
          return rec.side;
        }
      }
    }
    if (meta.defenderOrg != null && String(meta.defenderOrg) === String(org)) return 'D';
    if (Array.isArray(meta.attackers) && meta.attackers.some(x => String(x) === String(org))) return 'A';
    return '';
  }

  function segOf(v) {
    if (v == null || v === '' || typeof v === 'boolean') return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n < SEG_MIN || n > SEG_MAX) return null;
    return n;
  }

  function maskedView(b, side) {
    const I = intel20();
    if (!I || typeof I.view !== 'function') return null;
    let raw;
    try { raw = I.view(b, side); } catch (_) { return null; }
    if (!raw || typeof raw !== 'object') return null;
    return cloneJson(raw);
  }

  function viewerFor(s, actor) {
    const pin = playerInfo(s);
    if (pin.id && actor != null && String(actor) !== String(pin.id)) return null;
    const id = actor != null && String(actor) !== '' ? String(actor) : pin.id;
    if (!id) return null;
    const org = orgOfPerson(s, id) || (id === pin.id ? pin.org : '') || '';
    if (!org) return null;
    return { id, org };
  }

  function contextFor(s, cmd) {
    if (!s || typeof s !== 'object' || !isObj(cmd)) return { err: '指令无效。' };
    const pin = playerInfo(s);
    if (!pin.id) return { err: '尚未绑定玩家，无法下令。' };
    if (cmd.actor != null && String(cmd.actor) !== String(pin.id)) {
      return { err: '只有玩家可下达战场指令。' };
    }
    const b = resolveBattle(s, cmd.place);
    if (!b) return { err: '当前无己方战场。' };
    if (!b.d20) return { err: '非20测试战场，不能使用本阵调遣。' };
    const meta = metaOf(s, b.place);
    if (!meta) return { err: '战场记录缺失。' };
    const org = orgOfPerson(s, pin.id) || pin.org || '';
    const side = sideFor(s, meta, org);
    if (!side) return { err: '本家未参与此战场。' };
    return { pin, b, meta, side };
  }

  function campList(s, actor) {
    if (!s || typeof s !== 'object' || !s.battles19) return [];
    const viewer = viewerFor(s, actor);
    if (!viewer) return [];
    const out = [];
    for (const placeId of Object.keys(s.battles19)) {
      const b = s.battles19[placeId];
      if (!b || !b.d20) continue;
      const meta = metaOf(s, placeId);
      if (!meta) continue;
      const side = sideFor(s, meta, viewer.org);
      if (!side) continue;
      const view = maskedView(b, side);
      if (!view) continue;
      out.push({ b: handleFor(placeId), view });
    }
    out.sort((x, y) => {
      const px = String((x && x.view && x.view.place) || '');
      const py = String((y && y.view && y.view.place) || '');
      return px < py ? -1 : px > py ? 1 : 0;
    });
    return out;
  }

  function translateOrder(b, cmd) {
    const unit = cmd.unit == null ? '' : String(cmd.unit);
    const ids = Array.isArray(cmd.ids) ? cmd.ids.map(x => String(x)) : [];
    const op = String(cmd.op || '');
    const place = String(b.place);
    if (!unit) return { err: '未指定部曲。' };

    if (op === 'assign') {
      const task = String(cmd.task || '');
      if (!task) return { err: '未指定任务。' };
      const seg = segOf(cmd.to != null ? cmd.to : cmd.target);
      if (seg == null) return { err: '派遣目标须为第1—12段。' };
      return {
        value: {
          op: 'assign', unit, ids, task,
          target: seg, to: seg,
          actor: cmd.actor, place
        }
      };
    }

    if (op === 'search') {
      const seg = segOf(cmd.to != null ? cmd.to : cmd.target);
      if (seg == null) return { err: '搜救终点须为第1—12段。' };
      return {
        value: {
          op: 'flagSearch', unit, ids, endSeg: seg,
          target: seg, to: seg,
          actor: cmd.actor, place
        }
      };
    }

    if (op === 'recall') {
      return { value: { op: 'recall', unit, ids, actor: cmd.actor, place } };
    }

    if (op === 'ration') {
      const ration = Number(cmd.ration);
      if (ration !== 0 && ration !== 1 && ration !== 2) {
        return { err: '配粮须为0、1、2。' };
      }
      return { value: { op: 'ration', unit, ids, ration, actor: cmd.actor, place } };
    }

    if (op === 'auto') {
      if (typeof cmd.manual !== 'boolean') {
        return { err: '委任命令缺少 manual 布尔值。' };
      }
      return { value: { op: 'auto', unit, ids: [], manual: cmd.manual, actor: cmd.actor, place } };
    }

    return { err: '未知操作：' + op };
  }

  function order(s, cmd) {
    const ctx = contextFor(s, cmd);
    if (ctx.err) return fail(ctx.err);
    const tr = translateOrder(ctx.b, Object.assign({}, cmd, { actor: ctx.pin.id }));
    if (tr.err) return fail(tr.err);
    const B = bridge19();
    if (!B || typeof B.order !== 'function') return fail('Bridge19 未接入。');
    let r;
    try { r = B.order(s, tr.value); }
    catch (e) { return fail('命令接口异常：' + ((e && e.message) || e)); }
    if (!isObj(r)) return fail('命令接口未返回结果。');
    if (r.ok === true) return succeed(r.message);
    return { ok: false, reason: String(r.reason || '命令未受领。') };
  }

  function campMove(s, cmd) {
    const ctx = contextFor(s, cmd);
    if (ctx.err) return fail(ctx.err);
    if (worldPhase(s) === 3) return fail('夜间不推进本阵。');
    const d20 = ctx.b.d20;
    if (!isObj(d20.camp) || !isObj(d20.move)) return fail('20战场未初始化。');
    const cur = Number(d20.camp[ctx.side]);
    if (!Number.isInteger(cur) || cur < SEG_MIN || cur > SEG_MAX) {
      return fail('本阵段未报，无法推进。');
    }

    let dir = cmd.dir == null ? '' : String(cmd.dir);
    let steps = Number(cmd.steps);
    if (dir !== 'advance' && dir !== 'retreat') {
      const to = segOf(cmd.to);
      if (to != null && to !== cur) {
        dir = to > cur ? 'advance' : 'retreat';
        steps = Math.abs(to - cur);
      } else {
        return fail('本阵推进方向须为 advance 或 retreat。');
      }
    }
    if (!Number.isInteger(steps) || steps <= 0) {
      return fail('本阵推进段数须为正整数。');
    }

    // 170 的 dir 是坐标方向：向右为 advance(+)，向左为 retreat(-)。
    const delta = (dir === 'advance' ? 1 : -1) * steps;
    const dest = cur + delta;
    if (dest < SEG_MIN || dest > SEG_MAX) return fail('本阵落点超出第1—12段。');
    if (Number(d20.move[ctx.side]) !== 0) return fail('本阵移动令尚未结束。');

    (d20.stop22 ||= {})[ctx.side]='';
    d20.move[ctx.side] = delta;
    return succeed(dir === 'advance' ? '本阵推进令已发。' : '本阵后撤令已发。');
  }

  function scout(s, cmd) {
    const ctx = contextFor(s, cmd);
    if (ctx.err) return fail(ctx.err);
    if (worldPhase(s) === 3) return fail('夜间重置信使，晨间再派探查。');
    const to = segOf(cmd.to);
    if (to == null) return fail('探查段须为第1—12段。');
    const I = intel20();
    if (!I || typeof I.scout !== 'function') return fail('Intel20 未接入。');
    let r;
    try { r = I.scout(ctx.b, ctx.side, to); }
    catch (e) { return fail('探查接口异常：' + ((e && e.message) || e)); }
    return normalizeResult(r, '探查未能派出。');
  }

  function unreadMailIds(b, side) {
    const view = maskedView(b, side);
    if (!view || !Array.isArray(view.mail)) return [];
    const out = [];
    const seen = new Set();
    for (const m of view.mail) {
      if (!m || m.id == null || m.read === true) continue;
      const key = String(m.id);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(m.id);
    }
    return out;
  }

  function receive(s, cmd) {
    const ctx = contextFor(s, cmd);
    if (ctx.err) return fail(ctx.err);
    const I = intel20();
    if (!I || typeof I.receive !== 'function') return fail('Intel20 未接入。');

    let ids;
    if (cmd.id != null && cmd.id !== '') ids = [cmd.id];
    else if (cmd.mailId != null && cmd.mailId !== '') ids = [cmd.mailId];
    else ids = unreadMailIds(ctx.b, ctx.side);

    if (!ids.length) return succeed();

    let message = null;
    for (const id of ids) {
      let r;
      try { r = I.receive(ctx.b, ctx.side, id); }
      catch (e) { return fail('收信接口异常：' + ((e && e.message) || e)); }
      const nr = normalizeResult(r, '收信未能完成。');
      if (!nr.ok) return nr;
      if (nr.message) message = nr.message;
    }
    return succeed(message);
  }

  function withdraw(s, battle, unitId) {
    if (!s || typeof s !== 'object') return fail('世界状态无效。');
    const pin = playerInfo(s);
    if (!pin.id) return fail('尚未绑定玩家。');
    const b = resolveBattle(s, battle);
    if (!b) return fail('当前无己方战场。');
    if (s.battles19 && s.battles19[String(b.place)] !== b) return fail('战场不在此世界。');
    if (b.result) return fail('战场已结束。');

    const uid = unitId == null ? '' : String(unitId);
    const u = (b.units || []).find(x => x && String(x.id) === uid);
    if (!u || u.present === false) return fail('部曲不在战场。');
    const a = armyOf(s, uid);
    if (!a) return fail('部曲不存在：' + uid);

    const B = bridge19();
    if (!B || typeof B.withdraw !== 'function') return fail('Bridge19 未接入。');
    if (typeof B.canLead === 'function') {
      let ok = false;
      try { ok = !!B.canLead(s, pin.id, a); } catch (_) { ok = false; }
      if (!ok) return fail('不能指挥非己方部曲。');
    }
    if (String(s.player19 || '') !== String(pin.id) && typeof B.bindPlayer === 'function') {
      try { B.bindPlayer(s, pin.id); } catch (_) {}
    }

    let err = null;
    try { B.withdraw(s, b, uid); } catch (e) { err = e; }
    if (err) return fail('退兵异常：' + ((err && err.message) || err));

    const meta = metaOf(s, b.place);
    const recAfter = meta && meta.units ? meta.units[uid] : null;
    const stillThere = (b.units || []).some(x => x && String(x.id) === uid && x.present !== false);
    const done = !!b.result ||
      !s.battles19 || s.battles19[String(b.place)] !== b ||
      !stillThere ||
      !!a.retreat || !!a.bridge19Retreat ||
      !!(recAfter && recAfter.left);
    if (!done) return fail('退兵未能执行。');
    return succeed('已令部曲退兵。');
  }

  function canLead(s, actor, army) {
    if (!s || typeof s !== 'object') return false;
    const pin = playerInfo(s);
    if (pin.id && actor != null && String(actor) !== String(pin.id)) return false;
    const aid = army && typeof army === 'object' ? army.id : army;
    const a = armyOf(s, aid);
    if (!a) return false;
    const id = actor != null ? String(actor) : pin.id;
    if (!id) return false;
    const B = bridge19();
    if (!B || typeof B.canLead !== 'function') return false;
    try { return !!B.canLead(s, id, a); } catch (_) { return false; }
  }

  // 仅供开发对话框显式调用；生产路径不引用。
  function devView(s, battle) {
    const b = resolveBattle(s, battle);
    if (!b) return null;
    const d20 = b.d20 || null;
    return {
      place: String(b.place || ''),
      tick: num(b.tick, 0),
      hour: d20 ? num(d20.hour, 0) : null,
      camp: d20 ? cloneJson(d20.camp) : null,
      move: d20 ? cloneJson(d20.move) : null,
      result: b.result ? cloneJson(b.result) : null,
      log: cloneJson(Array.isArray(b.log) ? b.log : []) || [],
      units: cloneJson(b.units || []) || [],
      flags: cloneJson(b.flags || []) || [],
      walls: cloneJson(b.walls || []) || [],
      sites: cloneJson(b.sites19 || []) || []
    };
  }

  root.Bridge20 = {
    campList,
    order,
    scout,
    receive,
    campMove,
    withdraw,
    canLead,
    devView
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);