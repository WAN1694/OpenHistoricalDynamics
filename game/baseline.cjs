require('./load19')
for(const n of ['intel20','brain20','adapter20'])require('./'+n)
const s=V15.start(+process.argv[2]),cities=s.places.filter(x=>x.city),owners=cities.map(p=>p.owner),orgs=s.orgs.filter(x=>x.foes)
let flips=0,battles=new Set(),errors=new Set()
for(let i=0;i<+process.argv[3];i++){
 for(let j=0;j<4;j++){
 Turn17.step(s,'')
 for(const b of Object.values(s.battles19||{})){battles.add(b);for(const l of b.log.slice(-60))if(/异常/.test(l.kind))errors.add(l.text)}
 }
 cities.forEach((p,i)=>{if(owners[i]!==p.owner){flips++;owners[i]=p.owner}})
 if(i===0||s.day%30===0)console.log(s.day,flips,battles.size,orgs.map(o=>owners.filter(x=>x===o.id).length).join(','),s.armies.length,s.armies.find(a=>a.id==='a19').men,errors.size,[...errors][0]||'')
}
for(const b of battles)console.log(b.place,b.result,b.tick,b.d20.camp,b.walls.map(w=>w.hp),Object.fromEntries([...new Set(b.log.map(l=>l.kind))].map(k=>[k,b.log.filter(l=>l.kind===k).length])))
for(const b of battles){console.log(b.units.map(u=>[u.id,u.present,u.food,u.men]),b.flags.filter(f=>b.units.find(u=>u.id===f.unit).present).slice(0,2));console.log(b.log.slice(-7).map(l=>l.text))}
