"""Integration checks using real provider candles and the optional classic dashboard."""
import os,sys,asyncio,tempfile,json,time,subprocess,urllib.request
from playwright.async_api import async_playwright

async def checks():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path=os.environ.get('TEST_CHROMIUM'),headless=True,args=['--disable-dev-shm-usage','--no-sandbox'])
  p=await b.new_page()
  p.set_default_timeout(60000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  async def download(selector):
   async with p.expect_download() as got:await p.click(selector)
   f=await got.value
   data=(await f.path()).read_text(encoding="utf-8-sig")
   print('Download',f.suggested_filename,len(data))
   return data
  async def ready(selector):
   await p.locator(selector+':enabled').wait_for(timeout=155000)
  await p.emulate_media(reduced_motion='no-preference')
  await p.goto(base)
  assert await p.locator('#motion').count() == 0
  assert await p.evaluate('''() => {
    const layers = document.querySelector('#sky').getAnimations({ subtree: true });
    return layers.length === 3 && layers.every(layer => layer.playState === 'running');
  }''')
  if 'classic' not in sys.argv:
   for label in ['scalp','intraday','swing']:
    await p.click('[data-preset='+label+']')
    assert await p.input_value('#timeframe')==dict(scalp='5m',intraday='15m',swing='1h')[label]
   await p.check('#autoRefresh');await p.uncheck('#autoRefresh')
   await p.uncheck('#soundToggle');await p.uncheck('#storeSnapshot')
   await p.select_option('#dataSource','csv')
   # Use two real closed hours per market as an imported snapshot.
   lines=['symbol,previousTokenMovePct,currentTokenMovePct']
   for symbol in ['BTC','ETH','SOL']:
    reply=await p.request.get(base+'api/candles?symbol='+symbol+'-USD&days=1&g=3600')
    assert reply.ok,await reply.text()
    values=[str((c[4]/c[3]-1)*100) for c in (await reply.json())[-2:]]
    if symbol=='BTC':
     await p.fill('#previousBaseMove',values[0]);await p.fill('#currentBaseMove',values[1])
    else:lines.append(','.join([symbol]+values))
   await p.fill('#snapshotInput','\n'.join(lines));await p.click('#analyzeButton')
   print('CSV',await p.inner_text('#statusPill'),await p.inner_text('#trackedCount'))
   assert await p.inner_text('#trackedCount')=='2'
   await p.click('#explainerPanel summary')
   assert await p.locator('#explainerList article').count()==2
   await p.fill('#gradeLimit','1.25');await p.check('#telegramGradeOnly')
   for i,v in [('statusFilter','underperforming'),('statusFilter','all'),('signalFilter','flips'),('signalFilter','all'),('sortBy','acceleration')]:await p.select_option('#'+i,v)
   assert 'ETH' in await download('.local-tools button')
   assert json.loads(await download('#exportButton'))['baseSymbol']=='BTC'
   await p.click('#clearButton')
   assert not await p.input_value('#snapshotInput')
   await p.select_option('#dataSource','live');await p.select_option('#watchlist','cmc')
   assert 'BTC' in await p.input_value('#csvInput')
   await p.goto(base+'Bot1/')
   await ready('#fetchLiveButton');await p.select_option('#days','7')
   await p.click('#fetchLiveButton');await ready('#fetchLiveButton')
   print('Beta',await p.inner_text('#statusPill'))
   await p.click('#ema');await p.click('#marks')
   await p.select_option('#side','long')
   await p.hover('#betaChart svg');assert 'RSI' in await p.inner_text('#readout')
   await p.route('**/api/cb/**',lambda route:route.abort())
   await p.select_option('#days','30');await p.click('#fetchLiveButton');await ready('#fetchLiveButton')
   print('Offline or archive coverage',await p.inner_text('#statusPill'))
   await p.unroute('**/api/cb/**')
   print('Interactions PASS',errors)
   assert not errors
  if 'interactions' not in sys.argv:
   await p.goto(base+'classic/')
   for name in ['','Exhaustion','Liquidity','PremiumIndex','Correlation','ProximityLevel']:
    if name:await p.click('#nav a[href="/classic/'+name+'/"]')
    else:await p.fill('#limit','5')
    await ready('#run');await p.click('#run');await ready('#run')
    status=await p.inner_text('#status')
    print('Classic',name,status)
    assert status.startswith('Updated'),status
    assert len(await download('#export'))>20
   assert not errors,errors
  await b.close()
if __name__=='__main__':
 base='http://127.0.0.1:3293/'
 server=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':'3293'})
 try:
  for _ in range(100):
   try:urllib.request.build_opener(urllib.request.ProxyHandler({})).open(base+'api/health',timeout=1).read();break
   except Exception:time.sleep(.15)
  asyncio.run(checks())
 finally:server.terminate();server.wait()
