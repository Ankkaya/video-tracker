"""Validate the generated site's internal links, screenshots and article metadata."""
import json
import re
from pathlib import Path
from urllib.parse import urljoin, urlparse
from xml.etree import ElementTree

root = Path("landing")
urls = [e.text for e in ElementTree.parse(root / "sitemap.xml").findall(".//{*}loc")]
count = len(list(Path("help-content").glob("[0-9]*.md")))
assert len(urls) == len(set(urls)) == 2 * count + 4
for url in urls:
    path = urlparse(url).path
    html = (root / path[1:] / "index.html").read_text(encoding="utf-8")
    assert f'rel="canonical" href="{url}"' in html, url
    assert html.count("<h1") == 1, url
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
print(f"Checked {len(urls)} pages and all linked local resources")
