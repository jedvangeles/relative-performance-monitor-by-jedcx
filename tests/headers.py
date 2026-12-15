"""Exercise the main and Classic headers in mobile Chromium without a live feed."""
import asyncio
import os
import subprocess
import sys
import time
import urllib.request
from playwright.async_api import async_playwright
from startup import PAGES

PORT = 3299
BASE = f'http://127.0.0.1:{PORT}/'
PROFILE = 'https://kasbu.bio/jedcx'

CHECK = """() => {
  const find = s => document.querySelector(s);
  const rect = e => e.getBoundingClientRect();
  const h = find('header h1'), title = find('main .top #title');
  const link = find('.creator-signature img + a.jx-profile');
  const button = find('nav + button.jx-refresh');
  const label = find('.jx-refresh:enabled .jx-ready, .jx-refresh:disabled .jx-busy');
  const i = rect(find('.creator-signature img')), a = rect(link), b = rect(button);
  const brand = rect(find('.creator-signature strong'));
  const selection = find('.jx-nav-label'), nav = find('header nav');
  const notice = find('.jx-status, #status');
  const size = e => parseFloat(getComputedStyle(e).fontSize);
  const middle = r => (r.left+r.right)/2;
  const oneLine = e => rect(e).height <= (parseFloat(getComputedStyle(e).lineHeight) || 1.35*parseFloat(getComputedStyle(e).fontSize)) + 1;
  return {
    selection:selection.innerText === 'NAVIGATION PAGE SELECTION' && oneLine(selection) &&
      getComputedStyle(selection).color === 'rgb(255, 255, 255)' && +getComputedStyle(selection).fontWeight >= 700 &&
      size(selection) < size(h) && size(selection) > size(find('nav a')) &&
      rect(notice).bottom <= rect(selection).top && rect(selection).bottom < rect(nav).top,
    title:h.innerText, size:getComputedStyle(h).fontSize,
    oneLine:oneLine(h) && (!title || oneLine(title)),
    fits:rect(h).right <= innerWidth && h.scrollWidth <= h.clientWidth + 1,
    below:rect(h).bottom <= i.top && rect(h).bottom <= a.top,
    ordered:brand.right<i.left && i.right<a.left && a.right<innerWidth &&
            i.top<brand.bottom && i.bottom>brand.top && Math.abs(i.top+i.bottom-a.top-a.bottom)<2,
    link:link.href==='https://kasbu.bio/jedcx' && link.target==='_blank' &&
         link.relList.contains('noopener') && link.innerText.includes('kasbu.bio/jedcx') &&
         getComputedStyle(link.querySelector('.jx-url')).textDecorationLine==='underline',
    centered:Math.abs(middle(b) - (rect(label).right + rect(label).left -
           parseFloat(getComputedStyle(button).columnGap) - parseFloat(getComputedStyle(button,'::before').width))/2)<1,
    arrowRemoved:getComputedStyle(button,'::after').content==='none' && !button.innerText.includes('→'),
    width:document.documentElement.scrollWidth - innerWidth
  };
}"""

async def run():
    failures = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.environ.get('TEST_CHROMIUM'),
                                           args=['--disable-dev-shm-usage'])
        ctx = await browser.new_context(is_mobile=True, has_touch=True, reduced_motion='reduce',
                                        viewport={'width':390,'height':844})
        await ctx.route('**/api/**', lambda route: route.fulfill(status=503, json={'error':'Offline test'}))
        await ctx.route(PROFILE, lambda route: route.fulfill(body='Profile link test'))
        # A saved pause from an older release should no longer stop autoplay.
        await ctx.add_init_script("localStorage.setItem('jedcx-motion','off')")
        page = await ctx.new_page()
        page.on('pageerror', lambda e: failures.append(str(e)))
        checks = 0
        for route in list(sys.argv[1:]) or PAGES:
            await page.goto(BASE + (route+'/' if route else ''))
            await page.evaluate('document.fonts.ready')
            assert await page.locator('#motion').count() == 0
            for preference, state in [('no-preference','running'), ('reduce','paused')]:
                await page.emulate_media(reduced_motion=preference)
                await page.wait_for_function("""state => {
                    const layers = document.querySelector('#sky').getAnimations({subtree:true});
                    return layers.length === 3 && layers.every(a => a.playState === state);
                }""", arg=state, timeout=5000)
            heading = '#title' if route.startswith('classic') else 'header h1'
            assert await page.title() == await page.inner_text(heading), route
            if not route:
                assert await page.inner_text('h1') == 'Relative Performance Alert'
            if route=='Bot1':
                assert await page.inner_text('h1') == 'Beta Scalping Bot'
            if not route.startswith('classic'):
                assert await page.locator('nav a').nth(6).inner_text() == 'Beta Scalping Bot'
            languages = ['en','es','de'] if await page.locator('#languageSelect').count() else ['en']
            for language in languages:
                if len(languages)>1:
                    await page.select_option('#languageSelect',language)
                for width in (320,360,390,430,768,1366) if language=='en' else (320,390):
                    await page.set_viewport_size({'width':width,'height':844})
                    await page.evaluate('new Promise(resolve => requestAnimationFrame(() => resolve(true)))')
                    state = await page.evaluate(CHECK)
                    checks += 1
                    if any(v is False for v in state.values()) or state['width']>1:
                        print('FAIL',route,width,language,state,flush=True)
                        failures.append((route,width,language))
                    if width==390 and language=='en':
                        print(route or 'Home',state['title'],state['size'],flush=True)
                        if os.environ.get('REPORT_DIR'):
                            await page.screenshot(path=os.path.join(os.environ['REPORT_DIR'],(route or 'home').replace('/','-')+'.png'))
                        if route in ('','classic'):
                            async with page.expect_popup() as popup:
                                await page.locator('.jx-profile').tap()
                            other = await popup.value
                            await other.wait_for_load_state()
                            assert other.url == PROFILE and await other.evaluate('!window.opener')
                            await other.close()
            if len(languages)>1:
                await page.select_option('#languageSelect','en')
        await browser.close()
        print(checks,'checks. Failures:',failures)
        return int(bool(failures))

if __name__ == '__main__':
    with subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':str(PORT)}) as server:
        try:
            for _ in range(80):
                try:
                    urllib.request.build_opener(urllib.request.ProxyHandler({})).open(BASE+'api/health',timeout=1).read()
                    break
                except OSError:
                    time.sleep(.12)
            sys.exit(asyncio.run(run()))
        finally:
            server.terminate()
