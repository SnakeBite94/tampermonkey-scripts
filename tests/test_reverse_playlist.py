"""End-to-end test of the userscript against the live YouTube site, signed out.

    pip install playwright
    python tests/test_reverse_playlist.py

Drives the installed Microsoft Edge headless, so no browser download is needed.
The mobile run only imitates a phone: it is not Firefox for Android with Tampermonkey.

Videos play to their real end. Signed-out headless playback stalls at about 60 s,
so the test needs a public playlist of shorter videos.
"""
import re
import sys
from pathlib import Path

from playwright.sync_api import TimeoutError, sync_playwright

SCRIPT = Path(__file__).resolve().parent.parent / "Play-Youtube-playlist-in-reverse-order.user.js"
LIST = "PL4FE55D82B41261FD"  # public, videos of 12-30 s
MOBILE_UA = "Mozilla/5.0 (Android 14; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0"

# Init scripts run before the DOM exists and in every frame; mimic document-idle and @noframes
INJECT = ("if (window === window.top && location.hostname.endsWith('youtube.com'))"
          " window.addEventListener('DOMContentLoaded', () => {\n%s\n});")

failures = []


def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name, flush=True)
    if not ok:
        failures.append(name)


def index_of(url):
    match = re.search(r"[?&]index=(\d+)", url)
    return int(match.group(1)) if match else None


def play_to_end(page):
    """Let the current video finish and return the playlist positions visited."""
    url = page.url
    page.evaluate("""() => {
        clearInterval(window.tracker);
        window.visited = [location.href];
        window.tracker = setInterval(() => {
            if (location.href !== window.visited.at(-1)) window.visited.push(location.href);
        }, 20);
    }""")
    try:
        page.wait_for_function("url => location.href !== url", arg=url, timeout=60000)
    except TimeoutError:
        pass
    page.wait_for_timeout(3000)
    visited = [index_of(u) for u in page.evaluate("window.visited")]
    print("     visited", visited, flush=True)
    return visited


def open_third_video(page, host):
    page.goto(f"https://{host}/playlist?list={LIST}", wait_until="domcontentloaded")
    page.locator('a[href*="index=3"]').first.click()
    if host.startswith("www."):
        # Signed out, desktop YouTube leaves the playlist menu empty, so add the slot the script uses
        page.wait_for_selector("#playlist #playlist-action-menu", state="attached", timeout=30000)
        page.evaluate("""() => {
            const menu = document.querySelector('#playlist #playlist-action-menu');
            const slot = document.createElement('div');
            slot.id = 'top-level-buttons-computed';
            slot.style.display = 'flex';
            menu.appendChild(slot);
            menu.removeAttribute('hidden');
            menu.style.display = 'block';
        }""")
    page.wait_for_selector("#pytplir_btn", state="visible", timeout=30000)


def new_page(browser, **context_args):
    context = browser.new_context(locale="en-US", bypass_csp=True, **context_args)
    # Skips the EU cookie consent page
    context.add_cookies([{"name": "SOCS", "value": "CAI", "domain": ".youtube.com", "path": "/"}])
    context.add_init_script(INJECT % SCRIPT.read_text(encoding="utf-8"))
    page = context.new_page()
    log = []
    page.on("console", lambda m: log.append(m.text) if "pytplir" in m.text else None)
    return context, page, log


def run_fullscreen(browser, host, **context_args):
    """Two videos in a row, in fullscreen, starting with the playlist panel closed."""
    print("--- mobile fullscreen", flush=True)
    failed_before = len(failures)
    context, page, log = new_page(browser, **context_args)
    open_third_video(page, host)
    page.locator("#pytplir_btn:visible").click()
    page.click('button[aria-label="Hide playlist videos"]')
    button = page.locator('button[aria-label="Enter full screen"]:visible')
    for _ in range(5):  # a tap toggles the player controls
        page.wait_for_timeout(1000)
        if button.count():
            break
        page.locator("video.html5-main-video").tap(force=True)
    button.click()
    page.wait_for_function("document.fullscreenElement !== null")

    check("fullscreen, panel closed: 3 goes straight to 2", play_to_end(page)[1:] == [2])
    check("fullscreen: the next one, 2, goes straight to 1", play_to_end(page)[1:] == [1])
    check("still fullscreen", page.evaluate(
        "!!document.fullscreenElement?.contains(document.querySelector('video.html5-main-video'))"))

    if len(failures) > failed_before:
        print("  last script messages:", *log[-8:], sep="\n    ")
    context.close()


