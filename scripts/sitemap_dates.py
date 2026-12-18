"""Keep per-URL revision data in XML comments so a sitemap is self-contained."""
import hashlib
import json
import re
from datetime import datetime, timezone
from html import unescape
from pathlib import Path
from urllib.parse import urljoin, urlparse
from xml.etree import ElementTree as ET


def fingerprint(root, url):
    html = (root / urlparse(url).path.lstrip("/") / "index.html").read_text(encoding="utf-8")
    # Omit global navigation, footer, article sidebar and the hub's full-text index.
    tag = "article" if "<article>" in html else "main"
    body = re.search(fr"<{tag}\b[^>]*>(.*?)</{tag}>", html, re.S)[1]
    body = re.sub(r"<!--.*?-->|<(script|style|svg)\b[^>]*>.*?</\1>", "", body, flags=re.S)
    parts = [re.search(r"<title>(.*?)</title>", html, re.S)[1],
             re.search(r'<meta name="description" content="([^"]*)"', html)[1],
             " ".join(unescape(re.sub("<[^>]+>", " ", body)).split())]
    for data in re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S):
        parts.append(json.dumps(json.loads(data), sort_keys=True))
    for attr, value in re.findall(r'\s(href|src|alt)="([^"]*)"', body):
        parts.append((attr, value))
        image = urlparse(urljoin(url, value))
        if attr == "src" and image.netloc == urlparse(url).netloc:
            file = root / image.path.lstrip("/")
            parts.append(hashlib.sha256(file.read_bytes()).hexdigest())
    return hashlib.sha256(json.dumps(parts).encode()).hexdigest()


def revisions(path):
    if not path.exists():
        return {}
    parser = ET.XMLParser(target=ET.TreeBuilder(insert_comments=True))
    result = {}
    for entry in ET.parse(path, parser=parser).getroot().findall("{*}url"):
        stamp = entry.findtext("{*}lastmod")
        for child in entry:
            if child.tag is ET.Comment and child.text.startswith("sha256:") and stamp:
                datetime.fromisoformat(stamp)
                result[entry.findtext("{*}loc")] = (child.text[7:], stamp)
    return result


def write_sitemap(root, urls, deployed=None, now=None):
    path = root / "sitemap.xml"
    previous = revisions(Path(deployed)) if deployed else None
    # First deployment upgrades the old undated sitemap using the checked-in baseline.
    previous = previous or revisions(path)
    stamp = (now or datetime.now(timezone.utc)).isoformat(timespec="seconds")
    tree = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for url in urls:
        digest = fingerprint(root, url)
        old, date = previous.get(url, (None, None))
        entry = ET.SubElement(tree, "url")
        ET.SubElement(entry, "loc").text = url
        ET.SubElement(entry, "lastmod").text = date if old == digest else stamp
        entry.append(ET.Comment("sha256:" + digest))
    ET.indent(tree, space="  ")
    path.write_text(ET.tostring(tree, encoding="unicode", xml_declaration=True) + "\n", encoding="utf-8")
