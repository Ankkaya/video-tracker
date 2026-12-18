"""Validate the generated site's internal links, screenshots and article metadata."""
import json
import re
from html import unescape
from pathlib import Path
from urllib.parse import urljoin, urlparse
from xml.etree import ElementTree
from sitemap_dates import fingerprint, revisions

root = Path("landing")
urls = [e.text for e in ElementTree.parse(root / "sitemap.xml").findall(".//{*}loc")]
count = len(list(Path("help-content").glob("[0-9]*.md")))
assert len(urls) == len(set(urls)) == 2 * count + 4
dates = revisions(root / "sitemap.xml")
assert set(dates) == set(urls), "Missing sitemap revision"
seen = {}
samples = {}
closest = (0, "", "")
for url in urls:
    assert dates[url][0] == fingerprint(root, url), url
    path = urlparse(url).path
    html = (root / path[1:] / "index.html").read_text(encoding="utf-8")
    assert f'rel="canonical" href="{url}"' in html, url
    assert html.count("<h1") == 1, url
    for field, pattern in (
        ("title", r"<title>(.*?)</title>"),
        ("description", r'<meta name="description" content="([^"]*)"'),
        ("h1", r"<h1\b[^>]*>(.*?)</h1>"),
        ("body", r"<article>.*?</h1>(.*?)<section class=\"related\"" if "<article>" in html
         else r"<main\b[^>]*>(.*?)</main>"),
    ):
        matches = re.findall(pattern, html, re.S)
        assert len(matches) == 1, (url, field)
        value = re.sub(r"\s+", "", unescape(re.sub("<[^>]+>", "", matches[0]))).casefold()
        assert value and (field, value) not in seen, (field, url, seen.get((field, value)))
        seen[field, value] = url
    # Compare main text only, excluding shared navigation and related links.
    grams = {value[i:i+6] for i in range(len(value)-5)}
    for other, sample in samples.items():
        score = len(grams & sample) / max(1, len(grams | sample))
        closest = max(closest, (score, url, other))
    samples[url] = grams
    for ref in re.findall(r'(?:href|src)="([^"]+)"', html):
        target = urlparse(urljoin(url, ref))
        if target.hostname != urlparse(url).hostname:
            continue
        file = root / target.path[1:]
        if target.path.endswith("/"):
            file /= "index.html"
        assert file.is_file(), (url, ref)
        if target.fragment:
            assert f'id="{target.fragment}"' in file.read_text(encoding="utf-8"), (url, ref)
    if path in ("/", "/en/"):
        continue
    if path in ("/docs/", "/en/docs/"):
        entries = json.loads(re.search(r'id="index">(.*?)</script>',html,re.S)[1])
        assert len(entries) == count
        continue
    assert "<figure" in html and "<ol>" in html, url
    schema = json.loads(re.search(r'application/ld\+json">(.*?)</script>',html,re.S)[1])
    assert schema[0]["url"] == schema[1]["itemListElement"][-1]["item"] == url
    assert schema[0]["headline"] == re.search("<h1>(.*?)</h1>",html)[1], url
print("Highest body similarity (six-character Jaccard):", closest)
print(f"Checked {len(urls)} pages and all linked local resources")
