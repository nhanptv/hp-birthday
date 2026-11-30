"""Mini web chúc mừng sinh nhật.

Chạy:  python app.py
  - Trên máy tính: http://localhost:8000  (chế độ chỉnh sửa, tải ảnh lên)
  - Điện thoại / iPad cùng wifi: quét mã QR trong nút "Mở trên điện thoại" (link có mã chỉnh sửa)
  - Người được chúc: link không có mã -> chỉ xem, không sửa được
Tuỳ chọn: --port 5000  --ten "Lan"  --local (chỉ máy này truy cập)  --no-browser
Chỉ dùng thư viện chuẩn của Python, không cần cài gì thêm.
"""
import argparse
import html
import json
import mimetypes
import re
import secrets
import socket
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from string import Template
from urllib.parse import parse_qs, urlparse

BASE = Path(__file__).resolve().parent
TEMPLATE = BASE / "templates" / "index.html"
STATIC = BASE / "static"
UPLOADS = STATIC / "uploads"
CONFIG = BASE / "config.json"
FRAMES = BASE / "data" / "khung.json"  # danh sách khung ảnh (tạo tự động, sửa được trên web)
LOCK = threading.Lock()

MAX_SIZE = 15 * 1024 * 1024  # 15 MB mỗi ảnh
IMAGE_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"}
SLOT_RE = re.compile(r"^(bg|[0-9]{1,4})$")  # "bg" = ảnh nền, số = mã khung ảnh
MAX_FRAMES = 60
MAX_CAPTION = 80

EDIT_KEY = secrets.token_urlsafe(6)  # mã chỉnh sửa, đổi mỗi lần chạy
STATE = {"port": 8000}


def lan_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))  # không gửi gói tin, chỉ để biết IP trong mạng
            return s.getsockname()[0]
    except OSError:
        return socket.gethostbyname(socket.gethostname())


CAMERA_ICON = (
    '<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3" '
    'stroke-linejoin="round"><rect x="6" y="14" width="36" height="26" rx="6"/><path d="M17 14l3-5h8l3 5"/>'
    '<circle cx="24" cy="27" r="7"/></g></svg>'
)


def load_config(overrides: dict) -> dict:
    cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
    cfg.update({k: v for k, v in overrides.items() if v})
    return cfg


def load_frames(cfg: dict) -> list:
    if FRAMES.exists():
        return json.loads(FRAMES.read_text(encoding="utf-8"))
    return [{"id": i, "chu_thich": c} for i, c in enumerate(cfg.get("khung_anh", []))]


def save_frames(frames: list):
    FRAMES.parent.mkdir(parents=True, exist_ok=True)
    FRAMES.write_text(json.dumps(frames, ensure_ascii=False, indent=2), encoding="utf-8")


def clean_caption(text) -> str:
    return " ".join(str(text or "").split())[:MAX_CAPTION]


def render_slot(slot_id, caption: str) -> str:
    e = html.escape
    label = f"Tải ảnh: {caption}" if caption else "Tải ảnh"
    return f'''<figure class="slot empty" data-slot="{slot_id}">
  <div class="drop" tabindex="0" role="button" aria-label="{e(label)}">
    <span class="ph">{CAMERA_ICON}Bấm hoặc kéo ảnh vào đây</span>
  </div>
  <figcaption>{e(caption)}</figcaption>
  <div class="acts edit-only"><button type="button" class="ghost change">Đổi ảnh</button><button type="button" class="ghost remove">Xoá ảnh</button><button type="button" class="ghost delframe" aria-label="Xoá khung này">Xoá khung</button></div>
</figure>'''


def find_photo(slot: str):
    for f in UPLOADS.glob(f"{slot}.*"):
        return f
    return None


def list_photos() -> dict:
    UPLOADS.mkdir(parents=True, exist_ok=True)
    return {f.stem: f"/static/uploads/{f.name}?v={int(f.stat().st_mtime)}" for f in UPLOADS.iterdir()
            if f.is_file() and SLOT_RE.match(f.stem)}


