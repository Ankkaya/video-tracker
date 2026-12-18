"""Run from the repo root before serving landing/ or injecting production analytics."""
import json
import re
import shutil
from html import escape as esc
from pathlib import Path

root = Path("landing")
base = "https://video-tracker.ankkaya.top"
links = {
    "chrome": "https://chromewebstore.google.com/detail/videotracker/khcbepelehjlhplgepkmapfhcjimgedf",
    "edge": "https://microsoftedge.microsoft.com/addons/detail/videotracker/kdokhkcebfbaaiobnknjilhpfjbillie",
    "release": "https://github.com/Ankkaya/video-tracker/releases",
    "privacy": "/privacy-policy.html",
}
groups = {
    "start": ("快速入门", "Getting started", "M4 16 7 9 16 3 21 3 21 8 15 17 8 20ZM7 9l8 8M5 19l-2 2M14 9h1"),
    "features": ("功能使用", "Features", "M3 5h18v14H3zM10 9l5 3-5 3z"),
    "sync": ("账号与同步", "Account & sync", "M6 18a5 5 0 0 1 0-10 6 6 0 0 1 12 1 4.5 4.5 0 0 1 0 9M12 21V11m-4 4 4-4 4 4"),
    "guides": ("使用场景", "Practical guides", "M3 4q5-1 9 2 4-3 9-2v15q-5-1-9 2-4-3-9-2zM12 6v15"),
    "fix": ("故障排查", "Troubleshooting", "M4 6h5m4 0h7M4 18h9m4 0h3M4 12h1m4 0h11M9 4h4v4H9zM5 10h4v4H5zM13 16h4v4h-4z"),
    "privacy": ("隐私安全", "Privacy", "M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6"),
}
articles = {}
for file in sorted(Path("help-content").glob("[0-9]*.md")):
    slug = file.stem.split("-", 1)[1]
    meta, zh, en = file.read_text(encoding="utf-8").split("\n# ")
    group, *related = meta.strip().removeprefix("<!-- ").removesuffix(" -->").split()
    if group not in groups or slug in articles or not re.fullmatch("[a-z0-9-]+", slug):
        raise ValueError(file)
    articles[slug] = group, related, (zh, en)

def write(url, html):
    path = root / url.strip("/") / "index.html"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(html, encoding="utf-8")
    urls.append(url)

def inline(text):
    def anchor(m):
        label, key = m.groups()
        event = "" if key == "privacy" else f' data-umami-event="install-link" data-umami-event-channel="{key}"'
        return f'<a href="{links[key]}"{event}>{label}</a>'
    return re.sub(r"\[([^]]+)\]\((\w+)\)", anchor, esc(text))

def render(body):
    """The articles use headings, paragraphs, ordered steps, links and screenshots."""
    parts, toc = [], []
    for block in body.strip().split("\n\n"):
        if block.startswith("## "):
            heading = esc(block[3:])
            ref = f"section-{len(toc)+1}"
            toc.append(f'<a href="#{ref}">{heading}</a>')
            parts.append(f'<h2 id="{ref}">{heading}</h2>')
        elif block.startswith("1. "):
            items = [inline(re.sub(r"^\d+\. ", "", line)) for line in block.splitlines()]
            parts.append("<ol>" + "".join(f"<li>{s}</li>" for s in items) + "</ol>")
        elif block.startswith("!["):
            alt, key = re.fullmatch(r"!\[(.+)\]\(([\w-]+)\)", block).groups()
            src = f"/assets/{key}-{locale}.png"
            if not (root / src[1:]).is_file():
                raise FileNotFoundError(src)
            parts.append(f'''<figure class="{key}"><a href="{src}" target="_blank" rel="noopener">
<img loading="lazy" src="{src}" alt="{esc(alt)}"></a>
<figcaption>{esc(alt)} · {tr("示例数据，点击放大", "Sample data · Enlarge")}</figcaption></figure>''')
        else:
            parts.append(f"<p>{inline(block)}</p>")
    return "\n".join(parts), "".join(toc)

def href(key):
    return home + ("guides/" if articles[key][0] == "guides" else "docs/") + key + "/"

def navlink(key, current=None):
    active = ' aria-current="page"' if key == current else ""
    event = ' data-umami-event="help-install-click"' if key == "install" else ""
    return f'<a href="{href(key)}"{active}{event}><span>{titles[key]}</span></a>'

def page(path, title, description, content, is_article=False):
    suffix = path[len(home):]
    navigation = nav_template.replace('href="./index.html"', f'href="{path}"')
    navigation = navigation.replace('href="../index.html"', f'href="/{suffix}"')
    navigation = navigation.replace('href="./en/index.html"', f'href="/en/{suffix}"')
    canonical = base + path
    headline = title
    title = esc(title if "VideoTracker" in title else title + " · VideoTracker")
    meta = ""
    if is_article:
        schema = [
            {"@context":"https://schema.org", "@type":"Article", "headline":headline,
             "url":canonical, "inLanguage":locale, "description":description,
             "image":base + re.search(r'<img loading="lazy" src="([^"]+)"', content)[1],
             "author":{"@type":"Organization", "name":"VideoTracker", "url":base + home}},
            {"@context":"https://schema.org","@type":"BreadcrumbList",
             "itemListElement":[{"@type":"ListItem","position":pos,"name":name,"item":base+url}
                for pos,(name,url) in enumerate([("VideoTracker",home),(help_title,hub),(titles[slug],path)],1)]}]
        meta = '<script type="application/ld+json">' + json.dumps(schema,ensure_ascii=False).replace("<",r"\u003c") + "</script>"
    write(path, f'''<!doctype html>
<html lang="{locale}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title><meta name="description" content="{esc(description)}">
<link rel="canonical" href="{canonical}">
<link rel="alternate" hreflang="zh-CN" href="{base}/{suffix}">
<link rel="alternate" hreflang="en" href="{base}/en/{suffix}">
<link rel="alternate" hreflang="x-default" href="{base}/{suffix}">
<link rel="icon" href="/assets/icon-32.png"><link rel="stylesheet" href="/help.css">
{fonts}
<link rel="stylesheet" href="/navigation.css">
<link rel="stylesheet" href="/footer.css">
<link rel="stylesheet" href="/theme.css">
<script src="/theme.js"></script>
{meta}<script defer src="/help.js"></script></head>
<body>{navigation}
<main class="wrap">{content}</main>
{footer}
</body></html>''')

