import unittest
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

from sitemap_dates import revisions, write_sitemap


class SitemapDates(unittest.TestCase):
    def test_incremental_build(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            a, b = "https://example.org/", "https://example.org/en/"
            (root / "en").mkdir()
            page = root / "index.html"
            sitemap = root / "sitemap.xml"
            old = root / "previous.xml"
            image = root / "shot.png"
            image.write_bytes(b"initial")
            template = ('<title>Test</title><meta name="description" content="Guide">'
                        '<main><script type="application/json">[]</script>'
                        '<p>Text</p><a href="/en/">Link</a></main><footer>2025</footer>')
            page.write_text(template)
            (root / "en/index.html").write_text(template)
            def build(hour, urls=(a, b), previous=None):
                write_sitemap(root, urls, previous, datetime(2026, 1, 1, hour, tzinfo=timezone.utc))
                return {url: stamp for url, (_, stamp) in revisions(sitemap).items()}

            initial = build(1)
            old.write_bytes(sitemap.read_bytes())
            page.write_text(template.replace("2025", "2026").replace("[]", "[1]"))
            self.assertEqual(initial, build(2))
            self.assertEqual(old.read_bytes(), sitemap.read_bytes())
            for before, after in (("Text", "Edited"), ("Test", "Title"), ("Guide", "Summary"),
                                  ("/en/", "/docs/"), ("Text", '<img src="/shot.png">')):
                page.write_text(template.replace(before, after))
                changed = build(3, previous=old)
                self.assertNotEqual(initial[a], changed[a])
                self.assertEqual(initial[b], changed[b])
            image.write_bytes(b"replacement")
            self.assertNotEqual(changed[a], build(4)[a])
            self.assertEqual(set(build(5, [a])), {a})
            self.assertNotEqual(initial[b], build(6)[b])
            self.assertEqual(initial[b], build(7, previous=old)[b])


if __name__ == "__main__":
    unittest.main()
