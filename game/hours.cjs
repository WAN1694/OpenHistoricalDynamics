require('./load19')
for(const n of ['intel20','brain20','adapter20','govern21','logistics21','cadre21','drill21','front21'])require('./'+n)

const s=V15.start(17), id='nobu'
Bridge19.bindPlayer(s,id)
console.log(Command14.act(s,id,'march|a19|p77'))
for(let j=0;j<60;j++){
 const b=s.battles19?.p77
 if(b){
 const v=Bridge20.campList(s,id)[0]?.view
 if(!j||!globalThis.once){globalThis.once=1;console.log(Bridge20.campMove(s,{actor:id,place:'p77',dir:'advance',steps:4}))}
 console.log(j,s.time17,s.hour22,b.tick,b.d20.hour,v?.camp?.segment,b.flags[0].seg,b.flags[0].task,b.units[0].food)
 if(b.d20.hour>=12 && s.time17%4===0)break
 }
 Turn17.step(s,id,true)
}
