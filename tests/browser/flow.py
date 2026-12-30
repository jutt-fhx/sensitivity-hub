# Needs: Auth emulator :9099, Firestore emulator :8089, app on :5173 with VITE_USE_EMULATORS=true.
import json, re, urllib.request
from playwright.sync_api import sync_playwright, expect
APP, OUT = 'http://127.0.0.1:5173/#', 'test-output/milestone-5/screens'

def publish(coll, i):
    url = f'http://127.0.0.1:8089/v1/projects/demo-ffhub/databases/(default)/documents/{coll}/{i}?updateMask.fieldPaths=status'
    urllib.request.urlopen(urllib.request.Request(url, method='PATCH', headers={'Authorization': 'Bearer owner', 'Content-Type': 'application/json'},
        data=json.dumps({'fields': {'status': {'stringValue': 'published'}}}).encode()))

def step(text): print('PASS', text, flush=True)

def register(page, name):
    page.goto(APP + '/player-profiles')
    page.locator('main').get_by_role('button', name='Sign in').click()
    page.get_by_role('tab').nth(1).click()
    page.locator('dialog input[type=text]').fill(name)
    page.locator('dialog input[type=email]').fill(f'{name}@example.com')
    page.locator('dialog input[type=password]').fill('secret123')
    page.locator('dialog form button[type=submit]').click()
    page.wait_for_timeout(2500)  # sign-up re-renders this page once more
    expect(page.locator('input[name=nickname]')).to_be_enabled()
    page.locator('input[name=nickname]').fill(name)
    page.get_by_role('button', name='Save profile').click()
    expect(page.get_by_text('Profile saved.')).to_be_visible()

def go(page, path):
    page.goto(APP + path); page.reload()

def click(page, name): page.locator('main').get_by_role('button', name=name, exact=True).click()
def see(page, text): expect(page.locator('main').get_by_text(text).first).to_be_visible()

with sync_playwright() as p:
    browser = p.chromium.launch()
    lead = browser.new_context(viewport={'width': 1280, 'height': 900}).new_page()
    player = browser.new_context(viewport={'width': 390, 'height': 844}).new_page()
    lead.on('console', lambda m: m.type in ('error','warning') and print('CONSOLE', m.text[:300], flush=True))
    register(lead, 'leader'); register(player, 'player'); step('email registration and profile save')
    for coll, path in (('teams', '/find-a-team'), ('guilds', '/guild-hub')):
        go(lead, path); lead.locator('input[name=name]').fill(f'Alpha {coll}'); click(lead, 'Create')
        lead.wait_for_url(re.compile(r'\?id=')); i = lead.url.split('id=')[1]; see(lead, 'Status: pending')
        publish(coll, i); detail = f'{path}?id={i}'
        go(player, detail); click(player, 'Apply to join'); see(player, 'pending')
        go(lead, detail); click(lead, 'Reject'); see(lead, 'player: rejected')
        go(player, detail); click(player, 'Apply to join'); step(f'{coll}: create, apply, reject, reapply')
        go(lead, detail); click(lead, 'Accept'); see(lead, 'player: accepted')
        lead.screenshot(path=f'{OUT}/{coll}-leader-desktop.png', full_page=True)
        click(lead, 'Remove member'); see(lead, 'player: ended')
        go(player, detail); click(player, 'Apply to join'); see(player, 'Your application history')
        player.screenshot(path=f'{OUT}/{coll}-player-mobile.png', full_page=True); step(f'{coll}: accept, remove, reapply, history')
        click(player, 'Cancel application'); click(player, 'Apply to join')
        go(lead, detail); click(lead, 'Accept'); see(lead, 'player: accepted')
        go(player, detail); click(player, 'Leave'); see(player, 'Apply to join')
        go(lead, detail); click(lead, 'Close listing'); see(lead, 'Status: closed'); step(f'{coll}: cancel, leave, close')
    go(player, '/notification-center'); see(player, 'application was accepted')
    click_first = player.get_by_role('button', name='Mark read').first; before = player.get_by_role('button', name='Mark read').count()
    click_first.click(); expect(player.get_by_role('button', name='Mark read')).to_have_count(before - 1); step('notifications listed and marked read')
    player.screenshot(path=f'{OUT}/notifications-mobile.png', full_page=True)
    for width, label in ((390, 'mobile'), (1280, 'desktop')):
        lead.set_viewport_size({'width': width, 'height': 900})
        for path in ('/find-a-team', '/guild-hub', '/notification-center', '/player-profiles'):
            go(lead, path); lead.wait_for_timeout(700)
            assert lead.evaluate('document.documentElement.scrollWidth <= innerWidth'), (path, label)
            lead.screenshot(path=f'{OUT}/{path[1:]}-{label}.png')
    step('no sideways scrolling on either width')
    browser.close()
