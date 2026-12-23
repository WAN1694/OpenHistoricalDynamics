/*
 * FieldScene20 · 173 冈崎战场美术二审（在 169 上实现；170 不改）
 * 静态候选：未运行、未截图、未实测。
 *
 * 实际消费字段（169/170 现契约）：
 *   view: side, tick, place, camp.segment,
 *         walls[].name/hp/max/statusLabel,
 *         sites[].id/kind/label/segment/known/clash,
 *         flags[].id/side/observed/positionKnown/segment/atCamp/reportTick/task
 *   ui:   mode, segment, onSegment(n), onGroup(ids), onCancel(), flagSvg(flag)
 * 旗帜的士气角度、配餐幅宽/纹章、破损仍由 170 的 ui.flagSvg 逐旗提供，本模块不重画。
 *
 * 缺失数据 / 不推断边界：
 *   1) 劫掠贴村关联在 169/170 中未保证产出。仅认显式字段
 *      siteId/siteKey/site/location/villageId/targetSiteId/targetSite/raidSiteId
 *      或字符串 atSite，并与同段已发现地点按 id 或唯一 label 精确匹配；
 *      无关联、关联到未发现地点或跨段时不强配，仍按普通队列绘制。
 *   2) 支援/截击/护送/主攻/守备等仅认 flag.task 的明确值（兼容 170 的英文任务键）；
 *      未从 pending、mail、unit、位置或兵力推断；未发现 169/170 提供独立事件流字段。
 *   3) 未知任务归“未知任务”独立列，不与已知任务同列混排。
 *   4) 未报位置不落图；旧报只用 reportTick 所报段并标旧报。
 *      atCamp 旗若所报段与 camp.segment 不一致，保留在其所报段按普通队列绘制，不搬到本阵图标。
 *   5) 已观察敌踪仍按 169 汇总为底部“阵前”单标，不逐旗绘制（30 要求己方逐旗）。
 *   6) data-site-id 仅对带稳定 id 的已发现地点写入；每面已落图己方旗按钮均带 data-flag-id。
 *
 * 待验项（未执行）：
 *   - 1366×768 与 1600×1050 实际尺寸、无横滚、旗簇与村庄/城防不重叠；
 *   - 冈崎样例：16 旗留营、36 旗集中、分兵主攻、同段双村劫掠、未报与旧报；
 *   - 重绘位置稳定、旗数可数、点旗调遣、选段/键盘/焦点恢复、半透明名单（170 侧）；
 *   - 实战仅信长正常进军冈崎。
 */
