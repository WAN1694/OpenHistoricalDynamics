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
for(let j=0;j<14;j++){
 if(j===5){console.log(B().flags.slice(0,4).map(f=>[f.seg,f.task,f.search20?.phase]),order(2,'recall'))}
 if(j===13)console.log(B().sites19,B().flags[1].seg,JSON.stringify(B().raid20)?.slice(0,250))
 Turn17.step(s,id,true)
}
console.log(Object.keys(B()),JSON.stringify(B().log?.filter(e=>/异常|劫掠/.test(e.kind)).slice(-2))?.slice(0,400))
assert.equal(B().flags.filter(f=>f.unit==='a19'&&f.seg!==1&&!f.lost).length,0)
