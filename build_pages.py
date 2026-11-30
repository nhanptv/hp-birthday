"""Build a read-only snapshot for GitHub Pages."""

import argparse
import json
import shutil
from pathlib import Path
from urllib.parse import quote

import app


def build(output: Path) -> None:
    cfg = app.load_config({})
    frame_ids = {str(frame["id"]) for frame in app.load_frames(cfg)}
    photos = {}
    if app.UPLOADS.exists():
        for photo in sorted(app.UPLOADS.iterdir()):
            if not photo.is_file() or photo.stem not in frame_ids | {"bg"}:
                continue
            if photo.suffix.lower() not in app.IMAGE_TYPES.values():
                continue
            if photo.stem in photos:
                raise ValueError(f"Multiple photos found for slot {photo.stem}")
            photos[photo.stem] = photo

    page = app.render(cfg)
    page = page.replace('href="/static/style.css"', 'href="static/style.css"')
    photo_urls = {slot: "static/uploads/" + quote(photo.name) for slot, photo in photos.items()}
    data = json.dumps(photo_urls, ensure_ascii=True).replace("<", "\\u003c")
    page = page.replace(
        '<script src="/static/script.js"></script>',
        f'<script>window.birthdayStaticPhotos = {data};</script>\n'
        '<script src="static/script.js"></script>',
    )
    page = page.replace("<body>", '<body class="viewing">')

    output.mkdir(parents=True, exist_ok=False)
    static = output / "static"
    static.mkdir()
    shutil.copy2(app.STATIC / "style.css", static / "style.css")
    shutil.copy2(app.STATIC / "script.js", static / "script.js")
    if photos:
        uploads = static / "uploads"
        uploads.mkdir()
        for photo in photos.values():
            shutil.copy2(photo, uploads / photo.name)
    (output / "index.html").write_text(page, encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path("site"), help="New output directory (must not exist)")
    args = parser.parse_args()
    build(args.output)
