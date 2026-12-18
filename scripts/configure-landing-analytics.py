"""Enable Umami Cloud in the deployment checkout only."""
import os
from pathlib import Path
from uuid import UUID


website_id = str(UUID(os.environ["UMAMI_WEBSITE_ID"].strip()))
tracker = (
    '<script defer src="https://cloud.umami.is/script.js" '
    f'data-website-id="{website_id}" data-domains="video-tracker.ankkaya.top" '
    'data-exclude-hash="true" data-do-not-track="true"></script>'
    '\n  <script defer src="/referrals.js"></script>'
)
notices = {
    "index.html": "本站使用 Umami 统计访问量、访问来源和安装入口点击。",
    "en/index.html": "This site uses Umami to measure page views, referrals and installation link clicks.",
}
for folder in ("docs", "guides", "en/docs", "en/guides"):
    for file in (Path("landing") / folder).rglob("index.html"):
        notices[file.relative_to("landing").as_posix()] = notices["en/index.html" if folder.startswith("en/") else "index.html"]
for page, notice in notices.items():
    path = Path("landing") / page
    html = path.read_text(encoding="utf-8")
    if html.count("</head>") != 1 or html.count("</footer>") != 1:
        raise ValueError(f"Unexpected landing page structure in {path}")
    html = html.replace("</head>", f"  {tracker}\n</head>")
    html = html.replace("</footer>", f'  <p class="container">{notice}</p>\n  </footer>')
    path.write_text(html, encoding="utf-8")
