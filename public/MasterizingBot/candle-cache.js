(function (global) {
  'use strict';
  var name = 'masterizing-bot-candles-v4', interval = 60000;
  function merge(rows) { return Array.from(new Map(rows.map(function (r) { return [r.openTime, r]; })).values()).sort(function (a,b) { return a.openTime-b.openTime; }); }
  function open() {
    return new Promise(function (resolve,reject) {
      if (!global.indexedDB) return reject(new Error('Browser candle storage unavailable'));
      var request=global.indexedDB.open(name,1);
      var expired=false;
      var timer=setTimeout(function(){expired=true;reject(new Error('Browser candle storage is blocked'));},5000);
      request.onupgradeneeded=function(){request.result.createObjectStore('days',{keyPath:'key'});request.result.createObjectStore('gaps',{keyPath:'key'});};
      request.onsuccess=function(){clearTimeout(timer);if(expired){request.result.close();return;}resolve(request.result);};
      request.onerror=function(){clearTimeout(timer);reject(request.error);};
    });
  }
  async function read() {
    var db=await open();
    return new Promise(function(resolve,reject){
      var tx=db.transaction(['days','gaps'],'readonly'), days=tx.objectStore('days').getAll(), gaps=tx.objectStore('gaps').getAll();
      tx.oncomplete=function(){db.close();resolve({candles:merge(days.result.flatMap(function(d){return d.candles;})),gaps:gaps.result.filter(function(g){return g.until>Date.now();})});};
      tx.onabort=tx.onerror=function(){db.close();reject(tx.error || new Error('Candle cache read failed'));};
    });
  }
  // Update only touched UTC days, keeping earlier downloaded candles when users change history windows.
  async function write(rows, gaps) {
    var groups=new Map(), now=Date.now();
    rows.forEach(function(row){
      if (!Number.isFinite(row.openTime) || row.openTime+interval>now) return;
      var key='BTC-USD:60:'+new Date(row.openTime).toISOString().slice(0,10);
      if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);
    });
    var db=await open();
    return new Promise(function(resolve,reject){
      var tx=db.transaction(['days','gaps'],'readwrite'), store=tx.objectStore('days');
      groups.forEach(function(values,key){var request=store.get(key);request.onsuccess=function(){store.put({key:key,candles:merge((request.result?request.result.candles:[]).concat(values))});};});
      (gaps || []).forEach(function(g){tx.objectStore('gaps').put(g);});
      tx.oncomplete=function(){db.close();resolve(true);};
      tx.onabort=tx.onerror=function(){db.close();reject(tx.error || new Error('Candle cache save failed'));};
    });
  }
  function missing(chunk, rows, now) {
    var present=new Set(rows.map(function(r){return r.openTime;})), gaps=[], start=null;
    var end=Math.min(chunk.end,Math.floor((now-10*interval)/interval)*interval);
    for(var t=Math.ceil(chunk.start/interval)*interval;t<end;t+=interval){
      if(!present.has(t)){if(start===null)start=t;}
      else if(start!==null){gaps.push({start:start,end:t});start=null;}
    }
    if(start!==null)gaps.push({start:start,end:end});
    return gaps.map(function(g){return {key:'BTC-USD:60:'+g.start+':'+g.end,start:g.start,end:g.end,until:now+(g.end<now-48*3600000?86400000:5*60000)};});
  }
  function filter(chunks,gaps,now) {
    return chunks.flatMap(function(chunk){
      var ranges=[chunk];
      gaps.filter(function(g){return g.until>now;}).forEach(function(g){
        ranges=ranges.flatMap(function(r){
          if(g.end<=r.start || g.start>=r.end)return [r];
          var parts=[];if(g.start>r.start)parts.push({start:r.start,end:g.start});if(g.end<r.end)parts.push({start:g.end,end:r.end});return parts;
        });
      });return ranges;
    });
  }
  global.MasterizingCandleCache={read:read,write:write,missing:missing,filter:filter};
})(typeof window==='undefined'?globalThis:window);
