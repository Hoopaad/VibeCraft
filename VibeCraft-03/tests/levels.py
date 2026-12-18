from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader','--no-sandbox'])
    page=browser.new_page(viewport={'width':900,'height':650},device_scale_factor=.5)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('**/world.json',lambda route: route.fulfill(path=Path(__file__).resolve().parents[1]/'examples/campus.json'))
    page.goto('http://127.0.0.1:3000/')
    page.wait_for_selector('body[data-scope=root]',state='attached')
    click=lambda selector:page.locator(selector).first.dispatch_event('click')
    assert page.locator('.bundle').inner_text()=='×2'
    click('[data-node=campus]')
    click('#detail .action')
    assert page.locator('body').get_attribute('data-scope')=='campus'
    click('[data-node=engine]')
    click('#detail .action')
    click('[data-node=workers]')
    click('#detail .action')
    assert page.locator('.world-label').count()==2
    click('.crumbs button')
    assert page.locator('body').get_attribute('data-scope')=='engine'
    click('#search')
    page.fill('#menu input','Archived index')
    page.keyboard.press('Enter')
    assert page.locator('[data-node=old]').count()==1
    assert 'Archived index' in page.inner_text('#detail')
    click('[data-view=list]')
    assert page.locator('tbody tr').count()==4
    click('[data-view=world]')
    click('.crumbs button:nth-child(2)')
    assert page.locator('body').get_attribute('data-scope')=='root'
    page.wait_for_timeout(700)
    for _ in range(4):click('#zoom-in')
    assert page.locator('body').get_attribute('data-scope')!='root'
    assert not errors,errors
    print('Hierarchy browser OK')
    browser.close()
