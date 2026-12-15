(function(root){
  'use strict';
  const HOUR=3600000, DAY=24*HOUR;
  const median=a=>{const s=a.filter(Number.isFinite).slice().sort((x,y)=>x-y);return s.length?(s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2:0;};
  function candles(rows,step,now=Date.now()){
    const map=new Map();
    for(const r of rows||[]){const c=Array.isArray(r)?{time:Number(r[0])*1000,low:Number(r[1]),high:Number(r[2]),open:Number(r[3]),close:Number(r[4]),volume:Number(r[5])}:r;
      if([c.time,c.low,c.high,c.open,c.close,c.volume].every(Number.isFinite)&&c.time+step<=now&&c.time>0&&c.low>0&&c.high>=Math.max(c.open,c.close)&&c.low<=Math.min(c.open,c.close)&&c.high>=c.low&&c.volume>=0)map.set(c.time,c);
    }
    return [...map.values()].sort((a,b)=>a.time-b.time);
  }
  function atr(rows,n=24){const tr=rows.map((c,i)=>Math.max(c.high-c.low,i?Math.abs(c.high-rows[i-1].close):0,i?Math.abs(c.low-rows[i-1].close):0));const s=tr.slice(-n);return s.length?s.reduce((a,b)=>a+b,0)/s.length:0;}
  function aggregate(rows,count){const step=count*HOUR,buckets=new Map();for(const c of rows){const t=Math.floor(c.time/step)*step;if(!buckets.has(t))buckets.set(t,[]);buckets.get(t).push(c);}
    return [...buckets].filter(([t,a])=>a.length===count&&a.every((c,i)=>c.time===t+i*HOUR)).map(([t,a])=>({time:t,open:a[0].open,close:a.at(-1).close,high:Math.max(...a.map(c=>c.high)),low:Math.min(...a.map(c=>c.low)),volume:a.reduce((s,c)=>s+c.volume,0)}));
  }
  function pivots(rows,step,span=3){const result=[];for(let i=span;i<rows.length-span;i++){const c=rows[i],window=rows.slice(i-span,i+span+1);if(!window.every((r,k)=>r.time===window[0].time+k*step))continue;
    if(window.every(r=>r===c||r.high<c.high))result.push({price:c.high,side:'resistance',kind:'swing',label:(step===HOUR?'1h':'6h')+' confirmed swing high',weight:step===HOUR?14:22,knownAt:rows[i+span].time+step,anchor:c.time});
    if(window.every(r=>r===c||r.low>c.low))result.push({price:c.low,side:'support',kind:'swing',label:(step===HOUR?'1h':'6h')+' confirmed swing low',weight:step===HOUR?14:22,knownAt:rows[i+span].time+step,anchor:c.time});
  }return result;}
  function profile(rows){if(!rows.length)return [];const low=Math.min(...rows.map(c=>c.low)),high=Math.max(...rows.map(c=>c.high)),width=(high-low)/64;if(!width)return [];
    const bins=Array(64).fill(0);for(const c of rows){const i=Math.min(63,Math.max(0,Math.floor(((c.high+c.low+c.close)/3-low)/width)));bins[i]+=c.volume;}
    const total=bins.reduce((a,b)=>a+b,0);if(!total)return [];
    const poc=bins.indexOf(Math.max(...bins));let l=poc,r=poc,volume=bins[poc];while(volume<total*0.7&&(l>0||r<63)){if(l>0&&(r===63||bins[l-1]>=bins[r+1]))volume+=bins[--l];else volume+=bins[++r];}
    return [{price:low+(poc+.5)*width,label:'Volume concentration (POC proxy)',kind:'profile',weight:18},{price:low+l*width,label:'70% value-area low (proxy)',kind:'profile',weight:12},{price:low+(r+1)*width,label:'70% value-area high (proxy)',kind:'profile',weight:12}];
  }
  function historicalTouches(zone,rows,target,step=HOUR,horizon=24){
    const direction=zone.side==='support'?1:-1,stop=zone.invalidation;
    let armed=false,lastEnd=-1;const events=[];
    for(let i=1;i<rows.length;i++){
      const c=rows[i];if(c.time<zone.knownAt||i<=lastEnd)continue;
      if(direction===1?rows[i-1].close>zone.high:rows[i-1].close<zone.low)armed=true;
      if(!armed||c.low>zone.high||c.high<zone.low)continue;
      armed=false;const path=rows.slice(i,i+horizon+1);let outcome='pending',mfe=0,mae=0;
      // OHLC cannot establish intrabar order. A favorable touch-bar move is never credited.
      if(direction===1?c.low<=stop:c.high>=stop){outcome='ambiguous';}
      else for(let j=1;j<path.length;j++){
        const b=path[j];if(b.time!==c.time+j*step){outcome='gap';break;}
        const favorable=direction===1?b.high-zone.price:zone.price-b.low;
        const adverse=direction===1?zone.price-b.low:b.high-zone.price;
        mfe=Math.max(mfe,favorable);mae=Math.max(mae,adverse);
        const hit=favorable>=target,broken=direction===1?b.low<=stop:b.high>=stop;
        if(hit&&broken){outcome='ambiguous';break;}
        if(broken){outcome='failed';break;}
        if(hit){outcome='reaction';break;}
        if(j===horizon)outcome='expired';
      }
      events.push({time:c.time,outcome,mfe,mae});lastEnd=i+horizon;
    }
    const valid=events.filter(e=>['reaction','failed','expired'].includes(e.outcome)),wins=valid.filter(e=>e.outcome==='reaction').length,n=valid.length;
    let interval=null;if(n){const p=wins/n,z=1.96,d=1+z*z/n,center=(p+z*z/(2*n))/d,half=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;interval=[Math.max(0,center-half),Math.min(1,center+half)];}
    return {events,n,wins,interval,medianMove:median(valid.map(e=>e.mfe)),medianAdverse:median(valid.map(e=>e.mae)),excluded:events.length-n};
  }
  function analyze(input){
    const {hourly,fast,price,now=Date.now(),days=28,horizon=24,scalpTarget=200,majorTarget=500,book=null,sources=null}=input;
    if(!Number.isFinite(price)||price<=0||hourly.length<48)throw Error('At least 48 completed hourly candles and a valid price are required.');
    const rows=hourly.filter(c=>c.time>=now-days*DAY),a=atr(rows),width=Math.max(a*.16,price*.0004),last=rows.at(-1);
    if(!last||!a)throw Error('Insufficient completed history.');
    const candidates=pivots(rows,HOUR).slice(-80).concat(pivots(aggregate(rows,6),6*HOUR).slice(-24));
    function extremes(start,end,label,weight){const s=rows.filter(c=>c.time>=start&&c.time<end);if(s.length!==(end-start)/HOUR||!s.every((c,i)=>c.time===start+i*HOUR))return;
      candidates.push({price:Math.max(...s.map(c=>c.high)),side:'resistance',label:label+' high',kind:'period',weight,knownAt:end},{price:Math.min(...s.map(c=>c.low)),side:'support',label:label+' low',kind:'period',weight,knownAt:end});}
    const day=Math.floor(now/DAY)*DAY,week=day-((new Date(day).getUTCDay()+6)%7)*DAY;
    extremes(day-DAY,day,'Prior UTC day',20);extremes(week-7*DAY,week,'Prior UTC week',26);
    for(const c of profile(rows.slice(-168)))candidates.push({...c,knownAt:last.time+HOUR});
    const anchors=candidates.filter(c=>c.kind==='swing'&&c.label.startsWith('6h')).slice(-2);
    for(const anchor of anchors){const s=rows.filter(c=>c.time>=anchor.anchor),vol=s.reduce((sum,c)=>sum+c.volume,0);if(vol)candidates.push({price:s.reduce((sum,c)=>sum+(c.high+c.low+c.close)/3*c.volume,0)/vol,label:'VWAP from confirmed '+anchor.side+' swing',kind:'vwap',weight:16,knownAt:last.time+HOUR});}
    for(const n of [20,50,200]){const s=fast.slice(-n);if(s.length===n&&s.every((c,i)=>c.time===s[0].time+i*900000))candidates.push({price:s.reduce((sum,c)=>sum+c.close,0)/n,label:'15m SMA '+n,kind:'ma',weight:n===200?16:10,knownAt:s.at(-1).time+900000});}
    const swingLeg=pivots(aggregate(rows,6),6*HOUR);
    const end=swingLeg.at(-1),start=end&&swingLeg.slice(0,-1).reverse().find(c=>c.side!==end.side&&c.anchor<end.anchor);
    if(start&&end)for(const ratio of [.382,.5,.618,.786])candidates.push({price:end.price+(start.price-end.price)*ratio,label:(ratio*100).toFixed(1)+'% retracement of latest confirmed 6h swing',kind:'fib',weight:10,knownAt:end.knownAt});
    const round=price>10000?500:25;for(let i=-4;i<=4;i++)candidates.push({price:Math.round(price/round)*round+i*round,label:'Round-number reference',kind:'round',weight:4,knownAt:now});
    if(book && now-book.receivedAt<300000){for(const [name,side] of [['bids','support'],['asks','resistance']]){
      const orders=(book[name]||[]).map(r=>({price:Number(r[0]),notional:Number(r[0])*Number(r[1])})).filter(r=>r.price>0&&Number.isFinite(r.notional)&&r.notional>0);
      const typical=median(orders.map(r=>r.notional));for(const o of orders.filter(o=>o.notional>=typical*3).sort((x,y)=>y.notional-x.notional).slice(0,2))candidates.push({price:o.price,side,label:'Visible '+name+' concentration (snapshot)',kind:'book',weight:6,knownAt:now,notional:o.notional});}}
    const maxDistance=Math.max(a*(horizon===168?16:horizon===48?9:6),price*.015),groups=[];
    for(const c of candidates.filter(c=>(!sources||sources.includes(c.kind))&&Math.abs(c.price-price)<=maxDistance&&c.price>0).sort((x,y)=>x.price-y.price)){
      let group=groups.find(g=>Math.abs(g[0].price-c.price)<=width);if(!group){group=[];groups.push(group);}group.push(c);
    }
    const zones=groups.map((g,index)=>{
      const families=[...new Set(g.map(c=>c.kind))],p=g.reduce((s,c)=>s+c.price*c.weight,0)/g.reduce((s,c)=>s+c.weight,0),side=p<=price?'support':'resistance';
      const structural=g.filter(c=>['swing','period'].includes(c.kind)&&c.side===side),knownAt=structural.length?Math.min(...structural.map(c=>c.knownAt)):now;
      const familyWeight=families.reduce((sum,f)=>sum+Math.max(...g.filter(c=>c.kind===f).map(c=>c.weight)),0),distance=Math.abs(price-p)/a;
      const score=Math.round(Math.min(100,familyWeight+Math.min(12,structural.length*3)+Math.max(0,16-distance*2)));
      const major=g.some(c=>c.label.startsWith('6h')||c.label.startsWith('Prior UTC week'))&&(families.length>=2||structural.length>=2);
      const zone={id:side+'-'+index,price:p,low:p-width,high:p+width,side,score,distance,kind:major?'Major bounce area':'Scalp reaction area',major,target:major?majorTarget:scalpTarget,invalidation:side==='support'?p-width-a*.35:p+width+a*.35,knownAt,evidence:g,families};
      // Touch history uses the confirmed structural anchor, not later-added confluence.
      const anchor=structural.sort((x,y)=>x.knownAt-y.knownAt)[0];
      zone.history=anchor?historicalTouches({...zone,price:anchor.price,low:anchor.price-width,high:anchor.price+width,invalidation:side==='support'?anchor.price-width-a*.35:anchor.price+width+a*.35},rows,zone.target,HOUR,Math.min(24,horizon)):null;
      zone.anchor=anchor?.price;
      const recent=fast.slice(-2),broken=recent.length===2&&recent[1].time-recent[0].time===900000&&recent.every(c=>side==='support'?c.close<zone.invalidation:c.close>zone.invalidation);
      zone.state=broken?'Invalidated':price>=zone.low&&price<=zone.high?'In zone':'Approaching';
      if(!broken&&recent.length&&recent.at(-1).low<=zone.high&&recent.at(-1).high>=zone.low&&(side==='support'?recent.at(-1).close>zone.high:recent.at(-1).close<zone.low))zone.state='Rejection at close';
      return zone;
    }).sort((x,y)=>y.score-x.score||x.distance-y.distance);
    const selected=['support','resistance'].flatMap(side=>zones.filter(z=>z.side===side).slice(0,6));
    const previous=rows.find(c=>c.time===last.time-24*HOUR);
    return {zones:selected,atr:a,price,width,asOf:last.time+HOUR,trend:previous?(last.close/previous.close-1)*100:null,hourlyCount:rows.length,expected:Math.floor((Math.floor(now/HOUR)*HOUR-Math.ceil((now-days*DAY)/HOUR)*HOUR)/HOUR),days,horizon,bookAvailable:!!book,scalpTarget,majorTarget};
  }
  const api={candles,atr,pivots,profile,aggregate,historicalTouches,analyze};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.ProximityEngine=api;
})(typeof window==='object'?window:globalThis);
