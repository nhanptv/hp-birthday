{
const $ = id => document.getElementById(id);
const stage = $('stage'), cake = $('cake'), letter = $('letter'), hint = $('hint'), blowBtn = $('blow');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);

// ---------- Ngày hôm nay ----------
const d = new Date();
const [bDay, bMonth] = ($('today').dataset.date || '').split('/').map(Number);
const day = bDay || d.getDate(), month = bMonth || d.getMonth() + 1;
$('today').textContent = 'Ngày ' + day + ' tháng ' + month + ' năm ' + d.getFullYear();

// ---------- Chữ tên nhảy múa ----------
const nameEl = $('bigName');
const nameText = nameEl.textContent;
nameEl.textContent = '';
let charIndex = 0;
nameText.split(' ').forEach((word, w) => {
  if (w) nameEl.append(' ');
  const wordEl = document.createElement('span');
  wordEl.className = 'word';
  [...word].forEach(ch => {
    const s = document.createElement('span');
    s.className = 'ch'; s.style.setProperty('--i', charIndex++);
    s.textContent = ch;
    wordEl.appendChild(s);
  });
  nameEl.appendChild(wordEl);
});
nameEl.setAttribute('aria-label', nameText);

// ---------- Bóng bay & cánh hoa ----------
if (!reduce) {
  const sky = $('sky');
  const bc = ['#ff7aa2', '#ffd45c', '#7fd6c2', '#b9a6ff', '#ff9f43'];
  for (let i = 0; i < 9; i++) {
    const b = document.createElement('div');
    b.className = 'balloon';
    b.style.left = (4 + Math.random() * 92) + '%';
    b.style.animationDuration = (14 + Math.random() * 12) + 's';
    b.style.animationDelay = (-Math.random() * 24) + 's';
    const c = bc[i % bc.length];
    b.innerHTML = `<svg viewBox="0 0 60 130"><path d="M30 70 q-6 20 4 34 q8 12 -2 26" fill="none" stroke="#4a2433" stroke-width="1.5"/><ellipse cx="30" cy="34" rx="26" ry="32" fill="${c}" stroke="#4a2433" stroke-width="2.5"/><path d="M26 66 l4 6 l4 -6z" fill="${c}" stroke="#4a2433" stroke-width="2"/><ellipse cx="20" cy="22" rx="5" ry="9" fill="#fff" opacity=".55"/></svg>`;
    sky.appendChild(b);
  }
  for (let i = 0; i < 14; i++) {
    const p = document.createElement('div');
    p.className = 'petal';
    p.style.left = Math.random() * 100 + '%';
    p.style.animationDuration = (9 + Math.random() * 10) + 's';
    p.style.animationDelay = (-Math.random() * 18) + 's';
    p.innerHTML = `<svg viewBox="0 0 14 14"><path d="M7 0 C12 4 12 10 7 14 C2 10 2 4 7 0z" fill="${i % 2 ? '#ffb3c9' : '#ffe08a'}" opacity=".8"/></svg>`;
    sky.appendChild(p);
  }
}

// ---------- Nến ----------
const n = Number(stage.dataset.candles) || 5;
const cols = ['#7fd6c2', '#ffd45c', '#ff7aa2', '#b9a6ff'];
const gap = Math.min(28, 150 / n), start = 260 - (gap * (n - 1)) / 2;
$('candles').innerHTML = Array.from({ length: n }, (_, i) => {
  const x = start + i * gap;
  return `<rect x="${x - 6}" y="70" width="12" height="54" rx="3" fill="${cols[i % cols.length]}" stroke="#4a2433" stroke-width="3"/>
    <path class="flame" d="M${x} 40 q12 16 0 28 q-12 -12 0 -28z" fill="url(#glow)" stroke="#e07b2c" stroke-width="2"/>
    <path class="smoke" d="M${x} 64 q-6 -10 0 -18 q6 -8 0 -16" fill="none" stroke="#9a8a90" stroke-width="3" stroke-linecap="round"/>`;
}).join('');

function hearts(count) {
  if (reduce) return;
  const r = stage.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const h = document.createElement('div');
    h.className = 'heart-fly';
    h.style.left = (r.left + r.width * (0.25 + Math.random() * 0.5)) + 'px';
    h.style.top = (r.top + r.height * 0.3) + 'px';
    h.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
    h.style.animationDelay = (i * 90) + 'ms';
    h.innerHTML = `<svg viewBox="0 0 26 26"><path d="M13 23 C3 16 1 9 5 6 c3 -2 6 -1 8 2 c2 -3 5 -4 8 -2 c4 3 2 10 -8 17z" fill="${i % 2 ? '#ff7aa2' : '#ffd45c'}" stroke="#4a2433" stroke-width="1.5"/></svg>`;
    document.body.appendChild(h);
    setTimeout(() => h.remove(), 2600 + i * 90);
  }
}

