"""Take SCORCHLINE's screenshots from the real game in headless Chromium.

Usage:
  ~/workspace/tools/pw-venv/bin/python -I tools/shoot.py             # every shot in shots.json -> screenshots/
  ~/workspace/tools/pw-venv/bin/python -I tools/shoot.py --check     # shoot again to a temp dir, compare hashes
  ~/workspace/tools/pw-venv/bin/python -I tools/shoot.py --probe "?shot=race&seed=3" /tmp/x.jpg

Serves game/ with `node serve.ts`, opens each ?shot= scene on a 1280x720 page, waits for
window.__shotReady and saves a JPEG, stepping quality down until it fits in 256 KiB. Any console
error or page error is printed and fails the run.
"""
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAX_BYTES = 256 * 1024
QUALITIES = [92, 88, 84, 80, 76, 72, 66, 60]


def wait_for(url, seconds=10):
    end = time.time() + seconds
    while time.time() < end:
        try:
            urllib.request.urlopen(url, timeout=1).read()
            return
        except Exception:
            time.sleep(0.1)
    raise RuntimeError(f"server did not answer at {url}")


def shoot(page, base, query, path, errors):
    start = time.time()
    page.goto(base + query)
    page.wait_for_function("window.__shotReady === true", timeout=120000)
    q = QUALITIES[0]
    for q in QUALITIES:
        page.screenshot(path=path, type="jpeg", quality=q, clip={"x": 0, "y": 0, "width": 1280, "height": 720})
        if os.path.getsize(path) <= MAX_BYTES:
            break
    with open(path, "rb") as f:
        digest = hashlib.sha256(f.read()).hexdigest()
    size = os.path.getsize(path)
    print(f"{os.path.basename(path)}: {size} bytes q{q} {time.time() - start:.1f}s {digest[:12]} {'OK' if size <= MAX_BYTES else 'TOO BIG'}")
    if errors:
        print("  errors:", *errors, sep="\n    ")
    return digest, size <= MAX_BYTES and not errors


def main():
    port = 8771
    shots = json.load(open(os.path.join(ROOT, "shots.json")))
    base = f"http://127.0.0.1:{port}/index.html"
    server = subprocess.Popen(["node", "serve.ts", "--port", str(port)], cwd=ROOT, stdout=subprocess.DEVNULL)
    ok = True
    try:
        wait_for(base)
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
            errors = []
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(str(e)))
            if "--play" in sys.argv:
                # Real play through the menus with the keyboard: pick a cup, race, hold throttle and weave.
                page.goto(base + "?seed=4")
                page.wait_for_timeout(800)
                page.keyboard.press("Enter")
                page.wait_for_timeout(400)
                page.screenshot(path="/tmp/play-garage.jpg", type="jpeg", quality=80)
                page.keyboard.press("Enter")
                page.keyboard.down("ArrowUp")
                for k in range(16):
                    key = "ArrowLeft" if k % 4 == 1 else "ArrowRight" if k % 4 == 3 else None
                    if key:
                        page.keyboard.down(key)
                        page.wait_for_timeout(350)
                        page.keyboard.up(key)
                    page.wait_for_timeout(450)
                page.keyboard.down("Space")
                page.keyboard.down("ArrowLeft")
                page.wait_for_timeout(700)
                page.screenshot(path="/tmp/play-race.jpg", type="jpeg", quality=80)
                page.keyboard.up("Space")
                page.keyboard.up("ArrowLeft")
                page.keyboard.press("KeyP")
                page.wait_for_timeout(200)
                page.screenshot(path="/tmp/play-pause.jpg", type="jpeg", quality=80)
                print("play errors:", errors or "none")
                return 0 if not errors else 1
            if "--full" in sys.argv:
                # End to end: Quick Race on the shortest Grand Prix with the autopilot driving, through
                # the results to the title, then a pause/quit round trip with the mouse.
                page.goto(base + "?seed=9&autopilot")
                page.wait_for_timeout(600)
                for key in ["ArrowRight", "ArrowRight", "ArrowRight"]:
                    page.keyboard.press(key)
                for _ in range(1007 - 9 % 1007):
                    pass
                page.keyboard.press("Enter")
                page.wait_for_timeout(300)
                page.screenshot(path="/tmp/full-garage.jpg", type="jpeg", quality=80)
                page.keyboard.press("Enter")
                page.wait_for_function("document.getElementById('status').textContent.startsWith('Finished')", timeout=240000)
                page.wait_for_timeout(300)
                page.screenshot(path="/tmp/full-results.jpg", type="jpeg", quality=80)
                print("status:", page.evaluate("document.getElementById('status').textContent"))
                page.mouse.click(1100, 670)
                page.wait_for_timeout(500)
                page.screenshot(path="/tmp/full-after.jpg", type="jpeg", quality=80)
                print("full errors:", errors or "none")
                return 0 if not errors else 1
            if "--probe" in sys.argv:
                i = sys.argv.index("--probe")
                _, good = shoot(page, base, sys.argv[i + 1], sys.argv[i + 2], errors)
                return 0 if good else 1
            out_dir = tempfile.mkdtemp() if "--check" in sys.argv else os.path.join(ROOT, "screenshots")
            os.makedirs(out_dir, exist_ok=True)
            digests = {}
            for shot in shots:
                errors.clear()
                digest, good = shoot(page, base, shot["query"], os.path.join(out_dir, shot["name"]), errors)
                digests[shot["name"]] = digest
                ok = ok and good
            if "--check" in sys.argv:
                for name, digest in digests.items():
                    with open(os.path.join(ROOT, "screenshots", name), "rb") as f:
                        same = hashlib.sha256(f.read()).hexdigest() == digest
                    print(f"{name}: {'same' if same else 'DIFFERENT'}")
                    ok = ok and same
            browser.close()
    finally:
        server.terminate()
    print("all screenshots ok" if ok else "PROBLEMS")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