globalThis.FieldScene20 = (() => {
  'use strict';

  const SEG_MIN = 1;
  const SEG_MAX = 12;
  const MODE_SET = new Set(['browse', 'advance', 'assign', 'search', 'scout']);
  const MODE_LABEL = {
    advance: '推进落点',
    assign: '指派落点',
    search: '搜寻终点',
    scout: '探查落点'
  };
  const FORT_ORDER = ['栅', '内城', '天守'];

  const TASK_LABEL = {
    attack: '主攻',
    guard: '守备',
    raid: '劫掠',
    intercept: '截击',
    escort: '护送',
    support: '支援',
    search: '搜寻',
    recall: '归队',
    unknown: '任务未报'
  };
  const TASK_KEYS = new Set(['attack', 'guard', 'raid', 'intercept', 'escort', 'support', 'search', 'recall']);
  const TASK_ZH = {
    '主攻': 'attack', '守备': 'guard', '劫掠': 'raid',
    '截击': 'intercept', '护送': 'escort', '支援': 'support',
    '搜寻': 'search', '搜救': 'search', '归队': 'recall'
  };
  const TASK_ORDER = ['attack', 'guard', 'support', 'intercept', 'escort', 'search', 'recall', 'raid', 'unknown'];

  /* 160 既有城防轮廓，逐字保留 */
  const WALL_ART = {
    栅: 'M4 6V34M12 6V34M20 6V34M28 6V34M36 6V34M2 14H38M2 26H38',
    内城: 'M2 34H38M4 34V19H11V11H29V19H36V34M7 11L14 5H26L33 11ZM11 19H29M16 34V23H24V34',
    天守: 'M3 34H37M8 34V26H32V34M4 26L12 20H28L36 26ZM12 20V16H28V20M8 16L15 11H25L32 16ZM15 11V8H25V11M10 8L20 2L30 8Z'
  };

  /* 静态线描美术；view 文本均不进入 innerHTML */
  const SITE_ART = {
    village: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 20h20M4 20v-7h6v7M14 20v-7h6v7M3 13l4-5 4 5M13 13l4-5 4 5M10 20v-3h2v3M17 20v-3h2v3"/></svg>`,
    field: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 19 8 7h11l-3 12H3ZM8 11h10M6 15h12M10 19l2-8"/></svg>`,
    clash: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4l14 16M19 4 5 20M4 17l3 3M20 17l-3 3"/></svg>`,
    unknown: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5 21.5 12 12 21.5 2.5 12Z" stroke-dasharray="2.5 2.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg>`
  };

  const TENT_SVG = `<svg viewBox="0 0 120 64" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 61h114" stroke-width="2" opacity=".38"/><path d="M8 60 31 23 54 60M31 23V7l12 5-12 6M17 60l14-21 14 21M13 60v-7M49 60v-7" stroke-width="2.2"/><path d="M59 60l17-27 17 27M76 33V19l10 4-10 5M68 60l8-13 8 13M64 60v-5M92 60v-5" stroke-width="2"/><path d="M100 60V42l9 4-9 5M106 60v-8" stroke-width="1.8" opacity=".75"/><path d="M26 36l5-1M22 43l8-2M84 41l6-1M80 48l8-2" stroke-width="1.2" opacity=".45"/></svg>`;

  const HQ_SVG = `<svg viewBox="0 0 36 20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h32M7 18 18 5l11 13M18 5V1h7l-2 2 2 2h-7M12 18l6-7 6 7"/></svg>`;

  const CLASH_SVG = `<svg viewBox="0 0 18 18" aria-hidden="true" focusable="false"><circle cx="9" cy="9" r="7.5" fill="rgba(250,244,223,.82)"/><path d="M4 3.5l10 11M14 3.5 4 14.5" fill="none" stroke="#a43c27" stroke-width="2" stroke-linecap="round"/></svg>`;

  const CONTACT_SVG = `<svg viewBox="0 0 18 18" aria-hidden="true" focusable="false"><path d="M9 1.8 16.2 9 9 16.2 1.8 9Z" fill="rgba(250,244,223,.55)" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.4 2"/><circle cx="9" cy="9" r="1.6" fill="currentColor"/></svg>`;

  let lastAimCtl = null;

  function el(tag, cls) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    return node;
  }

  function txt(tag, cls, value) {
    const node = el(tag, cls);
    if (value != null) node.textContent = String(value);
    return node;
  }

  function toId(value) {
    return value == null ? '' : String(value);
  }

  function shortId(value) {
    const s = toId(value);
    const i = s.lastIndexOf('#');
    return i >= 0 ? s.slice(i + 1) : s;
  }

  function toSeg(value) {
    if (value == null || typeof value === 'boolean' || typeof value === 'object') return null;
    if (typeof value === 'string' && value.trim() === '') return null;
    const n = Number(value);
    return Number.isInteger(n) && n >= SEG_MIN && n <= SEG_MAX ? n : null;
  }

  function toTick(value) {
    if (value == null || typeof value === 'boolean' || typeof value === 'object') return null;
    if (typeof value === 'string' && value.trim() === '') return null;
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) return null;
    return Math.trunc(n);
  }

  function cmpStr(a, b) {
    const sa = a == null ? '' : String(a);
    const sb = b == null ? '' : String(b);
    return sa < sb ? -1 : (sa > sb ? 1 : 0);
  }

  function own(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  /*
   * 只认视图中的已报位置：
   * - positionKnown 必须为 true
   * - segment 必须是 1..12 的整数，越界/0 不夹取、不落图
   * - atCamp 可在营；离营还必须有 reportTick
   * - reportTick < view.tick 记旧报
   * 绝不回退到 rendezvousSegment/task/pending 等推测位置。
   */
  function positionOf(view, flag) {
    if (!flag || flag.positionKnown !== true) return null;
    const segment = toSeg(flag.segment);
    if (segment == null) return null;
    if (flag.atCamp === true) {
      return { segment, atCamp: true, reportTick: null, stale: false };
    }
    const reportTick = toTick(flag.reportTick);
    if (reportTick == null) return null;
    const now = toTick(view && view.tick);
    return {
      segment,
      atCamp: false,
      reportTick,
      stale: now != null && reportTick < now
    };
  }

  /* 仅取视图里明确的旗任务；未知不推断 */
  function taskOf(flag) {
    if (!flag || typeof flag.task !== 'string') return 'unknown';
    const raw = flag.task.trim();
    if (!raw) return 'unknown';
    const low = raw.toLowerCase();
    if (TASK_KEYS.has(low)) return low;
    return own(TASK_ZH, raw) ? TASK_ZH[raw] : 'unknown';
  }

  /* 明确的地点关联凭据；不把 atSite:true/inVillage:true 当作具体村 ID */
  function siteRefOf(flag) {
    if (!flag) return null;
    const keys = ['siteId', 'siteKey', 'site', 'location', 'villageId', 'targetSiteId', 'targetSite', 'raidSiteId'];
    for (const k of keys) {
      const v = flag[k];
      if (v != null && typeof v !== 'object' && typeof v !== 'function') {
        const s = String(v).trim();
        if (s !== '') return s;
      }
    }
    if (typeof flag.atSite === 'string' && flag.atSite.trim() !== '') return flag.atSite.trim();
    return null;
  }

  function findSiteFor(items, ref) {
    let byId = null;
    const byLabel = [];
    for (const s of items) {
      if (s.id != null && s.id === ref) byId = s;
      if (s.label !== '' && s.label === ref) byLabel.push(s);
    }
    if (byId) return byId;
    return byLabel.length === 1 ? byLabel[0] : null;
  }

  function itemCompare(a, b) {
    return cmpStr(toId(a.flag.id), toId(b.flag.id));
  }

  function flagAria(item, siteLabel) {
    const parts = [
      '旗 #' + (shortId(item.flag.id) || '?'),
      TASK_LABEL[item.task] || '任务未报',
      '第' + item.pos.segment + '段' + (item.pos.atCamp ? '本阵营中' : '')
    ];
    if (siteLabel) parts.push('贴' + siteLabel);
    if (item.pos.stale) {
      parts.push('旧报' + (item.pos.reportTick != null ? '，报于第' + item.pos.reportTick + '步' : ''));
    }
    return parts.join('，');
  }

  function makeFlagButton(item, ui, siteLabel) {
    const btn = el('button', 'fs20-flagbtn');
    btn.type = 'button';
    btn.dataset.flagId = toId(item.flag.id);
    btn.dataset.segment = String(item.pos.segment);
    btn.dataset.task = item.task;
    if (item.pos.atCamp) btn.dataset.atCamp = 'true';
    if (item.pos.stale) btn.dataset.stale = 'true';

    const label = flagAria(item, siteLabel);
    btn.setAttribute('aria-label', label);
    btn.title = label;

    const holder = el('span', 'fs20-flag');
    holder.setAttribute('aria-hidden', 'true');
    let svg = '';
    if (ui && typeof ui.flagSvg === 'function') {
      try {
        const out = ui.flagSvg(item.flag);
        if (typeof out === 'string') svg = out;
      } catch (_) {
        svg = '';
      }
    }
    if (svg) {
      holder.innerHTML = svg;
    } else {
      holder.dataset.missing = 'true';
      holder.append(txt('span', 'fs20-flag-missing', '旗'));
    }
    btn.append(holder);

    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      if (ui && typeof ui.onGroup === 'function') ui.onGroup([item.flag.id]);
    });
    return btn;
  }

  function splitBalanced(items, maxRows) {
    if (!items.length) return [];
    const limit = Math.max(1, maxRows);
    const count = Math.max(1, Math.ceil(items.length / limit));
    const base = Math.floor(items.length / count);
    const rem = items.length % count;
    const out = [];
    let idx = 0;
    for (let c = 0; c < count; c++) {
      const size = base + (c < rem ? 1 : 0);
      if (size > 0) {
        out.push(items.slice(idx, idx + size));
        idx += size;
      }
    }
    return out;
  }

  function groupByTask(sorted) {
    const map = new Map();
    for (const it of sorted) {
      if (!map.has(it.task)) map.set(it.task, []);
      map.get(it.task).push(it);
    }
    const out = [];
    for (const task of TASK_ORDER) {
      if (map.has(task)) {
        out.push({ task, list: map.get(task) });
        map.delete(task);
      }
    }
    for (const [task, list] of map) out.push({ task, list });
    return out;
  }

  function buildColumns(groups, maxRows) {
    const cols = [];
    for (const g of groups) {
      for (const slice of splitBalanced(g.list, maxRows)) {
        cols.push({ task: g.task, items: slice });
      }
    }
    return cols;
  }

  /* 主攻列居中，其余任务列由近到远左右交替贴在外侧，保证同列不同任务不混 */
  function arrangeColumns(cols) {
    if (cols.length < 2) return cols.slice();
    const attacks = cols.filter(c => c.task === 'attack');
    if (!attacks.length) return cols.slice();
    const others = cols.filter(c => c.task !== 'attack');
    const total = cols.length;
    const slots = new Array(total);
    const start = Math.floor((total - attacks.length) / 2);
    attacks.forEach((c, i) => { slots[start + i] = c; });
    others.forEach((c, k) => {
      const off = Math.floor(k / 2);
      const idx = (k % 2 === 0)
        ? (start + attacks.length + off)
        : (start - 1 - off);
      slots[idx] = c;
    });
    return slots;
  }

  function campPlan(n) {
    let cfg;
    if (n <= 20) cfg = { fw: 17, fh: 22, upRows: 4, downRows: 3, baseCols: 5 };
    else if (n <= 40) cfg = { fw: 14, fh: 18, upRows: 5, downRows: 4, baseCols: 5 };
    else if (n <= 66) cfg = { fw: 12, fh: 15, upRows: 6, downRows: 5, baseCols: 6 };
    else cfg = { fw: 10, fh: 13, upRows: 7, downRows: 6, baseCols: 7 };

    const needCols = Math.ceil(n / Math.max(1, cfg.upRows + cfg.downRows));
    const maxCols = Math.max(cfg.baseCols, needCols);
    const upCap = cfg.upRows * maxCols;
    const downCap = cfg.downRows * maxCols;
    let nUp = Math.ceil(n / 2);
    if (nUp > upCap) nUp = upCap;
    let nDown = n - nUp;
    if (nDown > downCap) {
      nDown = downCap;
      nUp = Math.min(upCap, n - nDown);
    }
    if (nUp + nDown < n) nUp = n - nDown;

    const upCols = nUp > 0 ? Math.ceil(nUp / cfg.upRows) : 0;
    const downCols = nDown > 0 ? Math.ceil(nDown / cfg.downRows) : 0;
    const upW = upCols > 0 ? upCols * cfg.fw + (upCols - 1) : 0;
    const downW = downCols > 0 ? downCols * cfg.fw + (downCols - 1) : 0;

    return {
      fw: cfg.fw,
      fh: cfg.fh,
      gap: 1,
      upRows: cfg.upRows,
      downRows: cfg.downRows,
      nUp,
      nDown,
      centerHalf: Math.max(upW, downW) / 2
    };
  }

  function campWing(className, list, maxRows, plan, ui) {
    const wrap = el('div', 'fs20-hqflags ' + className);
    wrap.style.setProperty('--fw', plan.fw + 'px');
    wrap.style.setProperty('--fh', plan.fh + 'px');
    wrap.style.setProperty('--fgap', plan.gap + 'px');
    for (const group of splitBalanced(list, maxRows)) {
      const file = el('div', 'fs20-ffile');
      for (const item of group) file.append(makeFlagButton(item, ui));
      wrap.append(file);
    }
    return wrap;
  }

  function renderCampCluster(col, items, ui, plan) {
    const sorted = items.slice().sort(itemCompare);
    const up = sorted.slice(0, plan.nUp);
    const down = sorted.slice(plan.nUp);
    if (up.length) col.append(campWing('fs20-hqflags-up', up, plan.upRows, plan, ui));
    if (down.length) col.append(campWing('fs20-hqflags-down', down, plan.downRows, plan, ui));
  }

  /*
   * 本段己方旗列阵：
   * - 非本阵段：按任务分列，每列只含同一任务；主攻列居中，纵向短列沿中线；
   * - 本阵段：列避让图标与营中旗簇中心，放左右两侧，严禁盖图标。
   */
  function renderFormation(col, items, ui, hasHQ, centerHalf) {
    if (!items.length) return;
    const sorted = items.slice().sort(itemCompare);
    const n = sorted.length;
    const groups = groupByTask(sorted);

    let base;
    if (n <= 6) base = { fw: 24, fh: 29, rows: 3, cols: 2 };
    else if (n <= 12) base = { fw: 21, fh: 26, rows: 4, cols: 3 };
    else if (n <= 24) base = { fw: 18, fh: 23, rows: 6, cols: 4 };
    else if (n <= 40) base = { fw: 15, fh: 20, rows: 8, cols: 5 };
    else if (n <= 60) base = { fw: 13, fh: 17, rows: 10, cols: 6 };
    else base = { fw: 11, fh: 14, rows: 12, cols: 7 };

    const gapX = n <= 12 ? 2 : 1;
    const gapY = gapX;
    let maxRows = Math.max(base.rows, Math.ceil(n / base.cols));

    if (hasHQ) {
      while (maxRows < n) {
        const test = buildColumns(groups, maxRows);
        if (test.length <= 4) break;
        maxRows++;
      }
    }

    const cols = arrangeColumns(buildColumns(groups, maxRows));
    let fw = base.fw;
    let fh = base.fh;
    let lanes = null;
    let unitCols = cols;

    if (!hasHQ) {
      const maxWidth = 78;
      if (cols.length * fw + (cols.length - 1) * gapX > maxWidth) {
        fw = Math.max(8, Math.floor((maxWidth - (cols.length - 1) * gapX) / cols.length));
      }
      const maxRowsUsed = cols.reduce((m, c) => Math.max(m, c.items.length), 1);
      const maxHeight = 252;
      if (maxRowsUsed * (fh + gapY) - gapY > maxHeight) {
        fh = Math.max(8, Math.floor((maxHeight - (maxRowsUsed - 1) * gapY) / maxRowsUsed));
      }
    } else {
      const half = Math.max(15, centerHalf);
      const sideCapRaw = Math.floor((43 - half + gapX) / (10 + gapX));
      const sideCap = Math.max(1, Math.min(3, sideCapRaw));
      const maxUnits = sideCap * 2;

      if (cols.length > maxUnits) {
        const packs = [];
        for (let i = 0; i < maxUnits; i++) packs.push([]);
        cols.forEach((c, i) => { packs[i % maxUnits].push(c); });
        lanes = packs.filter(l => l.length);
        unitCols = lanes;
      }

      const units = unitCols.length;
      const rings = Math.max(1, Math.ceil(units / 2));
      let maxFw;
      if (rings === 1) maxFw = Math.floor(42 - half);
      else maxFw = Math.floor((42 - half - (rings - 1) * gapX) / rings);
      fw = Math.max(6, Math.min(fw, maxFw));

      let maxRowsUsed = 1;
      let maxBlocks = 0;
      for (const u of unitCols) {
        if (lanes) {
          let rows = 0;
          let blocks = 0;
          for (const c of u) {
            rows += c.items.length;
            blocks++;
          }
          maxRowsUsed = Math.max(maxRowsUsed, rows);
          maxBlocks = Math.max(maxBlocks, blocks);
        } else {
          maxRowsUsed = Math.max(maxRowsUsed, u.items.length);
        }
      }

      const maxHeight = 244;
      const sep = 4;
      const totalH = maxRowsUsed * (fh + gapY) - gapY + Math.max(0, maxBlocks - 1) * sep;
      if (totalH > maxHeight) {
        fh = Math.floor((maxHeight - Math.max(0, maxBlocks - 1) * sep - (maxRowsUsed - 1) * gapY) / maxRowsUsed);
      }
      if (!Number.isFinite(fh) || fh < 7) fh = 7;
    }

    const box = el('div', 'fs20-formation');
    if (hasHQ) box.classList.add('fs20-formation-side');
    box.style.setProperty('--fw', fw + 'px');
    box.style.setProperty('--fh', fh + 'px');
    box.style.setProperty('--fgap', gapY + 'px');

    if (!hasHQ) {
      const totalWidth = cols.length * fw + (cols.length - 1) * gapX;
      const startX = -totalWidth / 2 + fw / 2;
      cols.forEach((c, j) => {
        const file = el('div', 'fs20-ffile');
        file.dataset.task = c.task;
        file.style.left = (startX + j * (fw + gapX)) + 'px';
        for (const it of c.items) file.append(makeFlagButton(it, ui));
        box.append(file);
      });
    } else {
      const half = Math.max(15, centerHalf);
      const inner = half + 1 + fw / 2;
      unitCols.forEach((u, idx) => {
        const side = idx % 2 === 0 ? -1 : 1;
        const ring = Math.floor(idx / 2);
        const x = side * (inner + ring * (fw + gapX));
        const file = el('div', 'fs20-ffile');
        if (lanes) {
          file.dataset.task = 'mixed-lanes';
          for (const c of u) {
            const g = el('div', 'fs20-fgroup');
            g.dataset.task = c.task;
            for (const it of c.items) g.append(makeFlagButton(it, ui));
            file.append(g);
          }
        } else {
          file.dataset.task = u.task;
          for (const it of u.items) file.append(makeFlagButton(it, ui));
        }
        file.style.left = x + 'px';
        box.append(file);
      });
    }
    col.append(box);
  }

  function makeSiteNode(site) {
    const node = el('span', 'fs20-site');
    if (site.id != null) node.dataset.siteId = site.id;
    node.dataset.kind = site.kind;
    if (site.clash) node.dataset.clash = 'true';

    const icon = el('span', 'fs20-site-ico');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = own(SITE_ART, site.kind) ? SITE_ART[site.kind] : SITE_ART.unknown;
    node.append(icon);

    if (site.label) node.append(txt('small', 'fs20-site-label', site.label));

    if (site.clash) {
      const clash = el('span', 'fs20-clash');
      clash.setAttribute('aria-hidden', 'true');
      clash.innerHTML = CLASH_SVG;
      node.append(clash);
    }

    const aria = (site.label || '已知地点') + (site.clash ? '，已知交锋' : '');
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', aria);
    node.title = aria;
    return node;
  }

  function raidDirFor(site, viewSide) {
    const first = site.raidItems[0];
    if (!first) return 'left';
    const fs = first.flag.side == null ? viewSide : String(first.flag.side);
    return fs === 'D' ? 'right' : 'left';
  }

  function makeRaidBlock(site, dir, ui) {
    const items = site.raidItems.slice().sort(itemCompare);
    const m = items.length;
    if (!m) return null;

    const gap = 1;
    let colsCount;
    let fw;
    let fh;
    let rows;

    if (m <= 3) {
      colsCount = 1;
      fw = 17;
      rows = m;
      fh = Math.max(10, Math.min(22, Math.floor((46 - (rows - 1) * gap) / rows)));
    } else {
      colsCount = 2;
      fw = 14;
      rows = Math.ceil(m / colsCount);
      fh = Math.max(9, Math.min(17, Math.floor((46 - (rows - 1) * gap) / rows)));
    }

    const slices = splitBalanced(items, Math.ceil(m / colsCount));
    const width = slices.length * fw + (slices.length - 1) * gap;

    const block = el('div', 'fs20-site-raid');
    block.style.setProperty('--fw', fw + 'px');
    block.style.setProperty('--fh', fh + 'px');
    block.style.setProperty('--fgap', gap + 'px');
    block.style.setProperty('--raid-dx', (dir === 'left' ? -(width / 2 + 10) : (width / 2 + 10)) + 'px');

    for (const slice of slices) {
      const file = el('div', 'fs20-ffile');
      for (const it of slice) file.append(makeFlagButton(it, ui, site.label || '村点'));
      block.append(file);
    }
    return block;
  }

  /*
   * 村庄：稳定 ID 排序，上下错落、少量左右偏移；不跨段。
   * 有明确劫掠关联的村：攻方旗贴村左、守方镜像在右；无关联不画贴村旗。
   */
  function renderSites(col, list, viewSide, ui) {
    const topRows = [];
    const bottomRows = [];

    for (let i = 0; i < list.length; i++) {
      const site = list[i];
      const raid = !!(site.raidItems && site.raidItems.length);
      const dir = raid ? raidDirFor(site, viewSide) : null;
      const u = { site, raid, dir, dx: 0, idx: i };
      const rows = site.kind === 'field' ? bottomRows : (i % 2 === 0) ? topRows : bottomRows;
      if (raid) {
        rows.push([u]);
      } else {
        const last = rows[rows.length - 1];
        if (last && last.length < 2 && !last[0].raid) last.push(u);
        else rows.push([u]);
      }
    }

    function assignDx(rows) {
      for (const row of rows) {
        if (row.length === 2) {
          row[0].dx = -18;
          row[1].dx = 18;
        } else {
          const u = row[0];
          if (u.raid) u.dx = u.dir === 'left' ? 12 : -12;
          else u.dx = (u.idx % 2 === 0) ? -8 : 8;
        }
      }
    }
    assignDx(topRows);
    assignDx(bottomRows);

    function place(u, isTop, rowIndex) {
      const unit = el('div', 'fs20-site-unit');
      if (isTop) unit.style.top = (58 + rowIndex * 42) + 'px';
      else unit.style.bottom = (56 + rowIndex * 42) + 'px';
      unit.style.setProperty('--site-dx', u.dx + 'px');
      if (u.site.kind === 'village') {
        const k = Array.from(String(u.site.id || u.site.label)).reduce((a,c)=>a+c.charCodeAt(0),0);
        unit.style.marginLeft = ((k%9)-4)+'px';
        unit.style.marginTop = ((k%17)-8)+'px';
        unit.style.marginBottom = (8-(k%17))+'px';
      }
      unit.append(makeSiteNode(u.site));
      if (u.raid) {
        const block = makeRaidBlock(u.site, u.dir, ui);
        if (block) unit.append(block);
      }
      col.append(unit);
    }

    topRows.forEach((row, r) => row.forEach(u => place(u, true, r)));
    bottomRows.forEach((row, r) => row.forEach(u => place(u, false, r)));
  }

  function makeHQ(segment) {
    const hq = el('div', 'fs20-hq');
    hq.dataset.segment = String(segment);
    hq.setAttribute('role', 'note');
    hq.setAttribute('aria-label', '本阵当前位置：第' + segment + '段');
    hq.title = '本阵当前位置：第' + segment + '段';

    /* 营幕跟随本阵图标，根节点不再保留固定营幕 */
    const camp = el('div', 'fs20-camp');
    camp.setAttribute('aria-hidden', 'true');
    camp.innerHTML = TENT_SVG;

    const ico = el('span', 'fs20-hq-ico');
    ico.setAttribute('aria-hidden', 'true');
    ico.innerHTML = HQ_SVG;

    hq.append(camp, ico, txt('b', 'fs20-hq-label', '本阵'));
    return hq;
  }

  function wallState(w) {
    if (!w) return { state: 'unknown', label: '未报', hp: null, max: null };

    const hpRaw = w.hp == null || w.hp === '' ? NaN : Number(w.hp);
    const maxRaw = w.max == null || w.max === '' ? NaN : Number(w.max);
    const hpKnown = Number.isFinite(hpRaw);
    const maxKnown = Number.isFinite(maxRaw);

    let state = 'unknown';
    if (hpKnown) {
      if (hpRaw <= 0) state = 'ruin';
      else if (maxKnown && maxRaw > 0 && hpRaw < maxRaw) state = 'hurt';
      else state = 'ok';
    }

    let label = w.statusLabel != null && String(w.statusLabel).trim() !== ''
      ? String(w.statusLabel) : '';
    if (!label) {
      label = state === 'ruin' ? '已破' :
        state === 'hurt' ? '受损' :
          state === 'ok' ? '完好' : '未报';
    }
    if (state === 'unknown') {
      if (/破|毁|陷|失|落/.test(label)) state = 'ruin';
      else if (/损|伤|坏|残/.test(label)) state = 'hurt';
      else if (/完|好|固|全/.test(label)) state = 'ok';
    }
    return {
      state,
      label,
      hp: hpKnown ? hpRaw : null,
      max: maxKnown ? maxRaw : null
    };
  }

  function makeWall(name, wall) {
    const info = wallState(wall);
    const fig = el('span', 'fs20-wall');
    fig.dataset.fort = name;
    fig.dataset.state = info.state;

    const art = el('span', 'fs20-wall-art');
    art.setAttribute('aria-hidden', 'true');
    art.innerHTML = '<svg viewBox="0 0 40 38" aria-hidden="true" focusable="false"><path d="' +
      WALL_ART[name] + '"/></svg>';

    fig.append(art, txt('small', 'fs20-wall-label', name + '·' + info.label));
    fig.setAttribute('role', 'img');
    fig.setAttribute('aria-label', name + '，' + info.label);
    fig.title = info.hp != null && info.max != null
      ? name + ' · ' + info.label + '（' + info.hp + '/' + info.max + '）'
      : name + ' · ' + info.label;
    return fig;
  }

  function makeIntel(cg) {
    const wrap = el('div', 'fs20-intel');
    const mark = el('span', 'fs20-contact');
    mark.dataset.segment = String(cg.seg);
    mark.dataset.count = String(cg.count);
    if (cg.stale) mark.dataset.stale = 'true';
    mark.setAttribute('role', 'note');

    const ico = el('span', 'fs20-contact-ico');
    ico.setAttribute('aria-hidden', 'true');
    ico.innerHTML = CONTACT_SVG;
    mark.append(ico);

    if (cg.count > 1) {
      const n = txt('span', 'fs20-contact-n', '×' + cg.count);
      n.setAttribute('aria-hidden', 'true');
      mark.append(n);
    }
    if (cg.stale) {
      const old = el('span', 'fs20-contact-old');
      old.setAttribute('aria-hidden', 'true');
      mark.append(old);
    }

    const when = cg.reportTick != null ? '观察第' + cg.reportTick + '步' : '观察时步未报';
    const label = '已知敌踪' + (cg.count > 1 ? '（' + cg.count + '处）' : '') +
      '，第' + cg.seg + '段，' + when + (cg.stale ? '，旧报' : '');
    mark.title = label;
    mark.setAttribute('aria-label', label);
    wrap.append(mark);
    return wrap;
  }

  function render(view, ui) {
    ui = ui && typeof ui === 'object' ? ui : {};
    lastAimCtl = null;

    const mode = MODE_SET.has(ui.mode) ? ui.mode : 'browse';
    const targeting = mode !== 'browse';

    const root = el('div', 'fs20');
    root.dataset.mode = mode;
    root.dataset.targeting = targeting ? 'true' : 'false';
    root.setAttribute('role', 'group');

    if (!view || typeof view !== 'object') {
      root.classList.add('fs20-empty');
      root.setAttribute('aria-label', '战场，本阵所知');
      root.append(txt('p', 'fs20-empty-text', '尚无本阵战场视图。'));
      return root;
    }

    const side = view.side == null ? '' : String(view.side);
    const placeName = view.place == null ? '' : String(view.place);
    const tickNow = toTick(view.tick);
    root.dataset.side = side;
    if (tickNow != null) root.dataset.tick = String(tickNow);
    root.setAttribute('aria-label', (placeName ? placeName + '战场' : '战场') + '，本阵所知');

    const back = el('div', 'fs20-back');
    back.setAttribute('aria-hidden', 'true');
    root.append(back);

    /* 城防：栅、内城、天守从左到右沿中线同一高度排开 */
    const wallMap = new Map();
    for (const w of (Array.isArray(view.walls) ? view.walls : [])) {
      if (!w || w.name == null) continue;
      const name = String(w.name);
      if (!wallMap.has(name)) wallMap.set(name, w);
    }
    const castle = el('div', 'fs20-castle');
    for (const name of FORT_ORDER) castle.append(makeWall(name, wallMap.get(name)));
    root.append(castle);

    /* 微歪方印 */
    const seal = el('div', 'fs20-seal');
    seal.setAttribute('aria-hidden', 'true');
    for (const ch of ['本', '阵', '所', '知']) seal.append(txt('span', '', ch));
    root.append(seal);

    /* 已发现村点/地点；按稳定 ID 在同段排序 */
    const sitesBySeg = new Map();
    let siteOrd = 0;
    for (const raw of (Array.isArray(view.sites) ? view.sites : [])) {
      if (!raw || raw.known === false) continue;
      const seg = toSeg(raw.segment);
      if (seg == null) continue;
      const rawId = raw.id != null && String(raw.id).trim() !== '' ? String(raw.id) : null;
      const site = {
        id: rawId,
        kind: raw.kind == null ? 'unknown' : String(raw.kind),
        label: raw.label == null ? '' : String(raw.label),
        clash: raw.clash === true,
        raidItems: [],
        _ord: siteOrd++
      };
      if (!sitesBySeg.has(seg)) sitesBySeg.set(seg, []);
      sitesBySeg.get(seg).push(site);
    }
    for (const list of sitesBySeg.values()) {
      list.sort((a, b) => {
        const c = cmpStr(a.id == null ? '' : a.id, b.id == null ? '' : b.id);
        if (c) return c;
        const l = cmpStr(a.label, b.label);
        if (l) return l;
        const k = cmpStr(a.kind, b.kind);
        if (k) return k;
        return a._ord - b._ord;
      });
    }

    /* 过滤旗：己方非 observed；可见敌踪仅 observed 且非己方 */
    const ownIds = new Set();
    const ownPlaced = [];
    const contactPlaced = [];
    const flags = Array.isArray(view.flags) ? view.flags : [];

    for (const flag of flags) {
      if (!flag) continue;
      const pos = positionOf(view, flag);
      const observed = flag.observed === true;
      const flagSide = flag.side == null ? '' : String(flag.side);
      const isOwn = !observed && (side === '' ? true : flagSide === side);

      if (isOwn) {
        const idKey = toId(flag.id);
        if (ownIds.has(idKey)) continue;
        ownIds.add(idKey);
        if (pos) ownPlaced.push({ flag, pos, task: taskOf(flag) });
        continue;
      }

      const isContact = observed && (side === '' || flagSide !== side);
      if (isContact && flagSide !== '' && pos) contactPlaced.push({ flag, pos });
    }

    const unreportedCount = Math.max(0, ownIds.size - ownPlaced.length);
    root.dataset.unreported = String(unreportedCount);

    /* 己方旗分类：营中 / 明确贴村劫掠 / 普通队列 */
    const campBySeg = new Map();
    const fieldBySeg = new Map();
    function pushMap(map, seg, item) {
      if (!map.has(seg)) map.set(seg, []);
      map.get(seg).push(item);
    }

    for (const item of ownPlaced) {
      const { flag, pos } = item;
      if (pos.atCamp) {
        pushMap(campBySeg, pos.segment, item);
        continue;
      }
      if (item.task === 'raid') {
        const ref = siteRefOf(flag);
        if (ref != null) {
          const site = findSiteFor(sitesBySeg.get(pos.segment) || [], ref);
          if (site) {
            site.raidItems.push(item);
            continue;
          }
        }
      }
      pushMap(fieldBySeg, pos.segment, item);
    }

    /* 观察到的敌踪只作底部“阵前”汇总小标，不可点击、不进名单 */
    const contactBySeg = new Map();
    for (const it of contactPlaced) {
      let cg = contactBySeg.get(it.pos.segment);
      if (!cg) {
        cg = { seg: it.pos.segment, count: 0, stale: false, reportTick: null };
        contactBySeg.set(it.pos.segment, cg);
      }
      cg.count += 1;
      if (it.pos.stale) cg.stale = true;
      if (it.pos.reportTick != null && (cg.reportTick == null || it.pos.reportTick < cg.reportTick)) {
        cg.reportTick = it.pos.reportTick;
      }
    }

    /* 十二段横向定位网格：无格线、无行底、无常驻刻度 */
    const lanes = el('div', 'fs20-lanes');
    const cols = new Map();
    for (let seg = SEG_MIN; seg <= SEG_MAX; seg++) {
      const col = el('div', 'fs20-col');
      col.dataset.segment = String(seg);
      cols.set(seg, col);
      lanes.append(col);
    }

    /* 移动本阵：唯一图标 + 跟随营幕，位于实际段中线 */
    const campSeg = toSeg(view.camp && view.camp.segment);
    if (campSeg != null) {
      const col = cols.get(campSeg);
      col.classList.add('has-hq');
      col.append(makeHQ(campSeg));
    }

    for (let seg = SEG_MIN; seg <= SEG_MAX; seg++) {
      const col = cols.get(seg);
      const hasHQ = campSeg === seg;
      const campItems = (campBySeg.get(seg) || []).slice().sort(itemCompare);
      const fieldItems = (fieldBySeg.get(seg) || []).slice().sort(itemCompare);

      if (hasHQ) {
        const plan = campItems.length ? campPlan(campItems.length) : null;
        if (fieldItems.length) {
          renderFormation(col, fieldItems, ui, true, plan ? plan.centerHalf : 0);
        }
        if (campItems.length) {
          renderCampCluster(col, campItems, ui, plan);
        }
      } else {
        const merged = fieldItems.concat(campItems).sort(itemCompare);
        if (merged.length) renderFormation(col, merged, ui, false, 0);
      }

      const siteList = sitesBySeg.get(seg);
      if (siteList && siteList.length) renderSites(col, siteList, side, ui);

      const cg = contactBySeg.get(seg);
      if (cg) {
        col.classList.add('has-intel');
        col.append(makeIntel(cg));
      }
    }

    root.append(lanes);

    if (unreportedCount > 0) {
      const note = txt('div', 'fs20-unreported',
        '未报位置 ' + unreportedCount + ' 旗不落图');
      note.setAttribute('role', 'note');
      root.append(note);
    }

    /* ===== 定位模式：仅此时出现短刻度、落点、段号与距离、取消 ===== */
    if (targeting) {
      root.classList.add('fs20-targeting');

      const modeLabel = own(MODE_LABEL, mode) ? MODE_LABEL[mode] : '落点';
      let selected = toSeg(ui.segment);
      let committedDeclared = selected;
      if (selected == null) selected = SEG_MIN;
      let preview = null;

      const aim = el('div', 'fs20-aim');
      const bar = el('div', 'fs20-aimbar');

      const ctl = el('div', 'fs20-aimctl');
      ctl.tabIndex = 0;
      ctl.setAttribute('role', 'slider');
      ctl.setAttribute('aria-orientation', 'horizontal');
      ctl.setAttribute('aria-label', '落点段号：' + modeLabel);
      ctl.setAttribute('aria-valuemin', String(SEG_MIN));
      ctl.setAttribute('aria-valuemax', String(SEG_MAX));
      ctl.setAttribute('aria-valuenow', String(selected));

      const modeTag = txt('span', 'fs20-modedot', modeLabel);
      const readout = txt('span', 'fs20-readout', '');
      const hint = txt('span', 'fs20-hint', '← → 定位 · Esc 取消');
      ctl.append(modeTag, readout, hint);

      const cancel = txt('button', 'fs20-cancel', '取消');
      cancel.type = 'button';
      cancel.title = '取消定位（Esc）';
      cancel.setAttribute('aria-label', '取消落点定位');
      cancel.addEventListener('click', ev => {
        ev.stopPropagation();
        if (typeof ui.onCancel === 'function') ui.onCancel();
      });

      bar.append(ctl, cancel);
      aim.append(bar);

      const ticks = el('div', 'fs20-ticks');
      const tickEls = [];
      for (let s = SEG_MIN; s <= SEG_MAX; s++) {
        const tick = el('button', 'fs20-tick');
        tick.type = 'button';
        tick.tabIndex = -1;
        tick.dataset.seg = String(s);
        tick.setAttribute('aria-hidden', 'true');
        tick.addEventListener('click', ev => {
          ev.stopPropagation();
          commit(s, true, true);
        });
        ticks.append(tick);
        tickEls.push(tick);
      }
      aim.append(ticks);
      root.append(aim);

      const dropLive = el('div', 'fs20-drop fs20-drop-live');
      dropLive.setAttribute('aria-hidden', 'true');
      const dropGhost = el('div', 'fs20-drop fs20-drop-ghost');
      dropGhost.setAttribute('aria-hidden', 'true');
      dropGhost.hidden = true;
      lanes.append(dropLive, dropGhost);

      lastAimCtl = ctl;

      function pct(seg) {
        return ((seg - 0.5) / SEG_MAX * 100).toFixed(4) + '%';
      }

      function distanceText(seg) {
        if (campSeg == null) return '第 ' + seg + ' 段 · 本阵段未报';
        const d = Math.abs(seg - campSeg);
        return '第 ' + seg + ' 段 · ' + (d === 0 ? '本阵所在段' : '距本阵 ' + d + ' 段');
      }

      function paintAim() {
        const shown = preview != null ? preview : selected;
        for (const tick of tickEls) {
          const s = +tick.dataset.seg;
          tick.classList.toggle('is-active', s === selected);
          tick.classList.toggle('is-preview', preview != null && preview !== selected && s === preview);
        }
        dropLive.style.left = pct(selected);
        const ghostOn = preview != null && preview !== selected;
        dropGhost.hidden = !ghostOn;
        if (ghostOn) dropGhost.style.left = pct(preview);

        const isPreview = preview != null && preview !== selected;
        readout.textContent = (isPreview ? '预览 · ' : '') + distanceText(shown);
        ctl.setAttribute('aria-valuenow', String(selected));
        ctl.setAttribute('aria-valuetext', distanceText(selected));
      }

      function focusAim() {
        let target = null;
        if (lastAimCtl && lastAimCtl.isConnected) target = lastAimCtl;
        else if (ctl.isConnected) target = ctl;
        if (!target) return;
        try {
          target.focus({ preventScroll: true });
        } catch (_) {
          try { target.focus(); } catch (__) { /* 忽略焦点失败 */ }
        }
      }

      function commit(seg, wantFocus, forceNotify) {
        seg = toSeg(seg);
        if (seg == null) return;
        const shouldNotify = forceNotify === true || seg !== selected || committedDeclared == null;
        selected = seg;
        committedDeclared = seg;
        preview = null;
        paintAim();
        if (wantFocus) focusAim();
        if (shouldNotify && typeof ui.onSegment === 'function') ui.onSegment(seg);
        if (wantFocus) focusAim();
      }

      function segFromClientX(clientX) {
        const rect = lanes.getBoundingClientRect();
        if (!rect.width) return selected;
        const ratio = (clientX - rect.left) / rect.width;
        return Math.max(SEG_MIN, Math.min(SEG_MAX, Math.floor(ratio * SEG_MAX) + 1));
      }

      root.addEventListener('pointermove', ev => {
        if (ev.pointerType === 'touch') return;
        if (ev.target && ev.target.closest && ev.target.closest('.fs20-aimbar')) return;
        const s = segFromClientX(ev.clientX);
        if (s !== preview) {
          preview = s;
          paintAim();
        }
      });

      root.addEventListener('pointerleave', () => {
        if (preview != null) {
          preview = null;
          paintAim();
        }
      });

      lanes.addEventListener('click', ev => {
        if (ev.target && ev.target.closest && ev.target.closest('.fs20-flagbtn')) return;
        commit(segFromClientX(ev.clientX), true, true);
      });

      root.addEventListener('keydown', ev => {
        if (ev.defaultPrevented) return;
        if (ev.key === 'Escape' || ev.key === 'Esc') {
          ev.preventDefault();
          ev.stopPropagation();
          if (typeof ui.onCancel === 'function') ui.onCancel();
          return;
        }
        if (ev.altKey || ev.ctrlKey || ev.metaKey) return;

        const base = preview != null ? preview : selected;
        let next = null;
        switch (ev.key) {
          case 'ArrowLeft':
          case 'ArrowDown':
            next = base - 1;
            break;
          case 'ArrowRight':
          case 'ArrowUp':
            next = base + 1;
            break;
          case 'Home':
            next = SEG_MIN;
            break;
          case 'End':
            next = SEG_MAX;
            break;
          case 'PageDown':
            next = base - 3;
            break;
          case 'PageUp':
            next = base + 3;
            break;
          default:
            return;
        }
        ev.preventDefault();
        next = Math.max(SEG_MIN, Math.min(SEG_MAX, next));
        commit(next, true, false);
      });

      paintAim();
    }

    return root;
  }

  return { render };
})();