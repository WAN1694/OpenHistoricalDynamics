from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as w:
 b=w.chromium.launch(channel='msedge',headless=True)
 p=b.new_page(viewport={'width':1536,'height':900})
 p.set_default_timeout(2700)
 p.on('pageerror',lambda e:print('ERROR',e))
 p.goto(Path('index.html').resolve().as_uri())
 print(p.evaluate("""()=>{let s=V15.start(17);Bridge19.bindPlayer(s,'nobu');let m=Command14.act(s,'nobu','march|a19|p77');for(let j=0;j<60&&!s.battles19?.p77;j++)Turn17.step(s,'nobu',true);return [m,s.time17,Run14.save(s,'nobu','auto')]}"""))
 p.reload()
 click=p.click
 click('#open19')
 box=p.locator('#front19')
 hit=lambda t:box.get_by_text(t,exact=True).first.click()
 nxt=lambda:click('.desk20-next')
 hit('本阵选点')
 click('#front19 [data-seg="5"]')
 hit('确认移至第5段')
 nxt()
 nxt()
 def check(t):
  assert t in box.inner_text(),(t,box.inner_text()[:375])
 check('本阵 · 第2段')
 hit('目标 第12段')
 click('#front19 [data-seg="12"]')
 hit('选空闲')
 hit('主攻')
 for j in range(2,13):
  check('第'+str(j)+'/12小时')
  nxt()
  if j==4:
   check('本阵 · 第5段')
   p.reload()
   click('#open19')
   check('本阵 · 第5段')
  if j==6:p.screenshot(path='noon22.png')
 check('夜间 · 待回军')
 def status():
  return p.evaluate("""()=>{let s=Run14.load('auto').s,b=s.battles19.p77;return [s.time17,b.d20.hour,b.d20.camp.A,b.flags.filter(f=>f.unit==='a19'&&f.task).length,b.flags.filter(f=>f.unit==='a19'&&f.seg===b.d20.camp.A).length,b.units[0].food]}""")
 print(status())
 assert status()[3]>0
 nxt()
 check('清晨 · 开令')
 print(status())
 assert status()==[16,12,5,0,21,84000]
 p.screenshot(path='dawn22.png')
 b.close()
