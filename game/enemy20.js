// enemy20.js
globalThis.Enemy20 = (() => {
  'use strict';

  const SEG_MIN = 1;
  const SEG_MAX = 12;
  const FLAG_SVG = '<svg viewBox="0 0 24 32" aria-hidden="true" focusable="false">' +
    '<path d="M5.5 30V3" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>' +
    '<path fill="currentColor" fill-rule="evenodd" d="M6.5 4.5h13l-2.8 5.3 2.8 5.2h-13zM10.6 9.8l2-1.9 2 1.9-2 1.9z"/>' +
    '</svg>';

  function el(tag, cls) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    return node;
  }

  function toSeg(value) {
    if (value == null || typeof value === 'boolean' || typeof value === 'object') return null;
    if (typeof value === 'string' && value.trim() === '') return null;
    const n = Number(value);
    return Number.isInteger(n) && n >= SEG_MIN && n <= SEG_MAX ? n : null;
  }

  function toCount(value) {
    if (value == null || typeof value === 'boolean' || typeof value === 'object') return null;
    if (typeof value === 'string' && value.trim() === '') return null;
    const n = Number(value);
    return Number.isInteger(n) && n >= 0 ? n : null;
  }

  function toHour(value) {
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) return null;
      return { raw: value, text: String(value), order: value };
    }
    if (typeof value === 'string') {
      const s = value.trim();
      if (!s) return null;
      const n = Number(s);
      return { raw: s, text: s, order: Number.isFinite(n) ? n : null };
    }
    return null;
  }

  /* 只取 enemies 的 segment/count/observedHour；同段按观察时刻去旧，空段 count=0 保留为无旗 */
  function reportsOf(view) {
    const src = view && Array.isArray(view.enemies) ? view.enemies : [];
    if (!src.length) return [];
    const bySeg = new Map();
    for (let i = 0; i < src.length; i++) {
      const item = src[i];
      if (!item || typeof item !== 'object') continue;
      const segment = toSeg(item.segment);
      if (segment == null) continue;
      const count = toCount(item.count);
      if (count == null) continue;
      const hour = toHour(item.observedHour);
      if (!hour) continue;
      const prev = bySeg.get(segment);
      if (!prev || hour.order == null || prev.hour.order == null ||
          hour.order >= prev.hour.order) {
        bySeg.set(segment, { segment, count, hour });
      }
    }
    const out = Array.from(bySeg.values());
    out.sort((a, b) => a.segment - b.segment);
    return out;
  }

  function layoutFor(n) {
    let cols, fw, fh;
    if (n <= 3) { cols = 1; fw = 19; fh = 25; }
    else if (n <= 8) { cols = 2; fw = 16; fh = 21; }
    else if (n <= 18) { cols = 3; fw = 13; fh = 17; }
    else if (n <= 32) { cols = 4; fw = 11; fh = 15; }
    else if (n <= 60) { cols = 5; fw = 10; fh = 13; }
    else { cols = 6; fw = 9; fh = 12; }

    const gap = 1;
    const rows = Math.ceil(n / cols);
    const maxHeight = 196;
    const fit = Math.floor((maxHeight - (rows - 1) * gap) / rows);
    if (Number.isFinite(fit) && fit < fh) fh = Math.max(6, fit);
    return { cols, fw, fh, gap };
  }

  function decorate(root, view) {
    if (!root || root.nodeType !== 1) return root;
    if (root.querySelector('.en20-layer')) return root;

    const reports = reportsOf(view);
    if (!reports.length) return root;

    const lanes = root.querySelector('.fs20-lanes');
    if (!lanes) return root;

    const layer = el('div', 'en20-layer');
    layer.setAttribute('role', 'group');
    layer.setAttribute('aria-label', '已观察敌军');

    const tip = el('div', 'en20-tip');
    tip.setAttribute('aria-hidden', 'true');
    let tipFor = null;
    let tipText = '';
    let any = false;

    function placeTip(btn) {
      const rr = root.getBoundingClientRect();
      const br = btn.getBoundingClientRect();
      const tr = tip.getBoundingClientRect();
      const pad = 4;
      let left = br.left - rr.left + (br.width - tr.width) / 2;
      let top = br.top - rr.top - tr.height - 4;
      if (top < pad) top = br.bottom - rr.top + 4;
      if (left < pad) left = pad;
      const maxLeft = rr.width - pad - tr.width;
      if (maxLeft > pad && left > maxLeft) left = maxLeft;
      tip.style.left = Math.round(left) + 'px';
      tip.style.top = Math.round(top) + 'px';
    }

    function showTip(btn, text) {
      if (tipFor !== btn || tipText !== text || !tip.classList.contains('is-on')) {
        tipFor = btn;
        tipText = text;
        tip.textContent = text;
        tip.classList.add('is-on');
      }
      placeTip(btn);
    }

    function hideTip(btn) {
      if (tipFor !== btn) return;
      const active = root.ownerDocument && root.ownerDocument.activeElement === btn;
      let hovered = false;
      try {
        hovered = typeof btn.matches === 'function' && btn.matches(':hover');
      } catch (_) {
        hovered = false;
      }
      if (active || hovered) return;
      tipFor = null;
      tipText = '';
      tip.classList.remove('is-on');
      tip.textContent = '';
    }

    function makeFlag(report, hourText, idx) {
      const btn = el('button', 'en20-flag');
      btn.type = 'button';
      btn.dataset.segment = String(report.segment);
      btn.dataset.observedHour = String(report.hour.raw);
      btn.dataset.flagIndex = String(idx);

      const label = '敌旗，第' + report.segment + '段' +
        (report.count > 1 ? '，共' + report.count + '旗' : '') +
        '，' + hourText;
      btn.setAttribute('aria-label', label);

      const art = el('span', 'en20-flag-art');
      art.setAttribute('aria-hidden', 'true');
      art.innerHTML = FLAG_SVG;
      btn.append(art);

      btn.addEventListener('click', ev => { ev.stopPropagation(); });
      btn.addEventListener('keydown', ev => {
        if (ev.key !== 'Escape') ev.stopPropagation();
      });
      btn.addEventListener('pointerenter', () => showTip(btn, hourText));
      btn.addEventListener('pointerleave', () => hideTip(btn));
      btn.addEventListener('mouseenter', () => showTip(btn, hourText));
      btn.addEventListener('mouseleave', () => hideTip(btn));
      btn.addEventListener('focus', () => showTip(btn, hourText));
      btn.addEventListener('blur', () => hideTip(btn));
      return btn;
    }

    for (const report of reports) {
      if (report.count <= 0) continue;

      const col = el('div', 'en20-col');
      col.dataset.segment = String(report.segment);
      col.style.gridColumn = report.segment + ' / span 1';
      col.style.gridRow = '1';

      const plan = layoutFor(report.count);
      const cluster = el('div', 'en20-cluster');
      cluster.dataset.segment = String(report.segment);
      cluster.style.setProperty('--en20-cols', String(plan.cols));
      cluster.style.setProperty('--en20-fw', plan.fw + 'px');
      cluster.style.setProperty('--en20-fh', plan.fh + 'px');
      cluster.style.setProperty('--en20-gap', plan.gap + 'px');

      const hourText = '观察时 ' + report.hour.text;
      for (let i = 0; i < report.count; i++) {
        cluster.append(makeFlag(report, hourText, i));
      }
      col.append(cluster);
      layer.append(col);
      any = true;
    }

    if (!any) return root;
    root.classList.add('en20');
    lanes.append(layer);
    root.append(tip);
    return root;
  }

  const FS = globalThis.FieldScene20;
  const originalRender = FS && typeof FS.render === 'function'
    ? (FS.render.__enemy20Original || FS.render)
    : null;

  function render(view, ui) {
    const host = globalThis.FieldScene20;
    const base = originalRender ||
      (host && typeof host.render === 'function' ? host.render : null);
    if (typeof base !== 'function') return null;
    const root = base.call(host || globalThis, view, ui);
    return decorate(root, view);
  }

  if (FS && typeof FS.render === 'function' && !FS.render.__enemy20Wrapped) {
    const wrapped = function enemy20Render(view, ui) {
      return render(view, ui);
    };
    wrapped.__enemy20Wrapped = true;
    wrapped.__enemy20Original = originalRender;
    FS.render = wrapped;
  }

  return { render };
})();