let lit = true;
function blow() {
  lit = !lit;
  stage.classList.toggle('out', !lit);
  if (!lit) {
    letter.classList.remove('locked');
    letter.classList.add('opening');
    updateLetterPhotos();
    blowBtn.textContent = 'Thắp nến lại';
    hint.textContent = 'Điều ước đã được gửi đi rồi! Kéo xuống xem ảnh và đọc thư nhé.';
    burst(220); fireworks(5); hearts(12);
    if (!playing) playSong();
  } else {
    letter.classList.remove('opening');
    blowBtn.textContent = 'Thổi nến và ước đi!';
    hint.textContent = 'Nến đã được thắp lại. Ước thêm điều nữa đi!';
  }
}
cake.addEventListener('click', blow);
cake.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); blow(); } });
blowBtn.addEventListener('click', blow);
$('party').addEventListener('click', () => { fireworks(4); burst(120); });

// ---------- Nhạc Happy Birthday (tự tạo bằng WebAudio) ----------
let actx = null, playing = false, stopAt = 0;
const musicBtn = $('music');
const NOTES = { G4: 392, A4: 440, B4: 494, C5: 523, D5: 587, E5: 659, F5: 698, G5: 784 };
const SONG = [['G4',.75],['G4',.25],['A4',1],['G4',1],['C5',1],['B4',2],
              ['G4',.75],['G4',.25],['A4',1],['G4',1],['D5',1],['C5',2],
              ['G4',.75],['G4',.25],['G5',1],['E5',1],['C5',1],['B4',1],['A4',2],
              ['F5',.75],['F5',.25],['E5',1],['C5',1],['D5',1],['C5',3]];
function playSong() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    actx.resume();
    let t = actx.currentTime + 0.1; const beat = 0.42;
    for (const [note, len] of SONG) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'triangle'; o.frequency.value = NOTES[note];
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + len * beat * 0.95);
      o.connect(g).connect(actx.destination);
      o.start(t); o.stop(t + len * beat);
      t += len * beat;
    }
    playing = true; stopAt = t;
    musicBtn.setAttribute('aria-pressed', 'true'); musicBtn.textContent = 'Đang phát nhạc…';
    setTimeout(() => { playing = false; musicBtn.setAttribute('aria-pressed', 'false'); musicBtn.textContent = 'Bật nhạc'; },
      (t - actx.currentTime) * 1000);
  } catch { musicBtn.hidden = true; }
}
musicBtn.addEventListener('click', () => { if (!playing) playSong(); });

// ---------- Pháo giấy & pháo hoa ----------
const cv = $('fx'), ctx = cv.getContext('2d');
let parts = [], running = false;
function size() {
  cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio;
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
}
addEventListener('resize', size); size();
const pal = ['#ff7aa2', '#ffd45c', '#7fd6c2', '#b9a6ff', '#ffffff', '#ff9f43'];
function start_() { if (!running) { running = true; requestAnimationFrame(tick); } }
function burst(count) {
  if (reduce) return;
  for (let k = 0; k < count; k++) {
    const left = k % 2 === 0;
    parts.push({ kind: 'paper', x: left ? 0 : innerWidth, y: innerHeight * 0.7,
      vx: (left ? 1 : -1) * (4 + Math.random() * 9), vy: -(9 + Math.random() * 10),
      w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, r: Math.random() * 6,
      vr: -0.2 + Math.random() * 0.4, c: pal[k % pal.length], life: 0, max: 400 });
  }
  start_();
}
function fireworks(times) {
  if (reduce) return;
  for (let t = 0; t < times; t++) setTimeout(() => {
    const x = innerWidth * (0.15 + Math.random() * 0.7), y = innerHeight * (0.12 + Math.random() * 0.3);
    const c = pal[Math.floor(Math.random() * 5)];
    for (let i = 0; i < 60; i++) {
      const a = (Math.PI * 2 * i) / 60, sp = 2 + Math.random() * 4.5;
      parts.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c, life: 0, max: 70 + Math.random() * 30 });
    }
    start_();
  }, t * 380);
}
function tick() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter(p => p.y < innerHeight + 40 && p.life < p.max);
  for (const p of parts) {
    p.life++;
    if (p.kind === 'spark') {
      p.vy += 0.06; p.vx *= 0.97; p.vy *= 0.97; p.x += p.vx; p.y += p.vy;
      ctx.globalAlpha = 1 - p.life / p.max; ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    } else {
      p.vy += 0.28; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.life / 8)));
      ctx.restore();
    }
  }
  if (parts.length) requestAnimationFrame(tick);
  else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
}
setTimeout(() => { burst(90); fireworks(2); }, 600);