def render(cfg: dict) -> str:
    e = html.escape
    letter = "\n".join(f"<p>{e(p)}</p>" for p in cfg.get("thu", []))
    wishes = "\n".join(
        f'<article class="wish"><h3>{e(w["tieu_de"])}</h3><p>{e(w["noi_dung"])}</p></article>'
        for w in cfg.get("loi_chuc", [])
    )
    slots = "\n".join(render_slot(f["id"], f["chu_thich"]) for f in load_frames(cfg))
    candles = max(1, min(int(cfg.get("so_nen", 5)), 9))
    return Template(TEMPLATE.read_text(encoding="utf-8")).safe_substitute(
        ten_ban=e(cfg.get("ten_ban", "bạn thân của tớ")),
        ten_goi=e(cfg.get("ten_goi") or cfg.get("ten_ban", "cậu")),
        nguoi_gui=e(cfg.get("nguoi_gui", "")),
        loi_mo_dau=e(cfg.get("loi_mo_dau", "")),
        thu=letter,
        loi_ket=e(cfg.get("loi_ket", "")),
        loi_chuc=wishes,
        khung_anh=slots,
        khung_mau=render_slot("__ID__", ""),
        so_nen=candles,
        ngay_sinh=e(cfg.get("ngay_sinh", "")),
        icon_camera=CAMERA_ICON,
    )


