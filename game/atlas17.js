globalThis.Atlas15=(function(){
'use strict';
var NS='http://www.w3.org/2000/svg',XL='http://www.w3.org/1999/xlink',W=1000,H=550,MIN=.7,MAX=10,uid=0;
var CSS=`.atlas15,.atlas15 *{box-sizing:border-box}.atlas15{position:relative;width:100%;height:100%;aspect-ratio:1000/550;min-height:300px;overflow:hidden;border-radius:10px;background:#e8d9b8;box-shadow:inset 0 0 0 1px #a88a5c,0 12px 30px rgba(58,43,24,.18);font-family:"Noto Serif SC","Songti SC","STSong","SimSun",serif;color:#3b2b1d;touch-action:none;user-select:none;-webkit-user-select:none;outline:none}.atlas15 svg.atlas15-svg{display:block;width:100%;height:100%;cursor:grab;touch-action:none;outline:none}.atlas15 svg.atlas15-svg:focus-visible{box-shadow:inset 0 0 0 2px #b33a2b}.atlas15.dragging svg.atlas15-svg{cursor:grabbing}.atlas15 .atlas-view{will-change:transform}.atlas15 .road{fill:none;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke;pointer-events:none}.atlas15 .road.major{stroke:#5d4128;stroke-width:2.4;opacity:.84}.atlas15 .road.minor{stroke:#7b6a4d;stroke-width:1.5;stroke-dasharray:6 6;opacity:.78}.atlas15 .atlas-area{cursor:pointer;outline:none}.atlas15 .atlas-area .block{fill:#f3e7c9;stroke:#4c3a26;stroke-width:1.6}.atlas15 .atlas-area .inlay{fill:none;stroke:#9b7f56;stroke-width:1;opacity:.7}.atlas15 .atlas-area .seal{fill:#b33a2b;stroke:#7a1c14;stroke-width:1.4}.atlas15 .atlas-area .seal-in{fill:none;stroke:#f4e7cc;stroke-width:1;opacity:.85}.atlas15 .atlas-area .name{font-size:15px;font-weight:600;letter-spacing:.05em;fill:#35281b;paint-order:stroke;stroke:#f0e3c2;stroke-width:4px;stroke-linejoin:round;pointer-events:none}.atlas15 .atlas-area.here .name{fill:#8f1f17;font-weight:700}.atlas15 .atlas-area:focus-visible .block,.atlas15 .atlas-area:focus-visible .seal{stroke:#b33a2b;stroke-width:2.6}.atlas15 .atlas-area:focus-visible .name{fill:#8f1f17}.atlas15-ctl{position:absolute;right:12px;top:12px;display:flex;align-items:center;gap:6px;padding:5px 6px;background:linear-gradient(180deg,rgba(249,240,217,.95),rgba(232,216,182,.95));border:1px solid #9a7b4f;border-radius:9px;box-shadow:0 3px 10px rgba(55,38,18,.18),inset 0 1px 0 rgba(255,255,255,.65)}.atlas15-ctl button{appearance:none;border:1px solid #a4885e;background:linear-gradient(180deg,#fbf3df,#ead9b6);color:#4a3420;font:600 13px/1 "Noto Serif SC","Songti SC","SimSun",serif;min-width:30px;height:28px;padding:0 8px;border-radius:6px;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.8),0 1px 2px rgba(60,40,20,.12)}.atlas15-ctl button:hover{background:linear-gradient(180deg,#fff8e7,#f0dfbd)}.atlas15-ctl button:active{transform:translateY(1px);background:#e2cda4}.atlas15-ctl button:focus-visible{outline:2px solid #b33a2b;outline-offset:1px}.atlas15-ctl button:disabled{opacity:.42;cursor:default;transform:none}.atlas15-zoom{font-size:12px;color:#5b452f;min-width:38px;text-align:right;font-variant-numeric:tabular-nums;padding-right:2px}.atlas15-legend{position:absolute;left:12px;bottom:12px;padding:7px 10px 8px;background:linear-gradient(180deg,rgba(249,240,217,.94),rgba(233,218,185,.94));border:1px solid #9a7b4f;border-radius:9px;box-shadow:0 3px 10px rgba(55,38,18,.15);font-size:12px;line-height:1.45;color:#4a3826;pointer-events:none;max-width:56%}.atlas15-legend .lg-title{font-weight:700;letter-spacing:.18em;color:#6b4c2b;margin-bottom:4px;font-size:11px}.atlas15-legend .lg-row{display:flex;align-items:center;gap:7px;white-space:nowrap}.atlas15-legend svg{display:block;overflow:visible;flex:0 0 auto}.atlas15-legend .lg-line{stroke:#5d4128;stroke-width:2.2;fill:none;stroke-linecap:round}.atlas15-legend .lg-dash{stroke:#7b6a4d;stroke-width:1.5;stroke-dasharray:4 4;fill:none;stroke-linecap:round}.atlas15-legend .lg-seal{fill:#b33a2b;stroke:#7a1c14;stroke-width:1}.atlas15-legend .lg-block{fill:#f3e7c9;stroke:#4c3a26;stroke-width:1.2}.atlas15-legend .lg-note{margin-top:4px;font-size:10px;color:#7a654a;letter-spacing:.04em;white-space:nowrap}`;
function inject(doc){if(doc.getElementById('atlas15-style'))return;var st=doc.createElement('style');st.id='atlas15-style';st.textContent=CSS;(doc.head||doc.documentElement).appendChild(st)}
function E(doc,tag,attrs,text){var e=doc.createElementNS(NS,tag);if(attrs)for(var k in attrs){if(attrs[k]!=null)e.setAttribute(k,attrs[k])}if(text!=null)e.textContent=text;return e}
function num(v){return Math.round(v*10)/10}
function sc(v){return Math.round(v*1000)/1000}
function hash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function mount(el,data,select){
 if(!el||!data)return null;
 var doc=el.ownerDocument||document,win=doc.defaultView||globalThis;
 inject(doc);
 if(typeof el.__atlas15Cleanup==='function'){try{el.__atlas15Cleanup()}catch(e){}}
 el.innerHTML='';
 const here=data.areas.find(a=>a.here)||{x:500,y:275}
 const base={k:3,x:W*.5-3*here.x+Math.max(-90,Math.min(90,(here.x-440)*1.35)),y:H*.43-3*here.y}
 var prev=el.__atlas15View,view={...base};
 if(prev){if(isFinite(prev.k))view.k=Math.max(MIN,Math.min(MAX,Number(prev.k)));if(isFinite(prev.x))view.x=Number(prev.x);if(isFinite(prev.y))view.y=Number(prev.y)}
 el.__atlas15View=view;
 var wrap=doc.createElement('div');wrap.className='atlas15';
 var svg=E(doc,'svg',{class:'atlas15-svg',viewBox:'0 0 '+W+' '+H,preserveAspectRatio:'xMidYMid slice',tabindex:'0',role:'application','aria-label':'古地图：滚轮或双指缩放，拖动平移，方向键移动，加减号缩放，0 复位'});
 var defs=E(doc,'defs'),gid='atlas15-vig-'+(++uid),rg=E(doc,'radialGradient',{id:gid,cx:'50%',cy:'48%',r:'72%'});
 rg.appendChild(E(doc,'stop',{offset:'58%','stop-color':'#fff','stop-opacity':'0'}));
 rg.appendChild(E(doc,'stop',{offset:'100%','stop-color':'#7a5a32','stop-opacity':'.2'}));
 defs.appendChild(rg);svg.appendChild(defs);
 var viewG=E(doc,'g',{class:'atlas-view'});
 var img=E(doc,'image',{href:'relief15.svg',x:'0',y:'0',width:W,height:H,preserveAspectRatio:'none'});
 img.setAttributeNS(XL,'xlink:href','relief15.svg');viewG.appendChild(img);
 const flat=E(doc,'image',{href:'relief17.png',x:0,y:0,width:W,height:H,preserveAspectRatio:'none'})
 flat.style.opacity='0';viewG.insertBefore(flat,img)
 function cache(on){img.style.display=on?'none':'';flat.style.opacity=on?'1':'0'}
 viewG.appendChild(E(doc,'rect',{x:0,y:0,width:W,height:H,fill:'url(#'+gid+')','pointer-events':'none'}));
 var areas=[],amap=new Map();
 (Array.isArray(data.areas)?data.areas:[]).forEach(function(a){
  if(a&&a.id!=null&&isFinite(a.x)&&isFinite(a.y)&&!amap.has(a.id)){
   var o={...a,id:a.id,name:a.name!=null?String(a.name):String(a.id),x:Number(a.x),y:Number(a.y),here:!!a.here};areas.push(o);amap.set(o.id,o);
  }
 });
 var edges=new Map(),order=[];
 (Array.isArray(data.roads)?data.roads:[]).forEach(function(r){
  if(!r)return;var A=amap.get(r.a),B=amap.get(r.b);if(!A||!B||r.a===r.b)return;
  if(Math.hypot(A.x-B.x,A.y-B.y)<1)return;
  var key=String(r.a)<String(r.b)?String(r.a)+'|'+String(r.b):String(r.b)+'|'+String(r.a)+(r.minor?'m':'M'),e=edges.get(key);
  if(!e){e={A:A,B:B,minor:!!r.minor,key:key,curve:r.curve};edges.set(key,e);order.push(e)}else if(e.minor&&!r.minor)e.minor=false;
 });
 order.sort(function(a,b){return (a.minor?0:1)-(b.minor?0:1)});
 var roadG=E(doc,'g',{class:'roads'});
 order.forEach(function(e){
  var A=e.A,B=e.B,path;
  const dx=B.x-A.x,dy=B.y-A.y,len=Math.hypot(dx,dy)||1
  const pts=(e.curve?.length?e.curve:[[.5,0,0]]).map(([t,x,y])=>{
    const bend=Math.sin(Math.PI*t)*Math.min(3,len*.12)*(hash(e.key)%2?1:-1)
    return [A.x+t*dx+x-dy*bend/len,A.y+t*dy+y+dx*bend/len]
  })
  path='M'+num(A.x)+' '+num(A.y)
  for(let i=0;i<pts.length;i++){
    const [x,y]=pts[i],next=pts[i+1]
    path+=' Q'+num(x)+' '+num(y)+' '+num(next?(x+next[0])/2:B.x)+' '+num(next?(y+next[1])/2:B.y)
  }
  roadG.appendChild(E(doc,'path',{class:'road '+(e.minor?'minor':'major'),d:path,'data-a':A.id,'data-b':B.id,'vector-effect':'non-scaling-stroke'}));
 });
 viewG.appendChild(roadG);
 var ids=new Map(),areaG=E(doc,'g',{class:'areas'});
 function glyph(g,key,y,ink){
  const h=hash(key),n=3+(h%5)
  if(!key){g.append(E(doc,'text',{x:0,y:y+3,fill:ink,'text-anchor':'middle','font-size':10},'？'));return}
  const a=E(doc,'g',{transform:'translate(0 '+y+')',fill:ink})
  if(key==='39') {
   for(let i=0;i<5;i++)a.append(E(doc,'ellipse',{cx:0,cy:-3,rx:3,ry:3.5,transform:'rotate('+72*i+')'}))
   a.append(E(doc,'circle',{r:3.5,fill:ink==='#fff3c6'?'#922e1e':'#ffefc9'}))
   for(let i=0;i<5;i++)a.append(E(doc,'circle',{r:1,cx:0,cy:-1.9,transform:'rotate('+72*i+')'}))
  }else{
   for(let i=0;i<n;i++)a.append(E(doc,h%2?'circle':'rect',h%2?{r:2.1,cy:-4,transform:'rotate('+360*i/n+')'}:{x:-1.3,y:-6,width:2.6,height:4.5,transform:'rotate('+360*i/n+')'}))
   a.append(E(doc,'circle',{r:1.3}))
  }
  g.append(a)
 }
 const palette={o19:'#922e1e',o25:'#344960',o12:'#544070',o49:'#285d56',o1:'#764027',o55:'#626323',o45:'#a56428'}
 for(const a of areas.sort((a,b)=>Number(a.here)-Number(b.here))){
   const city=!!a.city, label=a.city||a.name
   const g=E(doc,'g',{class:'atlas-area'+(a.here?' here':''),'data-id':a.id,tabindex:0,role:'button','aria-label':label})
   ids.set(g,a.id)
   const ink=palette[a.owner]||'#33473b'
   g.append(E(doc,'title',{},label+(a.lord?' · '+a.lord:'')))
   const tilt=E(doc,'g',{transform:a.here?'rotate(-6)':'rotate(-2)'})
   if(a.here){
     tilt.append(E(doc,'rect',{class:'seal',x:-14,y:-14,width:28,height:28,rx:4}))
     tilt.append(E(doc,'rect',{class:'seal-in',x:-10,y:-10,width:20,height:20,rx:1}))
     tilt.append(E(doc,'rect',{x:-4,y:-4,width:8,height:8,fill:'#f6ead0'}))
   }else if(city){
     tilt.append(E(doc,'rect',{class:'block',x:-8,y:-8,width:16,height:16,rx:1.8}))
     tilt.append(E(doc,'path',{class:'inlay',d:'M-4 -4H4V4'}))
   }else tilt.append(E(doc,'rect',{x:-5,y:-5,width:10,height:10,transform:'rotate(45)',fill:'#fff1cc',stroke:ink,'stroke-width':2}))
   g.append(tilt)
   if(city&&a.owner){
     const f=E(doc,'g',{class:'flag'})
     f.append(E(doc,'path',{d:'M0 0V-53H21',stroke:'#493120','stroke-width':1.8,fill:'none'}))
     f.append(E(doc,'rect',{x:2,y:-51,width:18,height:34,rx:1,fill:ink,stroke:'#ffedbe'}))
     f.append(E(doc,'rect',{x:3,y:-34,width:16,height:16,fill:'#ffefc9'}))
     const marks=E(doc,'g',{transform:'translate(11 0)'})
     const chief=WORLD.people.find(p=>'o'+p.house===a.owner&&p.rank===8)
     const lord=WORLD.people.find(p=>p.name===a.lord)
     const top=chief?.crest!=null&&chief.crest!==255?String(chief.crest):a.owner
     glyph(marks,top,-42,'#fff3c6')
     glyph(marks,!lord?'':lord.crest===255?top:String(lord.crest),-26,ink)
     f.append(marks);g.append(f)
   }
   g.append(E(doc,'text',{class:'name',x:0,y:a.here?29:city?24:19,'text-anchor':'middle',style:'font-size:14px;fill:'+(a.own?'#82251b':'#272616')+';stroke:#fff0c8;stroke-width:4px;paint-order:stroke;font-weight:700'},label))
   areaG.append(g)
 }
 viewG.appendChild(areaG);svg.appendChild(viewG);
 var fr=E(doc,'g',{'pointer-events':'none'});
 fr.appendChild(E(doc,'rect',{x:9,y:9,width:W-18,height:H-18,rx:4,fill:'none',stroke:'#7f6643','stroke-width':1.2,opacity:.62}));
 fr.appendChild(E(doc,'rect',{x:15,y:15,width:W-30,height:H-30,rx:2,fill:'none',stroke:'#7f6643','stroke-width':.6,opacity:.4}));
 svg.appendChild(fr);wrap.appendChild(svg);
 var ctl=doc.createElement('div');ctl.className='atlas15-ctl';ctl.setAttribute('role','group');ctl.setAttribute('aria-label','地图控件');
 function mkBtn(text,title){var b=doc.createElement('button');b.type='button';b.textContent=text;b.title=title;b.setAttribute('aria-label',title);ctl.appendChild(b);return b}
 var bIn=mkBtn('＋','放大（+）'),bOut=mkBtn('－','缩小（-）'),bReset=mkBtn('复位','复位（0 / Home）');
 var zoomTxt=doc.createElement('span');zoomTxt.className='atlas15-zoom';zoomTxt.textContent='300%';ctl.appendChild(zoomTxt);wrap.appendChild(ctl);
 var leg=doc.createElement('div');leg.className='atlas15-legend';
 leg.innerHTML='<div class="lg-title">领国舆图</div>▣ 城旗　上为家纹 · 下为城主纹<br>朱印 今地　◇ 町　红字本家<br>━ 主路　┄ 小路　滚轮缩放'
 wrap.appendChild(leg);el.appendChild(wrap);
 var areaKey='',frame=0
 function apply(){
  view.k=Math.max(MIN,Math.min(MAX,view.k));
  if(view.k>=1){view.x=Math.max(W-W*view.k,Math.min(0,view.x));view.y=Math.max(H-H*view.k,Math.min(0,view.y))}
  else{view.x=(W-W*view.k)/2;view.y=(H-H*view.k)/2}
  viewG.setAttribute('transform','translate('+sc(view.x)+' '+sc(view.y)+') scale('+sc(view.k)+')');
  const cs=drag?.scale||cssScale(),ak=view.k+'|'+cs
  if(areaKey!==ak){areaKey=ak
  for(const g of ids.keys()){
    const a=amap.get(ids.get(g))
    g.setAttribute('transform','translate('+a.x+' '+a.y+') scale('+Math.min(0.31,1.12/view.k/cs)+')')
  }
  }
  zoomTxt.textContent=Math.round(view.k*100)+'%';
  bIn.disabled=view.k>=MAX-.0001;bOut.disabled=view.k<=MIN+.0001;
 }
 function toSvg(cx,cy){
  try{if(svg.getScreenCTM&&svg.createSVGPoint){var m=svg.getScreenCTM();if(m&&m.a){var pt=svg.createSVGPoint();pt.x=cx;pt.y=cy;var q=pt.matrixTransform(m.inverse());if(isFinite(q.x)&&isFinite(q.y))return {x:q.x,y:q.y}}}}catch(e){}
  var r=svg.getBoundingClientRect(),s=Math.min(r.width/W,r.height/H)||1,ox=(r.width-W*s)/2,oy=(r.height-H*s)/2;
  return {x:(cx-r.left-ox)/s,y:(cy-r.top-oy)/s};
 }
 function cssScale(){try{var m=svg.getScreenCTM();if(m&&m.a)return Math.abs(m.a)}catch(e){}var r=svg.getBoundingClientRect();return Math.min(r.width/W,r.height/H)||1}
 function zoomAt(p,k){
  k=Math.max(MIN,Math.min(MAX,k));if(Math.abs(k-view.k)<1e-6)return;
  var wx=(p.x-view.x)/view.k,wy=(p.y-view.y)/view.k;
  view.k=k;view.x=p.x-wx*k;view.y=p.y-wy*k;apply();
 }
 function zoomBy(f,p){zoomAt(p||{x:W/2,y:H/2},view.k*f)}
 function reset(){Object.assign(view,base);apply()}
 bIn.addEventListener('click',function(){zoomBy(1.25)});
 bOut.addEventListener('click',function(){zoomBy(.8)});
 bReset.addEventListener('click',reset);
 function areaOf(t){while(t&&t!==svg){if(t.getAttribute&&t.getAttribute('data-id')!=null&&t.classList&&t.classList.contains('atlas-area'))return t;t=t.parentNode}return null}
 var suppress=false,supTimer=0;
 function armSuppress(){suppress=true;if(supTimer)win.clearTimeout(supTimer);supTimer=win.setTimeout(function(){suppress=false},80)}
 function pick(g){var id=ids.get(g);if(id!=null&&typeof select==='function')select(id)}
 svg.addEventListener('click',function(e){
  if(suppress){suppress=false;e.preventDefault();e.stopPropagation();return}
  var g=areaOf(e.target);if(g)pick(g);
 },true);
 var pointers=new Map(),drag=null,pinch=null,down=null,moved=false;
 function plist(){return Array.from(pointers.values())}
 function onDown(e){
  if(e.pointerType==='mouse'&&e.button!==0)return;
  if(supTimer){win.clearTimeout(supTimer);supTimer=0}suppress=false;
  try{svg.focus({preventScroll:true})}catch(_){}
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===1){drag={x:e.clientX,y:e.clientY,tx:view.x,ty:view.y};down={x:e.clientX,y:e.clientY};moved=false;pinch=null}
  else if(pointers.size===2){
   var p=plist(),mid={x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2},dist=Math.max(1,Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)),ms=toSvg(mid.x,mid.y);
   pinch={dist:dist,k:view.k,wx:(ms.x-view.x)/view.k,wy:(ms.y-view.y)/view.k};drag=null;moved=true;armSuppress();
   try{svg.setPointerCapture(e.pointerId)}catch(_){}
  }
 }
 function onMove(e){
  if(!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size>=2&&pinch){
   var p=plist().slice(0,2),mid={x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2},dist=Math.max(1,Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)),ms=toSvg(mid.x,mid.y);
   var k=Math.max(MIN,Math.min(MAX,pinch.k*dist/pinch.dist));
   view.k=k;view.x=ms.x-pinch.wx*k;view.y=ms.y-pinch.wy*k;apply();moved=true;armSuppress();
   if(e.cancelable)e.preventDefault();return;
  }
  if(!drag||pointers.size!==1)return;
  var dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!moved&&down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>4){
   moved=true;cache(true);wrap.classList.add('dragging');armSuppress();
   try{svg.setPointerCapture(e.pointerId)}catch(_){}
  }
  if(moved){var s=drag.scale||(drag.scale=cssScale()||1);view.x=drag.tx+dx/s;view.y=drag.ty+dy/s;if(!frame)frame=win.requestAnimationFrame(()=>{frame=0;apply()});if(e.cancelable)e.preventDefault()}
 }
 function onUp(e){cache(false);if(frame){win.cancelAnimationFrame(frame);frame=0;apply()}
  if(!pointers.has(e.pointerId))return;
  pointers.delete(e.pointerId);
  if(pointers.size<2)pinch=null;
  if(pointers.size===1){var r=plist()[0];drag={x:r.x,y:r.y,tx:view.x,ty:view.y};down={x:r.x,y:r.y};moved=true}
  else if(pointers.size===0){drag=null;wrap.classList.remove('dragging');if(moved)armSuppress();else suppress=false;moved=false;down=null}
 }
 svg.addEventListener('pointerdown',onDown);
 svg.addEventListener('wheel',function(e){
  e.preventDefault();var dy=e.deltaY;if(e.deltaMode===1)dy*=16;else if(e.deltaMode===2)dy*=H;
  var f=Math.max(.25,Math.min(4,Math.exp(-dy*.0015)));
  zoomAt(toSvg(e.clientX,e.clientY),view.k*f);
 },{passive:false});
 svg.addEventListener('keydown',function(e){
  var g=areaOf(e.target);
  if(g&&(e.key==='Enter'||e.key===' '||e.key==='Spacebar')){e.preventDefault();pick(g);return}
  var step=56/view.k,used=true;
  if(e.key==='ArrowLeft')view.x+=step;
  else if(e.key==='ArrowRight')view.x-=step;
  else if(e.key==='ArrowUp')view.y+=step;
  else if(e.key==='ArrowDown')view.y-=step;
  else if(e.key==='+'||e.key==='=')zoomBy(1.25);
  else if(e.key==='-'||e.key==='_')zoomBy(.8);
  else if(e.key==='0'||e.key==='Home')reset();
  else used=false;
  if(used){e.preventDefault();if(e.key.indexOf('Arrow')===0)apply()}
 });
 win.addEventListener('pointermove',onMove,{passive:false});
 win.addEventListener('pointerup',onUp);
 win.addEventListener('pointercancel',onUp);
 win.addEventListener('resize',apply);function cleanup(){win.cancelAnimationFrame(frame);win.cancelAnimationFrame(anim);win.removeEventListener('resize',apply);try{win.removeEventListener('pointermove',onMove)}catch(e){}try{win.removeEventListener('pointerup',onUp)}catch(e){}try{win.removeEventListener('pointercancel',onUp)}catch(e){}if(supTimer)win.clearTimeout(supTimer)}
 el.__atlas15Cleanup=cleanup;
 apply();
 let anim=0
 function move(points,old){
   const cs=cssScale()
   const start=performance.now()
   const pairs=points.map(t=>[t,old.find(o=>o.name===t.name&&o.a===t.a&&o.b===t.b)])
   for(const o of old){
     if(o.still){
       const n=points.find(q=>q.name===o.name&&q.kind===o.kind)
       if(n&&n.a!==o.a&&viewG.querySelector('path[data-a="'+o.a+'"][data-b="'+n.a+'"],path[data-a="'+n.a+'"][data-b="'+o.a+'"]')){
         const leg={...o,still:false,b:n.a}
         pairs.push([{...leg,t:1,end:true},leg])
       }
       continue
     }
     if(pairs.some(x=>x[1]===o))continue
     const next=points.find(q=>q.name===o.name&&q.kind===o.kind)
     if(next&&next.a!==o.b)continue
     if(next||o.kind!=='军队')pairs.push([{...o,t:1,end:true},o])
   }
   function draw(now){
     const f=Math.min(1,(now-start)/440)
     tracks17(doc,viewG,amap,pairs.filter(([t])=>t.end?f<1:f>=1||!pairs.some(([b])=>b.end&&b.name===t.name)).map(([t,o])=>({...t,t:o?o.t+f*(t.t-o.t):t.t})),view.k*cs)
     if(f<1)anim=win.requestAnimationFrame(draw)
   }
   draw(start)
 }
 return {move,focus(id){const a=amap.get(id);if(a){view.k=Math.max(4,view.k);view.x=W*.36-view.k*a.x;view.y=H*.5-view.k*a.y;apply()}},reset:reset,zoomIn:function(){zoomBy(1.25)},zoomOut:function(){zoomBy(.8)},destroy:cleanup};
}
return {mount:mount};
})();