// ---------- Hiện dần khi cuộn ----------
document.querySelectorAll('.slot, .wish').forEach(el => el.style.setProperty('--i', [...el.parentNode.children].indexOf(el)));
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  for (const e of es) if (e.isIntersecting) {
    e.target.classList.add('seen'); io.unobserve(e.target);
    setTimeout(() => e.target.classList.add('done'), 1600);
  }
}, { threshold: 0.12 }) : null;
document.querySelectorAll('.reveal').forEach(el => io ? io.observe(el) : el.classList.add('seen', 'done'));

// ================= Ảnh kỷ niệm & ảnh nền =================
const staticPhotos = window.birthdayStaticPhotos;
let viewing = staticPhotos !== undefined || params.has('xem');
const editKey = params.get('key') || '';
const picker = $('picker'), multiPicker = $('multiPicker'), errBox = $('err'), bgRemove = $('bgRemove');
let target = null, offline = false;
function setViewing(v) {
  viewing = v; document.body.classList.toggle('viewing', v);
  document.querySelectorAll('.slot figcaption').forEach(c => (c.contentEditable = v ? 'false' : 'true'));
}
setViewing(viewing);

function showErr(msg) { errBox.textContent = msg || ''; }

function setSlot(slot, url) {
  if (slot === 'bg') {
    document.body.classList.toggle('has-bg', !!url);
    document.body.style.setProperty('--bg-img', url ? `url("${url}")` : 'none');
    bgRemove.hidden = !url;
    return;
  }
  const fig = document.querySelector(`.slot[data-slot="${slot}"]`);
  if (!fig) return;
  const drop = fig.querySelector('.drop');
  drop.querySelector('img')?.remove();
  fig.classList.toggle('empty', !url);
  drop.classList.toggle('filled', !!url);
  if (url) {
    const img = document.createElement('img');
    img.src = url; img.alt = fig.querySelector('figcaption').textContent;
    drop.appendChild(img);
  }
  updateLetterPhotos();
}
function updateLetterPhotos() {
  const container = $('letterPhotos');
  container.replaceChildren();
  [...document.querySelectorAll('#gallery .slot .drop img')].slice(0, 3).forEach((img, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.disabled = letter.classList.contains('locked');
    button.setAttribute('aria-label', `View photo ${i + 1}`);
    const copy = document.createElement('img');
    copy.src = img.src; copy.alt = img.alt;
    button.appendChild(copy);
    button.addEventListener('click', () => openLb(copy));
    container.appendChild(button);
  });
}
function applyAll(map) {
  document.querySelectorAll('.slot').forEach(f => setSlot(f.dataset.slot, map[f.dataset.slot]));
  setSlot('bg', map.bg);
}

// Thu nhỏ ảnh điện thoại (12MP+) và đổi HEIC → JPG ngay trên máy trước khi gửi
async function prepare(file, maxSide) {
  if (file.type === 'image/gif') return file;
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = url; });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    return await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.88));
  } catch {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return file;
    throw new Error('Không đọc được ảnh này. Nếu là ảnh HEIC, hãy mở trang bằng Safari hoặc đổi sang JPG.');
  }
}

