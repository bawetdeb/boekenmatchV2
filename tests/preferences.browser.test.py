"""Exercise optional preferences and a Pages-style project subpath with real files."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import tempfile
import threading
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

with tempfile.TemporaryDirectory() as directory:
    (Path(directory)/'boekenmatchV2').symlink_to(Path(__file__).resolve().parents[1],target_is_directory=True)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=directory))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
            page=browser.new_page()
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.route('https://**/*',lambda route:route.abort())
            base=f'http://127.0.0.1:{server.server_port}/boekenmatchV2/'
            page.goto(base)
            page.locator('#start').click()
            page.locator('#next').click()
            page.locator('.extra-preferences summary').click()
            page.locator('#age-band').select_option('12-13')
            for _ in range(3):page.locator('#next').click()
            page.locator('.extra-preferences summary').click()
            page.locator('#pace').select_option('5')
            page.locator('#length').select_option('150')
            page.locator('#realism').select_option('1')
            page.locator('#language').select_option('nl')
            page.locator('[data-avoid="horror"]').check()
            page.locator('#require-level').check()
            page.locator('#require-reading').check()
            page.locator('#require-available').check()
            p=page.evaluate('appState.profile')
            assert p['ageMax']==13 and p['maxPages']==150 and p['readingSpeed']==5
            assert p['requireSchoolLevel'] and p['requireReadingSuitability'] and p['requireAvailable']
            assert p['avoidTopics']==['horror'] and p['language']=='nl'
            page.locator('#next').click()
            page.locator('#no-interests').click()
            page.locator('#next').click()
            assert all(v is None for v in page.evaluate('appState.profile.themes').values())
            page.locator('[data-theme="humor"]').fill('0')
            assert page.evaluate('appState.profile.themes.humor')==0
            page.locator('[data-neutral-theme="humor"]').check()
            assert page.evaluate('appState.profile.themes.humor') is None
            page.locator('#next').click()
            assert page.locator('.book-card').count()==0
            assert page.evaluate('matchingEngine.recommend([],appState.profile).length')==0
            page.goto(base+'kwaliteit.html')
            page.wait_for_function("document.querySelector('#quality-queue article') !== null")
            for width in [390,768,1280]:
                page.set_viewport_size({'width':width,'height':900})
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            assert not errors,errors
            browser.close()
            print('PASS: optional age/pace/length/realism/language/safety/availability/level controls, unknown vs zero, no-interest path, quality dashboard and Pages subpath')
    finally:server.shutdown();server.server_close()
