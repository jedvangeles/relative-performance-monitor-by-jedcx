"""Optional Chromium integration checks. Run from the project root with Playwright for Python."""
import asyncio,os,sys,shutil,subprocess,tempfile,urllib.request,time
from playwright.async_api import async_playwright
port='3291'
base='http://127.0.0.1:'+port+'/'
out=os.environ.get('REPORT_DIR',tempfile.mkdtemp())
results={}
async def visit(browser,name):
 p=await browser.new_page(viewport={'width':1348,'height':926})
 p.set_default_timeout(45000)
 async def note(r):
  if '/api/' in r.url or r.status>=400:
   print(name,r.status,r.url.split(base)[-1][:118],(await r.text())[:150] if r.status>=400 else '',flush=True)
 p.on('response',note)
 p.on('console',lambda msg:print('console',name,msg.text[:170],flush=True) if msg.type=='error' else None)
 errors=[]
 p.on('pageerror',lambda err:errors.append(str(err)))
 async def click(s):await p.locator(s).first.click()
 async def sel(s,v):await p.select_option(s,v)
 async def finish(s):await p.locator(s+':enabled').wait_for(timeout=360000)
 async def load(s='#fetchLiveButton'):await click(s);await finish(s)
 async def txt(s):return await p.locator(s).first.inner_text()
 try:
  await p.goto(base + (name+'/' if name else ''))
  await finish('.jx-refresh')
  print('PAGE',name,await p.title(),await p.locator('nav a:visible').count(),flush=True)
  if not name:
   await p.screenshot(path=out+'/home.png')
   await click('button:has-text("Swing")');await sel('#timeframe','1h')
   assert not await p.locator('#csvInput').is_editable()
   await load();assert int(await txt('#trackedCount'))>=2
   await p.fill('#tokenSearch','ETH');assert 'ETH' in await txt('#resultsBody')
   await p.fill('#tokenSearch','');await sel('#sortBy','symbol')
   await sel('#languageSelect','es');await sel('#languageSelect','en')
   await sel('#watchlist','gecko');await finish('#fetchLiveButton')
   assert len((await p.input_value('#csvInput')).splitlines())>80
   if os.getenv('FULL'):await load();print('FULL',await txt('#trackedCount'),flush=True)
  elif name=='Exhaustion':
   await load();assert '$' in await txt('#priceValue')
   await sel('#productId','MULTI-6');await finish('#fetchLiveButton')
   if not await p.locator('#multiChartGrid canvas,#multiChartGrid svg').count():await load()
   print('MULTI', (await txt('#multiChartGrid'))[:170],flush=True)
  elif name=='Liquidity':
   await finish('#fetchLiveButton');await sel('#productId','ETH-USD');await sel('#depthPercent','2.5');await finish('#fetchLiveButton');await load()
   assert await p.locator('#ladderBody tr').count()>1
  elif name=='LiquidationExposure':
   await finish('#refreshButton');assert '$' in await txt('#btcPriceValue')
   print('EXPOSURE',await txt('#scanAuditValue'),flush=True)
  elif name=='Correlation':
   await p.locator('#annualCorrelationRows tr').first.wait_for(timeout=60000)
   for s in ['1Y','5Y','All','3Y']:await click('button:has-text("'+s+'")')
   print('PAIRS',await txt('#sharedObservations'),await txt('#correlationStatus'),flush=True)
  elif name=='PremiumIndex':
   await load('#fetchButton');assert await p.locator('#premiumRows tr').count()>1
   await sel('#chartWindow','8760');await sel('#venue','BloFin');await finish('#fetchButton');await load('#fetchButton')
   print('YEAR',await txt('#statusPill'),await p.locator('#premiumRows tr').count(),flush=True)
  elif name=='MasterizingBot':
   await sel('#historyDays',os.getenv('HISTORY','3'));await load()
   await p.locator('#bitmartOpenInterestValue').filter(has_text='BTC').wait_for(timeout=30000)
   print('MASTER',await txt('#lastPriceValue'),await txt('#bitmartPriceValue'),await txt('#candleCacheStatus'),flush=True)
   assert await txt('#lastPriceValue')!='--'
  elif name=='Bot1':
   await load();assert await p.locator('#betaChart svg').count()>0
   await sel('#window','360');await sel('#languageSelect','de');await sel('#languageSelect','en')
  elif name=='HistoricalEvents':
   await p.locator('#focusRecent button').first.wait_for(timeout=30000)
   import json, pathlib
   month=json.loads(pathlib.Path('public/data/masterizing/BTC-USD/1m/months/2026-10.json').read_text())
   rows=['asset,timestamp,open,high,low,close,volume']+['BTC,'+','.join(map(str,row)) for row in month if time.strftime('%Y-%m-%d',time.gmtime(row[0]/1000))=='2026-10-14']
   await click('#priceImport summary')
   await p.set_input_files('#priceFile',{'name':'BTC.csv','mimeType':'text/csv','buffer':'\n'.join(rows).encode()})
   await p.locator('#importTable tbody tr').first.wait_for()
   print('IMPORT',await txt('#importTable tbody'),flush=True)
   await click('#dropPriceFile');await click('#priceImport summary')
   await click('#focusRecent button');await click('#releaseChart summary');await click('#statisticsToggle')
   await sel('#focusWindow','1h');await sel('#focusYear','2025')
   for asset in ['XAUUSD','SPX500','NASDAQ','WTI','BTC']:
    await sel('#historicalAsset',asset);await p.locator('#focusRecent button').first.wait_for(timeout=25000);assert await p.input_value('#historicalAsset')==asset
    print('EVENT',asset,await txt('#focusTitle'),await txt('#focusBasis'),flush=True)
   for val in await p.locator('#historicalEventType option').evaluate_all('(opts)=>opts.map(o=>o.value)'):
    await sel('#historicalEventType',val);print('STUDY',val,await txt('#focusTitle'),flush=True)
  elif name=='ProximityLevel':
   await load('#load');assert await p.locator('#zones tr').count()>1
   await click('#zones tr');await sel('#chartWindow','24');await click('#sources button')
  else:raise ValueError(name)
  assert not errors,errors
  results[name]='PASS'
 except Exception as e:
  results[name]='FAIL '+repr(e)[:290]
 finally:
  try:
   print('RESULT',name,results[name],errors[:4],(await txt('body'))[250:740].replace('\n',' '),flush=True)
   await p.screenshot(path=out+'/'+(name or 'performance')+'.png',timeout=35000)
  except Exception as e:print(e)
  await p.close()
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path=os.environ.get('TEST_CHROMIUM'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  names=sys.argv[1:] or ['','Exhaustion','Liquidity','LiquidationExposure','Correlation','PremiumIndex','MasterizingBot','HistoricalEvents','ProximityLevel','Bot1']
  for i in range(0,len(names),2): await asyncio.gather(*(visit(b,x) for x in names[i:i+2]))
  await b.close()
if __name__=='__main__':
 server=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':port})
 try:
  for _ in range(100):
   try:urllib.request.build_opener(urllib.request.ProxyHandler({})).open(base+"api/health",timeout=1).read();break
   except Exception:time.sleep(.15)
  asyncio.run(main());print(results);sys.exit(int(any(r!='PASS' for r in results.values())))
 finally:server.terminate();server.wait()