async function upload(slot, file) {
  showErr('');
  if (!file) return;
  if (file.type && !file.type.startsWith('image/')) { showErr('File này không phải ảnh.'); return; }
  const drop = document.querySelector(`.slot[data-slot="${slot}"] .drop`);
  drop?.classList.add('loading');
  try {
    const blob = await prepare(file, slot === 'bg' ? 2400 : 1800);
    if (blob.size > 15 * 1024 * 1024) throw new Error('Ảnh quá lớn, tối đa 15 MB.');
    if (offline) { setSlot(slot, URL.createObjectURL(blob)); showErr('Đang xem không qua server nên ảnh chỉ hiện tạm, chưa được lưu. Hãy chạy python app.py để lưu ảnh.'); return; }
    const res = await fetch(`/api/upload?slot=${slot}`, {
      method: 'POST', headers: { 'Content-Type': blob.type || file.type, 'X-Edit-Key': editKey }, body: blob });
    const data = await res.json();
    if (!res.ok) throw new Error(data.loi || 'Tải ảnh thất bại');
    applyAll(data);
  } catch (e) {
    if (e instanceof TypeError) { offline = true; setSlot(slot, URL.createObjectURL(file)); showErr('Mất kết nối tới server nên ảnh chỉ hiện tạm.'); }
    else showErr(e.message);
  } finally { drop?.classList.remove('loading'); }
}

async function uploadMany(files) {
  const list = [...files];
  const empty = [...document.querySelectorAll('.slot.empty')].map(f => f.dataset.slot);
  for (let i = 0; i < list.length; i++) {
    let slot = empty[i];
    if (slot === undefined) {           // hết khung trống -> tự thêm khung mới
      const fig = await addFrame('');
      if (!fig) break;
      slot = fig.dataset.slot;
    }
    await upload(slot, list[i]);
  }
}

// ---------- Khung ảnh: thêm / sửa chú thích / xoá ----------
const gallery = $('gallery'), addBtn = $('addFrame'), tpl = $('slotTpl');
let localId = 1000;
async function api(path, body) {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Edit-Key': editKey }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json();
  if (!res.ok) throw new Error(data.loi || 'Có lỗi xảy ra');
  return data;
}
const dropLabel = text => text ? 'Tải ảnh: ' + text : 'Tải ảnh';
async function addFrame(caption) {
  showErr('');
  let frame;
  try { frame = offline ? { id: localId++, chu_thich: caption || '' } : await api('/api/frame/add', { chu_thich: caption }); }
  catch (e) { if (e instanceof TypeError) { offline = true; frame = { id: localId++, chu_thich: caption || '' }; } else { showErr(e.message); return null; } }
  const html = tpl.innerHTML.replaceAll('__ID__', String(frame.id));
  const holder = document.createElement('div'); holder.innerHTML = html.trim();
  const fig = holder.firstElementChild;
  fig.querySelector('figcaption').textContent = frame.chu_thich;
  fig.querySelector('.drop').setAttribute('aria-label', dropLabel(frame.chu_thich));
  fig.classList.add('new');
  fig.style.setProperty('--i', 0);
  gallery.insertBefore(fig, addBtn);
  wireSlot(fig);
  return fig;
}
addBtn.addEventListener('click', async () => {
  const fig = await addFrame('');
  if (fig) { fig.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); pick(fig.dataset.slot); }
});

async function saveCaption(fig, text) {
  const slot = fig.dataset.slot;
  fig.querySelector('.drop').setAttribute('aria-label', dropLabel(text));
  const img = fig.querySelector('img'); if (img) img.alt = text;
  updateLetterPhotos();
  if (offline) return;
  try { await api(`/api/frame/update?slot=${slot}`, { chu_thich: text }); } catch (e) { showErr(e.message); }
}

async function deleteFrame(fig) {
  const btn = fig.querySelector('.delframe');
  if (btn.dataset.sure !== '1') {       // bấm lần 2 để xác nhận
    btn.dataset.sure = '1'; btn.textContent = 'Bấm lần nữa để xoá';
    setTimeout(() => { btn.dataset.sure = ''; btn.textContent = 'Xoá khung'; }, 3000);
    return;
  }
  try { if (!offline) applyAll(await api(`/api/frame/delete?slot=${fig.dataset.slot}`)); }
  catch (e) { if (!(e instanceof TypeError)) { showErr(e.message); return; } }
  fig.remove();
  updateLetterPhotos();
}

async function removePhoto(slot) {
  showErr('');
  if (offline) { setSlot(slot, null); return; }
  try {
    const res = await fetch(`/api/delete?slot=${slot}`, { method: 'POST', headers: { 'X-Edit-Key': editKey } });
    const data = await res.json();
    if (!res.ok) throw new Error(data.loi);
    applyAll(data);
  } catch (e) { showErr(e.message || 'Xoá ảnh thất bại'); }
}