def build():
    index, cards = [], []
    for group, values in groups.items():
        entries = [s for s, data in articles.items() if data[0] == group]
        listing = "".join(navlink(s) for s in entries)
        cards.append(f'''<section class="card" id="{group}">
<h2><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{values[2]}"/></svg>{values[lang]}</h2>{listing}</section>''')
    for key, (_, _, versions) in articles.items():
        index.append([titles[key], href(key), re.sub(r'\s+', ' ', versions[lang])])
    prompt = tr("搜索教程，例如「自动记录」", "Search guides, e.g. automatic recording")
    featured = "".join(navlink(k) for k in ("not-recording","resume","sync-issues"))
    page(hub,tr("帮助中心｜安装、视频续播与同步排查","Help center for installation, playback and sync"),tr("查找 Chrome 和 Edge 扩展安装步骤，了解如何自动保存视频进度、继续观看，以及如何排查记录丢失和同步失败。","Find Chrome and Edge installation steps, learn to save video progress and resume playback, and troubleshoot missing records or sync failures."),f'''
<section class="hero">
<h1>VideoTracker {help_title}</h1>
<form role="search"><input type="search" aria-label="{prompt}" placeholder="{prompt}" autocomplete="off">
<button>{tr("搜索","Search")}</button></form>
<div id="results" aria-live="polite" hidden></div>
<script type="application/json" id="index">{json.dumps(index,ensure_ascii=False).replace('<', '&lt;')}</script>
</section>
<div class="cards">{"".join(cards)}</div>
<section class="popular"><h2>{tr("常见问题","Common questions")}</h2>{featured}</section>''')

urls = ["/","/en/"]
order = [s for g in groups for s, data in articles.items() if data[0] == g]
for lang, locale in enumerate(("zh-CN","en-US")):
    def tr(zh,en):
        return (zh,en)[lang]
    home = tr("/","/en/")
    homepage = (root / home.strip("/") / "index.html").read_text(encoding="utf-8")
    nav_template = re.search(r'<nav class="nav".*?</nav>', homepage, re.S)[0]
    nav_template = nav_template.replace('href="#"', f'href="{home}"').replace('href="#', f'href="{home}#')
    nav_template = nav_template.replace('href="docs/"', f'href="{home}docs/"')
    nav_template = nav_template.replace('src="../assets/', 'src="/assets/').replace('src="assets/', 'src="/assets/')
    fonts = next(line for line in homepage.splitlines() if 'fonts.googleapis.com/css2' in line)
    footer = re.search(r'<footer class="footer">.*?</footer>', homepage, re.S)[0]
    footer = re.sub(r'((?:href|src)=")(?:\.\./)?(?=assets/|privacy-policy\.html)', r'\1/', footer)
    hub = home+"docs/"
    help_title = tr("帮助中心","Help center")
    if not lang:
        for image in ("01-records", "02-auto-record", "03-threshold", "04-shortcut"):
            shutil.copyfile(Path("output/onboarding/feature-tour") / f"{image}.png",
                            root / "assets" / f"tour-{image[3:]}-{locale}.png")
    for key in ("01-records","02-settings","03-sites","05-feedback"):
        shutil.copyfile(Path("output/edge-store") / locale / f"{key}-1280x800.png",
                        root / "assets" / f"{key[3:]}-{locale}.png")
    titles = {k:esc(data[2][lang].splitlines()[0]) for k,data in articles.items()}
    build()
    for slug in order:
        group, related, versions = articles[slug]
        body = versions[lang].split("\n",1)[1].strip()
        article, toc = render(body)
        sidebar = "".join(f'<h3>{values[lang]}</h3>' + "".join(
            navlink(k,current=slug) for k in order if articles[k][0]==g) for g,values in groups.items())
        page(href(slug),versions[lang].splitlines()[0],body.splitlines()[0],f'''
<div class="layout">
<nav aria-label="{help_title}">{sidebar}</nav>
<article><h1>{titles[slug]}</h1>{article}
<section class="related"><h2>{tr("相关教程","Related guides")}</h2>{"".join(navlink(k) for k in related)}</section>
</article>
<aside><h3>{tr("本页目录","On this page")}</h3>{toc}</aside></div>''',True)

sitemap = ['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
sitemap.extend(f"  <url><loc>{base}{url}</loc></url>" for url in urls)
(root / "sitemap.xml").write_text("\n".join(sitemap + ["</urlset>", ""]),encoding="utf-8")
print(f"Built {len(urls)-2} help pages")
