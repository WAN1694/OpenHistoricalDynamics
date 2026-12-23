// 1560 试验。城、石高、人口、领主沿用商人档。道路按商人档地形推算。
// 通道归属、敌对关系、驻军抽样与库存为试设，未导入后续各年份战局。
;(function(){
 const key=n=>'p'+n
 const house={1:'浅井',2:'朝仓',3:'足利',10:'一色',12:'今川',19:'织田',25:'斋藤',38:'筒井',41:'畠山',43:'波多野',45:'本愿寺',49:'三好',55:'六角'}
 const seats=[80,105,111,113,77,84,94,97,59,102,106,109,112]
 const labels={77:'冈崎',80:'清洲',81:'鸣海',84:'稻叶山',85:'墨俣',86:'大垣',105:'二条',113:'石山'}
 const regions={18:'越前',24:'三河',25:'尾张',26:'美浓'}
 function create(){
   const s={day:0,places:[],orgs:[],people:[],armies:[],homes:[],events:[],orders:[],roads:[],militaryUsed:0}
   const nodes=new Map()
   function insert(n){nodes.set(n.id,n);s.places.push(n)}
   function connect(a,b,days=1,capacity=0){
     const A=nodes.get(a),B=nodes.get(b)
     if(!A||!B)throw Error('未接入的地名 '+a+' '+b)
     if(a===b||A.links.includes(b))return
     A.links.push(b); B.links.push(a)
     s.roads.push({a,b,days,capacity:capacity*100})
   }
   function person(id,name,at,job,org='',home='h_'+id,head=true){
     s.people.push({id,name,at,job,org,home,head})
   }
   s.commonHomes=[{id:'h_well',at:'p80',count:2}]
   const cities=WORLD.cities
   const selected=[80,81,82,83,77,84,85,86,59,61,...Array.from({length:24},(_,i)=>94+i)]
   for(const id of selected){
     const c=cities[id], lord=WORLD.people[c.lord]
     // 墨俣无署名城主，试置美浓方，沿用当地人口与石高，不预设筑城成功。
     insert({id:key(id),name:labels[id]||c.name.replace(/城$/,''),city:c.name,region:regions[c.province]||WORLD.regions[c.province-29],
       x:c.x,y:c.y,terrain:c.terrain,owner:'o'+(lord?.house??25),links:[],pop:c.population,koku:c.k*1000,lord:lord?.name||''})
   }
   for(const site of WORLD.sites.filter(n=>n.id<246&&Roads16.some(r=>[r.a,r.b].includes(key(n.id))))){
     insert({id:key(site.id),name:(site.id===215?'堺':site.name)+'町',town:true,region:regions[site.province]||WORLD.regions[site.province-29],x:site.x,y:site.y,links:[],owner:'',pop:0,koku:0})
   }
   for(const r of Roads16){
     connect(r.a,r.b,r.days)
     Object.assign(s.roads.at(-1),r)
   }
   const fronts=[[19,12],[19,25],[49,55]]
   for(const n of seats){
     const city=cities[n],at=key(n),h=nodes.get(at).owner.slice(1),id='o'+h
     const name=house[h]+(h==45?'':'家')
     const men=n===80?2100:n===77?3600:Math.max(300,Math.min(1800,Math.floor(city.soldiers/300)*100))
     const foes=fronts.filter(pair=>pair.includes(+h)).map(pair=>'o'+pair.find(v=>v!=h))
     s.orgs.push({id,name,kind:h==45?'寺院':'武家',at,grain:men*30,foes})
     const general=n===77?'今川义元':n===80?'织田信长':nodes.get(at).lord
     person(n===80?'nobu':'leader'+h,general,at,h==45?'门主':'当主',id)
     s.armies.push({id:'a'+h,name:name+'本阵',org:id,at,base:at,men,grain:men*7,rest:0,hunger:0,task:'整备',history:[]})
   }
   for(const [n,kind,name,rep,job] of [[80,'商家','清洲米铺','宗八','米商'],[80,'寺院','清洲寺众','道圆','僧人'],
     [105,'商家','组屋','京店掌柜','商人'],[105,'寺院','东寺','东寺知事','僧人'],[103,'忍里','伊贺众','伊贺头人','忍者'],
     [97,'忍里','甲贺众','甲贺头人','忍者'],[110,'商家','堺商众','堺商人','商人'],[111,'寺院','河内寺众','河内寺僧','僧人']]){
     const id='g'+s.orgs.length
     s.orgs.push({id,kind,name,at:key(n),grain:Math.floor(nodes.get(key(n)).pop/10)})
     person('rep'+id,rep,key(n),job,id)
   }
   for(const n of [105,104,111,113,86,94,97,103,61,77,116,109,106,112,102]){
     s.commonHomes.push({id:'h_local'+n,at:key(n),count:1})
   }
   return s
 }
 function tick(s){
   const map=new Map(s.places.map(n=>[n.id,n]))
   const spent=new Map()
   const orgs=new Map(s.orgs.map(o=>[o.id,o]))
   const emit=(a,text,why)=>s.events.push({day:s.day,at:a.at,org:a.org,text,why,topic:'军情',actors:s.people.filter(p=>p.org===a.org&&p.at===a.at).map(p=>p.id)})
   // 折返只沿本队走过的路。军队缺粮不能直接访问村粮、远端仓库或敌方情报。
   for(const a of s.armies){
     if(Bridge19.controlsArmy(s,a)||a.dispersed19||a.men<=0||a.fought19===Math.floor((s.time17-1)/4))continue
     const o=orgs.get(a.org),n=map.get(a.at),home=a.at===(a.base||o.at)
     const leaving=a.command?.cmd==='march'&&!a.rest&&!a.retreat
     if(n.owner===a.org&&a.at===o.at&&a.grain<(leaving?8:4)*a.men&&o.grain>0){
       const qty=Math.min(o.grain,8*a.men-a.grain)
       o.grain-=qty;a.grain+=qty;J18.log(s,a,'补给','本部仓支出 '+qty+' 份，余 '+o.grain)
       emit(a,a.name+'从'+n.name+'仓领取 '+qty+' 份口粮',leaving?'出发前从本部仓补充随粮。':'本队随粮不足四日，实际从本方现存仓粮支出。')
     }
     const ration=Math.min(a.men,a.grain)
     a.ration18=ration;a.grain-=ration;s.militaryUsed+=ration
     if(ration<a.men){
       if(!a.hunger)emit(a,a.name+'缺粮','当日短 '+(a.men-ration)+' 份，外队折返，驻军停行。')
       a.hunger++
     }else a.hunger=0
     if(globalThis.Command14?.control(s,a,spent))continue
     if(a.rest>0){a.rest--;continue}
     if(home){a.history=[];if(a.retreat){a.retreat=false;a.command={cmd:'hold'};a.task='回营整备';continue}}
     if(home&&a.grain<3*a.men){a.task='待粮';continue}
     if(!home&&(a.grain<=a.men*(a.history.length+1)||a.history.length>=3))a.retreat=true
     const around=n.links.filter(id=>!a.history.includes(id))
     const paths=around.filter(id=>!map.get(id).owner||[a.org,...o.foes].includes(map.get(id).owner))
     if(!paths.length&&!home)a.retreat=true
     if(!a.retreat&&!paths.length){a.task='驻守';continue}
     const hostile=paths.filter(id=>o.foes.includes(map.get(id).owner))
     const options=hostile.length?hostile:paths
     const dest=a.retreat?a.history.at(-1):options[(a.patrol||0)%options.length]
     const road=s.roads.find(r=>(r.a===a.at&&r.b===dest)||(r.b===a.at&&r.a===dest))
     if(!road){a.task='无路可走';continue}
     if(road.capacity&&spent.has(road)){a.task='候渡';continue}
     spent.set(road,true)
     if(a.retreat)a.history.pop()
     else {a.history.push(a.at);a.patrol=(a.patrol||0)+1}
     a.task=a.retreat?'回营':hostile.length?'逼近':'巡行'
     a.at=dest
     a.rest=road.days-1+(road.capacity?Math.ceil(a.men/road.capacity)-1:0)
     if(a.task==='逼近'||dest===a.base)emit(a,a.name+'抵达'+map.get(dest).name,a.task==='逼近'?'邻路通往敌方控制点，随粮允许前进。':'沿已知路径回营补给。')
   }
 }
 globalThis.World14={create,tick}
})()
