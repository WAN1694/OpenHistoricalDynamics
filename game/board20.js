globalThis.Board20 = (() => {
  'use strict';

  const SEG = 12;
  const STAGES = ['晨', '午', '晚', '夜'];
  const assignTasks = {
    attack: '主攻', guard: '守备', raid: '劫掠',
    intercept: '截击', escort: '护送', support: '支援'
  };
  const taskNames = { ...assignTasks, search: '搜寻', return: '回营中', recall: '归队' };

  const clampInt = (v, a, b, d) => v == null ? d : Math.max(a, Math.min(b, v));
  const shortId = id => String(id).split('#').pop();
  const validSeg = n => {
    const x = Number(n);
    return Number.isInteger(x) && x >= 1 && x <= SEG ? x : null;
  };

  /* ===== 160 旗帜美术，逐字保留；flagSvg 契约 ===== */
  function flagArtSvg(flag, side, broken) {
    const morale = clampInt(flag && flag.morale, 0, 2, 2);
    const ration = clampInt(flag && flag.ration, 0, 2, 2);
    const angle = [67, 23, 0][morale], w = [6, 12, 21][ration], x = 25 + w;
    const ink = side === 'D' ? '#28556a' : '#ae3827', shade = side === 'D' ? '#183b50' : '#7e281d';
    const hem = ration === 2 ? 'V63H41V56H37V63H33V56H29V63H25' :
      ration === 1 ? 'V63H33V56H29V63H25' : 'V57H25';
    const edge = broken ? 'V32L' + (x - w * .67) + ' 39L' + x + ' 37V44L' + (x - w * .45) + ' 50L' + x + ' 49' : '';
    const cloth = 'M25 13H' + x + edge + hem + 'Z';
    const crest = ration === 2 ? '<path fill="#fff0c5" fill-rule="evenodd" d="M35.5 17l8 8-8 8-8-8z M35.5 21l-4 4 4 4 4-4z"/><path fill="#f2c471" d="M32 37h7v7h-7z"/>' :
      ration === 1 ? '<path fill="#ffedc2" d="M31 19l5 6-5 6-5-6z"/>' : '';
    const fold = ration < 2 ? '<path stroke="' + shade + '" stroke-width="2" d="M27 13V55M25 34h' + w + 'M25 46h' + w + '"/>' : '';
    const pose = morale === 0 ? 'translate(-9 10) scale(.74)' : '';
    return `<svg class="b19-flag-svg" viewBox="0 0 72 88" aria-hidden="true" focusable="false">
      <path d="M5 82H66" stroke="#947a50" stroke-width="2"/>
      <g transform="${pose} rotate(${angle} 21 81)">
        <path d="M21 82V5M19 10H${x + 2}" stroke="#493928" stroke-width="3.6"/>
        <path fill="#b78c44" stroke="#493928" d="M21 1l3 4-3 3-3-3z"/>
        <path d="${cloth}" fill="${ink}"/>${crest}${fold}
        ${broken ? '<path d="M23 31l' + (w + 5) + ' 21M23 52l' + (w + 5) + '-21" stroke="#48291e" stroke-width="3.5"/>' : ''}
      </g></svg>`;
  }

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const btn = (parent, text, fn, cls) => {
    const n = el('button', cls, text);
    n.type = 'button';
    n.onclick = fn;
    parent.append(n);
    return n;
  };

  const stageOf = (s, v) => {
    const p = v && v.clock && v.clock.phase != null ? v.clock.phase
      : (v && v.phase != null ? v.phase : (s && s.time17 != null ? s.time17 % 4 : 0));
    return clampInt(p, 0, 3, 0);
  };
  const moraleText = m => m == null ? '未报'
    : m === 0 ? '俯倒' : m === 1 ? '斜立' : m === 2 ? '正立' : String(m);
  const rationText = r => r == null ? '未报'
    : r === 0 ? '停粮' : r === 1 ? '一餐' : r === 2 ? '两餐' : String(r);

  const viewMail = v => (Array.isArray(v.mail) ? v.mail.slice() : [])
    .sort((a, b) => (b.arrivedTick ?? -1) - (a.arrivedTick ?? -1));

  function mailStale(m, v) {
    const seen = m.observedTick ?? m.arrivedTick;
    return seen != null && v.tick != null && seen < v.tick;
  }

  function mailMeta(m, v) {
    const parts = [];
    if (m.source) parts.push(String(m.source));
    parts.push(m.observedTick == null ? '观察时步未记' : '观察第' + m.observedTick + '步');
    parts.push(m.arrivedTick == null ? '送达时步未记' : '第' + m.arrivedTick + '步送达');
    if (m.segment != null) parts.push('第' + m.segment + '段');
    if (mailStale(m, v)) parts.push('旧报（现第' + v.tick + '步）');
    return parts.join(' · ');
  }

  /* 无回报、无时步凭据、非法段号 -> null，绝不落图（163 版） */
  function flagPos(v, f) {
    if (!f || f.positionKnown !== true) return null;
    if (f.atCamp !== true && f.reportTick == null) return null;
    const segment = Number(f.segment);
    if (!Number.isInteger(segment) || segment < 1 || segment > SEG) return null;
    const reportTick = f.reportTick == null ? null : clampInt(f.reportTick, 0, 1e9, null);
    if (f.atCamp !== true && reportTick == null) return null;
    const stale = reportTick != null && v.tick != null && reportTick < v.tick;
    return { segment, reportTick, stale, atCamp: f.atCamp === true };
  }

  function isBroken(v, f) {
    if (typeof f.broken === 'boolean') return f.broken;
    return f.brokenUntil != null && v.tick != null && f.brokenUntil > v.tick;
  }
  function isCooling(v, f) {
    if (typeof f.cooling === 'boolean') return f.cooling;
    return f.cooldownUntil != null && v.tick != null && f.cooldownUntil > v.tick;
  }

  function pendingMap(v) {
    const list = Array.isArray(v.pending) ? v.pending : [];
    const ids = new Set(), map = new Map(), recallPending = new Set();
    for (const p of list) {
      if (!p) continue;
      const label = p.label || taskNames[p.task] || (p.op === 'recall' ? '归队' : (p.op || '命令'));
      for (const id of (p.ids || [])) {
        const k = String(id);
        ids.add(k);
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(label);
        if (p.op === 'recall') recallPending.add(k);
      }
    }
    return { list, ids, map, recallPending };
  }

  function isSent(f, pm) {
    return !!(f.dispatched || f.pending || f.returning || f.lostContact ||
      (pm && pm.ids.has(String(f.id))) || f.task);
  }

  function statusFor(f, pm, sent) {
    if (f.task) return taskNames[f.task] || String(f.task);
    const labels = pm && pm.map.get(String(f.id));
    if (labels && labels.length) return '待执行 · ' + labels.join('/');
    if (f.lostContact) return '失联';
    if (f.returning) return '归队中';
    if (sent) return '已派';
    return '待命';
  }

  function locText(f, v) {
    const pos = flagPos(v, f);
    if (!pos) return '位置未报';
    if (pos.atCamp) {
      return '本阵第' + pos.segment + '段' +
        (pos.reportTick != null ? ' · 报于第' + pos.reportTick + '步' + (pos.stale ? '（旧）' : '') : '');
    }
    return '第' + pos.segment + '段 · 报于第' + pos.reportTick + '步' + (pos.stale ? '（旧）' : '');
  }

  let key = '', mailOpen = false, fresh = new Set();
  let searchTo = 1, scoutTo = 1, targetTo = 1, advanceTo = null;
  let mode = 'browse';
  let flash = '';
  let shownKey = null;
  let openUnits = new Set();
  let selByUnit = new Map();
  let detailFlag = null;
  let devMode = false, devDlg = null;

  const keyOf = x => {
    const v = (x && x.view) || {};
    return String(v.key ?? ((v.place ?? '') + '-' + (v.seed ?? '')));
  };

  function defaultOpenUnits(v) {
    const units = Array.isArray(v && v.units) ? v.units : [];
    if (!units.length) return new Set();
    const own = (Array.isArray(v.flags) ? v.flags : [])
      .filter(f => f && !f.observed && f.side === v.side);
    const hit = units.find(u => own.some(f => String(f.unit) === String(u.id))) || units[0];
    return new Set([String(hit.id)]);
  }

  function resetUI(v) {
    mode = 'browse';
    advanceTo = null;
    detailFlag = null;
    mailOpen = false;
    fresh = new Set();
    flash = '';
    targetTo = v?.side==='D'?1:12;
    searchTo = 1;
    scoutTo = 1;
    selByUnit = new Map();
    openUnits = defaultOpenUnits(v);
  }

  function update(s, playerId, next, save, stop) {
    const root = document.getElementById('front19');
    const open = document.getElementById('open19');
    if (!root || !open) return;
    const B = globalThis.Bridge20;

    if (!B || typeof B.campList !== 'function') {
      if (root.classList) root.classList.remove('desk20-host');
      open.textContent = '本阵 · 待接入';
      open.className = '';
      open.onclick = () => {
        if (typeof stop === 'function') stop();
        root.replaceChildren(el('p', '', '尚未接入 Bridge20.campList，无法读取本阵所知。'));
        if (typeof root.showModal === 'function') root.showModal();
      };
      return;
    }
    if (root.classList) root.classList.add('desk20-host');

    function placeOf(x) { return (x && x.view && x.view.place) || ''; }
    function placeName(k) {
      const p = s.places && typeof s.places.find === 'function' ? s.places.find(x => x.id === k) : null;
      return (p && p.name) || (k != null && k !== '' ? String(k) : '战场');
    }
    function entries() {
      return (B.campList(s, playerId) || []).filter(x => x && x.view);
    }
    function saveNow() { if (typeof save === 'function') save(); }

    function receiveMail(entry) {
      if (typeof B.receive !== 'function') {
        flash = '尚未接入 Bridge20.receive。';
        draw();
        return;
      }
      const unreadBefore = new Set(viewMail(entry.view).filter(m => !m.read).map(m => m.id));
      let r;
      try { r = B.receive(s, { actor: playerId, place: placeOf(entry) }); }
      catch (e) { r = { ok: false, reason: '收信接口异常。' }; }
      if (r && r.ok === false) {
        flash = r.reason || '收信失败。';
      } else {
        fresh = unreadBefore;
        mailOpen = true;
        saveNow();
        flash = (r && r.message) || '已收信。';
      }
      draw();
    }

    function doScout(entry) {
      if (!entry || !entry.view) return;
      if (stageOf(s, entry.view) === 3) { flash = '夜间重置信使，晨间再派探查。'; draw(); return; }
      if (typeof B.scout !== 'function') { flash = '尚未接入 Bridge20.scout。'; draw(); return; }
      const to = validSeg(scoutTo);
      if (to == null) { flash = '探查段须为 1—12。'; draw(); return; }
      let r;
      try { r = B.scout(s, { actor: playerId, place: placeOf(entry), to }); }
      catch (e) { r = { ok: false, reason: '探查接口异常。' }; }
      if (r && r.ok) {
        saveNow();
        flash = '已派信使探查第' + to + '段；回报抵达前不显示其见闻。';
      } else {
        flash = (r && r.reason) || '探查未能派出。';
      }
      draw();
    }

    function sendOrder(entry, u, ids, op, extra) {
      if (typeof B.order !== 'function') { flash = '尚未接入 Bridge20.order。'; draw(); return; }
      let r;
      try {
        r = B.order(s, Object.assign({
          actor: playerId, place: placeOf(entry), unit: u.id,
          ids: op === 'auto' ? [] : ids.slice(), op
        }, extra || {}));
      } catch (e) { r = { ok: false, reason: '命令接口异常。' }; }
      if (r && r.ok) {
        for (const id of (ids || [])) {
          for (const set of selByUnit.values()) set.delete(String(id));
        }
        saveNow();
        const fallback = op === 'recall' ? '已发归队令；收到归队事实前该旗仍锁定。'
          : op === 'search' ? '已发搜救令；未回报前不显示其位置。'
          : op === 'ration' ? '配餐令已受领。'
          : op === 'auto' ? '委任令已受领。'
          : '已受令，已锁旗待推进。';
        flash = (r && r.message) || fallback;
      } else {
        flash = (r && r.reason) || '命令未受领。';
      }
      draw();
    }

    function withdraw(entry, u) {
      if (typeof confirm === 'function' && !confirm('整支部曲退出战场，向后方撤退？')) return;
      if (typeof B.withdraw !== 'function') { flash = '尚未接入 Bridge20.withdraw。'; draw(); return; }
      let r;
      try { r = B.withdraw(s, entry.b, u.id); }
      catch (e) { r = { ok: false, reason: '退兵接口异常。' }; }
      if (r && r.ok === false) { flash = r.reason || '退兵未受领。'; draw(); return; }
      saveNow();
      flash = (r && r.message) || '已发退兵请求。';
      draw();
    }

    function moveCamp(entry, target) {
      const v = entry && entry.view;
      if (!v) return;
      if (stageOf(s, v) === 3) { flash = '夜间不推进本阵。'; draw(); return; }
      const campSeg = validSeg(v.camp && v.camp.segment);
      const to = validSeg(target);
      if (campSeg == null) { flash = '本阵段未报，无法推进。'; draw(); return; }
      if (to == null) { flash = '本阵落点未选。'; draw(); return; }
      if (to === campSeg) { flash = '本阵已在第' + to + '段。'; draw(); return; }
      if (typeof B.campMove !== 'function') { flash = '尚未接入 Bridge20.campMove。'; draw(); return; }
      const dir = to > campSeg ? 'advance' : 'retreat';
      const steps = Math.abs(to - campSeg);
      let r;
      try { r = B.campMove(s, { actor: playerId, place: placeOf(entry), dir, steps }); }
      catch (e) { r = { ok: false, reason: '本阵推进接口异常。' }; }
      if (r && r.ok) {
        advanceTo = null; mode = 'browse';
        saveNow();
        flash = r.message || '本阵已受令，日间每小时行一段。';
      } else {
        flash = (r && r.reason) || '本阵推进未受领。';
      }
      draw();
    }

    function cancelTargeting() {
      if (mode === 'browse') return;
      mode = 'browse';
      flash = '已取消选点。';
      draw();
    }

    function handleSegment(entry, n) {
      if (!entry || !entry.view) return;
      if (mode !== 'assign' && mode !== 'search' && mode !== 'scout' && mode !== 'advance') return;
      const seg = validSeg(n);
      if (seg == null) return;
      const v = entry.view;
      if (mode === 'assign') {
        targetTo = seg; mode = 'browse';
        flash = '派遣目标：第' + seg + '段。';
      } else if (mode === 'search') {
        searchTo = seg; mode = 'browse';
        flash = '搜救终点：第' + seg + '段。';
      } else if (mode === 'scout') {
        scoutTo = seg; mode = 'browse';
        flash = '探查段：第' + seg + '段。';
      } else if (mode === 'advance') {
        const campSeg = validSeg(v.camp && v.camp.segment);
        if (campSeg == null) {
          mode = 'browse';
          flash = '本阵段未报，无法选择推进落点。';
        } else if (seg === campSeg) {
          flash = '本阵已在第' + seg + '段，请选其他段。';
        } else {
          advanceTo = seg;
          mode = 'browse';
          flash = '本阵落点：第' + seg + '段（' + (seg > campSeg ? '推进' : '后撤') + Math.abs(seg - campSeg) + '段）。';
        }
      }
      draw();
    }

    function handleGroup(entry, ids) {
      if (mode !== 'browse') return;
      const v = entry && entry.view;
      if (!v || !Array.isArray(ids) || !ids.length) return;
      const units = Array.isArray(v.units) ? v.units : [];
      const known = new Set(units.map(u => String(u.id)));
      const own = (Array.isArray(v.flags) ? v.flags : [])
        .filter(f => f && !f.observed && f.side === v.side);
      let changed = false;
      for (const id of ids) {
        const f = own.find(x => String(x.id) === String(id));
        if (!f || f.unit == null) continue;
        const uid = String(f.unit);
        if (!known.has(uid) || openUnits.has(uid)) continue;
        openUnits.add(uid);
        changed = true;
      }
      if (changed) {
        detailFlag = null;
        draw();
      }
    }

    function toggleUnit(uid) {
      if (openUnits.has(uid)) openUnits.delete(uid);
      else openUnits.add(uid);
      detailFlag = null;
      draw();
    }

    function mailPanel(entry, v, mail) {
      const box = el('div', 'desk20-mail');
      box.setAttribute('role', 'region');
      box.setAttribute('aria-label', '收信');
      const mh = el('div', 'desk20-mailhead');
      mh.append(el('strong', '', '收信 · 已抵达 ' + mail.length + ' 封'));
      const cb = btn(mh, '合上收信', () => {
        mailOpen = false;
        fresh = new Set();
        draw();
      }, 'desk20-btn');
      cb.dataset.fk = 'mail:close';
      box.append(mh, el('small', '', '只列本阵已收到的军报；观察步与送达步原样保留，旧报不刷新为新报。'));
      if (!mail.length) box.append(el('p', '', '尚无抵达军报。'));
      for (const m of mail) {
        const item = el('div', 'desk20-mailitem' +
          (fresh.has(m.id) || !m.read ? ' fresh' : '') +
          (mailStale(m, v) ? ' stale' : ''));
        item.append(el('small', '', mailMeta(m, v)), el('p', '', m.text || '（无正文）'));
        box.append(item);
      }
      return box;
    }

    function draw() {
      const ae = document.activeElement;
      const focusKey = ae && root.contains && root.contains(ae) && ae.dataset ? (ae.dataset.fk || '') : '';
      const inStage = !!(ae && ae.closest && root.contains(ae) && ae.closest('.desk20-stage'));
      const prevBody = root.querySelector('.desk20-dockbody');
      const prevBodyTop = prevBody ? prevBody.scrollTop : 0;
      const prevMail = root.querySelector('.desk20-mail');
      const prevMailTop = prevMail ? prevMail.scrollTop : 0;

      const list = entries();
      let entry = list.find(x => keyOf(x) === key) || list[0] || null;
      if (entry) key = keyOf(entry);
      const v = entry ? entry.view : null;
      const mail = v ? viewMail(v) : [];
      const stage = stageOf(s, v);
      const night = stage === 3;

      if (entry) {
        const ek = keyOf(entry);
        if (shownKey !== ek) {
          shownKey = ek;
          resetUI(v);
        }
      } else {
        shownKey = null;
      }

      const shell = el('div', 'desk20');

      const commit = () => {
        root.replaceChildren(shell);
        if (prevBodyTop) {
          const nb = root.querySelector('.desk20-dockbody');
          if (nb) nb.scrollTop = prevBodyTop;
        }
        if (prevMailTop) {
          const nm = root.querySelector('.desk20-mail');
          if (nm) nm.scrollTop = prevMailTop;
        }
        if (focusKey) {
          const all = root.querySelectorAll('[data-fk]');
          for (const n of all) {
            if (n.dataset.fk === focusKey) {
              try { n.focus({ preventScroll: true }); } catch (_) { n.focus(); }
              break;
            }
          }
        } else if (inStage) {
          const cand = root.querySelector('.desk20-stage [tabindex], .desk20-stage button, .desk20-stage .fs20');
          if (cand) {
            try { cand.focus({ preventScroll: true }); } catch (_) { /* 忽略焦点恢复失败 */ }
          }
        }
      };

      /* ===== 顶部：战场名 / 时间 / 收信 / 推进 / 回到地图 ===== */
      const top = el('div', 'desk20-top');
      top.setAttribute('role', 'banner');
      if (entry && list.length > 1) {
        const sel = el('select', 'desk20-battle');
        sel.setAttribute('aria-label', '选择战场');
        for (const x of list) {
          const opt = el('option', '', placeName(placeOf(x)) + (x === entry ? ' · 当前' : ''));
          opt.value = keyOf(x);
          sel.append(opt);
        }
        sel.value = keyOf(entry);
        sel.onchange = () => {
          if (!sel.value || sel.value === key) return;
          key = sel.value;
          shownKey = null;
          draw();
        };
        sel.dataset.fk = 'top:battle';
        top.append(sel);
      } else {
        top.append(el('strong', 'desk20-title', entry ? placeName(placeOf(entry)) : '本阵'));
      }
      const dayText = Run14.date(v && v.clock && v.clock.day != null ? v.clock.day : s.day);
      const hourly22 = stage===1 || stage===2;
      const label22 = hourly22 ? (stage===1?'中午':'下午')+' · 第'+((stage-1)*6+(s.hour22||0)+1)+'/12小时' : stage===3?'夜间 · 待回军':'清晨 · 开令';
      top.append(el('span', 'desk20-time', dayText + ' · ' + label22));
      if (v) {
        const unread = mail.filter(m => !m.read).length;
        const recv = btn(top, '收信' + (unread ? ' (' + unread + ')' : ''),
          () => receiveMail(entry), 'desk20-btn desk20-recv');
        recv.title = '收下已抵达本阵的军报；不推进世界';
        recv.dataset.fk = 'top:recv';
      }
      if (typeof next === 'function') {
        const adv = btn(top, hourly22?'推进一小时':stage===3?'回军至清晨':'进入中午', () => {
          if (typeof stop === 'function') stop();
          flash = ''; advanceTo = null; mode = 'browse'; next();
        }, 'desk20-btn desk20-next');
        adv.title = '中午和下午各六小时，各战场同步推进';
        adv.dataset.fk = 'top:next';
      }
      const closeBtn = btn(top, '回到地图', () => {
        if (typeof root.close === 'function') {
          root.close();
        } else {
          root.removeAttribute('open');
          root.setAttribute('hidden', 'hidden');
        }
      }, 'desk20-btn desk20-close');
      closeBtn.dataset.fk = 'top:close';
      shell.append(top);

      if (!entry) {
        shell.append(el('p', 'desk20-empty', '本家尚未参战。通过军令或书信让本阵进取敌城，抵达后在此调遣。'));
        commit();
        return;
      }

      if (mailOpen) shell.append(mailPanel(entry, v, mail));

      if (v.finished === true) {
        const end = el('div', 'desk20-end');
        end.append(el('h3', '', placeName(placeOf(entry)) + ' · 战事结束'));
        if (Array.isArray(v.summary)) {
          for (const line of v.summary) end.append(el('p', '', String(line)));
        } else {
          end.append(el('p', '', v.summary ? String(v.summary) : (v.reason || '本阵所部已离场。')));
        }
        end.append(el('small', '', '仅显示本阵已知结果；全知战录不在本阵界面。'));
        end.append(el('pre', 'desk20-log', (v.log || []).slice(-36).reverse()
          .map(e => typeof e === 'string' ? e : ((e && e.text) || '')).join('\n')));
        shell.append(end);
        commit();
        return;
      }

      const campSeg = validSeg(v.camp && v.camp.segment);
      targetTo = clampInt(targetTo, 1, SEG, 1);
      searchTo = clampInt(searchTo, 1, SEG, 1);
      scoutTo = clampInt(scoutTo, 1, SEG, 1);
      if (advanceTo != null && validSeg(advanceTo) == null) advanceTo = null;
      const pm = pendingMap(v);

      function advanceCandidate() {
        if (advanceTo != null) return advanceTo;
        if (campSeg == null) return 1;
        if (campSeg < SEG) return campSeg + 1;
        return campSeg > 1 ? campSeg - 1 : 1;
      }
      function sceneSegment() {
        if (mode === 'assign') return targetTo;
        if (mode === 'search') return searchTo;
        if (mode === 'scout') return scoutTo;
        if (mode === 'advance') return advanceCandidate();
        return campSeg != null ? campSeg : 1;
      }
      function uiObj() {
        return {
          mode,
          segment: sceneSegment(),
          onSegment: n => handleSegment(entry, n),
          onGroup: ids => handleGroup(entry, ids),
          onCancel: () => cancelTargeting(),
          flagSvg: f => flagArtSvg(f, (f && f.side) || v.side, isBroken(v, f))
        };
      }

      /* ===== 场景：只调用 169 的 FieldScene20.render ===== */
      const stageBox = el('div', 'desk20-stage');
      const FS = globalThis.FieldScene20;
      if (!FS || typeof FS.render !== 'function') {
        stageBox.append(el('p', 'desk20-missing', '场景模块 FieldScene20 未接入；当前不绘制战场，只保留调遣栏。'));
      } else {
        let node = null, err = '';
        try { node = FS.render(v, uiObj()); }
        catch (e) { err = e && e.message ? e.message : String(e); }
        if (err) stageBox.append(el('p', 'desk20-missing', '场景模块渲染异常：' + err));
        else if (node && node.nodeType === 1) stageBox.append(node);
        else stageBox.append(el('p', 'desk20-missing', '场景模块返回值不是 HTMLElement。'));
      }
      shell.append(stageBox);

      /* ===== 底部固定调遣栏 ===== */
      const dock = el('div', 'desk20-dock');
      const head = el('div', 'desk20-dockhead');
      const tools = el('div', 'desk20-tools');

      const modeText = () => {
        if (mode === 'assign') return '派遣目标（当前第' + targetTo + '段）';
        if (mode === 'advance') return '本阵落点（候选第' + advanceCandidate() + '段）';
        if (mode === 'search') return '搜救终点（当前第' + searchTo + '段）';
        if (mode === 'scout') return '探查段（当前第' + scoutTo + '段）';
        return '';
      };
      const addMode = (m, text, title) => {
        const b = btn(tools, text, () => {
          mode = mode === m ? 'browse' : m;
          flash = '';
          draw();
        }, 'desk20-btn desk20-mode' + (mode === m ? ' on' : ''));
        b.setAttribute('aria-pressed', mode === m ? 'true' : 'false');
        b.title = title;
        b.dataset.fk = 'mode:' + m;
      };
      addMode('assign', '目标 第' + targetTo + '段', '在地图上点选派遣目标段（1—12）');
      addMode('advance', '本阵选点', '在地图上点选本阵落点；向右推进，向左后撤');
      addMode('search', '搜寻终点 第' + searchTo + '段', '在地图上点选搜救终点段（1—12）');
      addMode('scout', '探查段 第' + scoutTo + '段', '在地图上点选探查段（1—12）');

      const scBtn = btn(tools, '派探查', () => doScout(entry), 'desk20-btn');
      scBtn.disabled = night;
      scBtn.title = night ? '夜间重置信使，晨间再派探查' : '派本阵信使探查所选段；回报抵达后才显示';
      scBtn.dataset.fk = 'act:scout';

      if (advanceTo != null) {
        const campOk = campSeg != null;
        const dirTxt = campOk && advanceTo < campSeg ? '本阵后撤令' : '本阵推进令';
        const cm = btn(tools, '确认移至第'+advanceTo+'段', () => moveCamp(entry, advanceTo), 'desk20-btn desk20-primary');
        cm.disabled = night || !campOk || advanceTo === campSeg;
        cm.title = night ? '夜间不推进本阵'
          : (campOk ? '按落点第' + advanceTo + '段发令（' + Math.abs(advanceTo - campSeg) + '段）' : '本阵段未报，无法推进');
        cm.dataset.fk = 'act:campmove';
      }
      if (mode !== 'browse') {
        const cancel = btn(tools, '取消选点', () => cancelTargeting(), 'desk20-btn');
        cancel.title = '取消本次选点（Esc）';
        cancel.dataset.fk = 'act:cancel';
        tools.append(el('span', 'desk20-hint', '选点中：' + modeText()));
      }
      if(v.camp) tools.append(el('strong','desk20-hint','本阵 · 第'+campSeg+'段'+(v.camp.stop?' · '+v.camp.stop:'')+(stage===0 && v.camp.returned!=null?' · 夜归'+v.camp.returned+'旗':'')));
      if (v.camp && v.camp.moving) {
        tools.append(el('span', 'desk20-hint', '本阵' + (v.camp.moving.dir === 'retreat' ? '后撤' : '推进') +
          '中 · 余 ' + v.camp.moving.remaining + ' 段'));
      }
      head.append(tools);

      const units = Array.isArray(v.units) ? v.units : [];
      const own = (Array.isArray(v.flags) ? v.flags : [])
        .filter(f => f && !f.observed && f.side === v.side);
      const unitbar = el('div', 'desk20-unitbar');
      unitbar.append(el('span', 'desk20-hint', '部曲'));
      for (const u of units) {
        const uid = String(u.id);
        const n = own.filter(f => String(f.unit) === uid).length;
        const tab = btn(unitbar, (u.leader || '部曲') + (n ? ' · ' + n + '旗' : ''), () => toggleUnit(uid),
          'desk20-btn desk20-unit-tab' + (openUnits.has(uid) ? ' on' : ''));
        tab.setAttribute('aria-expanded', openUnits.has(uid) ? 'true' : 'false');
        tab.title = '展开/收起部曲名单';
        tab.dataset.fk = 'unit:' + uid;
      }
      if (!units.length) unitbar.append(el('span', 'desk20-hint', '无部曲名单'));
      head.append(unitbar);
      head.append(el('output', 'desk20-flash', flash));
      dock.append(head);

      const detailBox = (f, u) => {
        const sent = isSent(f, pm);
        const pos = flagPos(v, f);
        const box = el('div', 'desk20-detail');
        box.setAttribute('role', 'region');
        box.setAttribute('aria-label', '旗详情');
        const dl = el('div', 'desk20-dl');
        const add = (k, val) => { dl.append(el('span', 'desk20-dt', k), el('span', 'desk20-dd', val)); };
        add('旗号', '#' + shortId(f.id));
        add('部曲', (u.leader || String(u.id)) + (u.manual ? '（亲领）' : '（委任）'));
        add('兵力', f.men == null ? '未报' : String(f.men) + ' 人');
        add('状态', statusFor(f, pm, sent));
        add('士气', moraleText(f.morale));
        add('配餐', rationText(f.ration));
        let loc = locText(f, v);
        if (!pos) loc += '（不落图）';
        add('位置', loc);
        const pend = pm.map.get(String(f.id));
        if (pend && pend.length) add('待处理', pend.join(' / '));
        if (isBroken(v, f)) add('破损', '是');
        if (isCooling(v, f)) add('冷却', '是');
        if (f.lostContact) add('联络', '失联');
        if (f.returning) add('归队', '途中');
        const close = btn(box, '收起详情', () => { detailFlag = null; draw(); }, 'desk20-btn');
        close.dataset.fk = 'detail:close';
        box.append(dl, close);
        return box;
      };

      const unitPanel = u => {
        const uid = String(u.id);
        const fs = own.filter(f => String(f.unit) === uid);
        const army = (s.armies || []).find(a => a.id === u.id);
        const canLead = typeof B.canLead === 'function' ? !!B.canLead(s, playerId, army) : false;
        const pickable = f => canLead && !!u.manual && !isSent(f, pm) && (f.men || 0) > 0;

        let sel = selByUnit.get(uid);
        if (!sel) { sel = new Set(); selByUnit.set(uid, sel); }
        const pickSet = new Set(fs.filter(pickable).map(f => String(f.id)));
        for (const id of Array.from(sel)) if (!pickSet.has(id)) sel.delete(id);

        const sec = el('div', 'desk20-unit');
        const uhead = el('div', 'desk20-unithead');
        const foodTxt = u.food != null
          ? ' · 粮 ' + ((globalThis.Supply19 && typeof Supply19.formatGrain === 'function')
            ? Supply19.formatGrain(u.food, u.men) : u.food)
          : '';
        uhead.append(el('strong', '', (u.leader || '部曲') + ' · ' + (u.men ?? '?') + ' 人'),
          el('small', '', (u.manual ? '亲领' : '委任') + foodTxt));
        if (canLead) {
          const autoBtn = btn(uhead, u.manual ? '委任部曲' : '收回委任',
            () => sendOrder(entry, u, [], 'auto', { manual: !u.manual }), 'desk20-btn');
          autoBtn.dataset.fk = 'act:auto:' + uid;
          const wdBtn = btn(uhead, '部曲退兵', () => withdraw(entry, u), 'desk20-btn');
          wdBtn.dataset.fk = 'act:withdraw:' + uid;
        }
        sec.append(uhead);

        const ups = pm.list.filter(p => String(p.unit) === uid);
        if (ups.length) {
          sec.append(el('div', 'desk20-pending', '待处理 · ' + ups.map(p =>
            (p.label || taskNames[p.task] || (p.op === 'recall' ? '归队' : p.op || '命令')) + ' ' +
            (p.ids || []).map(id => '#' + shortId(id)).join(' ')
          ).join(' / ')));
        }

        const picked = fs.filter(f => sel.has(String(f.id)));
        const pickedIds = () => picked.map(f => f.id);
        const ready = f => !isSent(f, pm) && (f.men || 0) > 0 && f.morale !== 0 &&
          !isBroken(v, f) && !isCooling(v, f);

        const acts = el('div', 'desk20-unitacts');
        acts.append(el('span', 'desk20-selinfo', '已选 ' + picked.length + ' 旗'));
        if (canLead && u.manual) {
          const bIdle = btn(acts, '选空闲', () => {
            sel.clear();
            for (const f of fs) if (ready(f)) sel.add(String(f.id));
            selByUnit.set(uid, sel);
            draw();
          }, 'desk20-btn');
          bIdle.title = '选中全部可派空闲旗';
          bIdle.dataset.fk = 'sel:' + uid + ':idle';

          const bClear = btn(acts, '清选', () => {
            sel.clear();
            selByUnit.set(uid, sel);
            draw();
          }, 'desk20-btn');
          bClear.title = '清空本部曲选择';
          bClear.dataset.fk = 'sel:' + uid + ':clear';

          for (const [task, title] of Object.entries(assignTasks)) {
            const btask = btn(acts, title,
              () => sendOrder(entry, u, pickedIds(), 'assign', { task, to: task==='guard'?campSeg:targetTo }), 'desk20-btn');
            btask.disabled = night || !picked.length || !picked.every(ready);
            btask.title = task==='raid'?'各旗自行寻村，夜间结算':task==='guard'?'留守当前本阵段':night
              ? '夜间不派新任务，晨间再令'
              : '派所选空闲旗执行「' + title + '」；目标第' + targetTo + '段（点“目标”可改）';
            btask.dataset.fk = 'task:' + uid + ':' + task;
          }

          const bsearch = btn(acts, '搜救',
            () => sendOrder(entry, u, pickedIds(), 'search', { to: searchTo }), 'desk20-btn');
          bsearch.disabled = night || !picked.length || !picked.every(ready);
          bsearch.title = '派所选空闲旗从本阵搜寻至第' + searchTo + '段（点“搜寻终点”可改）；未回报前不显示方位';
          bsearch.dataset.fk = 'act:search:' + uid;

          for (let ration = 0; ration <= 2; ration++) {
            const br = btn(acts, rationText(ration),
              () => sendOrder(entry, u, pickedIds(), 'ration', { ration }), 'desk20-btn');
            br.disabled = !picked.length || !picked.every(ready);
            br.title = '为所选旗配餐：' + rationText(ration);
            br.dataset.fk = 'ration:' + uid + ':' + ration;
          }
        } else if (!u.manual) {
          acts.append(el('span', 'desk20-hint', '委任部曲由部将自行调遣'));
        } else if (!canLead) {
          acts.append(el('span', 'desk20-hint', '当前不可直接指挥'));
        }
        sec.append(acts);

        const flagBox = el('div', 'desk20-flags');
        for (const f of fs) {
          const fid = String(f.id);
          const sent = isSent(f, pm);
          const canPick = pickable(f);
          const row = el('div', 'desk20-flag' + (sent ? ' sent' : '') + (sel.has(fid) ? ' on' : ''));
          const art = el('span', 'desk20-flag-art');
          art.innerHTML = flagArtSvg(f, f.side || v.side, isBroken(v, f));
          const label = '#' + shortId(f.id) + ' · ' + (f.men ?? '?') + '人 · ' +
            statusFor(f, pm, sent) + ' · ' + locText(f, v);
          const fb = el('button', 'desk20-flagbtn');
          fb.type = 'button';
          fb.disabled = !canPick;
          fb.setAttribute('aria-pressed', sel.has(fid) ? 'true' : 'false');
          fb.title = label;
          fb.append(art, el('span', 'desk20-flagtxt', label));
          fb.dataset.fk = 'flag:' + uid + ':' + fid;
          if (canPick) {
            fb.onclick = () => {
              const cur = selByUnit.get(uid) || new Set();
              if (cur.has(fid)) cur.delete(fid); else cur.add(fid);
              selByUnit.set(uid, cur);
              draw();
            };
          }
          row.append(fb);

          const more = btn(row, '详情', () => {
            detailFlag = String(detailFlag) === fid ? null : fid;
            draw();
          }, 'desk20-btn desk20-more');
          more.setAttribute('aria-expanded', String(detailFlag) === fid ? 'true' : 'false');
          more.title = '查看旗详情';
          more.dataset.fk = 'more:' + uid + ':' + fid;

          if (sent && f.task!=='return' && f.task!=='search' && canLead && u.manual && (f.men || 0) > 0) {
            if (pm.recallPending.has(fid)) {
              row.append(el('small', 'desk20-wait', '归队待执行'));
            } else if (f.returning) {
              row.append(el('small', 'desk20-wait', '归队途中'));
            } else {
              const rb = btn(row, '归队', () => sendOrder(entry, u, [f.id], 'recall'), 'desk20-btn desk20-mini');
              rb.title = '发出归队令；本阵收到归队事实前该旗仍半透明且不可选';
              rb.dataset.fk = 'recall:' + uid + ':' + fid;
            }
          }
          flagBox.append(row);
        }
        sec.append(flagBox);

        if (detailFlag != null) {
          const df = fs.find(f => String(f.id) === String(detailFlag));
          if (df) sec.append(detailBox(df, u));
        }
        return sec;
      };

      const body = el('div', 'desk20-dockbody');
      const openList = units.filter(u => openUnits.has(String(u.id)));
      if (!openList.length) {
        body.append(el('p', 'desk20-emptybody', '点地图上的旗群或上方部曲名展开对应名单。'));
      }
      for (const u of openList) body.append(unitPanel(u));

      const logD = el('details', 'desk20-known');
      logD.append(el('summary', '', '本阵所闻'),
        el('pre', 'desk20-log', (v.log || []).slice(-36).reverse()
          .map(e => typeof e === 'string' ? e : ((e && e.text) || '')).join('\n') || '（暂无可阅军情）'));
      body.append(logD);
      dock.append(body);
      shell.append(dock);
      commit();
    }

    root.onkeydown = ev => {
      if (ev.key !== 'Escape') return;
      if (mode !== 'browse') {
        ev.preventDefault();
        ev.stopPropagation();
        cancelTargeting();
      } else if (mailOpen) {
        ev.preventDefault();
        ev.stopPropagation();
        mailOpen = false;
        fresh = new Set();
        draw();
      }
    };

    open.onclick = () => {
      if (typeof stop === 'function') stop();
      shownKey = null;
      if (typeof root.showModal === 'function') {
        if (!root.open) root.showModal();
      } else {
        root.removeAttribute('hidden');
        root.setAttribute('open', 'open');
      }
      draw();
    };

    const count = entries().length;
    open.textContent = count ? '本阵 · ' + count + ' 处交锋' : '本阵';
    open.className = count ? 'hot' : '';
    if (root.open) draw();
  }

  /* ===== 开发全知战录：默认关闭，独立对话框，生产路径不引用（160 原文） ===== */
  function openDev(s, battle) {
    if (!devMode) return null;
    const B = globalThis.Bridge20;
    if (!B || typeof B.devView !== 'function') return null;
    const dump = B.devView(s, battle);
    let dlg = devDlg;
    if (!dlg || !dlg.isConnected) {
      dlg = el('dialog');
      dlg.id = 'dev20';
      document.body.append(dlg);
      devDlg = dlg;
    }
    dlg.replaceChildren();
    const top = el('header');
    top.append(el('strong', '', '开发全知战录 · 隔离视图'));
    btn(top, '关闭', () => {
      if (typeof dlg.close === 'function') dlg.close();
      else dlg.removeAttribute('open');
    });
    dlg.append(top);
    const pre = el('pre', '', dump && Array.isArray(dump.log)
      ? dump.log.slice().reverse().map(l => typeof l === 'string'
        ? l : ((l.tick != null ? '第' + l.tick + '步 ' : '') + (l.kind || '') + ' ' + (l.text || JSON.stringify(l)))
      ).join('\n')
      : '无全知数据。');
    dlg.append(pre);
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', 'open');
    return dlg;
  }

  function setDevMode(on) { devMode = !!on; }

  return { update, flagArtSvg, openDev, setDevMode, isDevMode: () => devMode };
})();