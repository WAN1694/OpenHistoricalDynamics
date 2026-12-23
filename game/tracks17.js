function tracks17(doc,viewG,amap,points,k){
  var NS='http://www.w3.org/2000/svg',k=Math.max(.2,+k||1),pts=points||[];
  var layer=viewG.__tracks17;
  if(!layer||layer.parentNode!==viewG){
    layer=viewG.__tracks17=doc.createElementNS(NS,'g');
    layer.setAttribute('class','tracks17');layer.__pool=new Map();layer.__roads=null;
    viewG.appendChild(layer);
  }
  var roads=layer.__roads;
  if(!roads){
    roads=layer.__roads=new Map();
    var ps=viewG.querySelectorAll('path.road');
    for(var i=0;i<ps.length;i++){
      var p=ps[i],a=String(p.getAttribute('data-a')),b=String(p.getAttribute('data-b'));
      if(a&&b&&a!=='null'&&b!=='null'&&!roads.has(a+'|'+b))roads.set(a+'|'+b,{path:p,len:0});
    }
  }
  function road(a,b){
    var r=roads.get(a+'|'+b);if(r)return {r:r,rev:false};
    r=roads.get(b+'|'+a);return r?{r:r,rev:true}:null;
  }
  var colors={'信使':'#922e1e','属官':'#344960','领主':'#544070','军队':'#285d56'};
  var items=[];
  for(var i=0;i<pts.length;i++){
    var p=pts[i];if(!p)continue;
    var ra=p.a,rb=p.b,a=String(ra),b=String(rb),t=Math.max(0,Math.min(1,+p.t||0)),x,y,ok=false;
    var hit=road(a,b);
    if(hit){
      try{
        var r=hit.r;
        if(!r.len)r.len=r.path.getTotalLength();
        var q=r.path.getPointAtLength(r.len*(hit.rev?1-t:t));
        x=q.x;y=q.y;ok=isFinite(x)&&isFinite(y);
      }catch(e){}
    }
    if(!ok){
      var A=amap&&amap.get&&amap.get(ra),B=amap&&amap.get&&amap.get(rb);
      if(A&&B){x=A.x+(B.x-A.x)*t;y=A.y+(B.y-A.y)*t;ok=true}else continue;
    }
    if(p.still||p.kind==='军队'&&t===0){x+=20/k;y-=8/k}
    items.push({x:x,y:y,idx:i,name:p.name!=null?String(p.name):String(p.kind||'行旅'),kind:p.kind||''});
  }
  var thr=24/k,clusters=[];
  for(var i=0;i<items.length;i++){
    var it=items[i],c=null;
    for(var j=0;j<clusters.length;j++){
      var d=clusters[j];
      if(Math.hypot(d.x/d.n-it.x,d.y/d.n-it.y)<thr){c=d;break}
    }
    if(!c){c={kind:it.kind,x:0,y:0,n:0,first:it.idx,names:[],color:colors[it.kind]||'#3b2b1d'};clusters.push(c)}
    c.x+=it.x;c.y+=it.y;c.n++;
    if(c.names.indexOf(it.name)<0)c.names.push(it.name);
  }
  var pool=layer.__pool,used={};
  for(var i=0;i<clusters.length;i++){
    var c=clusters[i],x=c.x/c.n,y=c.y/c.n,key='p'+c.first,g=pool.get(key);
    if(!g){
      g=doc.createElementNS(NS,'g');g.setAttribute('class','track17');g.__open=false;
      var ci=doc.createElementNS(NS,'rect');ci.setAttribute('stroke','#ffefc9');ci.setAttribute('stroke-width','1.5');
      var tx=doc.createElementNS(NS,'text');tx.setAttribute('text-anchor','middle');tx.setAttribute('font-size','11');
      tx.setAttribute('font-weight','700');tx.setAttribute('fill','#35281b');tx.setAttribute('stroke','#fff0c8');
      tx.setAttribute('stroke-width','3');tx.setAttribute('paint-order','stroke');tx.style.display='none';
      ci.setAttribute('x',-9);ci.setAttribute('y',-9);ci.setAttribute('width',18);ci.setAttribute('height',18);ci.setAttribute('rx',2);ci.setAttribute('transform','rotate(-6)')
      const icon=doc.createElementNS(NS,'text');icon.setAttribute('text-anchor','middle');icon.setAttribute('y',4);icon.setAttribute('font-size',12);icon.setAttribute('fill','#fff3cb');g.__icon=icon
      g.appendChild(ci);g.appendChild(icon);g.appendChild(tx);g.__c=ci;g.__t=tx;
      g.addEventListener('click',function(e){
        e.stopPropagation();this.__open=!this.__open;this.__t.style.display=this.__open?'':'none';
      });
      pool.set(key,g);layer.appendChild(g);
    }
    used[key]=1;
    var rad=5+Math.min(7,(c.n-1)*2),nm=c.names.join('、');
    g.setAttribute('transform','translate('+sc17(x)+' '+sc17(y)+') scale('+sc17(1/k)+')');
    g.setAttribute('data-names',nm);
    g.__icon.textContent=c.n>1?c.n:({'信使':'信','军队':'兵','属官':'吏','领主':'将'})[c.kind];g.__c.setAttribute('fill',c.color);
    g.__c.setAttribute('data-count',c.n);
    g.__t.setAttribute('y',-14);g.__t.textContent=nm;
  }
  pool.forEach(function(g,key){
    if(!used[key]){if(g.parentNode)g.parentNode.removeChild(g);pool.delete(key)}
  });
}
function sc17(v){return Math.round(v*1000)/1000}