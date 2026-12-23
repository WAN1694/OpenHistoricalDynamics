require('./load19')
for(const n of ['intel20','brain20','adapter20','govern21','logistics21','cadre21','drill21','front21'])require('./'+n)

const s=V15.start(17), id='nobu'
Bridge19.bindPlayer(s,id)
console.log(Command14.act(s,id,'march|a19|p77'))

const assert=require('node:assert/strict')
while(!s.battles19?.p77 && s.time17<50)Turn17.step(s,id)
const B=()=>s.battles19.p77
const order=(k,op,to,task)=>Bridge20.order(s,{actor:id,place:'p77',unit:'a19',ids:['a19#'+k],op,to,task})
console.log(order(1,'search',4),order(2,'assign',4,'attack'))
for(let i=3;i<=21;i++)assert.ok(order(i,'assign',11,'raid').ok)

const clone=structuredClone(s)
for(let j=0;j<4;j++)Turn17.step(clone,id)
for(let j=0;j<14;j++)Turn17.step(s,id,true)
const summary=x=>Object.values(x.battles19).map(b=>[b.place,b.tick,b.d20.hour,b.units.map(u=>[u.food,u.men]),b.walls.map(w=>w.hp),b.flags.filter(f=>!f.lost&&f.seg!==b.d20.camp[b.units.find(u=>u.id===f.unit).side]).length])
console.log(JSON.stringify(summary(s)),JSON.stringify(summary(clone)))
assert.deepEqual(summary(s),summary(clone))
assert.equal(s.time17,clone.time17)
assert.ok(B().log.some(e=>e.kind==='劫掠'))
assert.ok(!Object.values(s.battles19).some(b=>b.log.some(e=>/异常/.test(e.kind))))
