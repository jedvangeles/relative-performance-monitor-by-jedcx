"""Check the same instant on different devices, including a seasonal clock change."""
import os
from playwright.sync_api import sync_playwright

cases = [
    ('Asia/Manila', 'Jan 2, 2026, 2:30:00 AM UTC+08:00'),
    ('Asia/Kathmandu', 'Jan 2, 2026, 12:15:00 AM UTC+05:45'),
    ('America/New_York', 'Jan 1, 2026, 1:30:00 PM UTC-05:00'),
    ('Europe/London', 'Jan 1, 2026, 6:30:00 PM UTC+00:00'),
    ('America/Los_Angeles', 'Jan 1, 2026, 10:30:00 AM UTC-08:00'),
]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('TEST_CHROMIUM'))
    for zone, expected in cases:
        page = browser.new_page(timezone_id=zone)
        page.add_script_tag(path='public/assets/local-time.js')
        result = page.evaluate("marketLocalTime('2026-01-01T18:30:00Z')")
        print(zone, result)
        assert ' '.join(result.split()) == expected
        assert page.evaluate("marketLocalTime('invalid')") == '--'
        if zone == 'America/New_York':
            summer = page.evaluate("marketLocalTime('2026-07-01T18:30:00Z')")
            print(zone, summer)
            assert ' '.join(summer.split()) == 'Jul 1, 2026, 2:30:00 PM UTC-04:00'
        page.close()
    browser.close()
