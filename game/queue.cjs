const fs=require('fs'),{spawnSync}=require('child_process')
const [label,limit,...seeds]=process.argv.slice(2)
if(!/^[a-z0-9]+$/i.test(label))throw Error('label')
const deadline=Date.parse('2026-12-22T07:20:00+08:00')
for(const token of seeds){
 if(Date.now()>deadline-60000)break
 const mode=token.startsWith('p')?'nobu':'bot',seed=Number(token.replace(/^p/,'')),name=label+token
 if(!Number.isSafeInteger(seed))throw Error('seed')
 if(fs.existsSync(name+'.log'))continue
 const fd=fs.openSync(name+'.log','wx'),err=fs.openSync(name+'.err','wx')
 const child=spawnSync(process.execPath,['--max-old-space-size=1450','audit.cjs',seed,limit,mode],{stdio:['ignore',fd,err],windowsHide:true,env:{...process.env,LABEL21:label,END21:String(deadline)}})
 fs.closeSync(fd);fs.closeSync(err)
 if(child.status!==0){console.log(name,'failed',child.status);break}
 const r=JSON.parse(fs.readFileSync(name+'.log','utf8').trim().split('\n').pop())
 console.log(name,r.day,r.stable,r.trace.max,r.trace.winner,r.stats.o19.best,r.errors.length)
 if(r.errors.length)break
}