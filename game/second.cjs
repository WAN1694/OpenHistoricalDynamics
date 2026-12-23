require('./load19')
for(const n of ['intel20','brain20','adapter20'])require('./'+n)
for(const n of ['govern','logistics','cadre','drill','strategy'])require('./'+n+'21')
const s=V15.start(+process.argv[2]),cities=s.places.filter(x=>x.city),owners=cities.map(p=>p.owner),orgs=s.orgs.filter(x=>x.foes)
let flips=0,battles=new Set(),errors=new Set()
for(let i=0;i<+process.argv[3];i++){
 Govern21.tick(s);Logistics21.tick(s);Cadre21.tick(s);Drill21.tick(s);Strategy21.tick(s,'')
 for(let j=0;j<4;j++){
 Turn17.step(s,'')
 for(const b of Object.values(s.battles19||{})){battles.add(b);for(const l of b.log.slice(-60))if(/异常/.test(l.kind))errors.add(l.text)}
 }
 cities.forEach((p,i)=>{if(owners[i]!==p.owner){flips++;owners[i]=p.owner}})
 if(i===0||s.day%30===0)console.log(s.day,flips,battles.size,orgs.map(o=>owners.filter(x=>x===o.id).length).join(','),s.armies.length,s.armies.find(a=>a.id==='a19').men,errors.size,[...errors][0]||'')
}

console.log(Object.entries((s.audit21||[]).reduce((a,e)=>(a[e.kind]=(a[e.kind]||0)+1,a),{})),s.armies.filter(a=>a.men>0).length)
console.log(s.armies.filter(a=>a.org==='o19').map(a=>[a.id,a.at,a.task,a.men,a.grain,a.drill21]))
console.log([...battles].slice(-6).map(b=>[b.place,b.result?.reason,b.tick,b.walls.map(w=>w.hp)]))
