# Milestone 3 part 4 browser workflows. Needs: Auth emulator :9099, Firestore emulator
# (or stand-in) :8089, app on :5173 with VITE_USE_EMULATORS=true. See run-part4.sh.
import json, re, urllib.request
from playwright.sync_api import sync_playwright, expect

APP, OUT = 'http://127.0.0.1:5173/#', 'test-output/milestone-6r3/screens'
DOCS = 'http://127.0.0.1:8089/v1/projects/demo-ffhub/databases/(default)/documents'
errors = []

def post(url, data, method='POST'):
    req = urllib.request.Request(url, method=method, data=json.dumps(data).encode(),
        headers={'Authorization': 'Bearer owner', 'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(req))

def value(v):
    if isinstance(v, bool): return {'booleanValue': v}
    if isinstance(v, int): return {'integerValue': str(v)}
    if isinstance(v, str): return {'stringValue': v}
    if isinstance(v, list): return {'arrayValue': {'values': [value(x) for x in v]}}
    return {'mapValue': {'fields': {k: value(x) for k, x in v.items()}}}

# Console-equivalent setup (bypasses rules, emulator only).
def put(path, data): post(f'{DOCS}/{path}', {'fields': {k: value(v) for k, v in data.items()}}, 'PATCH')

def uid_of(name):
    return post('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key',
        {'email': f'{name}@example.com', 'password': 'secret123', 'returnSecureToken': True})['localId']

def step(text): print('PASS', text, flush=True)
def main(page): return page.locator('main')
def click(page, name): main(page).get_by_role('button', name=name, exact=True).click()
def see(page, text): expect(main(page).get_by_text(text).first).to_be_visible()
def go(page, path):
    page.goto(APP + path); page.reload()

def new_page(browser, width):
    page = browser.new_context(viewport={'width': width, 'height': 900}).new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    return page

def auth_dialog(page):
    page.locator('header').get_by_role('button', name='Sign in').click()

def register(page, name, profile=True):
    go(page, '/player-profiles'); auth_dialog(page)
    page.get_by_role('tab').nth(1).click()
    page.locator('dialog input[type=text]').fill(name)
    page.locator('dialog input[type=email]').fill(f'{name}@example.com')
    page.locator('dialog input[type=password]').fill('secret123')
    page.locator('dialog form button[type=submit]').click()
    # The page behind an open modal cannot take input; wait as a real user must.
    expect(page.locator('dialog[open]')).to_have_count(0)
    box = page.locator('input[name=nickname]')
    expect(box).to_be_enabled()
    if not profile: return
    box.fill(name)                       # type at once, as a fast user would
    page.wait_for_timeout(2500)
    expect(box).to_have_value(name)      # late auth updates must not wipe it
    click(page, 'Save profile'); expect(page.get_by_text('Profile saved.')).to_be_visible()

def sign_in(page, name, password='secret123'):
    auth_dialog(page)
    page.locator('dialog input[type=email]').fill(f'{name}@example.com')
    page.locator('dialog input[type=password]').fill(password)
    page.locator('dialog form button[type=submit]').click()

def sign_out(page):
    page.get_by_role('button', name='Account menu').click()
    page.get_by_role('button', name='Log out').click()
    expect(page.locator('header').get_by_role('button', name='Sign in')).to_be_visible()

def layout(page, name):
    for width, label in ((390, 'mobile'), (1280, 'desktop')):
        page.set_viewport_size({'width': width, 'height': 900})
        page.wait_for_timeout(300)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (name, label)
        page.screenshot(path=f'{OUT}/{name}-{label}.png', full_page=True)

with sync_playwright() as p:
    browser = p.chromium.launch()
    lead, player, mod = new_page(browser, 1280), new_page(browser, 390), new_page(browser, 1280)
    for page, name in ((lead, 'leader'), (player, 'player'), (mod, 'moder')): register(page, name)
    step('registration; profile typed immediately after sign-up is kept')
    lead.on('dialog', lambda d: d.accept())  # permanent-closure confirmation
    shy = new_page(browser, 390); register(shy, 'quiet', profile=False)

    sign_out(player); sign_in(player, 'player', 'wrongpass')
    expect(player.get_by_text('Incorrect email or password.')).to_be_visible()
    player.locator('dialog .modal__close').click(); sign_in(player, 'player')
    expect(player.get_by_role('button', name='Account menu')).to_be_visible()
    player.reload(); expect(player.get_by_role('button', name='Account menu')).to_be_visible()
    step('sign-out, wrong password refused, existing-account sign-in, session survives refresh')

    box = player.locator('input[name=introduction], textarea[name=introduction]')
    expect(box).to_be_enabled(); box.fill('Rusher, evenings'); click(player, 'Save profile')
    expect(player.get_by_text('Profile saved.').first).to_be_visible()
    player.reload(); expect(box).to_have_value('Rusher, evenings'); step('profile editing persists')

    guest = new_page(browser, 390)
    go(guest, '/player-profiles'); main(guest).get_by_role('link', name='player', exact=True).click()
    see(guest, 'Introduction: Rusher, evenings'); layout(guest, 'public-profile')
    go(guest, '/player-profiles'); see(guest, 'leader'); layout(guest, 'player-directory')
    step('signed-out visitor browses public profiles')

    now = {'brandId': 'samsung', 'brand': 'Samsung', 'model': 'Test Phone', 'status': 'published', 'verified': False,
           'sensitivity': {k: 1 for k in ('general', 'redDot', 'scope2x', 'scope4x', 'sniper', 'freeLook')}}
    put('sensitivityCards/card1', now)
    heart = lambda page: page.get_by_role('button', name='Favorite Samsung Test Phone')
    go(player, '/sensitivity-cards'); heart(player).click()
    expect(player.get_by_text('Saved to your favorites.')).to_be_visible()
    player.reload(); expect(heart(player)).to_have_attribute('aria-pressed', 'true')
    second = new_page(browser, 1280); go(second, '/sensitivity-cards'); sign_in(second, 'player')
    expect(heart(second)).to_have_attribute('aria-pressed', 'true'); step('favorite survives refresh and a new browser session')
    sign_out(second); expect(heart(second)).to_have_attribute('aria-pressed', 'false')
    heart(player).click(); expect(player.get_by_text('Removed from favorites.')).to_be_visible()
    player.reload(); expect(player.get_by_role('button', name='Account menu')).to_be_visible(); player.wait_for_timeout(1000)
    expect(heart(player)).to_have_attribute('aria-pressed', 'false'); step('favorite removal persists; cleared on sign-out')

    go(player, '/moderation'); see(player, 'do not have permission'); step('ordinary user sees no moderation queue')
    put(f'admins/{uid_of("moder")}', {'role': 'admin', 'active': True, 'permissions': ['moderateTeams', 'moderateGuilds']})

    for coll, path, field in (('teams', '/find-a-team', 'requirements'), ('guilds', '/guild-hub', 'description')):
        name = f'Alpha {coll}'
        def create(page, title):
            go(page, path); page.locator('main input[name=name]').fill(title); click(page, 'Create')
            page.wait_for_url(re.compile(r'\?id=')); see(page, 'Status: pending')
            return f'{path}?id={page.url.split("id=")[1]}'
        def queue(title):
            go(mod, '/moderation'); return main(mod).locator('article').filter(has=mod.get_by_role('heading', name=title, exact=True))

        detail = create(lead, name)
        go(player, path); expect(main(player).get_by_text(name)).to_have_count(0)
        own = create(mod, f'Own {coll}')
        card = queue(f'Own {coll}'); expect(card.get_by_text('Another moderator must decide it')).to_be_visible()
        expect(card.get_by_role('button', name='Publish')).to_have_count(0)
        step(f'{coll}: pending listing hidden from public; no buttons on own listing')

        card = queue(name); expect(card).to_be_visible(); layout(mod, f'{coll}-moderation-pending')
        card.get_by_role('button', name='Reject').click(); expect(card).to_have_count(0)
        go(mod, '/moderation?state=rejected'); see(mod, 'rejected by you')
        go(lead, detail); see(lead, 'Status: rejected')
        lead.locator(f'main [name={field}]').fill('Fixed text'); click(lead, 'Save changes'); see(lead, 'Status: pending')

        card = queue(name); expect(card).to_be_visible()
        go(lead, detail); lead.locator(f'main [name={field}]').fill('Changed while being reviewed'); click(lead, 'Save changes')
        see(lead, f'{field.title()}: Changed while being reviewed')
        card.get_by_role('button', name='Publish').click(); expect(mod.get_by_text('Not saved.').first).to_be_visible()
        card = queue(name); expect(card.get_by_text('Changed while being reviewed')).to_be_visible()
        card.get_by_role('button', name='Publish').click(); expect(card).to_have_count(0)
        go(mod, '/moderation?state=published'); see(mod, name)
        go(player, path); see(player, name)
        step(f'{coll}: reject, resubmit, stale publish refused, publish, decision history')

        go(lead, detail); click(lead, 'Save changes'); expect(lead.get_by_text('Nothing changed.')).to_be_visible(); see(lead, 'Status: published')
        lead.locator(f'main [name={field}]').fill('New content'); click(lead, 'Save changes'); see(lead, 'Status: pending')
        card = queue(name); card.get_by_role('button', name='Publish').click(); expect(card).to_have_count(0)
        step(f'{coll}: unchanged save keeps published; real edit returns to review')

        go(shy, detail); click(shy, 'Apply to join'); see(shy, 'Cancel application')
        exactly = lambda: main(lead).locator('span', has_text=re.compile('^Player$'))
        go(lead, detail); expect(exactly()).to_have_count(1); click(lead, 'Accept'); see(lead, 'Remove member')
        expect(exactly()).to_have_count(2)  # member list and application list
        assert uid_of('quiet')[:6] not in main(lead).inner_text()
        layout(lead, f'{coll}-private-member'); click(lead, 'Remove member'); see(lead, 'No members yet.')
        step(f'{coll}: player without a public profile is shown as exactly "Player", no ID fragment')

        go(player, detail); click(player, 'Apply to join'); see(player, 'Cancel application')
        go(lead, '/notification-center'); see(lead, f'new {coll[:-1]} application')
        go(lead, detail); click(lead, 'Accept'); see(lead, 'Remove member'); see(lead, 'Members')
        go(player, detail); see(player, 'Members'); layout(player, f'{coll}-member-view')
        main(player).get_by_role('link', name='leader', exact=True).click(); see(player, 'All players')
        step(f'{coll}: ordinary member sees member list; names open public profiles')
        go(player, detail); click(player, 'Leave'); see(player, 'Apply to join')
        go(lead, '/notification-center'); see(lead, f'A member left your {coll[:-1]}.')
        go(player, detail); click(player, 'Apply to join'); see(player, 'Cancel application')
        go(lead, detail); click(lead, 'Accept'); see(lead, 'Remove member'); click(lead, 'Remove member'); see(lead, 'No members yet.')
        go(player, '/notification-center'); see(player, f'removed from a {coll[:-1]}')
        go(player, detail); click(player, 'Apply to join'); see(player, 'Cancel application')
        go(lead, detail); layout(lead, f'{coll}-leader-view'); click(lead, 'Close listing'); see(lead, 'Status: closed')
        go(player, '/notification-center'); see(player, f'A {coll[:-1]} you joined or applied to was closed.')
        go(lead, detail); see(lead, 'player: pending')
        expect(main(lead).get_by_role('button', name='Reject', exact=True)).to_have_count(1)
        expect(main(lead).get_by_role('button', name='Accept', exact=True)).to_have_count(0)
        step(f'{coll}: closed listing offers the leader Reject but not Accept')
        go(player, detail); see(player, 'This listing is not available.'); click(player, 'Cancel application'); see(player, 'cancelled')
        go(mod, '/moderation?state=closed'); see(mod, name)
        step(f'{coll}: received, left, removed and closed notifications; applicant can cancel after closure')

    go(player, '/notification-center')
    unread = main(player).get_by_role('button', name='Mark read', exact=True)
    expect(unread.first).to_be_visible(); before = unread.count()
    unread.first.click(); expect(unread).to_have_count(before - 1)
    main(player).get_by_role('button', name='Mark unread').first.click(); expect(unread).to_have_count(before)
    player.reload(); expect(unread).to_have_count(before); layout(player, 'notifications')
    step('notification history, mark read, mark unread, persisted')

    g = new_page(browser, 1280); go(g, '/player-profiles'); auth_dialog(g)
    try:
        with g.expect_popup(timeout=15000) as info: g.get_by_role('button', name='Continue with Google').click()
        pop = info.value
        pop.get_by_text('Add new account').click(timeout=15000)
        pop.get_by_role('button', name=re.compile('Auto-generate')).click()
        pop.get_by_role('button', name=re.compile('Sign in with Google', re.I)).click()
        expect(g.get_by_role('button', name='Account menu')).to_be_visible(timeout=15000)
        see(g, 'Signed in with Google'); step('Google sign-in (Auth emulator popup only, not real Google)')
    except Exception as e:
        print('NOT TESTED Google sign-in:', str(e).split('\n')[0], flush=True)

    assert not errors, errors
    step('no uncaught page errors; no sideways scrolling on captured screens')
    browser.close()