function pick(slot) { if (viewing) return; target = slot; picker.value = ''; picker.click(); }
picker.addEventListener('change', () => upload(target, picker.files[0]));
multiPicker.addEventListener('change', () => uploadMany(multiPicker.files));
$('multiBtn').addEventListener('click', () => { multiPicker.value = ''; multiPicker.click(); });
$('bgBtn').addEventListener('click', () => pick('bg'));
bgRemove.addEventListener('click', () => removePhoto('bg'));
if (editKey) $('viewLink').href = '?xem=1';

// ---------- Hộp xem ảnh & hộp QR ----------
const lb = $('lightbox'), lbImg = $('lbImg'), lbCap = $('lbCap'), qrBox = $('qrBox');
let lastFocus = null;
function openBox(box) { lastFocus = document.activeElement; box.classList.add('open'); box.querySelector('button').focus(); }
function closeBoxes() { document.querySelectorAll('.lightbox.open').forEach(b => b.classList.remove('open')); lastFocus?.focus(); }
function openLb(img) { lbImg.src = img.src; lbImg.alt = img.alt; lbCap.textContent = img.alt; openBox(lb); }
$('lbClose').addEventListener('click', closeBoxes);
qrBox.querySelector('[data-close]').addEventListener('click', closeBoxes);
document.querySelectorAll('.lightbox').forEach(b => b.addEventListener('click', e => { if (e.target === b) closeBoxes(); }));
addEventListener('keydown', e => { if (e.key === 'Escape') closeBoxes(); });

function wireSlot(fig) {
  const drop = fig.querySelector('.drop'), cap = fig.querySelector('figcaption');
  const slot = () => fig.dataset.slot;
  const activate = () => { const img = drop.querySelector('img'); img ? openLb(img) : pick(slot()); };
  drop.addEventListener('click', activate);
  drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } });
  fig.querySelector('.change').addEventListener('click', () => pick(slot()));
  fig.querySelector('.remove').addEventListener('click', () => removePhoto(slot()));
  fig.querySelector('.delframe').addEventListener('click', () => deleteFrame(fig));
  drop.addEventListener('dragover', e => { if (!viewing) { e.preventDefault(); drop.classList.add('over'); } });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => {
    e.preventDefault(); drop.classList.remove('over');
    if (viewing) return;
    const files = [...e.dataTransfer.files];
    upload(slot(), files[0]);
    if (files.length > 1) uploadMany(files.slice(1));
  });
  // Sửa chú thích trực tiếp
  let before = cap.textContent;
  cap.addEventListener('focus', () => { before = cap.textContent; });
  cap.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); cap.blur(); } if (e.key === 'Escape') { cap.textContent = before; cap.blur(); } });
  cap.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData.getData('text') || '').slice(0, 80)); });
  cap.addEventListener('blur', () => {
    const text = cap.textContent.replace(/\s+/g, ' ').trim().slice(0, 80);
    cap.textContent = text;
    if (text !== before) saveCaption(fig, text);
  });
  cap.contentEditable = viewing ? 'false' : 'true';
}
document.querySelectorAll('.slot').forEach(wireSlot);

function drawQR(el, text) {
  el.textContent = '';
  if (window.QRCode) new QRCode(el, { text, width: 160, height: 160, correctLevel: QRCode.CorrectLevel.M });
  else el.textContent = 'Không tải được mã QR, hãy dùng link bên dưới.';
}
document.querySelectorAll('.copy').forEach(b => b.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($(b.dataset.for).textContent); b.textContent = 'Đã sao chép!'; }
  catch { b.textContent = 'Hãy chép tay link ở trên'; }
  setTimeout(() => (b.textContent = 'Sao chép link'), 2000);
}));

// ---------- Hỏi server: có quyền sửa không, ảnh đã lưu ----------
if (staticPhotos !== undefined) {
  applyAll(staticPhotos);
} else fetch('/api/info' + (editKey ? '?key=' + encodeURIComponent(editKey) : ''))
  .then(r => { if (!r.ok) throw 0; return r.json(); })
  .then(info => {
    if (!info.sua) setViewing(true);  // link không có mã -> chỉ xem
    if (info.link_sua) {
      $('urlEdit').textContent = info.link_sua; $('urlView').textContent = info.link_xem;
      const phoneBtn = $('phoneBtn'); phoneBtn.hidden = false;
      phoneBtn.addEventListener('click', () => { drawQR($('qrEdit'), info.link_sua); drawQR($('qrView'), info.link_xem); openBox(qrBox); });
    }
    return fetch('/api/photos').then(r => r.json()).then(applyAll);
  })
  .catch(() => { offline = true; });
}
