// 屏幕只组织现有操作，不读世界隐情
globalThis.setupScreen15=(()=>{
 const $=id=>document.getElementById(id)
 function node(tag,id,parent){const e=document.createElement(tag);e.id=id;parent.append(e);return e}
 const body=document.body
 const crest=node('div','crest',body),tools=node('div','tools',body),turn=node('div','turn',body)
 const dock=node('nav','dock',body),box=node('aside','drawer',body)
 box.hidden=true
 const bar=node('div','drawerbar',box);bar.className='bar'
 const title=node('h2','paneltitle',bar),close=node('button','dismiss',bar)
 close.textContent='收起'
 const menus=new Map()
 function open(key){
  const active=menus.get(key)
  if(!active)return
  box.hidden=false;box.scrollTop=0;title.textContent=key
  for(const panel of menus.values()){panel.el.hidden=panel!==active;panel.b.classList.toggle('on',panel===active)}
 }
 function hide(){box.hidden=true;for(const {b} of menus.values())b.classList.remove('on')}
 function tab(text,els,root=dock){
  const b=node('button','menu'+menus.size,root),el=node('section','tab'+menus.size,box)
  b.textContent=text;el.append(...els);menus.set(text,{el,b})
  b.onclick=()=>!box.hidden&&title.textContent===text?hide():open(text)
 }
 close.onclick=hide
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))hide()})
 const seal=node('i','seal',crest);seal.textContent='山'
 node('strong','lordname',crest);node('small','origin',crest);crest.append($('clock'))
 const days=[...document.querySelectorAll('[data-days]')]
 const part=node('button','part17',turn);part.textContent='下一时段';turn.append(days[0],days[1],$('stop'));days[1].textContent='等至有事'
 tools.append($('castOpen'));$('castOpen').textContent='换人'
 body.append($('atlas'),$('reply'))
 const custom=days[2].parentElement
 custom.className='row';custom.prepend(days[2])
 tab('文书',[node('div','mail18',body)],node('div','ghost18',body))
 tab('家中',[node('div','staff',body)])
 tab('评定',[node('div','meeting',body)])
 tab('书信',[node('div','post17',body)])
 tab('议事',[$('desk')])
 tab('身边',[$('area'),$('actions')])
 tab('军政',[$('house')])
 tab('见闻',[$('filter'),$('stories')])
 tab('等候',[custom])
 const help=node('details','help',body)
 help.innerHTML='<summary>试演说明与临时数据</summary><p>鼠标拖动地图，滚轮缩放，按 0 复位。点城旗或菱形据点直接议事。家中查看名册与粮账。议事可委任、直接交办或立下意向。过日后查看回音。军情页可直接传令。旗纹和地点为示意，密集地带拉开间距。换人不会推进时间。</p><p>地形加工自日本国土地理院标高数据。地区位置、旧闻、兵粮、木料、壮劳力与攻城损耗为试设。行军与生产采用粗略结算。开发检查含全局信息。</p>'
 tab('档案',[node('div','review18',body),$('saved'),document.createElement('hr'),$('save'),$('restore'),$('reset'),help,$('inspect')],tools)
 const note=node('span','note15',body);note.textContent='地形 · 日本国土地理院標高タイル加工　等高距 100 m'
 for(const e of document.querySelectorAll('body>header,body>.hero,body>.paper,body>main,body>footer,body>#realm'))e.hidden=true
 function update(name,where,job){$('lordname').textContent=name;$('origin').textContent=where+' · '+job;$('seal').textContent=name[0]}
 return {update,open,hide}
})
