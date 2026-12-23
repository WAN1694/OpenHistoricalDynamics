globalThis.Economy14 = (() => {
  const OPEN = s => s === '待回应' || s === '已求缓', num = (v, d = 0) => Number.isFinite(+v) ? +v : d;
  const cmp = (a, b) => String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0, waitHarvest = d => d < 150 ? 150 - d : 365 - (d - 150) % 365;
  const ev = (s, at, home, org, text, why, topic) => (s.events ||= []).push({ day: num(s.day), at, home, org, text, why, topic, actors: [] });
  const troops = (s, org, at) => (s.armies || []).filter(a => a.org === org && a.at === at)
    .reduce((t, a) => ({ men: t.men + Math.max(0, num(a.men)), grain: t.grain + Math.max(0, num(a.grain)) }), { men: 0, grain: 0 });
  function init(s) {
    const places = s.places || [], orgs = s.orgs || [], wait = waitHarvest(num(s.day)), byHome = new Map(), homes = [], isOrg = id => orgs.some(o => o.id === id);
    const addTies = (at, own) => { const t = new Set(own.filter(Boolean)); for (const o of orgs) if (o.at === at) t.add(o.id); const pl = places.find(p => p.id === at); if (pl && isOrg(pl.owner)) t.add(pl.owner); return [...t]; };
    for (const p of s.people || []) if (p.home != null && p.home !== '') { const l = byHome.get(p.home) || []; l.push(p); byHome.set(p.home, l); }
    for(const {id,at,count} of s.commonHomes){
      const n=count+Array.from(id).reduce((v,c)=>(v*31+c.charCodeAt(0))%7,0)
      homes.push({id,at,name:places.find(q=>q.id===at).name+'村户',pop:n,grain:n*(wait+60),seed:n*8,hunger:0,ties:addTies(at,[]),group:false,org:null})
    }
    delete s.commonHomes
    for (const [id, list] of byHome) {
      const head = list.find(p => p.head) || list[0], at = head.at;
      // 户口试样，不向普通户添加人物。具名者只占户口的一部分。
      const n=list.length+Array.from(id).reduce((v,c)=>(v*31+c.charCodeAt(0))%7,0);
      homes.push({ id, name: (head.name || id) + '家', pop: n, grain: n * (wait + 60), seed: n * 8, hunger: 0, at, ties: addTies(at, list.map(p => p.org)), group: false, org: head.org || null });
    }
    for (const pl of places) {
      const gar = (s.armies || []).filter(a => a.at === pl.id).reduce((t, a) => t + Math.max(0, num(a.men)), 0);
      const rem = Math.max(0, Math.floor(num(pl.pop)) - gar - homes.filter(h => h.at === pl.id).reduce((t, h) => t + h.pop, 0)); if (rem <= 0) continue;
      const n = Math.min(rem, Math.max(2, Math.min(6, Math.round(rem / 25000)))), base = Math.floor(rem / n), ties = addTies(pl.id, []);
      for (let i = 0; i < n; i++) { const p = base + (i < rem % n ? 1 : 0); homes.push({ id: pl.id + '_g' + i, name: pl.name + '户群' + (i + 1), pop: p, grain: p * (wait + 60), seed: p * 8, hunger: 0, at: pl.id, ties: [...ties], group: true, org: null }); }
    }
    for(const g of orgs)g.annualQuota=troops(s,g.id,g.at).men*30
    s.homes = homes; s.orders = []; s.events = s.events || []; return s.homes;
  }
  function deliver(s, o, h, g, auto) {
    const give = Math.max(0, Math.min(Math.floor(num(o.amount)), Math.floor(num(h.grain)))); if (give <= 0) return refuse(s, o, h, g, '仓中无粮可交');
    h.grain -= give; g.grain = Math.max(0, num(g.grain)) + give; o.paid=give; o.status = give===o.amount?'已交付':'部分交付';
    ev(s, h.at, h.id, g.id, `${h.name}交付${give}份口粮入${g.name}仓`, auto ? '到期按存量交付' : '应请交付', '请粮');
    return `已交付${give}份口粮`;
  }
  const refuse = (s, o, h, g, why) => { o.status = '已拒绝'; ev(s, h.at, h.id, g.id, `${h.name}拒绝交付口粮`, why, '请粮'); return '已拒绝交付'; };
  function respond(s, orderId, verb) {
    const o = (s.orders || []).find(x => x.id === orderId), v = { deliver: '交付', delay: '求缓', refuse: '拒绝' }[verb] || verb;
    if (!o) return '未找到该请粮单';
    if (!OPEN(o.status)) return '该请粮单已办结：' + o.status;
    const h = (s.homes || []).find(x => x.id === o.home), g = (s.orgs || []).find(x => x.id === o.org);
    if (!h || !g) { o.status = '已失效'; return '户或组织已不存在，单据失效'; }
    if (v === '交付') return deliver(s, o, h, g, false);
    if (v === '拒绝') return refuse(s, o, h, g, '自主拒绝');
    if (v !== '求缓') return '未知答复，可用交付、求缓或拒绝';
    if (o.status === '已求缓') return '该户已求缓一次，不能再次宽限';
    o.status = '已求缓'; o.due += 3; ev(s, h.at, h.id, g.id, `${h.name}请求宽限三日`, '存粮需周转', '请粮'); return '已允求缓，三日后到期';
  }
  function auto(s, o) {
    const h = s.homes.find(x => x.id === o.home), g = (s.orgs || []).find(x => x.id === o.org);
    if (!h || !g) o.status = '已失效';
    else if (h.grain - o.amount >= h.pop * (20-contacts14.trust(h,g.id))) deliver(s, o, h, g, true);
    else if (o.status === '待回应' && h.grain >= o.amount) respond(s, o.id, '求缓');
    else refuse(s, o, h, g, '留足本户口粮后无余粮');
  }
function annualPlan(s,g,homes){
 const year=new Date(Date.UTC(1560,4,1)+s.day*86400000).getUTCFullYear()
 const items=[]
 if(g.levyYear===year||!g.annualQuota)return {items}
 g.levyYear=year
 const rows=homes.map(h=>({h,n:Math.max(0,h.grain-24*h.pop-s.orders.filter(o=>o.home===h.id&&OPEN(o.status)).reduce((v,o)=>v+o.amount,0))}))
 let total=rows.reduce((sum,r)=>sum+r.n,0),due=Math.min(g.annualQuota,total)
 for(const {h,n} of rows)if(n&&total){
  const amount=Math.min(n,Math.ceil(due*n/total));if(amount)items.push({id:h.id,amount})
  total-=n;due-=amount
 }
 return {items,reason:year+'年秋 · 常额试设 '+g.annualQuota+' 份'}
}
function plan(day, men, stock, homes, open) {
  const HARVEST = 150, WINTER_END = 334, TRIGGER = 15, BUFFER = 15, KEEP = 24, MIN_HOME = 3;
  const none = reason => ({ reason, items: [] });
  if (!(men > 0)) return none("驻军日耗为0，无需征粮");
  const cur = Math.max(0, Math.floor(stock || 0)), transit = Math.max(0, Math.floor(open || 0));
  const date = new Date(Date.UTC(1560,4,1)+day*86400000);
  const y=date.getUTCFullYear()-(date.getUTCMonth()<4?1:0);
  day=(date-Date.UTC(y,4,1))/86400000;
  const seasonal = day < HARVEST
    ? Math.min(Math.max(0, HARVEST - day), 60) + BUFFER
    : Math.max(0, WINTER_END - day) + BUFFER;
  const targetDays = TRIGGER + 20;
  if (cur + transit >= men * TRIGGER)
    return none(`存粮及在途可支${Math.floor((cur + transit) / men)}日，未触${TRIGGER}日征调线`);
  if (transit > 0) return none(`存粮偏低，但已有在途${transit}份未结，等待入库不重复征调`);
  const need = Math.ceil(men * targetDays) - cur;
  const rows = (homes || []).filter(h => h && h.id != null).map(h => ({
    h, s: Math.max(0, Math.floor((h.grain || 0) - Math.max(0, h.pop || 0) * KEEP)),
    c: Number.isFinite(h.carry) ? h.carry : 0, raw: 0, n: 0
  })).filter(x => x.s > 0);
  const total = rows.reduce((a, x) => a + x.s, 0);
  if (!total) return none(`存粮不足${TRIGGER}日，但各户扣除人均${KEEP}份口粮后无余粮`);
  const q = Math.min(need, total);
  rows.forEach(x => { x.raw = Math.max(0, x.c + q * x.s / total); });
  const big = rows.filter(x => x.raw >= MIN_HOME);
  rows.forEach(x => { x.n = (!big.length || x.raw >= MIN_HOME) ? Math.min(x.s, Math.floor(x.raw)) : 0; });
  let rem = q - rows.reduce((a, x) => a + x.n, 0);
  const ranked = rows.slice().sort((a, b) => ((b.raw >= MIN_HOME) - (a.raw >= MIN_HOME)) || ((b.raw % 1) - (a.raw % 1)));
  for (const x of ranked) {
    if (rem <= 0) break;
    const add = Math.min(rem, x.s - x.n);
    x.n += add; rem -= add;
  }
  for (const x of ranked.slice().reverse()) {
    if (rem>=0) break;
    const cut=Math.min(x.n,-rem); x.n-=cut; rem+=cut;
  }
  const items = [];
  rows.forEach(x => {
    x.h.carry = Math.max(-1, Math.min(MIN_HOME, x.raw - x.n));
    if (x.n > 0) items.push({ id: x.h.id, amount: x.n });
  });
  const phase = day < HARVEST ? "秋收前衔接" : "过冬储备";
  return { reason: `存粮仅${Math.floor(cur / men)}日，按${phase}目标${targetDays}日征${q}份（约${Math.floor(q / men)}日耗），低于${TRIGGER}日再启动`, items };
}
  function request(s, orgId, placeId,annual=false) {
    const g = (s.orgs || []).find(x => x.id === orgId); if (!g) return '组织不存在'; placeId ??= g.at;
    if (g.at !== placeId) return '组织不在本地，不能越地请粮';
    const t=troops(s,orgId,placeId);
    const open=s.orders.filter(o=>o.org===orgId && OPEN(o.status)).reduce((n,o)=>n+o.amount,0);
    const tied=s.homes.filter(h=>h.at===placeId&&h.ties.includes(orgId));
    const batch=annual?annualPlan(s,g,tied):plan(s.day,t.men,g.grain+t.grain,tied,open);
    const kind=annual?'岁征':'临征';
    if(!annual&&s.orders.some(o=>o.org===orgId&&o.kind===kind&&o.created===s.day))return '今日已经开过临征单。'
    if(!batch.items.length)return batch.reason;
    let total=0,made=0;
    for (const item of batch.items){
      const h=tied.find(x=>x.id===item.id),amount=item.amount;
      s.sequence=(s.sequence||0)+1;
      s.orders.push({id:'bill'+s.sequence,home:h.id,org:g.id,amount,due:s.day+3,kind,created:s.day,handler:h.handler||s.staff17?.byGroup[h.id],status:'待回应',reason:kind+' · '+g.name+'报称驻军'+t.men+'人，'+batch.reason});
      total+=amount; made++;
      ev(s,placeId,h.id,g.id,g.name+kind+' · 向'+h.name+'筹粮 '+amount+' 份',batch.reason,'请粮');
    }
    return made ? `已向${made}户发出请粮单，共${total}份，三日后到期` : '各户暂无可请余粮';
  }
  function tick(s) {
    if (!Array.isArray(s.homes)) init(s);
    const day = num(s.day), places = s.places || [];
    if (new Date(Date.UTC(1560,4,1)+day*86400000).toISOString().slice(5,10)==='09-28') {
      const tk = places.reduce((n, p) => n + Math.max(0, num(p.koku)), 0), tp = places.reduce((n, p) => n + Math.max(0, num(p.pop)), 0), avg = tp > 0 ? tk / tp : 0.2;
      for (const h of s.homes) {
        const pl = places.find(p => p.id === h.at) || {}, rel = avg > 0 ? Math.max(0.4, Math.min(1.8, (num(pl.koku) / Math.max(1, num(pl.pop))) / avg)) : 1;
        const sow=Math.min(h.seed,8*h.pop);
        const gain = Math.round(sow / 8 * 365 * (0.9 + 0.2 * rel));
        h.seed-=sow; h.grain += gain+sow;
        const reserved=Math.min(h.grain,8*h.pop-h.seed);
        h.grain-=reserved; h.seed+=reserved;
        ev(s, h.at, h.id, h.org, `${h.name}秋收得粮${gain}份`, '按人口基线结合相对石高', '秋收');
      }
    }
    for (const h of s.homes) {
      h.grain = Math.max(0, num(h.grain));
      const mouths=Math.max(0,h.pop-(h.enlisted17||0)); if (h.grain >= mouths) { h.grain -= mouths; h.hunger = 0; }
      else { h.grain = 0; h.hunger = num(h.hunger) + 1; if (h.hunger === 1) ev(s, h.at, h.id, h.org, `${h.name}口粮断绝`, '日耗无粮', '缺粮'); }
    }
    for (const o of s.orders) if (OPEN(o.status) && day > o.due) auto(s, o);
    for (const g of s.orgs || []) {
      const at = g.at, t = troops(s, g.id, at), hungry = s.homes.filter(h => h.at === at && h.ties.includes(g.id) && h.hunger > 0); g.grain = Math.max(0, num(g.grain));
      if (g.grain > 0 && hungry.length) {
        for (let i = 0; i < hungry.length && g.grain > 0; i++) {
          const h = hungry[i], give = Math.max(0, Math.min(h.pop * 3 - h.grain, Math.ceil(g.grain / (hungry.length - i))));
          if (give > 0) { h.grain += give; g.grain -= give; if (h.grain >= h.pop) h.hunger = 0; ev(s, at, h.id, g.id, `${g.name}救济${h.name}${give}份口粮`, '本地有人缺粮', '救济'); }
        }
      }
      if(new Date(Date.UTC(1560,4,1)+day*86400000).toISOString().slice(5,10)==='09-28'&&places.find(p=>p.id===at)?.owner===g.id)request(s,g.id,at,true);
    }
    const kept = s.orders.filter(o => OPEN(o.status) || day - o.due <= 12); s.orders = kept.filter(o => OPEN(o.status)).concat(kept.filter(o => !OPEN(o.status)).slice(-60));
  }
  return { init, tick, request, respond };
})();
