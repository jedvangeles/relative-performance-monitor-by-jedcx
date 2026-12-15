"""Check the real first load on each main and Classic route with no manual input.
Run from the project root with Python Playwright and a Chromium browser.
"""
import asyncio, os, sys, subprocess, time, urllib.request
from playwright.async_api import async_playwright

BASE = 'http://127.0.0.1:3296/'
PAGES = {
    '': '#trackedCount', 'Exhaustion': '#priceValue', 'Liquidity': '#ladderBody tr:nth-child(2)',
    'LiquidationExposure': '#btcPriceValue', 'Correlation': '#sharedObservations',
    'PremiumIndex': '#premiumRows tr:nth-child(2)', 'Bot1': '#last',
    'MasterizingBot': '#lastPriceValue', 'HistoricalEvents': '#focusRecent button',
    'ProximityLevel': '#zones tr:nth-child(2)'
}
for route in ['', 'Exhaustion', 'Liquidity', 'PremiumIndex', 'Correlation', 'ProximityLevel']:
    PAGES[('classic/' + route).rstrip('/')] = '#metrics .metric strong'

async def inspect_page(page, route):
    errors, calls = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda req: calls.append(req.url) if '/api/' in req.url else None)
    await page.goto(BASE + (route + '/' if route else ''), wait_until='domcontentloaded')
    await page.evaluate('document.fonts.ready')
    button = page.locator('header nav + button.jx-refresh')
    assert await button.count() == 1
    assert await page.locator('nav a').count() == (6 if route.startswith('classic') else 10)
    await page.locator(".jx-refresh:enabled").wait_for(timeout=240000)
    status = await page.locator('.jx-status, #status').all_inner_texts()
    if route == 'HistoricalEvents':
        await page.locator('#focusRecent button').first.wait_for(timeout=25000)
    text = await page.locator(PAGES[route]).first.text_content(timeout=4500) if await page.locator(PAGES[route]).count() else ''
    print(route or 'Home', 'API calls', len(calls), 'value', repr(text.strip()[:47]), 'status', ' '.join(status)[:165], errors[:2], flush=True)
    assert text.strip() not in ('','--','—') and (route or int(text)>0), status
    if route.startswith('classic'):
        assert status[0].startswith('Updated'), status
    if route == 'Bot1': assert await page.locator('#betaChart svg').count()
    if route == 'ProximityLevel': assert await page.evaluate("document.querySelector('#load').form.id === 'controls'")
    if route != 'HistoricalEvents': assert calls, 'No automatic request'
    if route not in ('HistoricalEvents','PremiumIndex'):
        assert any(zone in ' '.join(status) for zone in ('UTC-07:00', 'UTC-08:00')), status
    if not route:
        for key, value in [('baseSymbol','BTC'),('quoteAsset','USD'),('csvInput',None)]:
            field = page.locator('#'+key)
            assert not await field.is_editable()
            if value: assert await field.input_value()==value
        assert await page.locator('#watchlist option').all_text_contents()==['Saved CMC Top 100','CoinGecko Top 100']
        assert await page.locator('#csvInput').evaluate("e=>e.scrollHeight>e.clientHeight && getComputedStyle(e).resize==='none'")
    assert not errors, errors

async def layout(page, route, width):
    await page.set_viewport_size({'width':width,'height':880})
    await page.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
    state = await page.evaluate("""() => {
      const b = document.querySelector('.jx-refresh'), r = b.getBoundingClientRect();
      const n = document.querySelector('nav').getBoundingClientRect();
      const brand = document.querySelector('.creator-signature strong').getBoundingClientRect();
      const img = document.querySelector('.creator-signature span + img');
      const logo = img.getBoundingClientRect();
      const token = document.querySelector('.input-panel #csvInput');
      return {width:innerWidth, logoRight:img.naturalWidth>0 && logo.left>brand.right && logo.top<brand.bottom && logo.bottom>brand.top, overflow:document.documentElement.scrollWidth-innerWidth,
              gap:r.top-n.bottom, delta:r.width-n.width, height:r.height,
              oneLine:getComputedStyle(b).whiteSpace==='nowrap' && b.scrollWidth<=b.clientWidth+1,
              token:token ? [token.parentElement.offsetHeight,token.offsetHeight]:null}
    }""")
    print(route or 'Home',width,state,flush=True)
    assert state['logoRight'], state
    assert 0 <= state['gap'] <= 18 and abs(state['delta'])<=1, state
    assert state['height']>=44 and state['oneLine'] and state['overflow']<=1, state
    if not route:
        assert state['token'][1]==154 and state['token'][0] <= (254 if width==1366 else 302),state

async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.environ.get('TEST_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
        failures = []
        async def check(route):
            p=await browser.new_page(viewport={'width':1366,'height':880}, reduced_motion='reduce', timezone_id='America/Los_Angeles')
            try:
                await inspect_page(p, route)
                for w in [1366,390]: await layout(p,route,w)
            except Exception as err:
                print('FAIL',route or 'Home',repr(err),flush=True)
                failures.append(route or 'Home')
            finally:
                await p.close()
        tasks=iter(sys.argv[1:] or list(PAGES))
        async def worker():
            for route in tasks: await check(route)
        await asyncio.gather(worker(),worker())
        await browser.close()
        print('Failed routes', failures,flush=True)
        return int(bool(failures))

if __name__ == '__main__':
    server=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':'3296'})
    try:
        for _ in range(80):
            try:
                urllib.request.build_opener(urllib.request.ProxyHandler({})).open(BASE+'api/health',timeout=1).read()
                break
            except OSError: time.sleep(.12)
        sys.exit(asyncio.run(main()))
    finally:
        server.terminate()
        server.wait()
