(() => {
  'use strict';
  const $ = x => document.getElementById(x);
  const ui = {};
  ['banner','clock','area','actions','house','stories','filter','audit','reply','stop',
   'castOpen','choose','regions','nameSearch','cast','back','saved','save','restore','reset'].forEach(k => { ui[k] = $(k); });

  let s, id, autoTimer = null, chosen='', viewer='', pendingNews=[]
  function showNext(){
   const m=pendingNews.shift()
   if(!m)return
   say(Run14.date(m.day)+' · '+m.source+'　'+m.text)
   if(pendingNews.length)ui.reply.append(btn('继续 · '+pendingNews.length,showNext))
  }

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  };
  const btn = (text, fn, cls) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
  const person = pid => s.people.find(p => p.id === pid);
  const place = pid => s.places.find(p => p.id === pid) || { name: pid || '未知', region: '' };
  const orgOf = oid => s.orgs.find(o => o.id === oid);
  const homeOf = p => s.homes.find(h => h.id === p.home);
  const pending = o => ['待回应','已求缓'].includes(o.status);
  const myOrders = () => { const p=person(id), h=p.home; return h && p.head && homeOf(p)?.at===p.at ? s.orders.filter(o => o.home === h && pending(o)) : []; };
  const known = () => Social14.known(s, id) || [];
  const stamp = () => known().map(k => k.id + ':' + k.heard).join('|');
  const say = m => { ui.reply.textContent = m || '';if(m)ui.reply.append(btn('关闭',()=>say(''))) };

  function persist() {
    ui.saved.textContent = Run14.save(s, id, 'auto') ? `已自动保存 · ${Run14.date(s.day)}` : '自动保存失败';
  }
  function act(fn) {
    stopAuto();
    const r = Run14.doAction(s, id, fn);
    say(typeof r === 'string' ? r : r === false ? '行动未能执行。' : '行动完成。');
    persist(); render();
  }
  function stopAuto(msg) {
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    ui.stop.hidden = true;
    if (msg) {say(msg);persist();render()}
  }
// play19.js（最小替换：仅改 awaitsCommand 与 render 内一行，其余保持原19文件）
function awaitsCommand(){
  const B=globalThis.Bridge20
  if(!B||typeof B.campList!=='function')return false
  return (B.campList(s,id)||[]).some(e=>e&&e.view&&e.view.finished!==true&&
    Array.isArray(e.view.units)&&e.view.units.some(u=>u&&u.manual===true))
}


  function advanceUntilOrders(){
    for(let part=0;part<4;part++){
      if(awaitsCommand())return false
      Turn17.step(s,id)
    }
    return true
  }
  function passDays(days) {
    stopAuto();
    const seen=new Set(known().map(m=>m.id));const count18=s.inbox18?.[id]?.length||0;const before = stamp(), interrupted = () => (s.inbox18?.[id]?.length||0)>count18|| myOrders().length > 0 || stamp() !== before;
    let n = 0;
    if (days < 30) {
      for (let i = 0; i < days; i++) { const beforeMail=(s.letters17||[]).map(l=>l.status).join()
        if(!advanceUntilOrders())break; n++; if (awaitsCommand()||interrupted()||beforeMail!==(s.letters17||[]).map(l=>l.status).join()) break; }
      say(awaitsCommand()?`本阵待令，已停在当前时段。`:`过了 ${n} 天。` + (interrupted() ? '有新消息或待回应单，已停下。' : ''));
      persist(); render()
      pendingNews=known().filter(m=>!seen.has(m.id)).reverse()
      showNext()
    } else {
      ui.stop.hidden = false; say('托管中，各户会自行回应。');
      const step = () => {
        if (n >= days) {
          stopAuto(n >= days ? '30 天托管结束。' : `托管第 ${n} 天遇到新消息或待回应单，已暂停。`);
          persist(); render(); return;
        }
        if(advanceUntilOrders())n++; if(awaitsCommand()){stopAuto('本阵待令，托管暂停。');return} if(n%5===0){persist();render()}
        autoTimer = setTimeout(step, 40);
      };
      step();
    }
  }

  function choose(items,label,change){
    const box=el('select');box.setAttribute('aria-label',label)
    items.forEach(([key,text])=>{const o=el('option','',text);o.value=key;box.append(o)})
    box.onchange=()=>change?.(box.value);return box
  }
  let atlas, focusKind='军情'
  function district(key){
    stopAuto()
    chosen=key;renderRealm(key);atlas.focus(key);screen.open('议事')
  }
  // 居城按本家据点判断，主君出行不迁治。直辖支城由原有当地粮务属官兼代官。
  function governance(n,entry){
    const lord=entry?.lord
    if(!lord)return '未署城主'
    const viewer=person(id),seat=orgOf(entry.owner)?.at
    if(!seat||entry.owner!==viewer.org||!V15.role(s,id))return lord
    if(n.id===seat)return '居城 · '+lord
    const home=viewer.register?.[seat]
    if(home?.owner!==entry.owner||home.lord!==lord)return '城主 · '+lord
    const clerk=s.staff17.items.find(x=>x.at===n.id)
    const deputy=person(clerk?.id)
    return '直辖 · '+(deputy?.org===entry.owner&&deputy?'代官 '+deputy.name:'代官待任')
  }
  function brief(to,kind){
    const p=person(id),n=place(to),entry=p.register?.[to],box=el('div','brief')
    box.append(el('strong','','小姓手记　·　'+n.name))
    if(entry)box.append(el('p','',entry.source+' · '+Run14.date(entry.day)+'　'+(orgOf(entry.owner)?.name||'归属待查')+'　'+governance(n,entry)))
    const rows=known().filter(m=>m.at===to||m.text.includes(n.name))
    const tag=kind==='粮务'?/粮|仓|米|借|商|运/:kind==='人事'?/任|交|官|役|属|经办/:/军|兵|进取|战|围|驻|攻|退|守|砦/
    const matches=rows.filter(m=>tag.test(m.text))
    for(const m of matches.slice(0,3))box.append(el('p','',m.text),el('small','',Run14.date(m.day)+' · '+m.source))
    if(!matches.length)box.append(el('p','','此地尚无相关回报。'))
    const more=el('details');more.append(el('summary','','此地见闻 · '+rows.length))
    for(const m of rows)more.append(el('p','','第'+m.day+'日　'+m.source+'　'+m.text))
    box.append(more)
    return box
  }
  function household(){
    const box=$('staff'),p=person(id),o=orgOf(p.org)
    box.replaceChildren()
    if(!V15.role(s,id)){box.append(el('p','','暂无管辖职务。'));return}
    const land=s.places.filter(n=>n.city&&p.register?.[n.id]?.owner===p.org)
    box.append(el('h3','',o.name+' · 在册 '+land.length+' 城'),el('small','','依舆图与已到军报，点城定位并办理。'))
    for(const n of land){
      const at=s.offices.filter(x=>x.by===id&&x.to===n.id).reverse()
      box.append(btn(n.name+'　'+governance(n,p.register[n.id])+'　'+(at.length?person(at[0].agent).name+' · '+at[0].known:'未另派请粮经办'),()=>{focusKind='人事';district(n.id)},'roster'))
    }
    const records=(s.audit21||[]).filter(x=>x.org===p.org&&['提拔','组军','训练','合编','征募','继任'].includes(x.kind))
    const book=el('details','entry')
    book.append(el('summary','','军务簿 · 编制与操练'))
    book.append(el('small','','各城按可用劳力和余粮自动征募、操练，调遣仍由主君下令。'))
    for(const x of records.slice(-40).reverse()){
      const a=s.armies.find(v=>v.id===x.army)
      const detail=x.kind==='训练'?'熟练 '+x.drillBefore+' → '+x.drillAfter+' · 耗粮 '+x.cost:x.kind==='提拔'?x.name+'（'+x.source+'）':x.kind==='组军'?'待征募':x.kind==='继任'?person(x.to)?.name:x.n+' 人'
      book.append(el('div','',Run14.date(x.day)+' '+(a?.name||'')+' · '+x.kind+' '+detail))
    }
    box.append(book,el('h3','','家中名册'))
    for(const q of s.people.filter(q=>q.id!==id&&q.org===p.org&&(q.serves===id||Circles14.knows(s,id,q.id)))){
      const duty=s.duties.filter(t=>t.by===id&&t.agent===q.id).at(-1)
      const post=s.offices.find(t=>t.by===id&&t.agent===q.id)
      const last=p.lastOfficer?.[q.id]
      const army=q.army&&q.at===p.at?s.armies.find(a=>a.id===q.army):null
      box.append(el('p','entry',q.name+' · '+(q.post==='粮吏'&&s.staff17.items.some(x=>x.id===q.id&&governance(place(x.at),p.register[x.at]).includes('代官 '+q.name))?'代官兼粮务属官':q.job)+'　'+(q.at===p.at?'在侧':post?'任命记录':last?'上报在'+place(last.at).name:q.seat?place(q.seat).name+'任所':'行踪待报')+
        (army?'　'+army.men+'兵 / '+army.grain+'粮 · 熟练 '+(army.drill21||0):'')+
        (post?'　驻任 '+place(post.to).name+' · '+post.known:'')+(duty?'　上次交办 '+duty.label+' · '+duty.known:'')))
    }
    box.append(el('h3','','粮务 · '+place(o.at).name+'本部'))
    if(p.at===o.at&&p.head&&!p.post){
      box.append(el('strong','','现存 '+o.grain+' 份'),el('p','','本阵在本部或己方地方仓，出征前或随粮不足四日时就仓补给，最多补到八日。请粮单另按缺口开立。'))
      const bills=s.orders.filter(t=>t.org===p.org)
      box.append(el('h4','','征收记录 · 最近留存的单据'))
      for(const item of bills.slice(-8).reverse())
        box.append(el('p','entry',Run14.date(item.created)+' '+(item.kind||'征单')+' · '+(person(item.handler)?.name||'常例 · 无具名经办')+'　'+s.homes.find(h=>h.id===item.home)?.name+'　'+item.status+' · 实交 '+(item.paid||0)))
      box.append(el('h4','','军队领用 · 只扣库存'))
      for(const m of s.events.filter(t=>t.org===p.org&&t.at===p.at&&/仓领取|取地方仓粮/.test(t.text)).slice(-5).reverse())box.append(el('small','entry',Run14.date(m.day)+' '+m.text))
    }
    for(const t of s.duties.filter(t=>t.by===id&&t.kind==='调粮').slice(-5).reverse())box.append(el('p','entry',person(t.agent).name+' · '+t.label+' · '+t.known))
  }
  let oldPoints=[], draft={}, selected=new Set()
  function issue(r,k,to,count){
    if(s.trips.some(t=>t.person===r))return person(r).name+'尚在路上，请待抵达后再投递。'
    const l=Letter17.send(s,id,r,k,to,count)
    if(!l)return '暂不可达，或已有相同书信在途。'
    return l.status==='已回信'?l.reply:person(r).name+' · '+k+' · '+l.status
  }
  function cityStaff(box,key){
    const n=place(key),p=person(id)
    if(!V15.role(s,id)||p.register?.[key]?.owner!==p.org||!n.city)return
    const card=el('div','ledger')
    card.append(el('strong','',n.name+'城　'+(n.pop?.toLocaleString()||'未详')+' 人'),el('p','','户数未详　·　'+governance(n,p.register[key])))
    const staff=Staff17.view(s,id,key)
    for(const x of staff){
      card.append(el('div','','粮务 '+x.name+'　'+x.groups+' 户群 · '+x.pop.toLocaleString()+' 人'))
      if(x.lines.length)card.append(el('small','',x.lines.at(-1)))
      else card.append(btn('致信问粮账',()=>act(()=>issue(x.id,'问军情',key))))
    }
    if(!staff.length)card.append(el('small','','暂无在任粮务属官可报账。'))
    box.append(card)
  }
  function recruit(box,q){
    const p=person(id),row=el('div','ledger')
    const input=el('input');input.type='number';input.min=1;input.step=1;input.value=100;input.style.width='78px';input.setAttribute('aria-label','征召人数')
    const at=q.at===p.at?p.at:p.lastOfficer?.[q.id]?.at||q.seat
    if(!at)return
    const a=s.armies.find(x=>x.id===q.army)
    const local=p.at===q.at
    if(local&&a&&!Levy17.authorized(s,p,a))return
    row.append(el('div','',q.name+' · '+place(at).name+(local?'　可征 '+Levy17.source(s,q).reduce((n,x)=>n+x[1],0)+' 人':'　到任核实后回报')))
    row.append(input,btn(local?'当面征召':'发信征召',()=>act(()=>issue(q.id,'征召',at,+input.value))))
    row.append(el('small','entry','每人携粮 '+Levy17.days(s,p,at)+' 日（行粮七日及等信往返）。只征当地有往来的户群，保留二十四日口粮。'))
    box.append(row)
  }
  function affairs(){
    $('staff').querySelector('.book17')?.remove()
    const m=$('meeting'),post=$('post17'),p=person(id),c=s.councils[id],a=s.aim15.by[id]
    m.replaceChildren();post.replaceChildren()
    if(!V15.role(s,id)){m.textContent=post.textContent='由本家主事人办理。';return}
    const keys=V15.known(s,id)
    const all=s.people.filter(q=>q.id!==id&&q.org===p.org&&Circles14.knows(s,id,q.id))
    const dest=(at,fn)=>{const d=choose(keys.map(k=>[k,place(k).name]),'议定地点',fn);d.value=keys.includes(at)?at:p.at;return d}
    function compose(box,group,meet){
      if(!group.length){box.append(el('p','','暂无可交办人选。'));return}
      const d=draft[meet]||=( {} )
      const names=choose(group.map(q=>[q.id,q.name+' · '+(q.post||q.job)]),'经办人',k=>{d.who=k;refresh()})
      if(group.some(q=>q.id===d.who))names.value=d.who
      const to=dest(d.to||a?.to||chosen||p.at,k=>{d.to=k;refresh()})
      const body=el('div')
      function refresh(){
        const q=person(names.value),k=to.value
        body.replaceChildren()
        if(meet){
          body.append(el('p','ledger',q.name+'　'+Letter17.advice(s,q,k)))
          const idea=choose(['探访','调粮','驻守','进取'].map(t=>[t,t]),'评定方针')
          idea.value=a?.kind||'探访'
          body.append(idea,btn('修改方针',()=>act(()=>Aim15.want(s,id,idea.value,k))))
        }
        const row=el('div','row')
        for(const kind of ['问军情','征询意见',...(q.army||q.seat&&p.rank15==='大名'?['进取','驻守']:q.post==='属官'?['调粮']:[])]){
          const msg=kind==='问军情'&&q.post==='粮吏'?'问粮账':kind
          row.append(btn((['进取','驻守','调粮'].includes(kind)?'下令 · ':'')+msg,()=>act(()=>issue(q.id,kind,k))))
        }
        if(q.army||q.seat&&p.rank15==='大名'){
          recruit(body,q)
          if(q.seat)body.append(el('small','entry','城主须先在任所征召成队，随后可另发进取令。'))
        }
        if(meet)for(const task of Duty15.options(s,id).filter(x=>x.agent===q.id&&x.to===k&&x.kind!=='调粮'))
          row.append(btn('交办 · '+task.label,()=>act(()=>Duty15.send(s,id,task))))
        body.append(row)
      }
      box.append(el('p','','经办人　／　目标地点'),names,to,body);refresh()
    }
    m.append(el('h3','',place(p.at).name+' · '+(c?.stage||'召集家臣')),el('p','','方针　'+Aim15.view(s,id)),el('small','','方针供讨论。点下令或交办才会执行。'))
    if(!c){
      const list=el('div','roll')
      const fill=()=>{list.replaceChildren();for(const q of all){
        const l=el('label'),x=el('input');x.type='checkbox';x.value=q.id;x.checked=selected.has(q.id)
        x.onchange=()=>x.checked?selected.add(q.id):selected.delete(q.id)
        l.append(x,document.createTextNode(q.name+' · '+(q.post||q.job)+'　'+place(q.at).name));list.append(l)
      }}
      for(const [name,fn] of [['当地',q=>q.at===p.at],['全体属臣',q=>!q.rank15],['大会 · 含城主',()=>true],['清空',()=>false]])
        m.append(btn(name,()=>{selected=new Set(all.filter(fn).map(q=>q.id));fill()}))
      fill();m.append(list,btn('发出召集',()=>act(()=>Council17.invite(s,id,[...selected])),'primary'))
    }else{
      const roster=el('details');roster.open=c.stage!=='评定'
      roster.append(el('summary','','参会名册 · '+c.guests.filter(g=>['在场','已到'].includes(g.state)).length+' / '+c.guests.length+' 到场'))
      m.append(roster)
      const here=[]
      for(const g of c.guests){
        const q=person(g.id);roster.append(el('div','entry',q.name+'　'+place(g.home).name+' · '+(g.state==='已出发'?'候到':g.state)))
        if(['在场','已到'].includes(g.state)&&q.at===c.at)here.push(q)
      }
      if(c.stage!=='评定')m.append(btn('按已到人员开议',()=>act(()=>Council17.open(s,id)),'primary'))
      m.append(btn('散会返任',()=>act(()=>Council17.close(s,id))))
      if(c.stage==='评定')compose(m,here,true)
    }
    post.append(el('h3','','往来书信'),el('small','','本地当面答复。外地由信使送达，回信须走返程。'))
    compose(post,all,false)
    for(const l of (s.letters17||[]).filter(x=>x.by===id).slice(-20).reverse()){
      const q=person(l.recipient)
      const when=n=>Run14.date(Math.floor(n/4))+' '+['晨','午','晚','夜'][n%4]
      const times=(l.delivered17!=null?'　送达 '+when(l.delivered17):'')+(l.return17!=null?'　收到 '+when(l.return17):'')
      post.append(el('p','ledger',(l.sent17!=null?when(l.sent17):Run14.date(l.day))+'　'+q.name+' · '+place(l.to).name+'　'+(q.post==='粮吏'&&l.kind==='问军情'?'问粮账':l.kind)+'　'+(l.face?'当面答复':l.status)+times+(l.status==='已回信'?'　'+l.reply:'')))
    }
    const book=el('details','book17');book.append(el('summary','','辖城人口与粮务分管'))
    for(const k of keys)cityStaff(book,k)
    $('staff').prepend(book)
  }
  function panel(sub,key,opts){
    const n=place(key),p=person(id),ref=p.register?.[key],owner=orgOf(ref?.owner),o=orgOf(p.org)
    const hostile=owner&&o&&(o.foes?.includes(owner.id)||owner.foes?.includes(o.id))
    sub.replaceChildren(el('h3','',n.region+'　'+(n.city?n.name+'城':n.name)+' · '+(ref?.owner===p.org?'本家':hostile?'敌对':owner?.name||'待查')))
    cityStaff(sub,key)
    const bar=el('div','row')
    for(const k of ['军情','人事','粮务'])bar.append(btn(k,()=>{focusKind=k;panel(sub,key,opts)},k===focusKind?'primary':''))
    sub.append(bar)
    const commands=Command14.actions(s,id)
    const army=s.people.find(q=>q.org===p.org&&q.army),last=p.lastOfficer?.[army?.id]
    const from=army?.at===p.at?p.at:last?.at
    const route=from?V15.path(s,p,from,key):[]
    if(focusKind==='军情'){
      for(const q of s.people.filter(q=>q.org===p.org&&q.id!==id&&Circles14.knows(s,id,q.id)&&(q.army&&q.at===key&&key===p.at||q.seat===key&&p.rank15==='大名'&&!q.army)))recruit(sub,q)
      sub.append(el('p','',route.length?'行军路线　'+route.map(k=>place(k).name).join(' → '):'军官位置或道路未明，先派人探访。'))
      if(hostile)sub.append(el('small','','敌方有驻军时先交战。敌城守军退去后，需有粮部队留驻围攻。'))
      const marches=commands.filter(a=>a.id.startsWith('march|')&&a.id.endsWith('|'+key))
      const cmd=marches[0]
      for(const x of marches.slice(1))sub.append(btn(x.label,()=>act(()=>Command14.act(s,id,x.id))))
      if(cmd)sub.append(btn((hostile&&n.city?'进军围攻':'进军')+' · '+n.name+(marches.length>1?' · '+s.armies.find(u=>u.id===cmd.id.split('|')[1]).name:''),()=>act(()=>Command14.act(s,id,cmd.id)),'primary'))
      else if(from!==key)sub.append(el('p','','暂无军令可达。须知行军路线，军官在外还需本地有人传令。'))
      for(const c of commands.filter(x=>!x.id.startsWith('march|')))sub.append(btn(c.label,()=>act(()=>Command14.act(s,id,c.id))))
    }
    if(focusKind==='人事'){
      const x=s.offices.filter(x=>x.to===key&&x.by===id).at(-1)
      if(x)sub.append(el('p','',person(x.agent).name+' · '+x.known),btn('撤任',()=>act(()=>V15.appoint(s,id,'',key))))
      if(n.city&&ref?.owner===p.org){
        const candidates=s.people.filter(q=>q.post==='属官'&&q.org===p.org&&q.at===p.at&&(!q.serves||q.serves===id)&&Circles14.knows(s,id,q.id)&&!s.duties.some(t=>t.agent===q.id&&!t.done)&&!s.offices.some(t=>t.agent===q.id&&(!t.done||t.accept)))
        sub.append(el('p','','常驻经办留在当地，接手与本家有往来的户的请粮单。撤换不转让私人关系。'))
        for(const q of candidates)sub.append(btn((x?'改派':'派驻')+q.name,()=>act(()=>V15.appoint(s,id,q.id,key)),'primary'))
        if(!candidates.length)sub.append(el('small','','暂无在侧且空闲的属官。'))
      }else sub.append(el('p','','须在本家在册城池委任。'))
    }
    if(focusKind==='粮务')sub.append(el('p','','本部调运须身在本部，外城需驻任回报，并有另一人运粮。'))
    const list=opts.filter(t=>t.to===key&&(focusKind==='粮务'?t.kind==='调粮':focusKind==='军情'?t.kind!=='调粮':t.kind==='探访'))
    if(list.length){
      const op=choose(list.map((t,i)=>[i,person(t.agent).name+' · '+t.label]),'选择经办与事务')
      sub.append(el('h3','','交代办理'),op,btn('交付办理',()=>act(()=>Duty15.send(s,id,list[op.value]))))
    }
    sub.append(brief(key,focusKind))
    const movement=Run14.options(s,id).find(a=>a.id==='go:'+key)
    if(movement&&!s.councils[id])sub.append(btn('亲往'+n.name,()=>act(()=>Run14.perform(s,id,movement))))
    const kind=choose(['探访','调粮','驻守','进取'].map(k=>[k,k]),'意愿')
    sub.append(el('h3','','家中方针'),el('p','',Aim15.view(s,id)),kind,btn('定下意向',()=>act(()=>Aim15.want(s,id,kind.value,key))),btn('带入评定',()=>{draft.true={to:key};affairs();screen.open('评定')}),btn('作罢',()=>act(()=>Aim15.want(s,id,''))))
  }
  function renderRealm(target){
    if(viewer!==id){$('atlas').__atlas15View=null;chosen='';focusKind='军情';viewer=id;pendingNews=[];oldPoints=[];draft={};selected.clear()}
    if(target)chosen=target
    
    household();atlas=Atlas15.mount($('atlas'),V15.map(s,id),district)
    const now=Turn17.points(s,id);atlas.move(now,oldPoints);oldPoints=now;affairs()
    const d=$('desk'),p=person(id),role=V15.role(s,id)
    d.replaceChildren(el('h2','',role?role+' · 议事':'身边的往来'))
    for(const a of s.armies.filter(a=>a.org===p.org&&a.at===p.at&&role)){
      const q=s.people.find(x=>x.army===a.id)
      const state=a.retreat?'撤退':a.rest>0?'整备余 '+a.rest+' 日':a.command?.cmd==='march'?(!Levy17.ready(s,a)?'待补粮 · ':'行军 · ')+place(a.command.dest).name:a.task
      d.append(el('p','ledger',a.name+'　'+place(a.at).name+' · '+state+'　兵 '+a.men+' / 粮 '+a.grain+(p.follow===a.id||p.follow===q?.id?'　随军':'')))
    }
    if(role){
      const keys=V15.known(s,id), opts=Duty15.options(s,id)
      const to=choose(keys.map(k=>[k,place(k).name]),'目的地',k=>{atlas.focus(k);update()})
      to.value=keys.includes(chosen)?chosen:p.at
      const sub=el('div')
      d.append(to,sub)
      function update(){
        chosen=to.value;panel(sub,chosen,opts)
      }
      update()
      for(const x of s.offices.filter(x=>x.by===id))d.append(el('p','',place(x.to).name+' · '+person(x.agent).name+' · '+x.known),btn('撤任',()=>act(()=>V15.appoint(s,id,'',x.to))))
      for(const t of s.duties.filter(t=>t.by===id).slice(-5).reverse()){
        d.append(el('p','entry',person(t.agent).name+' · '+t.label+' · '+t.known))
        const receipt=s.inbox18?.[id]?.findLast(m=>m.task===t.id)
        if(receipt)d.append(btn('查阅回执',()=>{category=receipt.cat;batch=s.inbox18[id].length;opened=receipt;receipt.read=true;persist();screen.open('文书');letters18()}))
        if(['已发令','进行中'].includes(t.known))d.append(btn('催问',()=>act(()=>V15.ask(s,id,t))),btn('撤回',()=>act(()=>Duty15.cancel(s,id,t.id))))
      }
    }
    for(const [mod,title] of [[Camp15,'夫役与营造'],[Treaty15,'私议、密信与传艺']]){
      const choices=mod.options(s,id)
      if(!choices.length)continue
      const box=el('details');box.append(el('summary','',title))
      for(const o of choices)box.append(btn(o.label,()=>act(()=>mod.act(s,id,o.id))))
      d.append(box)
    }
    for(const f of s.camp15.forts.filter(f=>f.at===p.at))d.append(el('p','','当地有小寨 · '+orgOf(f.org)?.name))
    const work=s.camp15.tasks.filter(t=>!t.done&&t.by===id)
    for(const t of work)d.append(el('small','entry',t.workers+'人 · '+(t.kind==='haul'?'运粮至'+place(t.to).name:'营造小寨')+' · '+Run14.date(t.day)+'出役'))
    const stock=s.depots[p.at]
    if(stock&&stock.org===p.org&&role)d.prepend(el('small','tag','地方仓 '+stock.grain+' 份'))
    if(!role)d.append(brief(chosen||p.at,focusKind))

  }
  function renderBanner() {
    const p = person(id), org = orgOf(p.org), fol = person(p.follow);
    ui.banner.replaceChildren(el('small','',place(p.at).region+'　／　'+place(p.at).name+'　·　'+p.job),el('h1','',p.name),
      el('span','',[org?.name,p.army?'随军值守':p.post?'在职':p.head?'掌家':'户中成员',p.follow?'随 '+(fol||s.armies.find(a=>a.id===p.follow))?.name:''].filter(Boolean).join('　·　')));
    ui.clock.textContent = Run14.date(s.day)+' · '+['晨','午','晚','夜'][s.time17%4];
  }
  function renderEncounter(){
   const p=person(id)
   ui.area.replaceChildren(el('h3','',place(p.at).name+' · 同地旧识'))
   ui.actions.replaceChildren()
   for(const q of s.people.filter(q=>q.id!==id&&q.at===p.at&&Circles14.knows(s,id,q.id)))ui.area.append(el('span','tag',q.name+' · '+q.job))
   for(const a of Run14.options(s,id).filter(a=>a.id.startsWith('go:')||a.id.startsWith('follow:')||a.id.startsWith('road:')))ui.actions.append(btn(a.label,()=>act(()=>Run14.perform(s,id,a))))
  }
  function renderHouse() {
    const p = person(id), h = homeOf(p), org = orgOf(p.org), nodes = [], orders = myOrders();
    if (h && p.head && p.at === h.at) {
      const pop = Math.max(1, h.pop);
      nodes.push(el('h2', '', `户账 · ${h.name}`),
        el('div', 'metrics', `人口 ${h.pop} ｜ 口粮 ${h.grain}（可吃 ${Math.floor(h.grain / pop)} 天）｜ 种粮 ${h.seed} ｜ 饥馑 ${h.hunger || 0}`));
      orders.forEach(o => {
        const left = h.grain - o.amount, box = el('div', 'entry'), row = el('div', 'row');
        ['交付', '求缓', '拒绝'].forEach(v => row.append(btn(v, () => act(() => Economy14.respond(s, o.id, v)))));
        box.append(el('div', '', `${orgOf(o.org) ? orgOf(o.org).name : o.org} 征粮 ${o.amount} · 期限 ${o.due != null ? Run14.date(o.due) : '未定'}`),
          el('div', '', `事由：${o.reason || '无'}`),
          el('div', left < 0 ? 'warn' : '', `交后影响：余粮 ${left}，可吃 ${Math.floor(left / pop)} 天${left < 0 ? '（存粮不足！）' : ''}`), row);
        nodes.push(box);
      });
      const past=s.orders.filter(o=>o.home===h.id&&!pending(o)).slice(-3);
      for(const o of past)nodes.push(el('small','entry',orgOf(o.org).name+' · '+o.status+' · 实交 '+(o.paid||0)+' 份'));
      if (!orders.length) nodes.push(el('div', 'entry', '目前没有待回应的请求。'));
    } else if (h && !p.head) {
      const head = s.people.find(x => x.home === h.id && x.head);
      nodes.push(el('div', 'entry', `户务由户主${head ? ' ' + head.name : ''}掌管，请找户主处理。`));
    }
    if (org && !p.post && p.head && org.at === p.at) {
      nodes.push(el('div', 'metrics', `${org.name} 本部仓粮：${org.grain}`),
        ...(s.armies.some(a=>a.org===org.id)?[btn('以本组织名义筹粮', () => act(() => Economy14.request(s, org.id, p.at)))]:[]));
    }
    if(org&&!p.post&&p.head&&org.at===p.at){
      const bills=s.orders.filter(o=>o.org===org.id&&pending(o));
      if(bills.length)nodes.push(el('div','entry','已提出 '+bills.length+' 笔请求，合计 '+bills.reduce((v,o)=>v+o.amount,0)+' 份，尚未入仓。'));
    }
    if (org && p.head && !p.post) {
      const brief = s.people.filter(q=>q.org===p.org && q.army);
      for (const officer of brief) {
        const last=p.lastOfficer?.[officer.id];
        const dispatch=p.heard.some(m=>m.topic==='军令'&&m.text.includes('驿传')&&m.day>=last?.day);
        if (officer.at===p.at) {
          nodes.push(el('p','entry',officer.name+'在场，可当面传令。'));
        } else if(last) {
          nodes.push(el('p','entry',officer.name+' · '+Run14.date(last.day)+' 最后见于'+place(last.at).name+'。'+(dispatch?'曾托属官传令。':'')+'当前行踪待查。'));
        } else nodes.push(el('small','entry',officer.name+'尚无联络记录。'));
      }
    }
    if(p.post) {
      nodes.push(el('h2','',(org?.name||place(p.at).name)+' · '+p.job),el('p','',p.army?'随军行动，可向同队的人打听消息。':p.org?'在当地经办事务，和相识的人交换消息。':'代表当地户群的里役，可以为乡邻引荐熟人。'));
    }
    if(!nodes.length)nodes.push(el('small','','身在外地，家中余粮得等消息。')); ui.house.replaceChildren(...nodes);
  }
  function fillSelect(sel, items, allLabel) {
    const cur = sel.value;
    sel.replaceChildren(el('option', '', allLabel), ...items.map(t => el('option', '', t)));
    sel.firstChild.value = '';
    sel.value = items.includes(cur) ? cur : '';
  }
  function renderStories() {
    const t = ui.filter.value;
    ui.stories.replaceChildren(...known().filter(k => !t || k.topic === t).map(k => {
      const d = el('details', 'entry');
      d.append(el('summary', '', `[${k.topic || '见闻'}] ${k.text}`),
        el('div', 'tag', `日期：${Run14.date(k.day)} ｜ 来源：${k.source || '未知'} ｜ 听闻：${Run14.date(k.heard??k.day)}`),
        el('div', '', `缘由：${k.why || '无'}`));
      return d;
    }));
  }
  const rail=el('nav');rail.id='rail18';document.body.append(rail)
  const groups=['全部','书信','探访','军报','政务']
  const time=n=>Run14.date(Math.floor(n/4))+' · '+['晨','午','晚','夜'][n%4]
  let category='全部',batch=30,armyId='',sortie='',filterDate='',limit18=40,opened=null
  function letters18(){
    const items=s.inbox18?.[id]||[],box=$('mail18')
    rail.replaceChildren()
    for(const k of groups){
      const un=items.filter(r=>!r.read&&(k==='全部'||r.cat===k)).length
      const b=btn('',()=>{stopAuto();category=k;batch=30;opened=null;screen.open('文书');letters18()},k===category&&!$('drawer').hidden&&$('paneltitle').textContent==='文书'?'picked':'')
      b.title=k+' · 未读 '+un;b.setAttribute('aria-label',b.title)
      b.append(el('i','',k==='全部'?'总':k[0]==='书'?'信':k[0]),el('span','',k))
      if(un)b.append(el('b','',un))
      rail.append(b)
    }
    const rows=items.filter(m=>category==='全部'||category===m.cat).reverse()
    box.replaceChildren(el('h3','',category+' · '+rows.length+' 件'),el('small','',person(id).name+' 收　／　朱点为未读'))
    if(!rows.length)box.append(el('p','','暂无送达的文书。'))
    for(const m of rows.slice(0,batch)){
      const item=el('article','folio'+(m.read?'':' fresh'))
      const head=btn('',()=>{
        opened=opened===m?null:m
        if(opened&&!m.read){m.read=true;persist()}
        letters18()
      })
      head.append(el('small','',m.cat+'　'+time(m.time)+(m.sender?'　'+(person(m.sender)?.name||''):'') ),el('strong','',m.text.slice(0,32)+(m.text.length>32?'…':'')))
      item.append(head)
      if(opened===m){
        item.append(el('p','',m.text))
        if(m.observed!=null)item.append(el('small','','所见于 '+Run14.date(m.observed)))
        if(m.why)item.append(el('small','entry',m.why))
        if(m.at&&V15.known(s,id).includes(m.at))item.append(btn('查看'+place(m.at).name,()=>district(m.at)))
        if(m.sender&&Circles14.knows(s,id,m.sender)&&person(m.sender)?.org===person(id).org)item.append(btn('写信',()=>{draft.false={who:m.sender,to:m.at};affairs();screen.open('书信')}))
      }
      box.append(item)
    }
    if(rows.length>batch)box.append(btn('更早文书',()=>{batch+=30;letters18()}))
  }
  function review18(){
    const box=$('review18'),p=person(id),armies=s.armies.slice().sort((a,b)=>Number(b.org===p.org)-Number(a.org===p.org))
    if(!armies.some(a=>a.id===armyId))armyId=armies[0]?.id
    const all=(s.log18||[]).filter(r=>r[1]===armyId)
    const select=choose(armies.map(a=>[a.id,a.name]),'复盘部队',v=>{armyId=v;sortie=filterDate='';limit18=40;review18()})
    select.value=armyId
    const trips=choose([['','历次出征'],...[...new Set(all.map(r=>r[5]))].reverse().map(n=>[n,n?'第 '+n+' 次进军令':'初始与自主'])],'出征批次',v=>{sortie=v;filterDate='';limit18=40;review18()})
    trips.value=sortie
    const data=all.filter(r=>!sortie||String(r[5])===sortie)
    const dates=choose([['','全部日期'],...[...new Set(data.map(r=>Math.floor(r[0]/4)))].reverse().map(n=>[n,Run14.date(n)])],'复盘日期',v=>{filterDate=v;limit18=40;review18()})
    dates.value=filterDate
    const rows=data.filter(r=>!filterDate||String(Math.floor(r[0]/4))===filterDate).reverse()
    const latest=rows[0]
    box.replaceChildren(el('h3','','出征复盘'),el('small','','开发观察 · 此处所见不计入人物认知'),el('div','row'))
    box.lastChild.append(select,trips,dates)
    const unit=armies.find(a=>a.id===armyId)
    if(unit)box.append(el('p','ledger','当前 · '+place(unit.at).name+'　'+unit.task+'　兵 '+unit.men+'　粮 '+unit.grain+' · 熟练 '+(unit.drill21||0)))
    if(!latest){box.append(el('p','','本批暂无出征记录。'));return}
    const battle=rows.filter(r=>['交战','战损','围城','易主'].includes(r[2]))
    const summary=el('details')
    summary.append(el('summary','','交锋与围城 · '+battle.length+' 条'))
    function card(r){
      const card=el('article','record18')
      card.append(el('small','',time(r[0])+'　'+place(r[3]).name+'　'+r[2]),el('div','',r[4]))
      return card
    }
    for(const r of battle)summary.append(card(r))
    box.append(summary)
    const history=el('details');history.open=true
    history.append(el('summary','','行程与命令 · 最新在前'))
    for(const r of rows.slice(0,limit18))history.append(card(r))
    if(rows.length>limit18)history.append(btn('更早记录',()=>{limit18+=40;review18()}))
    box.append(history)
  }
  function render() {
    if(person(id)?.dead19){
      const old=person(id)
      stopAuto()
      $('front19').close()
      const next=s.people.find(p=>!p.dead19&&p.org===old.org&&p.rank15)||s.people.find(p=>!p.dead19&&p.org===old.org)
      if(next){id=next.id;say(old.name+'已阵亡，暂从'+next.name+'视角继续，可换人。');persist()}
    }
    Bridge19.bindPlayer(s,id)
    $('part17').textContent=Object.keys(s.battles19||{}).length && [1,2].includes(s.time17%4)?'推进一小时 · '+((s.time17%4-1)*6+(s.hour22||0)+1)+'/12':'推进一段'
    Board20.update(s,id,()=>{stopAuto();Turn17.step(s,id,true);persist();render()},persist,stopAuto)
    if(viewer!==id){opened=null;armyId=sortie=filterDate='';category='全部';limit18=40;batch=30}
    letters18();review18()
    screen.update(person(id).name,place(person(id).at).name,V15.role(s,id)||person(id).job);renderBanner(); renderRealm(); renderEncounter(); renderHouse();
    fillSelect(ui.filter, [...new Set(known().map(k => k.topic).filter(Boolean))], '全部主题');
    renderStories();
    const review=el('details')
    review.append(el('summary','','按卷查阅'))
    for(const topic of new Set(known().map(m=>m.topic))){
      const part=el('details'),msgs=known().filter(m=>m.topic===topic)
      part.append(el('summary','',(topic||'身边')+' · '+msgs.length))
      for(const m of msgs)part.append(el('p','',Run14.date(m.day)+' '+m.text+'　'+m.source))
      review.append(part)
    }
    ui.house.append(review)
    for(const x of s.offices.filter(x=>x.agent===id))ui.house.append(el('p','','经办 '+place(x.to).name+' · '+(x.reply||'赴任中')))
    for(const t of s.duties.filter(t=>t.agent===id&&t.phase!=='order').slice(-4))ui.house.append(el('p','',t.label+' · '+t.status))
    for(const t of s.bonds15.debts.filter(t=>t.home===person(id).home&&person(id).head&&person(id).at===homeOf(person(id))?.at&&t.left))ui.house.append(el('p','','欠 '+orgOf(t.org)?.name+' '+t.left+' 份'))

    ui.audit.replaceChildren(...(s.war15?.records||[]).slice(-6).reverse().map(x=>el('p','',Run14.date(x.day)+' '+x.kind+' · '+place(x.at).name+' '+(x.why||''))),...s.traces.slice(-12).reverse().map(t=>el('p','',Run14.date(t.day)+' '+person(t.who)?.name+' · '+t.act+' '+t.text)),el('h2','',s.places.length+' 地 · '+s.orgs.length+' 组织 · '+s.homes.length+' 户及户群'), el('p','',s.orders.filter(pending).length+' 笔待回应 · 最近的世界记录'), ...s.events.slice(-30).reverse().map(e =>
      el('div', 'row', `${Run14.date(e.day)} [${e.at ? place(e.at).name : '全局'}] ${e.text}${e.why ? `（缘由：${e.why}）` : ''}`)));
  }
  function renderCast() {
    const reg = ui.regions.value, query=ui.nameSearch.value.trim();
    ui.cast.replaceChildren(...s.people.filter(p => !p.dead19 && (!reg || place(p.at).region === reg) && [p.name,p.job,orgOf(p.org)?.name,place(p.at).name].join(' ').includes(query)).map(p =>
      btn(`${p.name} · ${place(p.at).name} · ${p.job || '无职'} ${orgOf(p.org)?.name||''}${p.id === id ? '（当前）' : ''}`, () => {
        screen.hide();id = p.id; ui.filter.value=''; closeChoose(); persist(); render(); say(`已切换为 ${p.name}。`);
      }, 'entry')));
  }
  function openChoose() {
    stopAuto();
    ui.nameSearch.value=''; ui.regions.value=''; fillSelect(ui.regions, [...new Set(s.places.map(p => p.region).filter(Boolean))], '全部区域');
    renderCast();
    if (ui.choose.showModal) ui.choose.showModal(); else ui.choose.hidden = false;
  }
  function closeChoose() { if (ui.choose.close) ui.choose.close(); else ui.choose.hidden = true; }

  document.querySelectorAll('button[data-days]').forEach(b => { b.onclick = () => passDays(Number(b.dataset.days)); });
  const limit=el('input');limit.type='number';limit.min=1;limit.max=365;limit.value=10;limit.style.width='60px';limit.setAttribute('aria-label','等待天数')
  ui.stop.parentElement.append(limit,btn('等至新报',()=>{
    const max=Math.min(365,Math.max(1,Math.floor(+limit.value||1))),prior=stamp(),priorMail=s.inbox18?.[id]?.length||0
    stopAuto();let i=0;ui.stop.hidden=false
    const step=()=>{const before=new Set(known().map(m=>m.id));if(advanceUntilOrders())i++
      if(awaitsCommand()){stopAuto('本阵待令，等候暂停。');return}
      if(i>=max||(s.inbox18?.[id]?.length||0)>priorMail||s.letters17?.some(l=>l.delivered17>s.time17-4||l.return17>s.time17-4)||stamp()!==prior||myOrders().length){stopAuto('已等候 '+i+' 日。');pendingNews=known().filter(m=>!before.has(m.id)).reverse();showNext();return}
      autoTimer=setTimeout(step,24)
    };step()
  }))
  ui.stop.onclick = () => stopAuto('已手动停止托管。');
  ui.castOpen.onclick = openChoose;
  ui.back.onclick = closeChoose;
  ui.regions.onchange = renderCast; ui.nameSearch.oninput=renderCast;
  ui.filter.onchange = renderStories;
  ui.save.onclick = () => {stopAuto();if(!Run14.load('manual')||confirm('覆盖上一次手动存档？')) say(Run14.save(s, id, 'manual') ? '已写入手动存档。' : '手动存档失败。');};
  ui.restore.onclick = () => {
    if (!confirm('读取手动存档会覆盖当前进度，确定继续？')) return;
    const d = Run14.load('manual');
    if (!d) { say('尚无手动存档。'); return; }
    stopAuto();screen.hide();viewer=''; s = d.s; id = d.id; persist(); render(); say('已读取手动存档。');
  };
  ui.reset.onclick = () => {
    if (!confirm('重开将覆盖当前进度，从清洲重新开局，确定继续？')) return;
    stopAuto();viewer='';screen.hide(); s = V15.start(); id = 'nobu'; persist(); render(); say('已在清洲重新开局。');
  };

  const screen=setupScreen15()
  $('part17').onclick=()=>{stopAuto();say('');Turn17.step(s,id,true);persist();render()}
  ui.stop.hidden = true;
  const saved = Run14.load('auto');
  if (saved && saved.s && saved.s.people.some(p => p.id === saved.id)) { s = saved.s; id = saved.id; }
  else { s = V15.start(); id = 'nobu'; persist(); }
  render();
})();
