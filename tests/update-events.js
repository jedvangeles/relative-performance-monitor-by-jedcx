// Build event-window summaries from the local one-minute archive. Run from project root.
const fs=require('node:fs'),p='public/HistoricalEvents/',b='public/data/masterizing/BTC-USD/1m/';
const service=require('../public/HistoricalEvents/history-refresh.js');
global.window={};require('../public/HistoricalEvents/data.js');
const base=window.HISTORICAL_EVENT_RESEARCH;
const file=p+'history-seed-BTC.json',seed=JSON.parse(fs.readFileSync(file));
const manifest=JSON.parse(fs.readFileSync(b+'manifest.json'));
const now=manifest.months.at(-1).lastOpenTime+60000;
const day=86400000;
let cache=new Map();
function history(t){
 let rows=[];
 for(const m of manifest.months){
  if(m.lastOpenTime<t-day*5||m.firstOpenTime>t+day*2)continue;
  if(!cache.has(m.month)){
   cache.set(m.month,JSON.parse(fs.readFileSync(b+'months/'+m.month+'.json')));
   if(cache.size>3)cache.delete(cache.keys().next().value);
  }
  for(const [time,open,high,low,close,volume] of cache.get(m.month)){
   if(time>=t-day*5&&time<=t+day*2)rows.push({time,open,high,low,close,volume,duration:60000});
  }
 }
 return rows;
}
for(const [k,v] of Object.entries(base.studies)){
 const existing=new Set(v.events.concat(seed.studies[k]||[]).filter(r=>r.price.eventDay.complete).map(r=>r.id));
 seed.studies[k]??=[];
 const due=[...v.events,...(v.upcomingEvents||[])].filter(r=>Date.parse(r.releaseUtc)+8*3600000<=now);
 for(const event of due){
  const t=Date.parse(event.releaseUtc);
  if(existing.has(event.id)||t<manifest.months[0].firstOpenTime)continue;
  try{
   const r=service.makeEvent(event,history(t),'BTC',now);
   seed.studies[k]=seed.studies[k].filter(a=>a.id!==r.id).concat(r);
   existing.add(r.id);
  }catch(err){console.log('Unavailable',event.id,err.message)}
 }
 console.log(k,existing.size,'of',due.length,'dated to',due.at(-1)?.date);
}
seed.builtAt=new Date(now).toISOString();
fs.writeFileSync(file,JSON.stringify(seed));
