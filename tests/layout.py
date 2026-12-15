import os,sys,subprocess,asyncio,time,urllib.request,tempfile
from playwright.async_api import async_playwright
port=3298
base='http://127.0.0.1:'+str(port)+'/'
out=os.environ.get('REPORT_DIR',tempfile.mkdtemp())
async def run():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path=os.environ.get('TEST_CHROMIUM'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  p=await asyncio.wait_for(b.new_page(),timeout=60)
  p.on('pageerror',lambda e:print('ERROR',e))
  await p.route('**/api/**',lambda r:r.abort())
  for name in (sys.argv[1:] or ['','Exhaustion','Liquidity','LiquidationExposure','Correlation','PremiumIndex','MasterizingBot','HistoricalEvents','ProximityLevel','Bot1']):
   print("visiting",name);await p.goto(base+(name+'/' if name else ''))
   await p.evaluate('document.fonts.ready')
   for w in [1366,390]:
    await p.set_viewport_size({'width':w,'height':900})
    await p.locator('#motion').click(timeout=30000)
    print(name,w,await p.evaluate("""()=>[document.documentElement.scrollWidth,document.querySelectorAll('.jx-header nav a').length,document.querySelector('.creator-signature').innerText,document.querySelector('.creator-signature img').naturalWidth,Array.from(document.querySelectorAll('*')).filter(e=>e.offsetWidth && e.getBoundingClientRect().right>innerWidth+4&&!e.closest('table,svg')).slice(0,5).map(e=>[e.tagName,e.className.toString().slice(0,22),e.offsetWidth])]"""),flush=True)
    await p.screenshot(path=out+'/ui'+str(w)+name+'.png')
  await b.close()
if __name__=='__main__':
 server=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':str(port)})
 try:
  for i in range(80):
   try: urllib.request.build_opener(urllib.request.ProxyHandler({})).open(base+"api/health",timeout=1).read();break
   except Exception:time.sleep(.12)
  asyncio.run(asyncio.wait_for(run(),timeout=480))
 finally:server.terminate();server.wait()
