globalThis.Board19=(()=>{
 const clampInt=(v,a,b,d)=>v==null?d:Math.max(a,Math.min(b,v))
 function flagArtSvg(flag, side, broken) {
    const morale = clampInt(flag && flag.morale, 0, 2, 2);
    const ration = clampInt(flag && flag.ration, 0, 2, 2);
    const angle=[67,23,0][morale], w=[6,12,21][ration], x=25+w;
    const ink=side==='D'?'#28556a':'#ae3827', shade=side==='D'?'#183b50':'#7e281d';
    const hem=ration===2?'V63H41V56H37V63H33V56H29V63H25':
      ration===1?'V63H33V56H29V63H25':'V57H25';
    const edge=broken?'V32L'+(x-w*.67)+' 39L'+x+' 37V44L'+(x-w*.45)+' 50L'+x+' 49':'';
    const cloth='M25 13H'+x+edge+hem+'Z';
    const crest=ration===2?'<path fill="#fff0c5" fill-rule="evenodd" d="M35.5 17l8 8-8 8-8-8z M35.5 21l-4 4 4 4 4-4z"/><path fill="#f2c471" d="M32 37h7v7h-7z"/>':
      ration===1?'<path fill="#ffedc2" d="M31 19l5 6-5 6-5-6z"/>':'';
    const fold=ration<2?'<path stroke="'+shade+'" stroke-width="2" d="M27 13V55M25 34h'+w+'M25 46h'+w+'"/>':'';
    const pose=morale===0?'translate(-9 10) scale(.74)':'';
    return `<svg class="b19-flag-svg" viewBox="0 0 72 88" aria-hidden="true" focusable="false">
      <path d="M5 82H66" stroke="#947a50" stroke-width="2"/>
      <g transform="${pose} rotate(${angle} 21 81)">
        <path d="M21 82V5M19 10H${x+2}" stroke="#493928" stroke-width="3.6"/>
        <path fill="#b78c44" stroke="#493928" d="M21 1l3 4-3 3-3-3z"/>
        <path d="${cloth}" fill="${ink}"/>${crest}${fold}
        ${broken?'<path d="M23 31l'+(w+5)+' 21M23 52l'+(w+5)+'-21" stroke="#48291e" stroke-width="3.5"/>':''}
      </g></svg>`;
  }
 const tasks={attack:'主攻',guard:'守备',raid:'劫掠',intercept:'截击',escort:'护送',support:'支援'}
 const root=document.getElementById('front19'),open=document.getElementById('open19')
 function add(p,tag,text,cls=''){const n=document.createElement(tag);n.className=cls;n.textContent=text||'';p.append(n);return n}
 function btn(p,text,fn){const n=add(p,'button',text);n.onclick=fn;return n}
 const outlines={
   栅:'M4 6V34M12 6V34M20 6V34M28 6V34M36 6V34M2 14H38M2 26H38',
   内城:'M2 34H38M4 34V19H11V11H29V19H36V34M7 11L14 5H26L33 11ZM11 19H29M16 34V23H24V34',
   天守:'M3 34H37M8 34V26H32V34M4 26L12 20H28L36 26ZM12 20V16H28V20M8 16L15 11H25L32 16ZM15 11V8H25V11M10 8L20 2L30 8Z'
 }
 function report(r){
   const line=r.casualties?'攻方折损 '+r.casualties.A+' 人　守方折损 '+r.casualties.D+' 人':'我方折损 '+(r.loss??'未报')+' 人'
   const ready=r.result?r.result.reason:r.ready==null?'':('明晨预计可用 '+(typeof r.ready==='number'?r.ready:'攻 '+r.ready.A+' 旗 · 守 '+r.ready.D)+' 旗')
   const rest=r.rest?(r.rest.routed?'　半数带溃，未恢复':'　士气恢复 '+r.rest.raised.length+' 旗')+'　未足两餐 '+r.rest.short.length+' 旗':''
   return '第'+r.day+'日　'+line+'　'+ready+'　'+(r.walls.map(w=>w.name+w.statusLabel).join(' · ')||'野战')+rest
 }
 let key='',archive=false
 function update(s,id,next,save,stop){
  const me=s.people.find(p=>p.id===id),name=k=>s.places.find(p=>p.id===k)?.name||k
  const finished=(s.battleArchive19||[]).filter(b=>b.bridge19?.defenderOrg===me.org||b.bridge19?.attackers?.includes(me.org)).reverse()
  const all=Object.values(s.battles19||{}), own=all.filter(b=>s.bridge19meta?.[b.place]?.defenderOrg===me.org||b.units.some(u=>s.bridge19meta?.[b.place]?.units?.[u.id]?.org===me.org))
  open.textContent=own.length?'本阵 · '+own.length+' 处交锋':'本阵 · 战录'
  open.className=own.length?'hot':''
  open.onclick=()=>{stop();archive=false;root.showModal();draw()}
  if(root.open)draw()
  function draw(){
   root.replaceChildren()
   const top=add(root,'header')
   add(top,'strong','本阵  /  '+Run14.date(s.day)+' · '+['晨','午','晚','夜'][s.time17%4])
   btn(top,archive?'返回本阵':'开发战录 · 双方',()=>{archive=!archive;draw()})
   if(!archive)btn(top,'推进一段',next)
   btn(top,'回到地图',()=>root.close())
   const list=archive?all.concat([...(s.battleArchive19||[])].reverse()):own.concat(finished)
   const b=list.find(x=>x.place+'-'+x.seed===key)||list[0]
   if(!b){add(root,'p',archive?'尚无会战记录。':'本家尚未参战。通过军令或书信让本阵进取敌城，抵达后在此调遣。');return}
   key=b.place+'-'+b.seed
   const nav=add(root,'div')
   for(const x of list)btn(nav,name(x.place)+' · '+(x.result?.reason||'对峙'),()=>{key=x.place+'-'+x.seed;draw()}).disabled=x===b
   if(archive){
     add(root,'h3','双方操作与结算 · 包含主将未知信息')
     add(root,'pre',b.log.slice().reverse().map(l=>'第'+l.tick+'段  '+l.kind+'  '+l.text+'  '+(l.ids||[]).join(' ')).join('\n'))
     for(const [label,rows] of [['日终军报',b.reports],['晨间快照',b.snapshots]])for(const r of [...rows].reverse()){
      const d=add(root,'details');add(d,'summary',label+' · '+(r.casualties?report(r):'第'+r.day+'日'));d.ontoggle=()=>{if(d.open&&!d.querySelector('pre'))add(d,'pre',JSON.stringify(r,null,2))}
     }
     return
   }
   if(finished.includes(b)){
     const r=b.bridge19
     add(root,'h3',name(b.place)+' · '+Run14.date(r.day)+' · '+r.reason)
     add(root,'p',(r.winner==='A'?'攻方胜':r.winner==='D'?'守方胜':'战事结束')+'　'+(r.occupant?'占城势力 '+(s.orgs?.find?.(o=>o.id===r.occupant)?.name||r.occupant):'未易主'))
     const reportSide=r.defenderOrg===me.org?'D':'A'
     for(const day of Brain19.view(b,reportSide).reports)add(root,'p',report(day))
     return
   }
   const side=Bridge19.playerSide(s,b),v=Brain19.view(b,side),axis=add(root,'div','','axis')
   const A=add(axis,'section','攻方本阵'+(side==='A'?' · 我方':'')),mid=add(axis,'section','行动回报'),D=add(axis,'section','守方'+(side==='D'?' · 我方':''))
   const ownCamp=side==='A'?A:D
   add(ownCamp,'div',v.units.reduce((n,u)=>n+u.men,0)+' 人 · '+v.units.length+' 部')
   add(D,'div',v.walls.length?name(b.place)+'城':'野战')
   for(const w of v.walls){
     const n=add(D,'span','','wall'+(w.hp<=0?' ruin':w.hp<w.max?' hurt':''))
     n.innerHTML='<svg viewBox="0 0 40 38" aria-hidden="true"><path d="'+(outlines[w.name]||'')+'"/></svg>'
     n.append(w.name+' · '+(w.hp<=0?'已破':w.hp<w.max?'受损':'完好')+'\n'+w.hp+'/'+w.max)
   }
   const sites=v.sites19,field=add(mid,'div','','field19')
   const spots=[[21,20],[77,21],[22,79],[78,78],[50,50],[50,12]]
   const hash=(b.seed^Math.imul(String(b.place).length,7919))>>>0
   const groups=new Map()
   for(const f of v.flags){
     if(!f.task&&!f.observed)continue
     const at=f.task==='raid'&&f.target===b.place?'search':f.target
     if(!groups.has(at))groups.set(at,[])
     groups.get(at).push(f)
   }
   const points=sites.slice()
   if(groups.has(b.place)&&!sites.some(x=>x.id===b.place))points.push({id:b.place,kind:'field',label:'阵前待报'})
   if(groups.has('search'))points.push({id:'search',kind:'unknown',label:'搜寻中'})
   if(!points.length)add(field,'p','尚无前线回报')
   for(const x of points){
     const i=x.kind==='village'?(x.v+(hash%4))%4:x.kind==='field'?4:5
     const [px,py]=spots[i],c=add(field,'div','','site19')
     c.style.left=(px+((hash>>>(i*4))%7)-3)+'%'
     c.style.top=(py+((hash>>>(i*3))%5)-2)+'%'
     const fs=groups.get(x.id)||[]
     function flank(team){
       const g=add(c,'span','','flank19'),a=fs.filter(f=>f.side===team)
       if(!a.length)return
       g.title=a.map(f=>f.observed?'曾报敌旗':f.id+' '+tasks[f.task]).join('、')
       for(const f of a.slice(0,2))add(g,'span').innerHTML=f.observed?FieldArt19.icon('unknown'):flagArtSvg(f,team,f.brokenUntil>b.tick)
       if(a.length>2)add(g,'small','×'+a.length)
     }
     flank('A')
     const icon=add(c,'div','','mark19')
     icon.innerHTML=FieldArt19.icon(x.kind)
     if(x.clash)add(icon,'span','','clash19').innerHTML=FieldArt19.icon('clash')
     add(icon,'small',x.label)
     flank('D')
   }
   if(v.reports.length)add(root,'div',report(v.reports.at(-1)),'night')
   const out=add(root,'output','选旗后派遣。命令在推进时执行，晚间自动收队。')
   for(const u of v.units){
    const sec=add(root,'section'),fs=v.flags.filter(f=>f.unit===u.id),sel=new Set()
    const ship=s.logistics19?.list.filter(c=>c.target===u.id&&c.status!=='done')||[]
    add(sec,'strong',u.leader+'  /  '+u.men+'人　粮 '+Supply19.formatGrain(u.food,u.men)+'　'+(u.manual?'亲领':'委任')+'　')
    function order(op,extra={}){
     const r=Bridge19.order(s,{actor:id,place:b.place,unit:u.id,ids:op==='auto'?[]:[...sel],op,...extra})
     save();if(r.ok)draw();root.querySelector('output').textContent=r.ok?'已受令，待推进。':r.reason
    }
    if(!Bridge19.canLead(s,id,s.armies.find(a=>a.id===u.id)))continue
    btn(sec,u.manual?'委任部曲':'收回委任',()=>order('auto',{manual:!u.manual}))
    btn(sec,'部曲退兵',()=>{
     if(!confirm('整支部曲退出战场，向后方撤退？'))return
     Bridge19.withdraw(s,b,u.id)
     save();draw()
    })
    function transport(men,meals){
      const r=Logistics19.dispatch(s,{org:me.org,from:s.orgs.find(o=>o.id===me.org).at,to:b.place,target:u.id,men,meals})
      if(r.ok){save();draw()}else out.textContent=r.reason
    }
    btn(sec,'运一日粮',()=>transport(0,u.men*2))
    btn(sec,'增援百人 · 携三日粮',()=>transport(100,600))
    for(const c of ship)add(sec,'small','　'+c.id+' 在途 · '+name(c.at))
    const grid=add(sec,'div'),bar=add(sec,'div'),actions=[]
    function refresh(){
     for(const n of grid.children)n.classList.toggle('selected',sel.has(n.dataset.flag))
     const picked=fs.filter(f=>sel.has(f.id))
     for(const [n,check] of actions)n.disabled=!u.manual||!picked.length||!picked.every(check)
    }
    for(const f of fs){
     const broken=f.brokenUntil>b.tick
     const n=btn(grid,'',()=>{if(sel.has(f.id))sel.delete(f.id);else sel.add(f.id);refresh()})
     n.className='flag';n.dataset.flag=f.id;n.disabled=!u.manual||!f.men
     n.innerHTML=flagArtSvg(f,side,broken)
     add(n,'span',f.id.split('#').pop()+' · '+f.men+'人\n'+(broken?'破损'+(f.brokenUntil-b.tick)+'段':tasks[f.task]||'待命')+'\n'+['俯倒','斜立','正立'][f.morale]+' '+f.ration+'餐')
    }
    const ready=f=>!f.task&&f.men&&f.morale&&!(f.brokenUntil>b.tick)&&!(f.cooldownUntil>b.tick)
    if(u.manual){
     btn(bar,'选空闲',()=>{sel.clear();fs.filter(ready).forEach(f=>sel.add(f.id));refresh()})
     btn(bar,'清选',()=>{sel.clear();refresh()})
     for(const [task,title] of Object.entries(tasks)){
       const targets=task==='support'?sites.filter(x=>x.clash):['escort','intercept'].includes(task)?sites.filter(x=>x.kind==='village'):[{id:b.place}]
       if(!targets.length){
         const n=btn(bar,title,()=>{});n.disabled=true;n.title=task==='support'?'尚无交战确报':'尚未发现村庄'
       }
       for(const x of targets)actions.push([btn(bar,title+(x.label?' · '+x.label:''),()=>order('assign',{task,target:x.id})),f=>ready(f)&&b.tick%4!==3])
     }
     actions.push([btn(bar,'撤回',()=>order('recall')),f=>!!f.task])
     for(let ration=0;ration<=2;ration++)actions.push([btn(bar,['停粮','一餐','两餐'][ration],()=>order('ration',{ration})),f=>!f.task])
     refresh()
    }
    const queue=(b.pending19||[]).filter(q=>q.cmd?.unit===u.id).map(({cmd:c})=>(tasks[c.task]||({auto:c.manual?'收回委任':'委任',recall:'撤回',ration:'配粮'+c.ration+'餐'})[c.op])+' '+c.ids.join(' '))
    if(queue.length)add(sec,'small','待执行　'+queue.join(' / '))
   }
   add(root,'pre',v.log.slice(-36).reverse().map(e=>e.text).join('\n'))
  }
 }
 return {update,flagArtSvg}
})()