def run_theme(browser, host, dark, **context_args):
    """The icons must stand out from the panel background in both themes."""
    theme = "dark" if dark else "light"
    print(f"--- {host} {theme} theme", flush=True)
    context, page, log = new_page(browser, color_scheme=theme, **context_args)
    # YouTube's own theme setting; 400 is dark, 0 follows the device
    context.add_cookies([{"name": "PREF", "value": "f6=400&hl=en" if dark else "f6=80000&hl=en",
                          "domain": ".youtube.com", "path": "/"}])
    open_third_video(page, host)
    page.wait_for_timeout(1500)
    gap = page.evaluate("""() => {
        const luma = css => { const c = css.match(/[\\d.]+/g); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; };
        let el = document.querySelector('#pytplir_btn');
        while (getComputedStyle(el).backgroundColor.match(/[\\d.]+/g).at(3) === '0') el = el.parentElement;
        const background = luma(getComputedStyle(el).backgroundColor);
        const icons = [getComputedStyle(document.querySelector('#pytplir_arrow_up')).fill,
                       getComputedStyle(document.querySelector('#pytplir_scroll_btn path')).stroke];
        return Math.min(...icons.map(icon => Math.abs(luma(icon) - background)));
    }""")
    check(f"{theme} theme: icons stand out from the panel (contrast {gap:.2f})", gap > 0.5)
    context.close()


def run(browser, name, host, **context_args):
    print(f"--- {name}", flush=True)
    mobile = host.startswith("m.")
    failed_before = len(failures)
    context, page, log = new_page(browser, **context_args)

    open_third_video(page, host)
    page.evaluate("window.sameDocument = true")
    button = page.locator("#pytplir_btn:visible")
    check("both buttons are added", button.count() == 1
          and page.locator("#pytplir_scroll_btn:visible").count() == 1)

    check("normal order: video 3 continues to 4", play_to_end(page)[-1] == 4)

    button.click()
    check("button switches to reversed", button.get_attribute("activated") == "true")
    page.locator("#pytplir_scroll_btn:visible").click()

    check("reversed: 4 goes straight to 3", play_to_end(page)[1:] == [3])
    check("reversed: 3 goes straight to 2", play_to_end(page)[1:] == [2])
    if mobile:
        page.click('button[aria-label="Hide playlist videos"]')
    check("reversed%s: 2 goes straight to 1" % (", panel closed" if mobile else ""),
          play_to_end(page)[1:] == [1])
    check("navigation does not reload the page", page.evaluate("window.sameDocument === true"))
    stayed = play_to_end(page)[1:] == []
    at_end = page.evaluate("""() => { const v = document.querySelector('video.html5-main-video');
        return v.paused && v.duration - v.currentTime < 5; }""")
    check("first video: pauses near its end and goes nowhere", stayed and at_end)

    if len(failures) > failed_before:
        print("  last script messages:", *log[-8:], sep="\n    ")
    context.close()


with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True,
                                args=["--autoplay-policy=no-user-gesture-required", "--mute-audio"])
    phone = dict(user_agent=MOBILE_UA, viewport={"width": 412, "height": 860}, is_mobile=True, has_touch=True)
    for host, device in (("m.youtube.com", phone), ("www.youtube.com", dict(viewport={"width": 1400, "height": 900}))):
        for dark in (True, False):
            run_theme(browser, host, dark, **device)
    run(browser, "mobile", "m.youtube.com", **phone)
    run_fullscreen(browser, "m.youtube.com", **phone)
    run(browser, "desktop", "www.youtube.com", viewport={"width": 1400, "height": 900})
    browser.close()

sys.exit(1 if failures else 0)
