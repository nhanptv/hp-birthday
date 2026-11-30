# 🎂 Mini Birthday Greeting Website

A small website built with Python (standard library only; no `pip install` required).

## Structure

```
birthday-mini/
├── app.py              # Python server; reads the config and renders the page
├── build_pages.py      # builds a read-only GitHub Pages snapshot
├── config.json         # name, greeting, letter, candle count, and photo frame names
├── .github/workflows/  # GitHub Pages deployment workflow
├── data/khung.json     # photo frame list (created when you add/edit frames on the website)
├── templates/
│   └── index.html      # HTML page template
└── static/
    ├── style.css       # styling
    ├── script.js       # candle blowing, confetti, and photo uploads
    └── uploads/        # uploaded photos are saved here
```

## Run

Python 3.8 or later is required.

```bash
cd birthday-mini
python app.py
```

Your browser will open `http://localhost:8000` automatically.

Options:

```bash
python app.py --port 5000          # change the port
python app.py --ten "Lan"          # change the name without editing the config
python app.py --no-browser         # don't open the browser automatically
python app.py --local              # allow access only from this computer
```

You can also change the name directly in the URL: `http://localhost:8000/?ten=Lan`

## Publish a Read-Only Version on GitHub Pages

GitHub Pages cannot run the Python server. This project includes a workflow that builds a
read-only snapshot of the configured page, frames, and uploaded photos. Animations, music,
and the photo viewer still work, but visitors cannot upload photos or edit captions.

1. Edit the site locally with `python app.py`. Stop the server after making your changes.
2. Create a GitHub repository and upload the project, including `config.json`,
   `data/khung.json` if it exists, and the photos you want to share in `static/uploads/`.
3. Use `main` as the branch name. In the repository's **Settings → Pages**, set
   **Build and deployment → Source** to **GitHub Actions**.
4. Push to `main` or run **Deploy GitHub Pages** from the **Actions** tab. Once it finishes,
   the site URL appears under **Settings → Pages** and in the deployment job.

For a project repository, the address is typically `https://USERNAME.github.io/REPOSITORY/`.
To update the site, push your updated configuration, frame list, and photos to `main`.
The workflow builds a fresh snapshot on each push.

**Privacy:** Published page content and photos are accessible to anyone with the site URL.
A public repository also exposes its source files and history, including photos you later remove.
Review the content before uploading it. GitHub Pages availability depends on your repository
visibility and GitHub plan.

To build a snapshot locally, run `python build_pages.py`; it creates a new `site` directory.
The output directory must not already exist. Serve it with `python -m http.server 8000 --directory site`
and open `http://localhost:8000`. Choose another output directory with `--output` when rebuilding.
Do not upload the generated `site` directory: the workflow builds it from source.

## Upload Photos

1. Run `python app.py`. The page opens on your computer in **editing mode**.
2. Click a frame in *Our Memories*, or drag and drop a photo into a frame.
   The **"Tải nhiều ảnh" (Upload Multiple Photos)** button lets you select several photos at once: photos fill
   empty frames first, then new frames are added as needed.
   - **Add a photo frame**: click the **"Thêm khung ảnh" (Add photo frame)** + tile at the end of the list (up to 60 frames).
   - **Edit a caption**: click the text or the "Viết chú thích…" placeholder below a photo, edit it,
     then press Enter. Captions are optional; empty captions are hidden when viewing the page.
   - **Delete a frame**: click **"Xoá khung" (Delete frame)** twice to confirm (the photo in the frame is also deleted).
3. Click **"Đổi ảnh nền" (Change background)** to select a background image for the entire page.
4. Click **"Xem như Thủy Tiên" (Preview as Thuy Tien)** to see the clean version (edit buttons and empty frames are hidden).

Photos are automatically resized and converted to JPG on your computer before being uploaded,
so large phone photos and iPhone HEIC photos work too (HEIC requires Safari).

## Use on a Phone or iPad

Your phone or iPad must be on the **same Wi-Fi network** as the computer running `python app.py`.

1. On your computer, click **"Mở trên điện thoại / iPad" (Open on Phone / iPad)** in the toolbar.
2. Open the Camera app on your phone, scan the **"Để tải ảnh lên" (Upload photos)** QR code, then choose photos
   from your library.
3. The **"Gửi Thủy Tiên xem" (Send to Thuy Tien)** QR code is a view-only link that cannot be used to edit, so it's
   safe to share.

The links are also printed in the terminal when the app starts. The photo-upload link has its own
edit token, which changes every time the app is restarted. Anyone opening a link without the token
can only view the page.

Can't access the page from your phone? Make sure both devices are on the same Wi-Fi network, and
allow Python through the firewall if Windows or macOS asks. To use the site only on your computer,
run `python app.py --local`.

## Customize

Open `config.json` and edit:

- `ten_ban`: the birthday person's name
- `nguoi_gui`: the name signed at the end of the letter
- `ngay_sinh`: the birthday shown under the title, as `day/month` (e.g. `30/11`); leave empty to show today's date
- `so_nen`: the number of candles on the cake (1–9)
- `loi_mo_dau`, `thu`, `loi_ket`: the contents of the letter
- `loi_chuc`: the greeting cards
- `ten_goi`: the affectionate name used in the letter
- `khung_anh`: the initial photo frame captions (use `""` for no caption). After you add/edit frames
  on the website, the list is saved to `data/khung.json`; delete that file to restore the list from
  `config.json`.

Save the file and reload the page to see your changes.

## Features

- A cake with lit candles. Click to blow them out: the cake shakes, hearts float up, fireworks go
  off, and "Happy Birthday" music plays automatically.
- A blurred letter that can only be read after blowing out the candles.
- Up to three gallery photos appear in the letter and can be clicked to enlarge.
- Balloons and flower petals float across the page, the name dances, and the title changes color.
- Confetti and fireworks when the page opens and when buttons are clicked.
- Photos and greetings fade in as you scroll down.
- A memory gallery (upload, replace, delete, and click to enlarge photos) and an optional background image.
- Automatically switches between light and dark themes based on your device settings.
