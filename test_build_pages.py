import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import app
import build_pages


class PagesBuildTests(unittest.TestCase):
    def test_build_uses_saved_frames_and_relative_photo_urls(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            uploads = root / "uploads"
            uploads.mkdir()
            (uploads / "7.jpg").write_bytes(b"photo")
            (uploads / "bg.png").write_bytes(b"background")
            (uploads / "9.jpg").write_bytes(b"unused")
            frames = root / "frames.json"
            frames.write_text(json.dumps([{"id": 7, "chu_thich": "Saved caption"}]), encoding="utf-8")
            output = root / "site"

            with patch.object(app, "UPLOADS", uploads), patch.object(app, "FRAMES", frames):
                build_pages.build(output)

            page = (output / "index.html").read_text(encoding="utf-8")
            self.assertIn('<body class="viewing">', page)
            self.assertIn("Saved caption", page)
            self.assertIn('"7": "static/uploads/7.jpg"', page)
            self.assertIn('"bg": "static/uploads/bg.png"', page)
            self.assertIn('href="static/style.css"', page)
            self.assertIn('src="static/script.js"', page)
            self.assertNotIn('src="/static/', page)
            self.assertEqual((output / "static" / "uploads" / "7.jpg").read_bytes(), b"photo")
            self.assertFalse((output / "static" / "uploads" / "9.jpg").exists())
            with self.assertRaises(FileExistsError):
                build_pages.build(output)

    def test_rejects_multiple_photos_for_a_slot(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            uploads = root / "uploads"
            uploads.mkdir()
            (uploads / "0.jpg").write_bytes(b"one")
            (uploads / "0.png").write_bytes(b"two")
            with patch.object(app, "UPLOADS", uploads), patch.object(app, "FRAMES", root / "missing.json"):
                with self.assertRaisesRegex(ValueError, "Multiple photos"):
                    build_pages.build(root / "site")
            self.assertFalse((root / "site").exists())


if __name__ == "__main__":
    unittest.main()
