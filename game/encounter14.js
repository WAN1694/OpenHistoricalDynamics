(() => {
  const ui = { sel: null, topic: '' };
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  };
  const btn = (cls, text, fn) => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };
  const sec = (root, title) => {
    const s = el('section', 'e14-sec'), body = el('div', 'e14-body');
    s.append(el('h3', '', title), body);
    root.append(s);
    return body;
  };
  function render(s, id, actions = [], click = () => {}) {
    const area = document.getElementById('area'), bar = document.getElementById('actions');
    const me = (s.people || []).find(p => p.id === id);
    if (!area || !bar || !me) return;
    const people = s.people || [], here = people.filter(p => p.id !== id && p.at === me.at && Circles14.knows(s,id,p.id));
    const known = new Set(globalThis.Circles14?.ids?.(s, id) || []);
    const fam = p => !!(p.home && p.home === me.home);
    const head = p => p.head === true || p.head === p.id || (me.head != null && p.id === me.head);
    if (ui.actor!==id || ui.world!==s || !here.some(p => p.id === ui.sel)) {
      ui.world=s;ui.actor=id;ui.topic='';
      ui.sel = (here.find(p => fam(p) && head(p)) || here.find(p=>p.army && p.org===me.org && me.head) || here.find(p=>actions.some(a=>a.to===p.id&&a.group==='军令')) || here.find(p => known.has(p.id)) || here[0] || {}).id ?? null;
    }
    const views = new Map();
    for (const p of people) {
      if (p.id===id) continue;
      if (p.at === me.at) {
        if (fam(p) || known.has(p.id) || globalThis.Circles14?.knows?.(s,id,p.id)) {
          const tag = p.id === id ? '自己' : fam(p) ? (head(p) ? '户主' : '家人') : '熟人';
          views.set(p.id, { name: p.name, sub: [p.job, s.orgs?.find(o=>o.id===p.org)?.name].filter(Boolean).join(' · '), tag });
        }
      } else if (known.has(p.id)) {
        views.set(p.id, { name: p.name, sub: '不知去向', away: true });
      }
    }
    const sel = people.find(p => p.id === ui.sel), sv = sel && views.get(sel.id);
    const grp = a => String(a.group || '');
    const near = actions.filter(a => !a.to || (a.to===ui.sel));
    const direct = near.filter(a => a.to === ui.sel && !/^(军令|谈论|家中)/.test(grp(a)));
    const orders = near.filter(a => a.to && /^军令/.test(grp(a)));
    const talks = near.filter(a => a.to === ui.sel && /^谈论/.test(grp(a)));
    const homes = actions.filter(a => /^家中/.test(grp(a)));
    const moves = actions.filter(a => !a.to && !/^家中/.test(grp(a)));
    const topics = [...new Set(talks.map(a => a.topic).filter(Boolean))];
    if (!topics.includes(ui.topic)) ui.topic = '';
    const fill = (title, list) => {
      if (!list.length) return;
      const box = sec(bar, title);
      for (const a of list) box.append(btn('e14-act', a.label, () => click(a)));
    };
    area.replaceChildren();
    bar.replaceChildren();
    const place = (s.places || []).find(pl => pl.id === me.at);
    const hd = el('header', 'e14-head');
    hd.append(el('h2', '', place?.name || me.at || '未知之地'),
      el('span', 'e14-me', `${me.name}｜${[me.job].filter(Boolean).join(' · ') || '在野'}`));
    area.append(hd);
    const armies = (s.armies || []).filter(a => a.at === me.at);
    if (armies.length) {
      const box = sec(area, '当地部队');
      for (const a of armies) {
        const own = (me.head && me.org && a.org === me.org) || (me.army && (me.army === a.id || me.army === a.name));
        box.append(el('div', 'e14-line', own ? `${a.name}｜兵 ${a.men ?? 0}｜粮 ${a.grain ?? 0}｜${a.task||'整备'}` : a.name));
      }
    }
    const ppl = sec(area, here.length ? '身边的熟人' : '身边暂无可交谈的人');
    ppl.classList.add('e14-people');
    for (const p of here) {
      const v = views.get(p.id);
      const b = btn(`e14-person${p.id === ui.sel ? ' on' : ''}`, '', () => {
        ui.sel = p.id; ui.topic = ''; render(s, id, actions, click);
      });
      b.setAttribute('aria-pressed',String(p.id===ui.sel));
      b.append(el('strong', '', v.name), el('small', '', `${v.tag}${v.sub ? '｜' + v.sub : ''}`));
      ppl.append(b);
    }
    const away = people.filter(p => p.at !== me.at && views.get(p.id)?.away);
    if (away.length) {
      const box = sec(area, '不在场熟人');
      for (const p of away) box.append(el('div', 'e14-line', `${views.get(p.id).name}｜不知去向`));
    }
    const travel=()=>{for(const title of new Set(moves.map(a=>grp(a)||'其它')))fill(title,moves.filter(a=>(grp(a)||'其它')===title))};
    if (sel && sv) {
      const info = sec(bar, `与${sv.name}交谈`);
      if (!direct.length && !orders.length && !talks.length && !homes.length)info.append(el('p','e14-sub','暂无可以交谈的内容。'));
      for(const a of homes.filter(a=>a.to===ui.sel))info.append(btn('e14-act',a.label,()=>click(a)));
      for(const a of direct)info.append(btn('e14-act',a.label,()=>click(a)));
      fill('军令', orders);
      travel();
      if (talks.length) {
        const box = sec(bar, '谈论');
        if (topics.length) {
          const chips = el('div', 'e14-chips');
          for (const t of ['', ...topics]) {
            chips.append(btn(`e14-chip${ui.topic === t ? ' on' : ''}`, t || '全部', () => {
              ui.topic = t; render(s, id, actions, click);
            }));
          }
          box.append(chips);
        }
        const list = el('div', 'e14-btns');
        for (const a of (ui.topic ? talks.filter(a => a.topic === ui.topic) : talks)) {
          list.append(btn('e14-act', a.label, () => click(a)));
        }
        box.append(list);
      }
    }else travel();
  }
  globalThis.Encounter14 = { render };
})();
