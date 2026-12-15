(function(root) {
  'use strict';
  function year(now) {return new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric'}).format(now || new Date());}
  function filter(events, selectedYear, family) {
    return events.filter(function(e) {return (selectedYear==='all' || e.date.slice(0,4)===selectedYear) && (!family || e.modelFamily===family);});
  }
  function value(event, window) {
    var p=event.price || {}, phases=event.phaseReturns || {};
    if(window==='5m')return p.first5m && p.first5m.returnPct;
    if(window==='1h')return phases.firstHour;
    if(window==='4h')return p.first4h && p.first4h.returnPct;
    return null;
  }
  function summarize(events, window, now) {
    var minutes={'5m':5,'1h':60,'4h':240}[window];
    var rows=events.filter(function(e) {return Number.isFinite(value(e,window)) && Date.parse(e.releaseUtc)+minutes*60000<=(now || Date.now()) && e.dataQuality?.criticalWindowsComplete!==false;});
    var threshold=window==='4h'?0.25:0.05, up=0,down=0,flat=0;
    rows.forEach(function(e) {var v=value(e,window);if(v>threshold)up++;else if(v < -threshold)down++;else flat++;});
    var sorted=rows.map(function(e) {return value(e,window);}).sort(function(a,b) {return a-b;});
    var n=rows.length, middle=Math.floor(n/2), median=n?(n%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2):null;
    var bias=n<5?'Insufficient data':up>n/2?'Bullish lean':down>n/2?'Bearish lean':'Mixed';
    return {rows:rows.slice().sort(function(a,b) {return b.releaseUtc.localeCompare(a.releaseUtc);}),up:up,down:down,flat:flat,n:n,median:median,bias:bias,excluded:events.length-n,threshold:threshold};
  }
  var primaryKeys={cpi:'headline_yoy',ppi:'ppi_mom',fomc:'interest_rate',employment:'nonfarm_payrolls',pce:'core_pce_mom',retail:'retail_sales_mom',ism:'ism_pmi',gdp:'gdp_qoq_advance'};
  function primary(event) {
    return (event.indicators || []).find(function(i) {return i.key===primaryKeys[event.type];}) || null;
  }
  function difference(a,b) {return Number.isFinite(a)&&Number.isFinite(b)?(Math.abs(a-b)<1e-9?0:a>b?1:-1):null;}
  function reading(indicator) {
    var i=indicator || {}, surprise=difference(i.actual,i.expected),change=difference(i.actual,i.previous);
    return {surprise:surprise,change:change,complete:surprise!==null&&change!==null,
      surpriseLabel:surprise===null?'Forecast/actual unavailable':surprise>0?'Above forecast':surprise<0?'Below forecast':'In line with forecast',
      changeLabel:change===null?'Previous/actual unavailable':change>0?'Increased versus previous':change<0?'Decreased versus previous':'Unchanged versus previous'};
  }
  function conditional(events,target,indicator,window,asset,now) {
    var r=reading(indicator), cutoff=Math.min(Date.parse(target.releaseUtc),now || Date.now()), minutes={'5m':5,'1h':60,'4h':240}[window];
    var matched=r.complete && Number.isFinite(cutoff) && Date.parse(target.releaseUtc)<=(now || Date.now())?events.filter(function(e) {
      if(e.id===target.id || e.type!==target.type || e.modelFamily!==target.modelFamily || Date.parse(e.releaseUtc)+minutes*60000>=cutoff)return false;
      if(e.asset && e.asset!==asset || !e.asset && asset!=='BTC')return false;
      var i=(e.indicators || []).find(function(item) {return item.key===indicator.key && item.unit===indicator.unit;});
      var candidate=reading(i);
      return candidate.complete&&candidate.surprise===r.surprise&&candidate.change===r.change;
    }):[];
    var result=summarize(matched,window,now);
    return Object.assign(result,{reading:r,indicator:indicator,cutoff:target.releaseUtc});
  }
  root.HistoricalFocus={year:year,filter:filter,value:value,summarize:summarize,primary:primary,reading:reading,conditional:conditional};
  if(typeof module!=='undefined')module.exports=root.HistoricalFocus;
})(typeof window!=='undefined'?window:globalThis);
