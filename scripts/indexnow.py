"""Notify IndexNow after a successful deployment. Keep receipts outside the web root."""
import hashlib
import json
import re
import sys
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree

HOST = "video-tracker.ankkaya.top"
BASE = f"https://{HOST}/"
KEY = "66284869b84c4a63868c1086a308505d"
STATE = Path.home() / ".videotracker-indexnow.json"


def snapshot(root):
    pages = {}
    for loc in ElementTree.parse(root / "sitemap.xml").findall(".//{*}loc"):
        url = loc.text
        if not url.startswith(BASE) or not re.fullmatch(r"([a-z0-9-]+/)*", url[len(BASE):]):
            raise ValueError(url)
        page = root / url[len(BASE):] / "index.html"
        pages[url] = hashlib.sha256(page.read_bytes()).hexdigest()
    if not {BASE, BASE + "en/"} <= pages.keys():
        raise ValueError("Incomplete sitemap")
    return pages


def changes(previous, current):
    return sorted(url for url in previous.keys() | current.keys()
                  if previous.get(url) != current.get(url))


def prepare(root):
    current = snapshot(root)
    previous = json.loads(STATE.read_text()) if STATE.exists() else {}
    # The tar deployment overlays files. Retire only unchanged generated articles.
    for url in previous.keys() - current.keys():
        if not re.fullmatch(re.escape(BASE) + r"(en/)?(docs|guides)/[a-z0-9-]+/", url):
            raise ValueError(f"Review removal of {url}")
        page = root / url[len(BASE):] / "index.html"
        if page.exists():
            if not page.resolve().is_relative_to(root.resolve()) or hashlib.sha256(page.read_bytes()).hexdigest() != previous[url]:
                raise ValueError(f"Unexpected file at {url}")
            archive = STATE.parent / ".videotracker-retired"
            archive.mkdir(exist_ok=True)
            page.replace(archive / (previous[url] + ".html"))
    print(json.dumps({"pages": current, "urls": changes(previous, current)}))


def submit(batch):
    urls = batch["urls"]
    if not urls:
        print("IndexNow: no changed pages")
        return
    location = BASE + KEY + ".txt"
    with urlopen(location, timeout=20) as response:
        if response.read().decode().strip() != KEY:
            raise ValueError("IndexNow public key mismatch")
    for offset in range(0, len(urls), 10000):
        part = urls[offset:offset + 10000]
        payload = dict(host=HOST, key=KEY, keyLocation=location, urlList=part)
        request = Request("https://api.indexnow.org/indexnow", json.dumps(payload).encode(),
                          {"Content-Type": "application/json; charset=utf-8"})
        with urlopen(request, timeout=40) as response:
            print(f"IndexNow: {len(part)} URLs, HTTP {response.status}")
            if response.status not in (200, 202):
                raise RuntimeError("IndexNow rejected notification")


if __name__ == "__main__":
    if sys.argv[1] == "prepare":
        prepare(Path("/var/www/video-tracker"))
    elif sys.argv[1] == "submit":
        batch = json.load(sys.stdin)
        if batch["pages"] != snapshot(Path("landing")):
            raise ValueError("Deployed pages differ from the build")
        submit(batch)
        Path("indexnow-state.json").write_text(json.dumps(batch["pages"]))
