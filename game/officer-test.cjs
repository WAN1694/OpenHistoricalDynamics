require('./load19')
for(const n of ['intel20','brain20','adapter20','govern21','logistics21','cadre21','drill21','front21'])require('./'+n)

const assert=require('node:assert/strict')
const s=V15.start(17),d=s.people.find(p=>p.id==='nobu')
const men=()=>s.armies.reduce((v,a)=>v+a.men,0)
const workers=()=>s.homes.filter(h=>h.group).reduce((v,h)=>v+h.workers,0)
const grain=()=>[...s.armies,...s.homes].reduce((v,a)=>v+a.grain,0)
Govern21.tick(s)
const orig=men()
Cadre21.tick(s);assert.equal(men(),orig)
const a=s.armies.find(a=>a.org===d.org&&a.at==='p82')
const off=s.people.find(p=>p.army===a.id)
const before=Circles14.knows(s,d.id,off.id)
assert.equal(before,false);console.log('初授',a.at,a.id,off.id,before)
const fg=grain(),tot=men()+workers()
Drill21.tick(s)
assert.equal(men()+workers(),tot)
assert.equal(fg-grain(),s.audit21.filter(x=>x.kind==='训练').reduce((v,e)=>v+e.cost,0))
const n=s.audit21.length
Drill21.tick(s);Cadre21.tick(s);assert.equal(s.audit21.length,n)
let reported=false
for(let j=0;j<14;j++){
 Turn17.day(s,'nobu')
 if(!reported&&d.lastOfficer?.[off.id]?.army21===a.id){console.log('任官回报',s.day,off.id);reported=true}
 if(!before&&!reported)assert.equal(a.men,0)
 if(reported&&a.men>0&&a.drill21>0)break
}
console.log('收到后',a.men,a.drill21,reported)
assert.ok(reported&&a.men>0&&a.drill21>0)



// 模拟本阵军官阵亡的存档状态，验证补任沿用原部曲和兵粮。
const saved=V15.start(17)
const army=saved.armies.find(a=>a.id==='a19')
const fallen=saved.people.find(p=>p.army===army.id)
fallen.dead19={tick:saved.time17,place:army.at}
fallen.army=null
const menBefore=army.men, grainBefore=army.grain
Govern21.tick(saved)
Cadre21.tick(saved)
const replacement=saved.people.find(p=>p.army===army.id&&!p.dead19)
assert.ok(replacement&&replacement.id!==fallen.id)
assert.equal(army.men,menBefore)
assert.equal(army.grain,grainBefore)
assert.ok(saved.audit21.some(x=>x.mode==='补任'&&x.id===replacement.id&&x.army===army.id))
console.log('补任军官',replacement.id,'原部曲',army.id,'兵粮守恒')

// 终止编制沿用历史军报，但每天不再重复添加驻留。
army.dispersed19=true
army.retreat=true
army.task='断粮溃散'
const last=(saved.log18||[]).filter(r=>r[1]===army.id).length
J18.after(saved,J18.before(saved).filter(([unit])=>unit===army))
assert.equal((saved.log18||[]).filter(r=>r[1]===army.id).length,last)
console.log('终止编制驻留记录',last)