def make_handler(overrides: dict):
    class Handler(BaseHTTPRequestHandler):
        def _send(self, code, body: bytes, ctype: str):
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def _json(self, code, data):
            self._send(code, json.dumps(data, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")

        def _can_edit(self, url=None) -> bool:
            if self.client_address[0] in ("127.0.0.1", "::1"):
                return True
            key = self.headers.get("X-Edit-Key") or (parse_qs(url.query).get("key", [""])[0] if url else "")
            return secrets.compare_digest(key, EDIT_KEY)

        def _slot(self, url):
            slot = parse_qs(url.query).get("slot", [""])[0]
            return slot if SLOT_RE.match(slot) else None

        def do_GET(self):
            url = urlparse(self.path)
            if url.path in ("/", "/index.html"):
                q = {k: v[0] for k, v in parse_qs(url.query).items()}
                cfg = load_config({**overrides, "ten_ban": q.get("ten") or overrides.get("ten_ban")})
                self._send(200, render(cfg).encode("utf-8"), "text/html; charset=utf-8")
                return
            if url.path == "/api/info":
                can = self._can_edit(url)
                info = {"sua": can}
                if can:
                    base = f"http://{lan_ip()}:{STATE['port']}"
                    info.update(link_sua=f"{base}/?key={EDIT_KEY}", link_xem=f"{base}/?xem=1")
                self._json(200, info)
                return
            if url.path == "/api/photos":
                self._json(200, list_photos())
                return
            if url.path.startswith("/static/"):
                f = (STATIC / url.path[len("/static/"):]).resolve()
                if f.is_file() and STATIC in f.parents:
                    ctype = mimetypes.guess_type(f.name)[0] or "application/octet-stream"
                    self._send(200, f.read_bytes(), ctype)
                    return
            self._send(404, "Không tìm thấy trang".encode("utf-8"), "text/plain; charset=utf-8")

        def _body_json(self) -> dict:
            size = int(self.headers.get("Content-Length") or 0)
            if not 0 < size <= 10_000:
                return {}
            try:
                return json.loads(self.rfile.read(size).decode("utf-8"))
            except (ValueError, UnicodeDecodeError):
                return {}

        def do_POST(self):
            url = urlparse(self.path)
            if not self._can_edit():
                self._json(403, {"loi": "Link này chỉ để xem. Hãy quét mã QR chỉnh sửa trên máy tính."})
                return

            # ----- Khung ảnh: thêm / đổi chú thích / xoá -----
            if url.path == "/api/frame/add":
                caption = clean_caption(self._body_json().get("chu_thich"))
                with LOCK:
                    frames = load_frames(load_config({}))
                    if len(frames) >= MAX_FRAMES:
                        self._json(400, {"loi": f"Tối đa {MAX_FRAMES} khung ảnh"})
                        return
                    new = {"id": max((f["id"] for f in frames), default=-1) + 1, "chu_thich": caption}
                    frames.append(new)
                    save_frames(frames)
                self._json(200, new)
                return

            slot = self._slot(url)
            if slot is None:
                self._json(400, {"loi": "Khung ảnh không hợp lệ"})
                return

            if url.path == "/api/frame/update":
                caption = clean_caption(self._body_json().get("chu_thich"))
                with LOCK:
                    frames = load_frames(load_config({}))
                    for f in frames:
                        if str(f["id"]) == slot:
                            f["chu_thich"] = caption
                    save_frames(frames)
                self._json(200, {"id": int(slot), "chu_thich": caption})
                return

            if url.path == "/api/frame/delete":
                with LOCK:
                    frames = [f for f in load_frames(load_config({})) if str(f["id"]) != slot]
                    save_frames(frames)
                    old = find_photo(slot)
                    if old:
                        old.unlink()
                self._json(200, list_photos())
                return

            # ----- Ảnh: tải lên / xoá -----
            if url.path == "/api/upload":
                ctype = (self.headers.get("Content-Type") or "").split(";")[0].strip().lower()
                size = int(self.headers.get("Content-Length") or 0)
                if ctype not in IMAGE_TYPES:
                    self._json(400, {"loi": "Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF"})
                    return
                if not 0 < size <= MAX_SIZE:
                    self._json(413, {"loi": "Ảnh quá lớn (tối đa 15 MB)"})
                    return
                data = self.rfile.read(size)
                with LOCK:
                    UPLOADS.mkdir(parents=True, exist_ok=True)
                    old = find_photo(slot)
                    if old:
                        old.unlink()
                    (UPLOADS / f"{slot}{IMAGE_TYPES[ctype]}").write_bytes(data)
                self._json(200, list_photos())
                return
            if url.path == "/api/delete":
                with LOCK:
                    old = find_photo(slot)
                    if old:
                        old.unlink()
                self._json(200, list_photos())
                return
            self._json(404, {"loi": "Không tìm thấy"})

        def log_message(self, fmt, *args):
            print("  ", self.address_string(), fmt % args)

    return Handler


def main():
    ap = argparse.ArgumentParser(description="Mini web chúc mừng sinh nhật")
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--local", action="store_true", help="Chỉ cho máy này truy cập (tắt điện thoại/iPad)")
    ap.add_argument("--ten", help="Tên người được chúc (ghi đè config.json)")
    ap.add_argument("--no-browser", action="store_true", help="Không tự mở trình duyệt")
    args = ap.parse_args()

    UPLOADS.mkdir(parents=True, exist_ok=True)
    STATE["port"] = args.port
    host = "127.0.0.1" if args.local else "0.0.0.0"
    server = ThreadingHTTPServer((host, args.port), make_handler({"ten_ban": args.ten}))
    link = f"http://localhost:{args.port}"
    print(f"🎂 Trang sinh nhật đang chạy tại {link}   (Ctrl+C để dừng)")
    if not args.local:
        ip = lan_ip()
        print(f"   📱 Điện thoại/iPad chỉnh sửa (cùng wifi): http://{ip}:{args.port}/?key={EDIT_KEY}")
        print(f"   👀 Link chỉ xem cho người được chúc:     http://{ip}:{args.port}/?xem=1")
    if not args.no_browser:
        webbrowser.open(link)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nTạm biệt!")


if __name__ == "__main__":
    main()
