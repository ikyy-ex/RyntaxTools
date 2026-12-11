/* =====================================================================
   TOOL BARU — tambahkan tool di file ini saja.
   Cukup salin salah satu contoh, ubah isinya. Tool otomatis muncul di
   Search, kategori, favorit, dll.
   Jangan ubah js/app.js atau js/fitur.js.

   Field: id, name, category, description, keywords, badge, icon, mount(root)
   Helper app yang boleh dipakai: Util.$, Util.$$, Util.fmt, Util.toast, Util.copy

   ISI FILE INI (10 tool):
     1. stabilizer-video     (Media)      Stabilkan video goyang
     2. latihan-tinggi-badan (Fitness)    Latihan peninggi badan + model 3D
     3. pembesar-otot        (Fitness)    Latihan pembesar otot + model 3D
     4. pengurus-badan       (Fitness)    Latihan pengurus badan + model 3D
     5. untung-rugi          (Calculators) Penghitung untung & rugi
     6. perbaiki-chord       (Music)      Perbaiki / transpose chord gitar
     7. sketsa-gambar        (Creative)   Ubah gambar apa saja jadi sketsa
     8. pembuat-sticker      (Creative)   Stiker foto: editor geser/cubit + tulis kata, pack WhatsApp (APK)
     9. sticker-suara        (Creative)   Video -> stiker animasi + tulis kata, audio, MP4, pack WhatsApp (APK)
    10. cek-nomor-sim        (Utilities)  Cek operator & validitas nomor kartu SIM
   Model 3D memakai Three.js: dipakai yang sudah ada di halaman, kalau belum
   ada otomatis dimuat dari cdnjs (butuh internet saat pertama kali).
   ===================================================================== */
(function () {
'use strict';
const TBX = globalThis.TBX = globalThis.TBX || {};
const PI = Math.PI;

/* ---------- helper umum ---------- */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (n, d = 1) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: d });
const rp = n => (n < 0 ? '-Rp ' : 'Rp ') + Math.round(Math.abs(n)).toLocaleString('id-ID');
const toast = m => { try { (window.Util && Util.toast) ? Util.toast(m) : console.log(m); } catch (e) { } };
const stats = a => '<div class="tb-grid">' + a.map(([k, v]) => `<div class="tb-stat"><span>${k}</span><b>${v}</b></div>`).join('') + '</div>';
function downloadWeb(blob, name) {
  const u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = name; a.setAttribute('data-rt-web', '1'); document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
/* Di APK (WebView) <a download> dari blob sering diam-diam gagal -> simpan lewat plugin native bila ada */
function download(blob, name) {
  if (window.RxSave) { window.RxSave.save(blob, name); return; }   /* dialog "Simpan ke…" (js/rx-save.js) */
  const W = TBX.WAN;
  if (W && W.ok()) {
    W.blobB64(blob).then(data => W.call('saveFile', { name, mime: blob.type || 'application/octet-stream', data }))
      .then(r => toast('Tersimpan di ' + ((r && r.where) || 'folder Download') + ': ' + name))
      .catch(() => downloadWeb(blob, name));   /* APK lama tanpa saveFile */
    return;
  }
  downloadWeb(blob, name);
}
function loadImage(file) {
  return new Promise((ok, no) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { URL.revokeObjectURL(u); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(u); no(new Error('Gambar tidak bisa dibaca')); };
    img.src = u;
  });
}
function css() {
  if (document.getElementById('tb-css')) return;
  const s = document.createElement('style'); s.id = 'tb-css';
  s.textContent = `
.tb-card{background:rgba(127,127,127,.12);border:1px solid rgba(127,127,127,.25);border-radius:14px;padding:12px;margin-top:12px}
.tb-btn{background:#73777d;color:#fff;border:0;border-radius:10px;padding:10px 14px;font-weight:600;cursor:pointer;font-size:14px}
.tb-btn:disabled{opacity:.45;cursor:not-allowed}
.tb-btn.alt{background:rgba(127,127,127,.28);color:inherit}
.tb-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.tb-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}
.tb-lbl{display:block;font-size:12px;font-weight:600;margin:8px 0 4px;opacity:.85}
.tb-chip{border:1px solid rgba(127,127,127,.35);background:rgba(127,127,127,.12);border-radius:999px;padding:6px 12px;font-size:13px;white-space:nowrap;cursor:pointer;color:inherit}
.tb-chip.on{background:#73777d;border-color:#73777d;color:#fff}
.tb-scroll{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px}
.tb-stat{background:rgba(127,127,127,.12);border-radius:12px;padding:10px 12px}
.tb-stat span{display:block;font-size:12px;opacity:.7}.tb-stat b{font-size:17px}
.tb-note{font-size:12px;opacity:.75;line-height:1.5;margin-top:8px}
.tb-view{width:100%;border-radius:14px;overflow:hidden;background:linear-gradient(#262a2d,#15191c);touch-action:none;position:relative}
.tb-view canvas{display:block;width:100%}
.tb-chk{background-color:#fff;background-image:linear-gradient(45deg,#0002 25%,transparent 25%),linear-gradient(-45deg,#0002 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#0002 75%),linear-gradient(-45deg,transparent 75%,#0002 75%);background-size:16px 16px;background-position:0 0,0 8px,8px -8px,-8px 0}
.tb-pre{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;white-space:pre;overflow-x:auto;line-height:1.55}
.tb-ch{color:#a9adb1;font-weight:700}
.tb-good{color:#888c92}.tb-bad{color:#75797f}
input[type=range].tb-rng{width:100%}
.st-dot{width:28px;height:28px;border-radius:50%;border:2px solid rgba(127,127,127,.55);cursor:pointer;padding:0;flex:none}
.st-dot.on{outline:3px solid #73777d;outline-offset:2px}
textarea.tb-ta{width:100%;min-height:170px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px}
.sv2{display:flex;flex-direction:column;gap:14px}
.sv2 .sv-hero{display:flex;gap:14px;align-items:center;padding:16px;border-radius:20px;background:linear-gradient(135deg,rgba(115,119,125,.28),rgba(127,131,137,.18));border:1px solid rgba(150,154,159,.35)}
.sv2 .sv-hero-ic{flex:none;width:50px;height:50px;border-radius:16px;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#73777d,#7f8389);box-shadow:0 8px 20px rgba(115,119,125,.4)}
.sv2 .sv-hero h3{margin:0;font-size:18px;font-weight:800;letter-spacing:.2px}
.sv2 .sv-hero p{margin:3px 0 0;font-size:13px;opacity:.78;line-height:1.45}
.sv2 .sv-sec{background:rgba(127,127,127,.09);border:1px solid rgba(127,127,127,.22);border-radius:20px;padding:16px}
.sv2 .sv-sh{display:flex;gap:12px;align-items:center;margin-bottom:12px}
.sv2 .sv-sh b{display:block;font-size:15px}
.sv2 .sv-sh small{display:block;font-size:12px;opacity:.68;margin-top:2px}
.sv2 .sv-n{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:14px;color:#fff;background:linear-gradient(135deg,#73777d,#7f8389)}
.sv2 .sv-canvas{width:100%;max-width:340px;margin:12px auto 0;border-radius:16px;overflow:hidden;box-shadow:0 10px 28px rgba(0,0,0,.35)}
.sv2 .field{border-radius:12px;min-height:44px;box-sizing:border-box}
.sv2 .tb-lbl{font-size:11px;letter-spacing:.6px;text-transform:uppercase;opacity:.72;margin:10px 0 6px}
.sv2 .tb-lbl b{opacity:1;color:#b9bcc0}
.sv2 input[type=range].tb-rng{accent-color:#7a7e84;height:28px}
.sv2 .tb-chip{padding:8px 14px}
.sv2 .tb-btn{border-radius:14px;padding:12px 18px;min-height:44px;transition:transform .12s,filter .12s}
.sv2 .tb-btn:active:not(:disabled){transform:scale(.97)}
.sv2 .sv-primary{background:linear-gradient(135deg,#73777d,#7a7e84);box-shadow:0 6px 18px rgba(115,119,125,.38)}
.sv2 .sv-actions{display:flex;gap:10px;flex-wrap:wrap}
.sv2 .sv-actions .tb-btn{flex:1 1 150px}
.sv2 .sv-actions .sv-primary{flex:2 1 200px}
.sv2 .sv-pgw{height:8px;border-radius:99px;background:rgba(127,127,127,.25);overflow:hidden}
.sv2 #sv-pg{height:100%;width:0;background:linear-gradient(90deg,#73777d,#7f8389);transition:width .2s}
.sv2 .sv-info{margin:0;text-align:center;font-size:13px;opacity:.85;min-height:0}
.sv2 .sv-info:empty{display:none}
.sv2 .sv-foot{margin:0;text-align:center;font-size:12px;opacity:.65;line-height:1.55}
.sv2 .tb-card{border-radius:20px;padding:16px;margin-top:0;background:rgba(127,127,127,.09);border-color:rgba(127,127,127,.22)}
.sv2 #sv-res{display:flex;flex-direction:column;gap:14px}
.sv2 .sv-done-h{display:flex;align-items:center;gap:10px;margin-bottom:12px;font-size:16px}
.sv2 .sv-ok{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:#888c92;color:#fff;font-size:14px;font-weight:800}
.sv2 .sv-done-b{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}
.sv2 .sv-stage{width:180px;flex:none;border-radius:16px;overflow:hidden;box-shadow:0 8px 22px rgba(0,0,0,.3)}
.sv2 .sv-stage img{width:100%;display:block}
.sv2 .sv-done-i{flex:1;min-width:160px;display:flex;flex-direction:column;gap:8px;align-items:flex-start}
.sv2 .sv-pill{display:inline-block;padding:5px 11px;border-radius:999px;font-size:12px;background:rgba(115,119,125,.18);border:1px solid rgba(150,154,159,.3)}
.sv2 .sv-done-i .tb-btn{margin-top:6px}
`;
  document.head.appendChild(s);
}

/* =====================================================================
   1. STABILIZER VIDEO
   Dua tahap:
   (1) ANALISIS  - tiap 1/30 detik video dibuka (seek), gerak kamera antar
       frame diukur (block matching kasar-ke-halus + sub-pixel).
   (2) RENDER    - jalur kamera dihaluskan (Gaussian, dua arah waktu), lalu
       setiap frame digeser sebesar selisih jalur asli vs jalur halus dan
       di-zoom secukupnya agar tepi hitam tidak muncul. Direkam ulang
       (video + audio asli) dengan MediaRecorder.
   ===================================================================== */
function sadSearch(a, b, w, h, R, cx, cy, step) {
  /* cari (ox,oy) di sekitar (cx,cy) agar b(x,y) ~ a(x+ox,y+oy); kembalikan [ox,oy] sub-pixel */
  const N = 2 * R + 1, grid = new Float64Array(N * N), M = R + Math.ceil(Math.max(Math.abs(cx), Math.abs(cy))) + 1;
  let best = 1e30, bi = 0;
  for (let oy = -R; oy <= R; oy++) for (let ox = -R; ox <= R; ox++) {
    const px = cx + ox, py = cy + oy; let s = 0;
    for (let y = M; y < h - M; y += step) {
      const rb = y * w, ra = (y + py) * w + px;
      for (let x = M; x < w - M; x += step) { const d = b[rb + x] - a[ra + x]; s += d < 0 ? -d : d; }
    }
    const gi = (oy + R) * N + (ox + R); grid[gi] = s;
    if (s < best) { best = s; bi = gi; }
  }
  const bx = bi % N, by = (bi / N) | 0, g = (x, y) => grid[y * N + x];
  let sx = 0, sy = 0;
  if (bx > 0 && bx < N - 1) { const l = g(bx - 1, by), c = g(bx, by), r = g(bx + 1, by), den = l + r - 2 * c; if (den > 0) sx = clamp((l - r) / (2 * den), -.5, .5); }
  if (by > 0 && by < N - 1) { const l = g(bx, by - 1), c = g(bx, by), r = g(bx, by + 1), den = l + r - 2 * c; if (den > 0) sy = clamp((l - r) / (2 * den), -.5, .5); }
  return [cx + bx - R + sx, cy + by - R + sy];
}
function down2(g, w, h) {
  const w2 = w >> 1, h2 = h >> 1, o = new Uint8Array(w2 * h2);
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const i = 2 * y * w + 2 * x; o[y * w2 + x] = (g[i] + g[i + 1] + g[i + w] + g[i + w + 1]) >> 2; }
  return o;
}
/* gerak a -> b pada resolusi (sw x sh): b(x) ~ a(x+o). Kasar (1/4) lalu halus. */
function motion(a, b, sw, sh) {
  const a2 = down2(a, sw, sh), b2 = down2(b, sw, sh), w2 = sw >> 1, h2 = sh >> 1;
  const a4 = down2(a2, w2, h2), b4 = down2(b2, w2, h2), w4 = w2 >> 1, h4 = h2 >> 1;
  const c4 = sadSearch(a4, b4, w4, h4, 7, 0, 0, 1);
  const c2 = sadSearch(a2, b2, w2, h2, 2, Math.round(c4[0] * 2), Math.round(c4[1] * 2), 1);
  return sadSearch(a, b, sw, sh, 2, Math.round(c2[0] * 2), Math.round(c2[1] * 2), 2);
}
TBX.motion = motion;

function pickRecorder(withAudio) {
  if (!window.MediaRecorder) return null;
  const a = withAudio ? ',mp4a.40.2' : '', o = withAudio ? ',opus' : '';
  /* H.264 dulu (diputar di semua galeri/HP), lalu WebM; 'video/mp4' polos terakhir karena Chrome memilih VP9 di dalamnya */
  const list = ['video/mp4;codecs=avc1.640028' + a, 'video/mp4;codecs=avc1' + a, 'video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp9' + o, 'video/webm;codecs=vp8' + o, 'video/webm', 'video/mp4'];
  const mime = list.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } });
  return mime ? { mime, ext: mime.includes('mp4') ? 'mp4' : 'webm', type: mime.split(';')[0] } : null;
}
TBX.pickRecorder = pickRecorder;
function seekTo(v, t) {
  /* pindah ke waktu t dan tunggu sampai frame BARU benar-benar siap digambar */
  t = clamp(t, 0, Math.max(0, (v.duration || 0) - 0.001));
  return new Promise(ok => {
    if (Math.abs(v.currentTime - t) < 0.0005 && v.readyState >= 2) return ok();
    let fin = false, t2 = 0;
    const done = () => { if (fin) return; fin = true; clearTimeout(tm); clearTimeout(t2); v.removeEventListener('seeked', onSeeked); ok(); };
    const tm = setTimeout(done, 3000);
    const onSeeked = () => {
      if (v.requestVideoFrameCallback) { v.requestVideoFrameCallback(() => done()); t2 = setTimeout(done, 120); }
      else t2 = setTimeout(done, 40);
    };
    v.addEventListener('seeked', onSeeked); v.currentTime = t;
  });
}
TBX.seekTo = seekTo;
function gaussSmooth(arr, sigma) {
  const n = arr.length, r = Math.ceil(sigma * 3), k = [];
  for (let i = -r; i <= r; i++) k.push(Math.exp(-(i * i) / (2 * sigma * sigma)));
  const o = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0, w = 0;
    for (let j = -r; j <= r; j++) { const p = i + j; if (p < 0 || p >= n) continue; s += arr[p] * k[j + r]; w += k[j + r]; }
    o[i] = s / w;
  }
  return o;
}

registerTool({
  id: 'stabilizer-video', name: 'Stabilizer Video', category: 'Media', badge: 'BARU',
  description: 'Stabilkan video yang goyang atau bergetar langsung di browser, tanpa upload.',
  keywords: 'stabilizer video stabilisasi goyang getar anti shake kamera tangan stabil',
  icon: '<path d="M4 8V6a2 2 0 0 1 2-2h2"/><path d="M16 4h2a2 2 0 0 1 2 2v2"/><path d="M20 16v2a2 2 0 0 1-2 2h-2"/><path d="M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/>',
  mount(root) {
    css();
    root.innerHTML = `
    <div class="tb-card" style="margin-top:0">
      <label class="tb-lbl">Pilih video</label>
      <input id="sv-file" type="file" accept="video/*" class="field">
      <div class="tb-grid">
        <div><label class="tb-lbl">Kekuatan stabilisasi: <b id="sv-s-o">7</b></label><input id="sv-s" class="tb-rng" type="range" min="1" max="10" value="7"></div>
        <div><label class="tb-lbl">Zoom / crop tepi (minimum): <b id="sv-z-o">6</b>%</label><input id="sv-z" class="tb-rng" type="range" min="0" max="25" value="6"></div>
      </div>
      <div class="tb-row" style="margin-top:12px"><button id="sv-go" class="tb-btn" disabled>Mulai Stabilkan</button><span id="sv-st" class="tb-note" style="margin:0">Pilih video dulu.</span></div>
      <div style="height:6px;border-radius:6px;background:rgba(127,127,127,.25);margin-top:10px;overflow:hidden"><div id="sv-bar" style="height:100%;width:0;background:#6366f1"></div></div>
    </div>
    <div class="tb-card"><canvas id="sv-cv" style="width:100%;border-radius:10px;background:#000;display:none"></canvas><div id="sv-res"></div></div>`;
    const q = s => root.querySelector(s);
    let url = null, running = false, stopNow = null, fileName = 'video';
    const go = q('#sv-go'), st = q('#sv-st'), bar = q('#sv-bar');
    q('#sv-s').oninput = e => q('#sv-s-o').textContent = e.target.value;
    q('#sv-z').oninput = e => q('#sv-z-o').textContent = e.target.value;
    q('#sv-file').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(f); fileName = f.name.replace(/\.[^.]+$/, ''); go.disabled = false; st.textContent = f.name; q('#sv-res').innerHTML = ''; bar.style.width = '0';
    };
    go.onclick = async () => {
      if (running) { stopNow && stopNow(); return; }
      try { await run(); } catch (err) { running = false; go.textContent = 'Mulai Stabilkan'; st.textContent = 'Gagal: ' + err.message; }
    };

    async function run() {
      const strength = +q('#sv-s').value, userZoom = +q('#sv-z').value / 100;
      const rc = pickRecorder(true) || pickRecorder(false);
      if (!rc) throw new Error('Browser ini tidak mendukung perekaman video (MediaRecorder)');

      const v = document.createElement('video'); v.src = url; v.playsInline = true; v.preload = 'auto'; v.muted = false;
      let ac = null, audioTracks = [];
      try {
        const AC = window.AudioContext || window.webkitAudioContext; ac = new AC();
        const src = ac.createMediaElementSource(v), dst = ac.createMediaStreamDestination();
        src.connect(dst); audioTracks = dst.stream.getAudioTracks(); ac.resume && ac.resume();
      } catch (e) { ac = null; audioTracks = []; v.muted = true; }
      await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = () => no(new Error('Video tidak bisa dibaca')); });
      if (!isFinite(v.duration) || v.duration <= 0) throw new Error('Durasi video tidak terbaca');
      await new Promise(ok => { if (v.readyState >= 2) ok(); else { v.onloadeddata = ok; setTimeout(ok, 3000); } });

      let W = v.videoWidth, H = v.videoHeight; const sc = Math.min(1, 1920 / Math.max(W, H));
      W = Math.max(2, Math.round(W * sc / 2) * 2); H = Math.max(2, Math.round(H * sc / 2) * 2);
      const out = q('#sv-cv'); out.width = W; out.height = H; out.style.display = 'block';
      const ctx = out.getContext('2d');
      const sw = 320, sh = Math.max(48, Math.round(sw * H / W) & ~3), kx = W / sw, ky = H / sh;
      const sm = document.createElement('canvas'); sm.width = sw; sm.height = sh;
      const sctx = sm.getContext('2d', { willReadFrequently: true });
      const gray = () => {
        sctx.drawImage(v, 0, 0, sw, sh); const d = sctx.getImageData(0, 0, sw, sh).data, g = new Uint8Array(sw * sh);
        for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
        return g;
      };

      /* ---------- TAHAP 1: analisis gerak ---------- */
      const FPS = 30, n = Math.max(2, Math.floor(v.duration * FPS));
      const Px = new Float64Array(n), Py = new Float64Array(n);
      let cancelled = false; stopNow = () => { cancelled = true; };
      running = true; go.textContent = 'Batal';
      let prev = null;
      for (let i = 0; i < n; i++) {
        if (cancelled) { running = false; go.textContent = 'Mulai Stabilkan'; st.textContent = 'Dibatalkan.'; return; }
        await seekTo(v, (i + 0.5) / FPS); /* titik tengah interval frame: aman dari pembulatan */
        const g = gray();
        if (prev) { const [dx, dy] = motion(prev, g, sw, sh); Px[i] = Px[i - 1] + dx * kx; Py[i] = Py[i - 1] + dy * ky; }
        prev = g;
        if (i % 5 === 0) { bar.style.width = (i / n * 45).toFixed(1) + '%'; st.textContent = 'Tahap 1/2: menganalisis gerak… ' + Math.round(i / n * 100) + '%'; await new Promise(r => setTimeout(r)); }
      }
      /* jalur halus; koreksi = jalur asli - jalur halus (menggeser frame berlawanan arah goyangan) */
      const sigma = 2 + strength * 2.2, Sx = gaussSmooth(Px, sigma), Sy = gaussSmooth(Py, sigma);
      const Cx = new Float64Array(n), Cy = new Float64Array(n); let maxX = 0, maxY = 0;
      for (let i = 0; i < n; i++) { Cx[i] = Px[i] - Sx[i]; Cy[i] = Py[i] - Sy[i]; maxX = Math.max(maxX, Math.abs(Cx[i])); maxY = Math.max(maxY, Math.abs(Cy[i])); }
      const need = Math.max(2 * maxX / W, 2 * maxY / H) * 1.02;
      const zoom = 1 + clamp(Math.max(userZoom, need), 0, 0.35);
      const mx = (zoom - 1) / 2 * W, my = (zoom - 1) / 2 * H;
      const corr = (t, C) => { const f = clamp(t * FPS - 0.5, 0, n - 1), i = Math.floor(f), j = Math.min(n - 1, i + 1), a = f - i; return C[i] * (1 - a) + C[j] * a; };

      /* ---------- TAHAP 2: render + rekam ---------- */
      await seekTo(v, 0);
      const useReq = typeof CanvasCaptureMediaStreamTrack !== 'undefined' && 'requestFrame' in CanvasCaptureMediaStreamTrack.prototype;
      const stream = out.captureStream(useReq ? 0 : 30), vtrack = stream.getVideoTracks()[0];
      audioTracks.forEach(t => stream.addTrack(t));
      const bps = clamp(Math.round(W * H * 30 * 0.12), 6e6, 24e6);
      let rec; try { rec = new MediaRecorder(stream, { mimeType: rc.mime, videoBitsPerSecond: bps }); } catch (e) { rec = new MediaRecorder(stream); }
      const chunks = [];
      rec.ondataavailable = e => e.data && e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks, { type: rc.type }), ru = URL.createObjectURL(blob);
        q('#sv-res').innerHTML = `<p class="tb-note" style="margin:0 0 8px">Selesai ✓ Zoom otomatis ${Math.round((zoom - 1) * 100)}%. Putar hasil di bawah lalu unduh.</p><video src="${ru}" controls playsinline style="width:100%;border-radius:10px"></video><a class="tb-btn" style="display:inline-block;margin-top:8px;text-decoration:none" download="${esc(fileName)}-stabil.${rc.ext}" href="${ru}">Unduh hasil (.${rc.ext})</a>`;
        st.textContent = 'Selesai.';
        /* bandingkan durasi asli vs hasil, supaya hasil yang terpotong langsung kelihatan */
        const chk = document.createElement('video'); chk.preload = 'metadata'; chk.muted = true; chk.src = ru;
        const showDur = () => {
          const d = chk.duration, note = q('#sv-res .tb-note'); if (!note) return;
          const ok = isFinite(d) && d >= srcDur * 0.9;
          note.innerHTML += '<br>Durasi asli <b>' + srcDur.toFixed(1) + ' dtk</b> → hasil <b>' + (isFinite(d) ? d.toFixed(1) + ' dtk' : 'tidak terbaca') + '</b>' +
            (ok ? '' : ' <span style="color:#f59e0b">— hasil lebih pendek dari video asli. Jangan pindah tab/kunci layar saat tahap 2, lalu coba lagi.</span>');
        };
        chk.onloadedmetadata = showDur; chk.onerror = () => { };
      };
      const srcDur = v.duration;
      let done = false;
      const finish = () => {
        if (done) return; done = true; running = false; go.textContent = 'Mulai Stabilkan';
        try { v.pause(); } catch (e) { }
        if (rec.state !== 'inactive') { try { rec.requestData(); } catch (e) { } rec.stop(); }
        ac && ac.close && ac.close().catch(() => { });
        bar.style.width = '100%';
      };
      /* Jangan berhenti seketika: encoder (terutama di HP) masih menyimpan beberapa frame terakhir.
         Tahan frame terakhir sebentar sambil terus mengirim frame supaya ekor video ikut terekam. */
      let ending = false, holdT = 0;
      const finishSoon = tail => {
        if (done || ending) return; ending = true; go.textContent = 'Menyimpan…'; st.textContent = 'Menyelesaikan rekaman…';
        const tl = Math.max(0, v.duration - 0.001);
        const t0 = performance.now(); draw(tl);
        holdT = setInterval(() => { if (done) { clearInterval(holdT); return; } draw(tl); if (performance.now() - t0 >= tail) { clearInterval(holdT); finish(); } }, 33);
      };
      stopNow = () => finishSoon(150); v.onended = () => finishSoon(250);

      const draw = (t) => {
        const cx = clamp(corr(t, Cx), -mx, mx), cy = clamp(corr(t, Cy), -my, my);
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
        ctx.translate(W / 2 + cx, H / 2 + cy); ctx.scale(zoom, zoom);
        ctx.drawImage(v, -W / 2, -H / 2, W, H);
        if (useReq) vtrack.requestFrame();
        bar.style.width = (45 + t / v.duration * 55).toFixed(1) + '%';
      };
      const step = (now, meta) => {
        if (done || ending) return;
        draw(meta && meta.mediaTime !== undefined ? meta.mediaTime : v.currentTime);
        next();
      };
      const next = () => { v.requestVideoFrameCallback ? v.requestVideoFrameCallback(step) : requestAnimationFrame(() => step()); };

      st.textContent = 'Tahap 2/2: merender… jangan tutup tab ini.'; go.textContent = 'Berhenti & simpan';
      rec.start(500); draw(0);   /* mulai merekam DULU baru gambar frame pertama, agar frame awal tidak terlewat */
      await v.play();
      next();
    }
  }
});

/* =====================================================================
   2-4. LATIHAN DENGAN MODEL 3D (peninggi badan, pembesar otot, pengurus badan)
   Model manusia dibangun dari bentuk dasar Three.js, gerakannya dari
   keyframe sudut sendi. Bisa diputar dengan geser jari / mouse.
   ===================================================================== */
function loadThree() {
  if (window.THREE) return Promise.resolve(window.THREE);
  if (TBX._three) return TBX._three;
  return TBX._three = new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    s.onload = () => window.THREE ? ok(window.THREE) : no(new Error('Three.js gagal dimuat'));
    s.onerror = () => { TBX._three = null; no(new Error('Tidak bisa memuat Three.js — cek koneksi internet')); };
    document.head.appendChild(s);
  });
}

/* pose: rx badan miring ke depan | tx,ty,tz torso (bungkuk, putar, miring)
   ax(L/R) angkat lengan ke depan | az buka lengan ke samping | e(L/R) tekuk siku
   lx(L/R) angkat paha ke depan | lz buka kaki | k(L/R) tekuk lutut
   fo(L/R) sudut telapak kaki (0 = rata) | jump tinggi lompat */
function full(p) {
  const g = (a, b) => p[a] !== undefined ? p[a] : (p[b] || 0);
  return {
    rx: p.rx || 0, tx: p.tx || 0, ty: p.ty || 0, tz: p.tz || 0, az: p.az || 0, lz: p.lz || 0, jump: p.jump || 0,
    axL: g('axL', 'ax'), axR: g('axR', 'ax'), eL: g('eL', 'e'), eR: g('eR', 'e'),
    lxL: g('lxL', 'lx'), lxR: g('lxR', 'lx'), kL: g('kL', 'k'), kR: g('kR', 'k'), foL: g('foL', 'fo'), foR: g('foR', 'fo')
  };
}
function lerpPose(a, b, t) { const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; }
function frameAt(ex, time) {
  const kf = ex.kf, F = ex.F, n = kf.length; let x = time % ex.dur;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, d = kf[j].t || 1;
    if (x <= d || i === n - 1) return lerpPose(F[i], F[j], .5 - .5 * Math.cos(PI * clamp(x / d, 0, 1)));
    x -= d;
  }
  return F[0];
}

function buildFigure(T) {
  const root = new T.Group(), body = new T.Group(); root.add(body);
  const mats = { torso: [], arms: [], legs: [] }, pts = [];
  const mk = (c, z) => { const m = new T.MeshStandardMaterial({ color: c, roughness: .65, metalness: .05, emissive: 0x000000 }); if (z) mats[z].push(m); return m; };
  const mark = (p, x, y, z, r) => { const o = new T.Object3D(); o.position.set(x, y, z); o.userData.r = r; p.add(o); pts.push(o); };
  const sph = (p, r, x, y, z, m) => { const s = new T.Mesh(new T.SphereGeometry(r, 16, 12), m); s.position.set(x, y, z); p.add(s); return s; };
  const cyl = (p, len, rt, rb, y, m) => { const c = new T.Mesh(new T.CylinderGeometry(rt, rb, len, 16), m); c.position.y = y; p.add(c); return c; };
  const skin = 0xe9b98c, shirt = 0x3b82f6, pants = 0x334155, shoe = 0xf1f5f9;

  const torso = new T.Group(); body.add(torso);
  const mShirt = mk(shirt, 'torso'), mPants = mk(pants, 'torso'), mSk = mk(skin);
  cyl(torso, .5, .2, .16, .26, mShirt).scale.z = .66;
  sph(body, .17, 0, 0, 0, mPants).scale.z = .8;
  cyl(torso, .08, .05, .06, .54, mSk);
  sph(torso, .12, 0, .68, 0, mSk);
  sph(torso, .025, 0, .67, .12, mk(0xc98f64));
  sph(torso, .014, .04, .70, .105, mk(0x111827)); sph(torso, .014, -.04, .70, .105, mk(0x111827));
  mark(torso, 0, .68, 0, .12); mark(body, 0, 0, 0, .17);
  [.1, .3].forEach(y => { mark(torso, 0, y, -.13, 0); mark(torso, 0, y, .13, 0); });

  const arms = [], legs = [];
  [1, -1].forEach(s => {
    const sh = new T.Group(); sh.position.set(s * .23, .47, 0); torso.add(sh);
    sph(sh, .065, 0, 0, 0, mShirt);
    const mA = mk(skin, 'arms');
    cyl(sh, .3, .055, .045, -.15, mA);
    const el = new T.Group(); el.position.y = -.3; sh.add(el);
    sph(el, .045, 0, 0, 0, mA); mark(el, 0, 0, 0, .045);
    cyl(el, .28, .045, .035, -.14, mA);
    sph(el, .04, 0, -.29, 0, mA); mark(el, 0, -.29, 0, .04);
    arms.push({ sh, el, s });

    const hip = new T.Group(); hip.position.set(s * .1, 0, 0); body.add(hip);
    const mL = mk(pants, 'legs'), mS = mk(skin, 'legs');
    cyl(hip, .45, .09, .07, -.225, mL);
    const kn = new T.Group(); kn.position.y = -.45; hip.add(kn);
    sph(kn, .07, 0, 0, 0, mL); mark(kn, 0, 0, 0, .07);
    cyl(kn, .43, .065, .05, -.215, mS);
    const ft = new T.Group(); ft.position.y = -.43; kn.add(ft);
    const foot = new T.Mesh(new T.BoxGeometry(.09, .06, .24), mk(shoe)); foot.position.set(0, -.03, .06); ft.add(foot);
    mark(ft, 0, -.06, .17, 0); mark(ft, 0, -.06, -.05, 0);
    legs.push({ hip, kn, ft, s });
  });
  return { root, body, torso, arms, legs, mats, pts };
}
function applyPose(fig, f, T) {
  const { body, torso, arms, legs, pts } = fig;
  body.rotation.x = f.rx; torso.rotation.set(f.tx, f.ty, f.tz);
  arms.forEach(a => { const L = a.s > 0; a.sh.rotation.set(-(L ? f.axL : f.axR), 0, a.s * f.az); a.el.rotation.x = -(L ? f.eL : f.eR); });
  legs.forEach(l => {
    const L = l.s > 0, lx = L ? f.lxL : f.lxR, k = L ? f.kL : f.kR, fo = L ? f.foL : f.foR;
    l.hip.rotation.set(-lx, 0, l.s * f.lz); l.kn.rotation.x = k; l.ft.rotation.x = fo - f.rx + lx - k;
  });
  body.position.y = 0; fig.root.updateMatrixWorld(true);
  let m = 1e9; const v = new T.Vector3();
  pts.forEach(p => { p.getWorldPosition(v); m = Math.min(m, v.y - p.userData.r); });
  body.position.y = -m + f.jump;
}

/* --- kalkulator bersama --- */
const bodyForm = (extra = '') => `<div class="tb-grid">
 <div><label class="tb-lbl">Jenis kelamin</label><select id="k-g" class="field"><option value="m">Pria</option><option value="f">Wanita</option></select></div>
 <div><label class="tb-lbl">Usia (tahun)</label><input id="k-a" class="field" type="number" value="22"></div>
 <div><label class="tb-lbl">Berat (kg)</label><input id="k-w" class="field" type="number" value="65"></div>
 <div><label class="tb-lbl">Tinggi (cm)</label><input id="k-h" class="field" type="number" value="168"></div>
 <div><label class="tb-lbl">Aktivitas harian</label><select id="k-act" class="field"><option value="1.2">Jarang olahraga</option><option value="1.375" selected>Ringan (1–3x/minggu)</option><option value="1.55">Sedang (3–5x/minggu)</option><option value="1.725">Berat (6–7x/minggu)</option></select></div>${extra}</div>`;
const rd = (box, k) => { const e = box.querySelector('#k-' + k); return e ? +e.value : 0; };
const bmrOf = (sx, w, h, a) => 10 * w + 6.25 * h - 5 * a + (sx === 'm' ? 5 : -161);

function coach(cfg) {
  const EX = cfg.ex.map(e => { e.F = e.kf.map(full); e.dur = e.kf.reduce((a, k) => a + (k.t || 1), 0); return e; });
  registerTool({
    id: cfg.id, name: cfg.name, category: 'Fitness', badge: '3D', description: cfg.description, keywords: cfg.keywords, icon: cfg.icon,
    mount(root) {
      css();
      root.innerHTML = `
      <div class="tb-view" id="c-view" style="height:320px"><div style="padding:130px 0;text-align:center;font-size:13px;color:#cbd5e1">Memuat model 3D…</div></div>
      <div class="tb-row" style="margin-top:8px">
        <button class="tb-chip" data-az="0">Depan</button><button class="tb-chip" data-az="1.57">Samping</button><button class="tb-chip" data-az=".8">Serong</button>
        <button class="tb-chip" id="c-zi">＋</button><button class="tb-chip" id="c-zo">－</button>
        <label class="tb-note" style="margin:0 0 0 auto">Kecepatan <input id="c-sp" type="range" min=".5" max="1.6" step=".1" value="1" style="vertical-align:middle;width:90px"></label>
      </div>
      <div class="tb-card"><div class="tb-scroll" id="c-list"></div>
        <div id="c-name" style="font-weight:700;font-size:17px;margin-top:6px"></div>
        <div id="c-mus" class="tb-note" style="margin-top:2px"></div>
        <div id="c-desc" style="font-size:14px;line-height:1.55;margin-top:6px"></div></div>
      <div class="tb-card"><b>Mode Sesi Latihan</b>
        <div class="tb-grid"><div><label class="tb-lbl">Kerja (detik)</label><input id="c-w" class="field" type="number" value="${cfg.work}"></div><div><label class="tb-lbl">Istirahat (detik)</label><input id="c-r" class="field" type="number" value="15"></div></div>
        <div id="c-sess" style="text-align:center;margin:10px 0"></div>
        <button id="c-go" class="tb-btn">Mulai Sesi</button></div>
      <div class="tb-card"><b>${cfg.calc.title}</b><div id="c-calc">${cfg.calc.html}</div><div id="c-out" style="margin-top:10px"></div></div>
      <p class="tb-note">${cfg.note}</p>`;
      const q = s => root.querySelector(s);
      const vw = { az: .7, el: .25, dist: 3.6 };
      let cur = 0, tt = 0, spd = 1, sess = null, bar = null;

      /* daftar gerakan */
      const list = q('#c-list');
      list.innerHTML = EX.map((e, i) => `<button class="tb-chip" data-i="${i}">${esc(e.n)}</button>`).join('');
      function select(i) {
        cur = i; tt = 0; const e = EX[i];
        list.querySelectorAll('.tb-chip').forEach((b, j) => b.classList.toggle('on', j === i));
        q('#c-name').textContent = e.n; q('#c-mus').textContent = 'Otot/bagian target: ' + e.m + (e.hold ? ' • gerakan tahan' : '');
        q('#c-desc').textContent = e.d; vw.az = Math.abs(e.F[0].rx) > .8 ? 1.45 : .7;
        if (bar) bar.visible = !!e.bar;
      }
      list.onclick = ev => { const b = ev.target.closest('[data-i]'); if (b) { if (sess) stopSess(); select(+b.dataset.i); } };
      root.querySelectorAll('[data-az]').forEach(b => b.onclick = () => { vw.az = +b.dataset.az; vw.el = .25; });
      q('#c-zi').onclick = () => vw.dist = clamp(vw.dist - .4, 2, 7);
      q('#c-zo').onclick = () => vw.dist = clamp(vw.dist + .4, 2, 7);
      q('#c-sp').oninput = e => spd = +e.target.value;
      select(0);

      /* beep */
      const beep = (f, d) => { try { const c = TBX.ac || (TBX.ac = new (window.AudioContext || window.webkitAudioContext)()); const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = .08; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + d); } catch (e) { } };

      /* sesi */
      const btn = q('#c-go'), box = q('#c-sess');
      function stopSess(msg) { sess = null; btn.textContent = 'Mulai Sesi'; box.innerHTML = msg || ''; }
      btn.onclick = () => {
        if (sess) { stopSess(); return; }
        beep(600, .05); sess = { phase: 'ready', i: cur, t0: performance.now(), dur: 5, last: 99 }; btn.textContent = 'Berhenti'; select(cur);
      };
      function advance(now) {
        if (sess.phase === 'ready' || sess.phase === 'rest') {
          if (sess.phase === 'rest') { sess.i = sess.next; select(sess.i); }
          sess.phase = 'work'; sess.dur = Math.max(5, +q('#c-w').value || 40); beep(988, .25); tt = 0;
        } else {
          if (sess.i >= EX.length - 1) { beep(660, .5); stopSess('<b style="font-size:18px">Sesi selesai! 🎉</b><div class="tb-note">Kerja bagus — jangan lupa minum dan peregangan.</div>'); return; }
          sess.phase = 'rest'; sess.dur = Math.max(3, +q('#c-r').value || 15); sess.next = sess.i + 1; beep(520, .25);
        }
        sess.t0 = now; sess.last = 99;
      }
      function sessTick() {
        if (!root.isConnected) { clearInterval(iv); return; }
        if (!sess) return;
        const now = performance.now(); let el = (now - sess.t0) / 1000;
        if (el >= sess.dur) { advance(now); if (!sess) return; el = 0; }
        const left = Math.ceil(sess.dur - el);
        if (left !== sess.last) {
          sess.last = left; if (left <= 3 && left > 0) beep(700, .08);
          const e = EX[sess.i];
          let label, sub;
          if (sess.phase === 'ready') { label = 'Bersiap…'; sub = 'Mulai dengan: ' + esc(e.n); }
          else if (sess.phase === 'work') { label = esc(e.n); sub = e.hold ? 'Tahan posisi' : 'Repetisi: ' + Math.floor(el * spd / e.dur); }
          else { label = 'Istirahat'; sub = 'Berikutnya: ' + esc(EX[sess.next].n); }
          box.innerHTML = `<div class="tabular" style="font-size:40px;font-weight:800">${left}s</div><div style="font-weight:600">${label}</div><div class="tb-note" style="margin-top:2px">${sub} • Gerakan ${sess.phase === 'rest' ? sess.next + 1 : sess.i + 1}/${EX.length}</div>`;
        }
      }
      const iv = setInterval(sessTick, 200);

      /* kalkulator */
      const cb = q('#c-calc'), co = q('#c-out');
      const runCalc = () => { try { co.innerHTML = cfg.calc.run(cb) || ''; } catch (e) { co.innerHTML = ''; } };
      cb.addEventListener('input', runCalc); cb.addEventListener('change', runCalc); runCalc();

      /* 3D */
      loadThree().then(T => {
        const view = q('#c-view'); view.innerHTML = '';
        const H = 320, W = Math.max(280, view.clientWidth);
        const ren = new T.WebGLRenderer({ antialias: true, alpha: true });
        ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); ren.setSize(W, H);
        view.appendChild(ren.domElement); ren.domElement.style.height = H + 'px';
        const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, W / H, .1, 50);
        scene.add(new T.HemisphereLight(0xffffff, 0x334155, .95));
        const dl = new T.DirectionalLight(0xffffff, .8); dl.position.set(2, 4, 3); scene.add(dl);
        scene.add(new T.GridHelper(6, 24, 0x475569, 0x334155));
        const disc = new T.Mesh(new T.CircleGeometry(1.1, 40), new T.MeshBasicMaterial({ color: 0x6366f1, transparent: true, opacity: .18 }));
        disc.rotation.x = -PI / 2; disc.position.y = .002; scene.add(disc);
        bar = new T.Mesh(new T.CylinderGeometry(.02, .02, 1.3, 12), new T.MeshStandardMaterial({ color: 0x94a3b8 }));
        bar.rotation.z = PI / 2; bar.position.set(0, 2.2, 0); bar.visible = !!EX[cur].bar; scene.add(bar);
        const fig = buildFigure(T); scene.add(fig.root);

        const el = ren.domElement; let drag = null;
        el.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; try { el.setPointerCapture(e.pointerId); } catch (x) { } });
        el.addEventListener('pointermove', e => { if (!drag) return; vw.az -= (e.clientX - drag.x) * .01; vw.el = clamp(vw.el + (e.clientY - drag.y) * .008, -.1, 1.2); drag = { x: e.clientX, y: e.clientY }; });
        ['pointerup', 'pointercancel'].forEach(n => el.addEventListener(n, () => drag = null));
        el.addEventListener('wheel', e => { e.preventDefault(); vw.dist = clamp(vw.dist + e.deltaY * .004, 2, 7); }, { passive: false });
        let ro = null;
        if (window.ResizeObserver) { ro = new ResizeObserver(() => { const w = view.clientWidth; if (w > 50) { ren.setSize(w, H); el.style.height = H + 'px'; cam.aspect = w / H; cam.updateProjectionMatrix(); } }); ro.observe(view); }

        const idleBase = full({}); let last = performance.now();
        const zones = ['torso', 'arms', 'legs'];
        (function loop(now) {
          if (!view.isConnected) { ren.dispose(); ro && ro.disconnect(); return; }
          requestAnimationFrame(loop);
          const dt = Math.min(.1, (now - last) / 1000); last = now;
          const resting = sess && sess.phase === 'rest'; tt += dt * spd;
          const f = resting ? Object.assign({}, idleBase, { tx: .015 * Math.sin(now / 600) }) : frameAt(EX[cur], tt);
          applyPose(fig, f, T);
          const pulse = .35 + .25 * Math.sin(now / 220);
          zones.forEach(z => { const on = !resting && EX[cur].z.includes(z); fig.mats[z].forEach(m => { m.emissive.setHex(on ? 0xf97316 : 0); m.emissiveIntensity = pulse; }); });
          cam.position.set(vw.dist * Math.cos(vw.el) * Math.sin(vw.az), .85 + vw.dist * Math.sin(vw.el), vw.dist * Math.cos(vw.el) * Math.cos(vw.az));
          cam.lookAt(0, .8, 0); ren.render(scene, cam);
        })(performance.now());
      }).catch(err => {
        q('#c-view').innerHTML = `<div style="padding:110px 16px;text-align:center;font-size:13px;color:#fca5a5">Model 3D tidak bisa ditampilkan: ${esc(err.message)}.<br>Daftar gerakan, sesi latihan, dan kalkulator tetap bisa dipakai.</div>`;
      });
    }
  });
}

/* ---------- 2. Peninggi badan ---------- */
coach({
  id: 'latihan-tinggi-badan', name: 'Latihan Peninggi Badan 3D',
  description: 'Peregangan dan postur untuk tampil lebih tinggi, dengan model 3D yang bisa diputar.',
  keywords: 'peninggi badan tinggi badan latihan stretching postur tulang belakang 3d tubuh',
  icon: '<path d="M12 3v18"/><path d="M8 7l4-4 4 4"/><path d="M8 17l4 4 4-4"/>', work: 30,
  note: 'Catatan jujur: tinggi badan sangat ditentukan genetik dan lempeng pertumbuhan, yang menutup setelah masa remaja. Latihan ini membantu meregangkan tulang belakang, memperbaiki postur, dan memaksimalkan potensi tinggi (bisa terlihat +1–3 cm lebih tegak), bukan menambah panjang tulang pada orang dewasa.',
  ex: [
    { n: 'Reach Up', z: ['torso', 'arms'], m: 'Tulang belakang, bahu, sisi tubuh', d: 'Berdiri tegak, angkat kedua tangan lurus ke atas sambil berjinjit dan tarik napas. Rasakan tubuh memanjang, tahan 5 detik, turunkan. Ulangi 10–15 kali.', kf: [{ t: 1.4 }, { ax: 3.1, jump: .05, t: 1.6 }] },
    { n: 'Cobra Stretch', z: ['torso'], m: 'Punggung bawah, perut, tulang belakang', d: 'Telungkup, telapak tangan di samping dada, dorong dada ke atas dengan pinggul tetap menempel lantai. Bahu rileks. Tahan 15–30 detik.', kf: [{ rx: 1.5, ax: 1.5, t: 1.5 }, { rx: 1.5, tx: -.7, ax: .8, t: 2 }] },
    { n: 'Dead Hang (Menggantung)', z: ['arms', 'torso'], m: 'Bahu, lengan, dekompresi tulang belakang', d: 'Gantung di palang dengan genggaman selebar bahu, bahu rileks, kaki tidak menyentuh lantai. Tahan 20–40 detik, 3 set.', hold: true, bar: true, kf: [{ ax: 3.1, jump: .2, t: 1.5 }, { ax: 3.1, jump: .2, k: .25, lx: .1, t: 1.5 }] },
    { n: 'Forward Fold', z: ['legs', 'torso'], m: 'Hamstring, punggung bawah', d: 'Berdiri, tekuk badan dari pinggul, biarkan kepala dan tangan menggantung rileks. Lutut boleh sedikit ditekuk. Tahan 20–30 detik.', kf: [{ t: 2 }, { tx: 1.45, ax: 1.45, k: .1, t: 2.5 }] },
    { n: 'Cat-Cow', z: ['torso'], m: 'Mobilitas seluruh tulang belakang', d: 'Posisi merangkak. Tarik napas: dada naik dan punggung melengkung ke bawah (cow). Buang napas: punggung membulat ke atas (cat). 10–15 kali pelan.', kf: [{ rx: 1.5, tx: .35, lx: 1.5, k: 1.5, ax: 1.85, t: 1.8 }, { rx: 1.5, tx: -.35, lx: 1.5, k: 1.5, ax: 1.15, t: 1.8 }] },
    { n: 'Side Bend', z: ['torso'], m: 'Otot samping tubuh (oblique), tulang belakang', d: 'Berdiri, tangan lurus di atas kepala, condongkan badan ke kanan lalu ke kiri. Jaga pinggul tetap di tempat. 10 kali tiap sisi.', kf: [{ ax: 3.1, tz: .5, t: 1.5 }, { ax: 3.1, tz: -.5, t: 1.5 }] },
    { n: 'Lompat Ringan', z: ['legs'], m: 'Kaki, betis, stimulasi tulang', d: 'Tekuk lutut sedikit lalu melompat naik dengan tangan ke atas. 3 set × 15 lompatan. Mendarat lembut di ujung kaki.', kf: [{ k: .6, lx: .5, tx: .2, ax: .6, t: .4 }, { ax: 3, jump: .25, t: .45 }] }
  ],
  calc: {
    title: 'Estimasi tinggi dewasa (rumus tinggi orang tua)',
    html: `<div class="tb-grid"><div><label class="tb-lbl">Jenis kelamin anak</label><select id="k-g" class="field"><option value="m">Laki-laki</option><option value="f">Perempuan</option></select></div>
      <div><label class="tb-lbl">Tinggi ayah (cm)</label><input id="k-f" class="field" type="number" value="170"></div>
      <div><label class="tb-lbl">Tinggi ibu (cm)</label><input id="k-m" class="field" type="number" value="158"></div></div>`,
    run(box) {
      const sx = box.querySelector('#k-g').value, f = rd(box, 'f'), m = rd(box, 'm'); if (!(f > 0 && m > 0)) return '';
      const est = (f + m + (sx === 'm' ? 13 : -13)) / 2;
      return stats([['Estimasi tinggi dewasa', num(est, 1) + ' cm'], ['Kisaran wajar', num(est - 8.5, 0) + ' – ' + num(est + 8.5, 0) + ' cm']]) +
        '<p class="tb-note">Kebiasaan yang membantu mencapai potensi tinggi: tidur 8–10 jam (hormon pertumbuhan dilepas saat tidur), protein dan kalsium cukup, vitamin D (berjemur pagi), olahraga rutin, serta postur tegak saat duduk dan berdiri.</p>';
    }
  }
});

/* ---------- 3. Pembesar otot ---------- */
coach({
  id: 'pembesar-otot', name: 'Latihan Pembesar Otot 3D',
  description: 'Latihan bodyweight untuk membesarkan otot + kalkulator kalori dan protein, dengan model 3D.',
  keywords: 'pembesar otot bulking massa otot latihan fitness push up squat protein kalori 3d',
  icon: '<path d="M6.5 6.5v11"/><path d="M17.5 6.5v11"/><path d="M3.5 9v6"/><path d="M20.5 9v6"/><path d="M6.5 12h11"/>', work: 40,
  note: 'Otot tumbuh dari tiga hal: beban/tegangan yang meningkat bertahap, asupan kalori & protein cukup, dan istirahat/tidur. Jadwal contoh: Sen dada+bahu (Push Up, Shoulder Press) • Sel kaki (Squat, Lunge) • Kam lengan+inti (Biceps Curl, Plank) • Jum kaki+bokong (Squat, Glute Bridge). 3–4 set × 8–15 repetisi, naikkan repetisi atau pakai beban tambahan tiap minggu.',
  ex: [
    { n: 'Push Up', z: ['torso', 'arms'], m: 'Dada, trisep, bahu depan', d: 'Tangan sedikit lebih lebar dari bahu, badan lurus dari kepala ke tumit. Turunkan dada hingga hampir menyentuh lantai, dorong naik. 3 set × 8–15.', kf: [{ rx: 1.22, ax: 1.22, fo: .9, t: 1.2 }, { rx: 1.43, ax: .23, e: 1.2, fo: .9, t: 1.2 }] },
    { n: 'Squat', z: ['legs'], m: 'Paha depan, bokong, hamstring', d: 'Kaki selebar bahu, dorong pinggul ke belakang seperti duduk, punggung lurus, lutut searah jari kaki. Dorong lewat tumit. 4 set × 12–20.', kf: [{ t: 1.5 }, { lx: 1.4, k: 1.6, tx: .55, ax: 1.5, t: 1.5 }] },
    { n: 'Lunge', z: ['legs'], m: 'Paha, bokong, keseimbangan', d: 'Langkah besar ke depan, turunkan lutut belakang hampir menyentuh lantai, lalu dorong kembali. 3 set × 10 tiap kaki.', kf: [{ t: 1.4 }, { lxL: 1.4, kL: 1.45, lxR: -.45, kR: 1.7, foR: 1, t: 1.6 }] },
    { n: 'Plank', z: ['torso', 'arms'], m: 'Perut, punggung, bahu', hold: true, d: 'Tahan badan lurus dari kepala sampai tumit, perut kencang, pinggul tidak turun atau naik. Tahan 30–60 detik, 3 set.', kf: [{ rx: 1.42, ax: 1.42, fo: 1, t: 1.5 }, { rx: 1.44, ax: 1.44, fo: 1, tx: .02, t: 1.5 }] },
    { n: 'Glute Bridge', z: ['legs', 'torso'], m: 'Bokong, hamstring, punggung bawah', d: 'Berbaring telentang, lutut ditekuk. Angkat pinggul hingga badan membentuk garis lurus dari bahu ke lutut, remas bokong di atas. 3 set × 15.', kf: [{ rx: -1.5, lx: .86, k: 2.36, t: 1.4 }, { rx: -2.2, lx: -.94, k: 1.26, t: 1.4 }] },
    { n: 'Shoulder Press', z: ['arms', 'torso'], m: 'Bahu, trisep', d: 'Pegang beban (atau botol air) setinggi bahu, dorong lurus ke atas lalu turunkan terkontrol. 3 set × 10–12.', kf: [{ ax: .35, e: 2.4, t: 1.2 }, { ax: 3, e: .1, t: 1.2 }] },
    { n: 'Biceps Curl', z: ['arms'], m: 'Bisep', d: 'Siku menempel di samping badan, tekuk lengan mengangkat beban hingga bahu, turunkan pelan 2–3 detik. 3 set × 12.', kf: [{ ax: .05, e: .1, t: 1.2 }, { ax: .15, e: 2.4, t: 1.2 }] }
  ],
  calc: {
    title: 'Kebutuhan kalori & protein untuk menambah otot',
    html: bodyForm(`<div><label class="tb-lbl">Surplus kalori</label><select id="k-s" class="field"><option value="250">Ringan (+250)</option><option value="400" selected>Sedang (+400)</option><option value="500">Agresif (+500)</option></select></div>`),
    run(box) {
      const sx = box.querySelector('#k-g').value, a = rd(box, 'a'), w = rd(box, 'w'), h = rd(box, 'h'), act = rd(box, 'act'), sur = rd(box, 's');
      if (!(a > 0 && w > 0 && h > 0)) return '';
      const b = bmrOf(sx, w, h, a), t = b * act, kal = t + sur, pro = w * 1.8, fat = w * .9, carb = Math.max(0, (kal - pro * 4 - fat * 9) / 4);
      return stats([['BMR', num(b, 0) + ' kkal'], ['TDEE (kebutuhan harian)', num(t, 0) + ' kkal'], ['Target kalori', num(kal, 0) + ' kkal'], ['Protein', num(pro, 0) + ' g'], ['Lemak', num(fat, 0) + ' g'], ['Karbohidrat', num(carb, 0) + ' g']]) +
        '<p class="tb-note">Kenaikan berat wajar sekitar 0,25–0,5 kg per minggu. Kalau naik lebih cepat, kurangi surplus agar lemak tidak ikut menumpuk.</p>';
    }
  }
});

/* ---------- 4. Pengurus badan ---------- */
coach({
  id: 'pengurus-badan', name: 'Latihan Pengurus Badan 3D',
  description: 'Latihan kardio pembakar lemak + kalkulator defisit kalori dan estimasi waktu, dengan model 3D.',
  keywords: 'pengurus badan menurunkan berat badan diet kardio hiit bakar lemak defisit kalori bmi 3d',
  icon: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>', work: 40,
  note: 'Penurunan lemak terutama ditentukan defisit kalori; olahraga membantu menambah pembakaran dan menjaga otot. Target aman sekitar 0,25–1 kg per minggu. Jangan turun di bawah 1200 kkal (wanita) / 1500 kkal (pria) per hari tanpa pengawasan tenaga kesehatan. Konsultasikan ke dokter bila punya penyakit jantung, sendi, atau kondisi medis lain.',
  ex: [
    { n: 'Jumping Jack', z: ['legs', 'arms'], m: 'Seluruh tubuh, kardio', d: 'Lompat sambil membuka kaki dan mengangkat tangan ke atas kepala, lalu kembali. Irama stabil. Ideal sebagai pemanasan.', kf: [{ az: .12, lz: .06, t: .5 }, { az: 2.9, lz: .42, jump: .1, t: .5 }] },
    { n: 'High Knees', z: ['legs', 'torso'], m: 'Paha, inti, kardio', d: 'Lari di tempat sambil mengangkat lutut setinggi pinggang, ayunkan lengan berlawanan. Tetap berdiri tegak.', kf: [{ lxL: 1.5, kL: 1.5, axL: .9, axR: -.7, e: 1.4, jump: .05, t: .3 }, { lxR: 1.5, kR: 1.5, axR: .9, axL: -.7, e: 1.4, jump: .05, t: .3 }] },
    { n: 'Mountain Climber', z: ['torso', 'legs', 'arms'], m: 'Perut, bahu, kaki, kardio', d: 'Posisi plank tangan lurus, bawa lutut bergantian ke arah dada dengan cepat. Pinggul tetap rendah dan stabil.', kf: [{ rx: 1.2, ax: 1.2, fo: 1, lxL: 1.6, kL: 1.3, t: .4 }, { rx: 1.2, ax: 1.2, fo: 1, lxR: 1.6, kR: 1.3, t: .4 }] },
    { n: 'Burpee', z: ['torso', 'legs', 'arms'], m: 'Seluruh tubuh, pembakar kalori tinggi', d: 'Jongkok, tangan ke lantai, lompatkan kaki ke belakang (plank), tarik kembali, lalu melompat dengan tangan ke atas.', kf: [{ t: .7 }, { lx: 1.5, k: 2, tx: 1.2, ax: 1.2, t: .6 }, { rx: 1.3, ax: 1.3, fo: 1, t: .5 }, { lx: 1.5, k: 2, tx: 1.2, ax: 1.2, t: .5 }, { ax: 3, jump: .25, t: .6 }] },
    { n: 'Squat Jump', z: ['legs'], m: 'Paha, bokong, kardio', d: 'Turun ke posisi squat lalu meledak melompat setinggi mungkin. Mendarat lembut dengan lutut ditekuk.', kf: [{ lx: 1.4, k: 1.6, tx: .5, ax: 1.2, t: .6 }, { ax: 3, jump: .3, t: .45 }] },
    { n: 'Butt Kicks', z: ['legs'], m: 'Hamstring, kardio', d: 'Lari di tempat sambil menendang tumit ke arah bokong secara bergantian, lengan mengayun.', kf: [{ kL: 2.4, axL: .8, axR: -.8, e: 1.3, jump: .05, t: .3 }, { kR: 2.4, axR: .8, axL: -.8, e: 1.3, jump: .05, t: .3 }] },
    { n: 'Standing Twist', z: ['torso'], m: 'Perut samping (oblique), pinggang', d: 'Berdiri, tangan di depan dada, putar badan ke kiri dan kanan dengan terkontrol. Cocok untuk melatih pinggang.', kf: [{ ty: .8, ax: 1.5, e: 1.3, k: .1, t: .7 }, { ty: -.8, ax: 1.5, e: 1.3, k: .1, t: .7 }] }
  ],
  calc: {
    title: 'Kalkulator BMI, kalori, dan target berat',
    html: bodyForm(`<div><label class="tb-lbl">Target berat (kg)</label><input id="k-x" class="field" type="number" value="58"></div>
      <div><label class="tb-lbl">Defisit kalori/hari</label><select id="k-s" class="field"><option value="300">Pelan (−300)</option><option value="500" selected>Sedang (−500)</option><option value="700">Cepat (−700)</option></select></div>`),
    run(box) {
      const sx = box.querySelector('#k-g').value, a = rd(box, 'a'), w = rd(box, 'w'), h = rd(box, 'h'), act = rd(box, 'act'), tg = rd(box, 'x'), def = rd(box, 's');
      if (!(a > 0 && w > 0 && h > 0)) return '';
      const bmi = w / Math.pow(h / 100, 2), cat = bmi < 18.5 ? 'Kurus' : bmi < 25 ? 'Normal' : bmi < 30 ? 'Berlebih' : 'Obesitas';
      const b = bmrOf(sx, w, h, a), t = b * act, floor = sx === 'm' ? 1500 : 1200, kal = Math.max(t - def, floor), real = t - kal;
      let eta = '';
      if (tg > 0 && tg < w && real > 0) {
        const weeks = (w - tg) * 7700 / (real * 7);
        eta = stats([['Perkiraan mencapai target', num(weeks, 0) + ' minggu'], ['Turun per minggu', num(real * 7 / 7700, 2) + ' kg']]);
      } else if (tg >= w) eta = '<p class="tb-note">Target berat sama atau di atas berat sekarang, tidak perlu defisit.</p>';
      return stats([['BMI', num(bmi, 1) + ' (' + cat + ')'], ['BMR', num(b, 0) + ' kkal'], ['TDEE', num(t, 0) + ' kkal'], ['Target kalori/hari', num(kal, 0) + ' kkal'], ['Protein (jaga otot)', num(w * 1.6, 0) + ' g'], ['Air minum', num(w * .035, 1) + ' liter']]) + eta +
        (kal === floor ? '<p class="tb-note tb-bad">Kalori dibatasi ke batas minimum aman. Perlambat target atau tambah aktivitas.</p>' : '');
    }
  }
});

/* =====================================================================
   5. PENGHITUNG UNTUNG & RUGI
   ===================================================================== */
registerTool({
  id: 'untung-rugi', name: 'Hitung Untung & Rugi', category: 'Calculators', badge: 'BARU',
  description: 'Hitung laba/rugi, margin, titik impas, dan harga jual ideal untuk target margin.',
  keywords: 'untung rugi laba profit loss margin modal harga jual bep titik impas dagang kalkulator',
  icon: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  mount(root) {
    css();
    const fld = (id, l, v, ex = '') => `<div><label class="tb-lbl">${l}</label><input id="pl-${id}" class="field" type="number" inputmode="decimal" value="${v}" ${ex}></div>`;
    root.innerHTML = `<div class="tb-card" style="margin-top:0"><div class="tb-grid">
      ${fld('c', 'Harga modal / unit (Rp)', 8000)}${fld('p', 'Harga jual / unit (Rp)', 12000)}${fld('q', 'Jumlah terjual (unit)', 100)}
      ${fld('x', 'Biaya lain total (Rp)', 50000)}${fld('f', 'Potongan platform / fee (%)', 0)}${fld('d', 'Diskon (%)', 0)}${fld('t', 'Target margin (%)', 30)}
    </div><p class="tb-note">Biaya lain: ongkir, sewa, iklan, kemasan, dsb (total untuk semua unit).</p></div>
    <div id="pl-out" class="tb-card"></div>`;
    const g = id => +root.querySelector('#pl-' + id).value || 0, out = root.querySelector('#pl-out');
    function calc() {
      const c = g('c'), p = g('p'), q = g('q'), x = g('x'), fee = g('f') / 100, d = g('d') / 100, tm = g('t') / 100;
      const pn = p * (1 - d), rev = pn * q, feeAmt = rev * fee, cost = c * q + x, net = rev - feeAmt - cost;
      const margin = rev > 0 ? net / rev * 100 : 0, markup = cost > 0 ? net / cost * 100 : 0;
      const contrib = pn * (1 - fee) - c, bep = contrib > 0 ? Math.ceil(x / contrib) : null;
      const revBE = (1 - fee) > 0 ? cost / (1 - fee) : 0, pBE = q > 0 && d < 1 ? revBE / (q * (1 - d)) : 0;
      const denom = 1 - fee - tm, pT = denom > 0 && q > 0 && d < 1 ? cost / denom / (q * (1 - d)) : null;
      const st = net > 0 ? ['UNTUNG', 'tb-good'] : net < 0 ? ['RUGI', 'tb-bad'] : ['IMPAS', ''];
      out.innerHTML = `<div style="text-align:center;margin-bottom:10px"><div class="${st[1]}" style="font-size:13px;font-weight:700;letter-spacing:.1em">${st[0]}</div><div class="${st[1]}" style="font-size:30px;font-weight:800">${rp(net)}</div></div>` +
        stats([['Pendapatan', rp(rev)], ['Total biaya (modal + lain)', rp(cost)], ['Potongan fee', rp(feeAmt)], ['Laba per unit', rp(q ? net / q : 0)], ['Margin (dari pendapatan)', num(margin, 1) + '%'], ['Markup (dari biaya)', num(markup, 1) + '%'],
          ['Titik impas (BEP)', bep === null ? 'Tidak tercapai' : num(bep, 0) + ' unit'], ['Harga jual minimal impas', rp(pBE)], ['Harga jual untuk margin ' + num(tm * 100, 0) + '%', pT === null ? '—' : rp(pT)]]);
    }
    root.addEventListener('input', calc); calc();
  }
});

/* =====================================================================
   6. PERBAIKI CHORD GITAR
   Perbaiki penulisan chord (am→Am, Cmin→Cm, M7→maj7), transpose, capo,
   dan tampilkan diagram jari tiap chord.
   ===================================================================== */
const SH = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const LET = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SUF_OK = new Set(['', 'm', '7', 'm7', 'maj7', 'sus2', 'sus4', 'dim', 'dim7', 'aug', '6', 'm6', '9', 'm9', 'add9', 'maj9', '5', 'm7b5', '7sus4', '11', '13', 'mmaj7']);
function normSuf(s) {
  s = s.replace(/^(min|mi|-)(?=$|[0-9]|maj)/, 'm');
  s = s.replace(/^(M7|Maj7|MAJ7|maj7|Δ7?|△7?)$/, 'maj7').replace(/^(maj|M|Maj)$/, '');
  return s.replace(/^sus$/, 'sus4').replace(/^(\+|aug)$/, 'aug').replace(/^dom7$/, '7');
}
function parseChord(t, lenient) {
  const m = /^([A-Ga-g])([#b♯♭]?)([^\/\s]*)(?:\/([A-Ga-g])([#b♯♭]?))?$/.exec(t); if (!m) return null;
  const L = m[1]; if (L !== L.toUpperCase() && !lenient) return null;
  const suf = normSuf(m[3]); if (!SUF_OK.has(suf)) return null;
  const ac = a => a.replace('♯', '#').replace('♭', 'b'), off = a => a === '#' ? 1 : a === 'b' ? -1 : 0;
  const a1 = ac(m[2]), name1 = L.toUpperCase() + a1, root = ((LET[L.toUpperCase()] + off(a1)) % 12 + 12) % 12;
  let bass = null, bassName = '';
  if (m[4]) { const a2 = ac(m[5] || ''); bassName = m[4].toUpperCase() + a2; bass = ((LET[m[4].toUpperCase()] + off(a2)) % 12 + 12) % 12; }
  return { root, suf, bass, rootName: name1, bassName, fixed: L !== L.toUpperCase() || suf !== m[3] || m[2] !== a1 };
}
function fmtChord(ch, steps, flat) {
  if (((steps % 12) + 12) % 12 === 0) return ch.rootName + ch.suf + (ch.bass !== null ? '/' + ch.bassName : '');
  const N = flat ? FL : SH, r = (((ch.root + steps) % 12) + 12) % 12;
  return N[r] + ch.suf + (ch.bass !== null ? '/' + N[(((ch.bass + steps) % 12) + 12) % 12] : '');
}
const NEUT = /^([|\/\\\-–—:.,()*]+|\(?x\d+\)?|N\.?C\.?|\d+)$/i;
function isChordLine(line) {
  const toks = line.trim().split(/\s+/).filter(Boolean); if (!toks.length) return false;
  let c = 0;
  for (const t of toks) {
    if (NEUT.test(t)) continue;
    if (parseChord(t, false) || (toks.length > 1 && parseChord(t, true))) { c++; continue; }
    return false;
  }
  return c > 0;
}
function mapLine(line, fn) {
  let out = '', m; const re = /\S+/g;
  while ((m = re.exec(line))) {
    if (out.length < m.index) out += ' '.repeat(m.index - out.length); else if (out.length && !/\s$/.test(out)) out += ' ';
    out += fn(m[0]);
  }
  return out;
}
function processChords(text, steps, flat, capo) {
  const used = new Map(), fixes = [], sh = steps - (capo || 0);
  const conv = (tok, lenient) => {
    const ch = parseChord(tok, lenient); if (!ch) return tok;
    const o = fmtChord(ch, sh, flat);
    if (ch.fixed) { const fx = tok + ' → ' + fmtChord(ch, 0, flat); if (!fixes.includes(fx)) fixes.push(fx); }
    if (!used.has(o)) used.set(o, ch.suf === undefined ? null : { root: (((ch.root + sh) % 12) + 12) % 12, suf: ch.suf, bass: ch.bass });
    return o;
  };
  const lines = text.replace(/\r/g, '').split('\n').map(l => {
    if (isChordLine(l)) return { t: 'c', s: mapLine(l, tok => NEUT.test(tok) ? tok : conv(tok, true)) };
    return { t: 'l', s: l.replace(/\[([^\]\s]+)\]/g, (m, c) => (parseChord(c, false) || parseChord(c, true)) ? '[' + conv(c, true) + ']' : m) };
  });
  return { lines, used: [...used.entries()], fixes };
}
const OPEN = { 'C': 'x32010', 'D': 'xx0232', 'E': '022100', 'G': '320003', 'A': 'x02220', 'Am': 'x02210', 'Dm': 'xx0231', 'Em': '022000', 'A7': 'x02020', 'B7': 'x21202', 'D7': 'xx0212', 'E7': '020100', 'G7': '320001', 'C7': 'x32310', 'Cmaj7': 'x32000', 'Fmaj7': 'xx3210', 'Gmaj7': '320002', 'Amaj7': 'x02120', 'Dmaj7': 'xx0222', 'Em7': '022030', 'Am7': 'x02010', 'Dm7': 'xx0211', 'Dsus4': 'xx0233', 'Asus4': 'x02230', 'Esus4': '022200', 'Dsus2': 'xx0230', 'Asus2': 'x02200', 'Cadd9': 'x32030' };
const ET = { '': [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], '7': [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0], maj7: [0, 2, 1, 1, 0, 0], sus4: [0, 2, 2, 2, 0, 0], sus2: [0, 2, 4, 4, 0, 0], '6': [0, 2, 2, 1, 2, 0], m6: [0, 2, 2, 0, 2, 0], '5': [0, 2, 2, null, null, null], '7sus4': [0, 2, 0, 2, 0, 0] };
const AT = { '': [null, 0, 2, 2, 2, 0], m: [null, 0, 2, 2, 1, 0], '7': [null, 0, 2, 0, 2, 0], m7: [null, 0, 2, 0, 1, 0], maj7: [null, 0, 2, 1, 2, 0], sus4: [null, 0, 2, 2, 3, 0], sus2: [null, 0, 2, 2, 0, 0], dim: [null, 0, 1, 2, 1, null], '6': [null, 0, 2, 2, 2, 2], aug: [null, 0, 3, 2, 2, 1], add9: [null, 0, 2, 4, 2, 0], m7b5: [null, 0, 1, 0, 1, null], '5': [null, 0, 2, 2, null, null], '7sus4': [null, 0, 2, 0, 3, 0] };
function shapeFor(ch) {
  const key = SH[ch.root] + ch.suf;
  if (OPEN[key]) return OPEN[key].split('').map(c => c === 'x' ? -1 : +c);
  const cand = [];
  if (ET[ch.suf]) cand.push({ b: (ch.root - 4 + 12) % 12, t: ET[ch.suf] });
  if (AT[ch.suf]) cand.push({ b: (ch.root - 9 + 12) % 12, t: AT[ch.suf] });
  if (!cand.length) return null;
  cand.sort((a, b) => a.b - b.b);
  const c = cand[0], arr = c.t.map(v => v === null ? -1 : v + c.b); arr.barre = c.b > 0; return arr;
}
function chordSVG(fr) {
  if (!fr) return '<div class="tb-note" style="margin:30px 0">Diagram belum tersedia</div>';
  const nz = fr.filter(f => f > 0), mx = nz.length ? Math.max(...nz) : 0, mn = nz.length ? Math.min(...nz) : 1, start = mx <= 5 ? 1 : mn;
  let s = '<svg viewBox="0 0 84 108" width="84" height="108" fill="none" stroke="currentColor" stroke-width="1.2">';
  for (let i = 0; i < 6; i++) s += `<line x1="${14 + i * 11}" y1="24" x2="${14 + i * 11}" y2="94"/>`;
  for (let j = 0; j <= 5; j++) s += `<line x1="14" y1="${24 + j * 14}" x2="69" y2="${24 + j * 14}" ${j === 0 && start === 1 ? 'stroke-width="3.5"' : ''}/>`;
  if (start > 1) s += `<text x="73" y="35" font-size="9" fill="currentColor" stroke="none">${start}fr</text>`;
  const idx = fr.map((f, i) => f === mn && mn > 0 ? i : -1).filter(i => i >= 0), barre = !!fr.barre && idx.length >= 2;
  if (barre) { const row = mn - start, cy = 24 + row * 14 + 7; s += `<rect x="${14 + idx[0] * 11 - 4}" y="${cy - 4.5}" width="${(idx[idx.length - 1] - idx[0]) * 11 + 8}" height="9" rx="4.5" fill="currentColor" stroke="none"/>`; }
  fr.forEach((f, i) => {
    const x = 14 + i * 11;
    if (f === -1) s += `<text x="${x}" y="17" font-size="11" text-anchor="middle" fill="currentColor" stroke="none">×</text>`;
    else if (f === 0) s += `<circle cx="${x}" cy="13" r="3.2"/>`;
    else { const row = f - start; if (row >= 0 && row < 5) s += `<circle cx="${x}" cy="${24 + row * 14 + 7}" r="4.5" fill="currentColor" stroke="none"/>`; }
  });
  return s + '</svg>';
}
Object.assign(TBX, { parseChord, processChords, shapeFor, chordSVG, mapLine, isChordLine });

/* ---------- TUNER GITAR (mikrofon, deteksi nada YIN) ---------- */
const TU_INST = {
  'Gitar': { 'Standar (E A D G B E)': 'E2 A2 D3 G3 B3 E4', 'Drop D': 'D2 A2 D3 G3 B3 E4', 'Turun ½ nada (Eb)': 'D#2 G#2 C#3 F#3 A#3 D#4', 'Turun 1 nada (D)': 'D2 G2 C3 F3 A3 D4', 'DADGAD': 'D2 A2 D3 G3 A3 D4', 'Open G': 'D2 G2 D3 G3 B3 D4', 'Open D': 'D2 A2 D3 F#3 A3 D4', 'Open E': 'E2 B2 E3 G#3 B3 E4' },
  'Bass 4 senar': { 'Standar (E A D G)': 'E1 A1 D2 G2', 'Drop D': 'D1 A1 D2 G2' },
  'Bass 5 senar': { 'Standar (B E A D G)': 'B0 E1 A1 D2 G2' },
  'Ukulele': { 'Standar (G C E A)': 'G4 C4 E4 A4', 'Baritone (D G B E)': 'D3 G3 B3 E4' },
  'Biola': { 'Standar (G D A E)': 'G3 D4 A4 E5' },
  'Mandolin': { 'Standar (G D A E)': 'G3 D4 A4 E5' },
  'Banjo': { 'Standar (G D G B D)': 'G4 D3 G3 B3 D4' }
};
const TU_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const tuMidi = n => { const m = /^([A-G]#?)(-?\d)$/.exec(n); return TU_NAMES.indexOf(m[1]) + 12 * (+m[2] + 1); };
const tuName = m => TU_NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
function tuCss() {
  if (document.getElementById('tb-tu-css')) return;
  const s = document.createElement('style'); s.id = 'tb-tu-css';
  s.textContent = `
.tu-gauge{width:100%;max-width:340px;margin:0 auto;display:block}
.tu-needle{transform-origin:150px 150px;transition:transform .12s ease-out}
.tu-note{font-size:54px;font-weight:800;line-height:1;text-align:center;letter-spacing:-.02em}
.tu-note small{font-size:22px;font-weight:600;opacity:.7}
.tu-sub{text-align:center;font-size:13px;opacity:.8;margin-top:4px;min-height:18px}
.tu-st{text-align:center;font-weight:700;margin-top:6px;min-height:22px}
.tu-str{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px}
.tu-s{min-width:52px;border:1px solid rgba(127,127,127,.4);background:rgba(127,127,127,.12);color:inherit;border-radius:14px;padding:8px 6px;cursor:pointer;font-weight:700;font-size:15px;line-height:1.2}
.tu-s small{display:block;font-size:10px;font-weight:500;opacity:.65}
.tu-s.hit{border-color:#ddd;background:rgba(255,255,255,.18)}
.tu-s.sel{background:#e9eaec;color:#111;border-color:#e9eaec}
.tu-s.ok{background:#22c55e;border-color:#22c55e;color:#04210f}
`;
  document.head.appendChild(s);
}
/* deteksi pitch: YIN. buf = Float32Array, kembalikan Hz atau 0 */
function yinPitch(buf, sr, minF, maxF) {
  const W = 3072, tMin = Math.max(2, Math.floor(sr / maxF)), tMax = Math.min(buf.length - W - 2, Math.ceil(sr / minF));
  let rms = 0; for (let i = 0; i < W; i++) rms += buf[i] * buf[i];
  if (Math.sqrt(rms / W) < 0.008) return 0;
  const d = new Float32Array(tMax + 1);
  for (let t = 1; t <= tMax; t++) { let s = 0; for (let j = 0; j < W; j++) { const x = buf[j] - buf[j + t]; s += x * x; } d[t] = s; }
  let run = 0; const c = new Float32Array(tMax + 1); c[0] = 1;
  for (let t = 1; t <= tMax; t++) { run += d[t]; c[t] = run ? d[t] * t / run : 1; }
  let tau = -1;
  for (let t = tMin; t < tMax; t++) { if (c[t] < 0.15) { while (t + 1 < tMax && c[t + 1] < c[t]) t++; tau = t; break; } }
  if (tau < 0) return 0;
  const a = c[tau - 1], b = c[tau], g = c[tau + 1] ?? b, den = a - 2 * b + g;
  const sh = den ? 0.5 * (a - g) / den : 0;
  return sr / (tau + clamp(sh, -1, 1));
}
function tuner(root) {
  tuCss();
  root.innerHTML = `
  <div class="tb-card" style="margin-top:0">
    <div class="tb-grid">
      <div><label class="tb-lbl">Instrumen</label><select id="tu-in" class="field">${Object.keys(TU_INST).map(k => `<option>${k}</option>`).join('')}</select></div>
      <div><label class="tb-lbl">Stem (tuning)</label><select id="tu-tn" class="field"></select></div>
      <div><label class="tb-lbl">Kalibrasi A4</label><select id="tu-a4" class="field">${[432, 438, 440, 442, 444].map(n => `<option ${n === 440 ? 'selected' : ''} value="${n}">${n} Hz</option>`).join('')}</select></div>
    </div>
  </div>
  <div class="tb-card">
    <svg class="tu-gauge" viewBox="0 0 300 170" aria-label="Penunjuk stem">
      <path d="M 30 150 A 120 120 0 0 1 270 150" fill="none" stroke="rgba(127,127,127,.35)" stroke-width="10" stroke-linecap="round"/>
      <path id="tu-zone" d="M 130.4 31.9 A 120 120 0 0 1 169.6 31.9" fill="none" stroke="#22c55e" stroke-width="10" opacity=".85"/>
      ${[-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50].map(c => { const a = (c / 50 * 60 - 90) * PI / 180, r1 = c % 50 === 0 || c === 0 ? 100 : 106, x1 = 150 + r1 * Math.cos(a), y1 = 150 + r1 * Math.sin(a), x2 = 150 + 114 * Math.cos(a), y2 = 150 + 114 * Math.sin(a); return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="currentColor" stroke-width="${c === 0 ? 3 : 1.5}" opacity=".6"/>`; }).join('')}
      <g class="tu-needle" id="tu-nd" style="transform:rotate(0deg)"><line x1="150" y1="150" x2="150" y2="46" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="150" cy="150" r="8" fill="currentColor"/></g>
    </svg>
    <div class="tu-note" id="tu-note">–</div>
    <div class="tu-sub" id="tu-sub">Tekan Mulai lalu petik senar</div>
    <div class="tu-st" id="tu-st"></div>
    <div class="tu-str" id="tu-str"></div>
    <div class="tb-note" style="text-align:center">Tap senar untuk memilih senar target & memutar nada acuan (tune by ear). Pilih "Auto" untuk mendeteksi senar otomatis.</div>
    <div class="tb-row" style="justify-content:center;margin-top:12px">
      <button class="tb-btn alt" id="tu-auto">Auto: ON</button>
      <button class="tb-btn" id="tu-go">Mulai Tuner</button>
    </div>
  </div>`;
  const q = s => root.querySelector(s);
  let notes = [], target = -1, auto = true, ctx = null, stream = null, an = null, buf = null, raf = 0, last = 0, hist = [], lastHit = 0, held = 0;
  const a4 = () => +q('#tu-a4').value;
  const freqOf = m => a4() * Math.pow(2, (m - 69) / 12);
  function loadTunings() {
    const t = TU_INST[q('#tu-in').value]; q('#tu-tn').innerHTML = Object.keys(t).map(k => `<option>${k}</option>`).join(''); loadStrings();
  }
  function loadStrings() {
    notes = TU_INST[q('#tu-in').value][q('#tu-tn').value].split(' ').map(tuMidi); target = -1; held = 0;
    q('#tu-str').innerHTML = notes.map((m, i) => `<button class="tu-s" data-i="${i}">${tuName(m).replace(/\d/, '')}<small>${tuName(m).match(/\d/)[0]} · ${freqOf(m).toFixed(1)}Hz</small></button>`).join('');
    q('#tu-str').querySelectorAll('.tu-s').forEach(b => b.onclick = () => { target = +b.dataset.i; auto = false; q('#tu-auto').textContent = 'Auto: OFF'; mark(); tone(notes[target]); });
    mark();
  }
  function mark(hit, ok) {
    q('#tu-str').querySelectorAll('.tu-s').forEach((b, i) => { b.classList.toggle('sel', !auto && i === target); b.classList.toggle('hit', auto && i === hit); b.classList.toggle('ok', i === hit && !!ok); });
  }
  function tone(m) {
    try {
      const c = ctx || (tone.c = tone.c || new (window.AudioContext || window.webkitAudioContext)()); if (c.state === 'suspended') c.resume();
      const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = freqOf(m);
      g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(.35, c.currentTime + .03); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + 2.4);
      o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 2.5);
    } catch (e) { }
  }
  function show(f) {
    const nd = q('#tu-nd');
    if (!f) { if (performance.now() - lastHit > 900) { nd.style.transform = 'rotate(0deg)'; q('#tu-st').textContent = ''; q('#tu-sub').textContent = 'Petik senar…'; q('#tu-note').textContent = '–'; mark(-1); } return; }
    lastHit = performance.now();
    let i = target;
    if (auto || i < 0) { let best = 1e9; notes.forEach((m, k) => { const c = Math.abs(1200 * Math.log2(f / freqOf(m))); if (c < best) { best = c; i = k; } }); }
    const m = notes[i], cents = 1200 * Math.log2(f / freqOf(m)), cl = clamp(cents, -50, 50), ok = Math.abs(cents) <= 5;
    nd.style.transform = `rotate(${cl / 50 * 60}deg)`;
    const nm = tuName(m); q('#tu-note').innerHTML = `${nm.replace(/\d/, '')}<small>${nm.match(/\d/)[0]}</small>`;
    q('#tu-sub').textContent = `${f.toFixed(1)} Hz · target ${freqOf(m).toFixed(1)} Hz · ${cents > 0 ? '+' : ''}${cents.toFixed(0)} cent`;
    const st = q('#tu-st'); st.textContent = ok ? 'Pas! ✓' : cents < 0 ? '↑ Terlalu rendah – kencangkan senar' : '↓ Terlalu tinggi – kendurkan senar'; st.style.color = ok ? '#22c55e' : '';
    mark(i, ok);
  }
  function loop(t) {
    if (!root.isConnected) { stop(); return; }
    raf = requestAnimationFrame(loop);
    if (t - last < 60) return; last = t;
    an.getFloatTimeDomainData(buf);
    const lo = freqOf(Math.min(...notes)) * .7, hi = freqOf(Math.max(...notes)) * 1.8;
    const f = yinPitch(buf, ctx.sampleRate, lo, hi);
    if (f) { hist.push(f); if (hist.length > 5) hist.shift(); const s = hist.slice().sort((a, b) => a - b); show(s[s.length >> 1]); } else { hist = []; show(0); }
  }
  async function start() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Browser/aplikasi ini tidak mendukung mikrofon'); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch (e) { q('#tu-sub').textContent = 'Izin mikrofon ditolak. Aktifkan izin mikrofon lalu coba lagi.'; return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') await ctx.resume();
    an = ctx.createAnalyser(); an.fftSize = 8192; ctx.createMediaStreamSource(stream).connect(an); buf = new Float32Array(an.fftSize);
    q('#tu-go').textContent = 'Stop'; q('#tu-sub').textContent = 'Mendengarkan… petik senar'; hist = []; raf = requestAnimationFrame(loop);
  }
  function stop() {
    cancelAnimationFrame(raf); raf = 0;
    if (stream) stream.getTracks().forEach(t => t.stop()); stream = null;
    if (ctx) { try { ctx.close(); } catch (e) { } ctx = null; }
    if (root.isConnected) { q('#tu-go').textContent = 'Mulai Tuner'; q('#tu-sub').textContent = 'Tekan Mulai lalu petik senar'; q('#tu-st').textContent = ''; q('#tu-note').textContent = '–'; q('#tu-nd').style.transform = 'rotate(0deg)'; mark(-1); }
  }
  q('#tu-go').onclick = () => (stream ? stop() : start());
  q('#tu-auto').onclick = () => { auto = !auto; if (auto) target = -1; q('#tu-auto').textContent = 'Auto: ' + (auto ? 'ON' : 'OFF'); mark(-1); };
  q('#tu-in').onchange = loadTunings; q('#tu-tn').onchange = loadStrings; q('#tu-a4').onchange = loadStrings;
  loadTunings();
  return stop;
}

registerTool({
  id: 'perbaiki-chord', name: 'Perbaiki Chord Gitar', category: 'Music', badge: 'BARU',
  description: 'Tuner gitar online via mikrofon (gitar, bass, ukulele, biola, dll) + rapikan chord, transpose, capo, dan diagram jari.',
  keywords: 'tuner gitar stem gitar guitar tuner online chord gitar kunci gitar perbaiki transpose capo diagram kord lagu akor ukulele bass biola',
  icon: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  mount(host) {
    css();
    host.innerHTML = `<div class="tb-row" style="gap:6px"><button class="tb-chip on" data-t="tu">🎸 Tuner</button><button class="tb-chip" data-t="ch">Perbaiki Chord</button></div><div id="tu-pane"></div><div id="ch-pane" hidden></div>`;
    const stopTuner = tuner(host.querySelector('#tu-pane'));
    host.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
      host.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b));
      host.querySelector('#tu-pane').hidden = b.dataset.t !== 'tu'; host.querySelector('#ch-pane').hidden = b.dataset.t !== 'ch';
      if (b.dataset.t !== 'tu') stopTuner();
    });
    const root = host.querySelector('#ch-pane');
    root.innerHTML = `
    <div class="tb-card" style="margin-top:0">
      <label class="tb-lbl">Tempel lirik + chord (chord di atas lirik, atau di dalam [kurung siku])</label>
      <textarea id="ch-in" class="field tb-ta" spellcheck="false">[Verse]
am       F
Ini lagu contoh
C        g
Perbaiki chord-nya
Dm7  G7  Cmaj7
Selesai [Am] di sini</textarea>
      <div class="tb-grid">
        <div><label class="tb-lbl">Transpose (semitone)</label><div class="tb-row"><button class="tb-btn alt" id="ch-m">−</button><b id="ch-s" style="min-width:28px;text-align:center">0</b><button class="tb-btn alt" id="ch-p">+</button></div></div>
        <div><label class="tb-lbl">Capo (fret)</label><select id="ch-capo" class="field">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<option value="${n}">${n ? 'Capo ' + n : 'Tanpa capo'}</option>`).join('')}</select></div>
        <div><label class="tb-lbl">Tulis kres/mol</label><select id="ch-fl" class="field"><option value="0">Kres (C#, F#)</option><option value="1">Mol (Db, Gb)</option></select></div>
      </div>
    </div>
    <div class="tb-card"><div class="tb-row" style="justify-content:space-between"><b>Hasil</b><button class="tb-btn alt" id="ch-copy">Salin hasil</button></div>
      <div id="ch-fix" class="tb-note"></div><div id="ch-out" class="tb-pre" style="margin-top:8px"></div></div>
    <div class="tb-card"><b>Diagram jari</b><div class="tb-note" style="margin-top:2px">× = senar tidak dipetik, ○ = senar kosong. Senar kiri = senar 6 (paling tebal).</div><div id="ch-dg" class="tb-row" style="gap:14px;margin-top:8px"></div></div>`;
    const q = s => root.querySelector(s); let steps = 0, plain = '';
    function render() {
      const capo = +q('#ch-capo').value, r = processChords(q('#ch-in').value, steps, q('#ch-fl').value === '1', capo);
      plain = r.lines.map(l => l.s).join('\n');
      q('#ch-out').innerHTML = (capo ? `<div class="tb-ch">Capo fret ${capo} (mainkan bentuk chord di bawah)</div>` : '') +
        r.lines.map(l => l.t === 'c' ? `<span class="tb-ch">${esc(l.s)}</span>` : esc(l.s).replace(/\[([^\]]+)\]/g, '<span class="tb-ch">[$1]</span>')).join('\n');
      q('#ch-fix').innerHTML = r.fixes.length ? 'Diperbaiki otomatis: ' + r.fixes.map(esc).join(', ') : 'Tidak ada kesalahan penulisan chord yang perlu diperbaiki.';
      q('#ch-s').textContent = (steps > 0 ? '+' : '') + steps;
      q('#ch-dg').innerHTML = r.used.map(([name, ch]) => `<div style="text-align:center"><div style="font-weight:700">${esc(name)}</div>${chordSVG(ch ? shapeFor(ch) : null)}</div>`).join('') || '<span class="tb-note">Belum ada chord terdeteksi.</span>';
    }
    q('#ch-in').oninput = render; q('#ch-capo').onchange = render; q('#ch-fl').onchange = render;
    q('#ch-p').onclick = () => { steps = clamp(steps + 1, -11, 11); render(); };
    q('#ch-m').onclick = () => { steps = clamp(steps - 1, -11, 11); render(); };
    q('#ch-copy').onclick = () => { try { (window.Util && Util.copy) ? Util.copy(plain) : navigator.clipboard.writeText(plain); toast('Tersalin'); } catch (e) { toast('Gagal menyalin'); } };
    render();
  }
});

/* =====================================================================
   7. SKETSA GAMBAR
   ===================================================================== */
function boxBlur(src, w, h, r, passes) {
  const a = Float32Array.from(src), b = new Float32Array(a.length), win = 2 * r + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      const o = y * w; let acc = 0;
      for (let x = -r; x <= r; x++) acc += a[o + clamp(x, 0, w - 1)];
      for (let x = 0; x < w; x++) { b[o + x] = acc / win; acc += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; }
    }
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += b[clamp(y, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) { a[y * w + x] = acc / win; acc += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; }
    }
  }
  return a;
}
TBX.boxBlur = boxBlur;

registerTool({
  id: 'sketsa-gambar', name: 'Sketsa Gambar', category: 'Creative', badge: 'BARU',
  description: 'Ubah foto atau gambar apa saja menjadi sketsa pensil, pensil warna, atau garis tinta.',
  keywords: 'sketsa gambar foto pensil sketch drawing tinta garis efek lukisan convert',
  icon: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  mount(root) {
    css();
    root.innerHTML = `
    <div class="tb-card" style="margin-top:0">
      <input id="sk-f" type="file" accept="image/*" class="field">
      <div class="tb-grid">
        <div><label class="tb-lbl">Gaya</label><select id="sk-st" class="field"><option value="pencil">Sketsa pensil</option><option value="color">Pensil warna</option><option value="ink">Garis tinta</option></select></div>
        <div><label class="tb-lbl">Ketebalan / kehalusan</label><input id="sk-r" class="tb-rng" type="range" min="2" max="40" value="14"></div>
        <div><label class="tb-lbl">Kontras</label><input id="sk-c" class="tb-rng" type="range" min="50" max="220" value="110"></div>
        <div><label class="tb-lbl">Kegelapan garis</label><input id="sk-d" class="tb-rng" type="range" min="0" max="100" value="35"></div>
      </div>
      <label class="tb-lbl"><input id="sk-p" type="checkbox"> Latar kertas krem</label>
    </div>
    <div class="tb-card"><canvas id="sk-cv" style="width:100%;border-radius:10px;display:none"></canvas><div id="sk-ph" class="tb-note">Pilih gambar untuk mulai.</div>
      <button id="sk-dl" class="tb-btn" style="margin-top:10px;display:none">Unduh PNG</button></div>`;
    const q = s => root.querySelector(s), cv = q('#sk-cv');
    let gray = null, rgb = null, w = 0, h = 0, tm = null;
    q('#sk-f').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const img = await loadImage(f), sc = Math.min(1, 1400 / Math.max(img.width, img.height));
        w = Math.max(1, Math.round(img.width * sc)); h = Math.max(1, Math.round(img.height * sc));
        const s = document.createElement('canvas'); s.width = w; s.height = h; const c = s.getContext('2d');
        c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.drawImage(img, 0, 0, w, h);
        rgb = c.getImageData(0, 0, w, h).data; gray = new Float32Array(w * h);
        for (let i = 0, j = 0; i < gray.length; i++, j += 4) gray[i] = .299 * rgb[j] + .587 * rgb[j + 1] + .114 * rgb[j + 2];
        render();
      } catch (err) { toast(err.message); }
    };
    function render() {
      if (!gray) return;
      const style = q('#sk-st').value, r = Math.max(1, Math.round(+q('#sk-r').value * Math.max(w, h) / 1000));
      const con = +q('#sk-c').value / 100, gam = 1 + (+q('#sk-d').value) / 50, paper = q('#sk-p').checked;
      const n = w * h, out = new Float32Array(n);
      if (style === 'ink') {
        const b = boxBlur(gray, w, h, Math.max(1, Math.round(r / 4)), 2);
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
          const i = y * w + x;
          const gx = -b[i - w - 1] - 2 * b[i - 1] - b[i + w - 1] + b[i - w + 1] + 2 * b[i + 1] + b[i + w + 1];
          const gy = -b[i - w - 1] - 2 * b[i - w] - b[i - w + 1] + b[i + w - 1] + 2 * b[i + w] + b[i + w + 1];
          out[i] = 255 - clamp((Math.sqrt(gx * gx + gy * gy) - 18) * 3.2, 0, 255);
        }
        out.fill(255, 0, w); out.fill(255, n - w, n);
      } else {
        const inv = new Float32Array(n); for (let i = 0; i < n; i++) inv[i] = 255 - gray[i];
        const bl = boxBlur(inv, w, h, r, 3);
        for (let i = 0; i < n; i++) out[i] = Math.min(255, gray[i] * 255 / (256 - bl[i]));
      }
      cv.width = w; cv.height = h; const c = cv.getContext('2d'), img = c.createImageData(w, h), d = img.data;
      for (let i = 0, j = 0; i < n; i++, j += 4) {
        let v = clamp((out[i] - 128) * con + 128, 0, 255); v = 255 * Math.pow(v / 255, gam);
        let R = v, G = v, B = v;
        if (style === 'color') { const k = v / 255; R = k * (rgb[j] * .6 + 102); G = k * (rgb[j + 1] * .6 + 102); B = k * (rgb[j + 2] * .6 + 102); }
        if (paper) { R *= 1; G *= .972; B *= .92; }
        d[j] = R; d[j + 1] = G; d[j + 2] = B; d[j + 3] = 255;
      }
      c.putImageData(img, 0, 0); cv.style.display = 'block'; q('#sk-ph').style.display = 'none'; q('#sk-dl').style.display = 'inline-block';
    }
    root.querySelectorAll('input[type=range],select,#sk-p').forEach(el => el.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(render, 80); }));
    q('#sk-dl').onclick = () => cv.toBlob(b => b && download(b, 'sketsa.png'), 'image/png');
  }
});

/* =====================================================================
   KIT STICKER WHATSAPP (dipakai tool 8 dan 9)
   Kenapa sticker sebelumnya tidak "masuk" ke WhatsApp:
   - WebP dari canvas tidak punya metadata sticker (chunk EXIF "sticker-pack-*"),
     jadi WhatsApp / aplikasi pembuat pack menganggapnya gambar biasa.
   - Ukuran sering > 100 KB (static) / > 500 KB (animasi) -> ditolak WhatsApp.
   - Safari / sebagian browser diam-diam memberi PNG saat diminta WebP.
   Kit ini: menyusun WebP sendiri (RIFF), menyuntik EXIF WhatsApp, mengecilkan
   ukuran otomatis, memvalidasi hasilnya, dan merakit WebP animasi (ANIM/ANMF).
   ===================================================================== */
const WA = (() => {
  const enc = new TextEncoder();
  const u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
  const u24 = n => [n & 255, (n >> 8) & 255, (n >> 16) & 255];
  const tag = s => [s.charCodeAt(0), s.charCodeAt(1), s.charCodeAt(2), s.charCodeAt(3)];
  const cat = list => { let n = 0; list.forEach(a => n += a.length); const o = new Uint8Array(n); let p = 0; list.forEach(a => { o.set(a, p); p += a.length; }); return o; };
  const chunk = (id, data) => { const o = new Uint8Array(8 + data.length + (data.length & 1)); o.set(tag(id), 0); o.set(u32(data.length), 4); o.set(data, 8); return o; };
  const riff = chunks => { const body = cat(chunks), o = new Uint8Array(12 + body.length); o.set(tag('RIFF'), 0); o.set(u32(4 + body.length), 4); o.set(tag('WEBP'), 8); o.set(body, 12); return o; };
  const isWebp = u => !!u && u.length > 12 && String.fromCharCode(u[0], u[1], u[2], u[3]) === 'RIFF' && String.fromCharCode(u[8], u[9], u[10], u[11]) === 'WEBP';
  function parse(u) {
    const out = []; let p = 12;
    while (p + 8 <= u.length) {
      const id = String.fromCharCode(u[p], u[p + 1], u[p + 2], u[p + 3]), n = u[p + 4] | u[p + 5] << 8 | u[p + 6] << 16 | u[p + 7] << 24 >>> 0;
      out.push({ id, data: u.subarray(p + 8, p + 8 + n) }); p += 8 + n + (n & 1);
    }
    return out;
  }
  /* ALPH + VP8 / VP8L saja: itulah "isi gambar" satu frame */
  function imageChunks(u) {
    if (!isWebp(u)) throw new Error('Bukan file WebP');
    const k = parse(u).filter(c => c.id === 'ALPH' || c.id === 'VP8 ' || c.id === 'VP8L');
    if (!k.some(c => c.id !== 'ALPH')) throw new Error('Data gambar WebP tidak ditemukan');
    return k;
  }
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'ryntax-' + Date.now() + '-' + Math.random().toString(16).slice(2));
  function exif(meta) {
    const json = enc.encode(JSON.stringify({
      'sticker-pack-id': meta.id || uuid(),
      'sticker-pack-name': meta.name || 'RyntaxTools',
      'sticker-pack-publisher': meta.publisher || 'RyntaxTools',
      'android-app-store-link': '', 'ios-app-store-link': '',
      emojis: meta.emojis && meta.emojis.length ? meta.emojis : ['😀']
    }));
    const head = Uint8Array.from([0x49, 0x49, 0x2A, 0, 8, 0, 0, 0, 1, 0, 0x41, 0x57, 7, 0, 0, 0, 0, 0, 0x16, 0, 0, 0]);
    new DataView(head.buffer).setUint32(14, json.length, true);
    return cat([head, json]);
  }
  const vp8x = (flags, w, h) => chunk('VP8X', Uint8Array.from([flags, 0, 0, 0, ...u24(w - 1), ...u24(h - 1)]));
  function buildStatic(frame, w, h, meta) {
    return riff([vp8x(0x10 | 0x08, w, h), ...imageChunks(frame).map(c => chunk(c.id, c.data)), chunk('EXIF', exif(meta))]);
  }
  function buildAnim(frames, w, h, meta) {
    const anmf = frames.map(f => chunk('ANMF', cat([
      Uint8Array.from([...u24(0), ...u24(0), ...u24(w - 1), ...u24(h - 1), ...u24(f.dur), 3]), /* tanpa blend + dispose ke latar */
      ...imageChunks(f.u8).map(c => chunk(c.id, c.data))
    ])));
    return riff([vp8x(0x02 | 0x10 | 0x08, w, h), chunk('ANIM', Uint8Array.from([0, 0, 0, 0, 0, 0])), ...anmf, chunk('EXIF', exif(meta))]);
  }
  /* canvas -> WebP. null kalau browser tidak bisa menulis WebP (misal Safari: diam-diam jadi PNG) */
  const toWebp = (cv, q) => new Promise(ok => cv.toBlob(b => ok(b && b.type === 'image/webp' ? b : null), 'image/webp', q));
  const bytes = async b => new Uint8Array(await b.arrayBuffer());
  /* WebP statis: cari kualitas tertinggi yang muat <= limit (WhatsApp: 100 KB) */
  async function fitStatic(cv, meta, limit = 100000) {
    const w = cv.width, h = cv.height; let lo = 0.02, hi = 0.95, best = null;
    const tryQ = async q => { const b = await toWebp(cv, q); if (!b) return null; return buildStatic(await bytes(b), w, h, meta); };
    let u = await tryQ(0.9); if (!u) return null;
    if (u.length <= limit) return { u8: u, ok: true };
    for (let i = 0; i < 8; i++) {
      const q = (lo + hi) / 2; u = await tryQ(q);
      if (u.length <= limit) { best = u; lo = q; } else hi = q;
    }
    if (best) return { u8: best, ok: true };
    return { u8: await tryQ(0.02), ok: false };
  }
  const kb = n => (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
  /* ZIP tanpa kompresi (cukup untuk .wastickers) */
  const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const parts = [], cen = []; let off = 0;
    for (const f of files) {
      const nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
      const lh = new Uint8Array(30 + nm.length), dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true); dv.setUint16(12, 0x21, true);
      dv.setUint32(14, crc, true); dv.setUint32(18, sz, true); dv.setUint32(22, sz, true); dv.setUint16(26, nm.length, true); lh.set(nm, 30);
      const ch = new Uint8Array(46 + nm.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(14, 0x21, true);
      cv.setUint32(16, crc, true); cv.setUint32(20, sz, true); cv.setUint32(24, sz, true); cv.setUint16(28, nm.length, true); cv.setUint32(42, off, true); ch.set(nm, 46);
      parts.push(lh, f.data); cen.push(ch); off += lh.length + sz;
    }
    const cd = cat(cen), end = new Uint8Array(22), ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, cd.length, true); ev.setUint32(16, off, true);
    return cat([...parts, cd, end]);
  }
  /* paket .wastickers (zip datar: author.txt, title.txt, stiker .webp, cover .png 96x96) — format yang dibaca aplikasi Sticker Maker */
  function wastickers(stickers, title, author, cover) {
    const ts = Math.floor(Date.now() / 1000), files = [{ name: 'author.txt', data: enc.encode(author) }, { name: 'title.txt', data: enc.encode(title) }];
    stickers.forEach((u8, i) => files.push({ name: (ts + i) + '.webp', data: u8 }));
    files.push({ name: ts + '.png', data: cover });
    return new Blob([zip(files)], { type: 'application/octet-stream' });
  }
  return { zip, wastickers, isWebp, parse, exif, buildStatic, buildAnim, toWebp, bytes, fitStatic, kb, uuid };
})();
TBX.WA = WA;

/* meta pack (nama & pembuat) — disimpan di browser supaya tidak mengetik ulang */
const META_KEY = 'ryntax_wa_meta';
function metaHtml(p) {
  let m = {}; try { m = JSON.parse(localStorage.getItem(META_KEY) || '{}'); } catch (e) { }
  return `<div><label class="tb-lbl">Nama pack</label><input id="${p}-pn" class="field" type="text" maxlength="40" value="${esc(m.name || 'RyntaxTools')}"></div>
    <div><label class="tb-lbl">Pembuat</label><input id="${p}-pp" class="field" type="text" maxlength="40" value="${esc(m.publisher || 'RyntaxTools')}"></div>`;
}
function getMeta(root, p) {
  const v = id => (root.querySelector('#' + p + '-' + id) || {}).value || '';
  const name = v('pn').trim() || 'RyntaxTools', publisher = v('pp').trim() || 'RyntaxTools';
  try { localStorage.setItem(META_KEY, JSON.stringify({ name, publisher })); } catch (e) { }
  return { name, publisher, emojis: ['😀'] };
}
async function shareFiles(files, title, opts) {
  /* APK: lembar bagikan Android lewat plugin native (navigator.share di WebView tidak mendukung file) */
  try {
    const W = TBX.WAN;
    /* diagnosa hanya relevan di dalam aplikasi (WebView Capacitor); di browser biasa tidak perlu ditampilkan */
    if (window.Capacitor && !(W && W.ok())) toast('Diagnosa → Capacitor: ' + !!window.Capacitor + ' | androidBridge: ' + (typeof window.androidBridge) + ' | WebView: ' + /; wv\)/.test(navigator.userAgent) + ' | host: ' + location.host + ' | platform: ' + (window.Capacitor && Capacitor.getPlatform ? Capacitor.getPlatform() : '-') + ' | WaSticker: ' + (window.Capacitor && Capacitor.isPluginAvailable ? Capacitor.isPluginAvailable('WaSticker') : '-'));
    if (W && W.ok() && files && files[0]) {
      const f = files[0];
      await W.call('shareFile', { name: f.name, mime: f.type || 'application/octet-stream', title: title || '', wa: !!(opts && opts.wa), data: await W.blobB64(f) });
      return true;
    }
  } catch (e) { toast('Native gagal: ' + (e && (e.message || e.errorMessage || e.code) || e)); /* APK lama tanpa shareFile -> coba cara web */ }
  try {
    if (navigator.canShare && navigator.canShare({ files })) { await navigator.share({ files, title }); return true; }
  } catch (e) { if (e && e.name === 'AbortError') return true; }
  return false;
}
async function trayPng(cv) {
  const t = document.createElement('canvas'); t.width = t.height = 96; t.getContext('2d').drawImage(cv, 0, 0, 96, 96);
  return new Promise(ok => t.toBlob(ok, 'image/png'));
}
const u8of = async b => b ? new Uint8Array(await b.arrayBuffer()) : null;

/* ---- Kirim langsung ke chat WhatsApp (server /api/wasticker -> WhatsApp Cloud API). Kotak hanya muncul bila server sudah dikonfigurasi. ---- */
let waCfg = null;
async function waStatus() {
  if (waCfg) return waCfg;
  try { const r = await fetch('/api/wasticker', { signal: AbortSignal.timeout(8000) }); waCfg = r.ok ? await r.json() : { configured: false }; } catch (e) { waCfg = { configured: false }; }
  return waCfg;
}
const waSendHtml = p => `<div class="tb-card" id="${p}-wbox" style="display:none"><b>Kirim langsung ke WhatsApp</b>
  <div class="tb-row" style="margin-top:8px"><a id="${p}-wbot" class="tb-btn alt" target="_blank" rel="noopener" style="text-decoration:none;display:none">1. Buka chat bot</a>
  <input id="${p}-wph" class="field" type="tel" inputmode="tel" autocomplete="tel" placeholder="Nomor WA kamu, mis. 0812xxxx" style="max-width:240px"><button class="tb-btn" id="${p}-wsend">2. Kirim sebagai stiker</button></div>
  <p class="tb-note" id="${p}-wmsg"></p></div>`;
/* getBlob: Blob WebP stiker (atau null). getAudio (opsional): Blob MP3 yang ikut dikirim SETELAH stiker, supaya terasa seperti stiker bersuara. */
async function waBind(root, p, getBlob, getAudio) {
  const q = s => root.querySelector(s), box = q('#' + p + '-wbox'); if (!box) return;
  const cfg = await waStatus(); if (!cfg.configured) return;
  box.style.display = 'block';
  if (cfg.bot) { const a = q('#' + p + '-wbot'); a.href = 'https://wa.me/' + cfg.bot + '?text=hi'; a.style.display = 'inline-block'; }
  const ph = q('#' + p + '-wph'), btn = q('#' + p + '-wsend'), msg = q('#' + p + '-wmsg');
  const withAudio = !!getAudio && cfg.audio !== false;
  btn.textContent = withAudio ? '2. Kirim stiker + suara' : '2. Kirim sebagai stiker';
  try { ph.value = localStorage.getItem('ryntax_wa_phone') || ''; } catch (e) { }
  btn.onclick = async () => {
    const phone = ph.value.trim(); if (phone.replace(/\D/g, '').length < 8) { msg.textContent = 'Isi nomor WhatsApp dulu.'; return; }
    try { localStorage.setItem('ryntax_wa_phone', phone); } catch (e) { }
    btn.disabled = true; msg.textContent = 'Menyiapkan stiker…';
    try {
      const blob = await getBlob(); if (!blob) { msg.textContent = 'Stiker belum siap atau melebihi batas ukuran WhatsApp.'; return; }
      const au = withAudio ? await getAudio() : null;
      msg.textContent = au ? 'Mengirim stiker + suara ke WhatsApp…' : 'Mengirim ke WhatsApp…';
      const fd = new FormData(); fd.set('phone', phone); fd.set('sticker', new File([blob], 'sticker.webp', { type: 'image/webp' }));
      if (au) fd.set('audio', new File([au], 'suara-sticker.mp3', { type: 'audio/mpeg' }));
      const r = await fetch('/api/wasticker', { method: 'POST', body: fd }), j = await r.json().catch(() => ({}));
      msg.textContent = (r.ok && j.ok ? '✓ ' : '⚠ ') + (j.message || 'Gagal mengirim (HTTP ' + r.status + ').');
    } catch (e) { msg.textContent = '⚠ Gagal terhubung ke server: ' + e.message; }
    finally { btn.disabled = false; }
  };
}

/* =====================================================================
   STIKER DI APLIKASI ANDROID (tanpa aplikasi tambahan)
   Di APK RyntaxTools ada plugin native "WaSticker" + ContentProvider, jadi
   aplikasi ini sendiri yang menyerahkan pack ke WhatsApp (dialog resmi
   "Tambahkan ke WhatsApp"). Aturan WhatsApp: 3–30 stiker per pack, statis
   dan animasi tidak boleh dicampur, ikon tray 96x96 PNG.
   Di browser biasa bagian pack disembunyikan.
   ===================================================================== */
const WAN = {
  ok() {
    const C = window.Capacitor; if (!C) return false;
    const nat = C.isNativePlatform ? C.isNativePlatform() : (C.getPlatform && C.getPlatform() !== 'web');
    return !!nat && (!C.isPluginAvailable || C.isPluginAvailable('WaSticker'));
  },
  call(m, o) {
    const C = window.Capacitor, P = C && C.Plugins && C.Plugins.WaSticker;
    if (P && typeof P[m] === 'function') return P[m](o || {});
    if (C && C.registerPlugin) return (WAN._p || (WAN._p = C.registerPlugin('WaSticker')))[m](o || {});
    if (C && C.nativePromise) return C.nativePromise('WaSticker', m, o || {});
    return Promise.reject(new Error('Plugin WaSticker tidak tersedia'));
  },
  b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); },
  async blobB64(b) { return WAN.b64(new Uint8Array(await b.arrayBuffer())); }
};
TBX.WAN = WAN;
const PACKS = TBX.stPacks = TBX.stPacks || { static: [], anim: [] };
const packId = (kind, fresh) => {
  const k = 'ryntax_wa_pack_' + kind; let id = '';
  try { id = fresh ? '' : localStorage.getItem(k) || ''; } catch (e) { }
  if (!id) { id = 'ryntax_' + kind + '_' + Date.now().toString(36); try { localStorage.setItem(k, id); } catch (e) { } }
  return id;
};
const packHtml = p => `<div class="tb-card" id="${p}-pk" style="display:none">
  <div class="tb-row" style="justify-content:space-between"><b>Pack stiker</b><span id="${p}-pc" class="tb-note" style="margin:0"></span></div>
  <div id="${p}-pl" class="tb-row" style="margin:8px 0"></div>
  <div class="tb-row"><button class="tb-btn" id="${p}-wa" disabled>Tambahkan ke WhatsApp</button><button class="tb-btn alt" id="${p}-clr" disabled>Kosongkan</button></div>
  <p id="${p}-pm" class="tb-note"></p></div>`;
function packBind(root, p, kind) {
  const q = s => root.querySelector(s), items = PACKS[kind], on = WAN.ok();
  const msg = t => q('#' + p + '-pm').textContent = t || '';
  if (!on) {
    /* di dalam APK tapi plugin native tidak ada = APK lama / belum di-build ulang */
    const C = window.Capacitor, inApp = !!(C && (C.isNativePlatform ? C.isNativePlatform() : C.getPlatform && C.getPlatform() !== 'web'));
    if (inApp) { q('#' + p + '-pk').style.display = 'block'; q('#' + p + '-wa').style.display = q('#' + p + '-clr').style.display = 'none'; msg('⚠ Plugin stiker WhatsApp tidak ada di APK ini. Pasang APK hasil build terbaru.'); }
    return { on, add() { } };
  }
  q('#' + p + '-pk').style.display = 'block';
  function render() {
    const n = items.length;
    q('#' + p + '-pc').textContent = n + '/30' + (n > 0 && n < 3 ? ' · diisi otomatis sampai 3' : '');
    const l = q('#' + p + '-pl'); l.innerHTML = '';
    items.forEach((it, i) => {
      const d = document.createElement('div'); d.className = 'tb-chk'; d.style.cssText = 'position:relative;width:64px;height:64px;border-radius:8px;overflow:hidden';
      d.innerHTML = `<img src="${it.url}" style="width:100%;height:100%;display:block" alt=""><button type="button" style="position:absolute;top:0;right:0;border:0;background:#000a;color:#fff;font-size:12px;line-height:1;padding:3px 5px;cursor:pointer" aria-label="Hapus">✕</button>`;
      d.querySelector('button').onclick = () => { URL.revokeObjectURL(it.url); items.splice(i, 1); render(); };
      l.appendChild(d);
    });
    q('#' + p + '-wa').disabled = n < 1; q('#' + p + '-clr').disabled = !n;
  }
  q('#' + p + '-clr').onclick = () => { items.forEach(i => URL.revokeObjectURL(i.url)); items.length = 0; packId(kind, true); msg(''); render(); };
  q('#' + p + '-wa').onclick = async () => {
    const btn = q('#' + p + '-wa'); if (!items.length) return;
    btn.disabled = true;
    /* WhatsApp mewajibkan minimal 3 stiker per pack: kalau baru 1-2, salin yang ada sampai genap 3 */
    const list = items.slice(); for (let k = 0; list.length < 3; k++) list.push(items[k % items.length]);
    try {
      const st = await WAN.call('status');
      if (!st.whatsapp && !st.business) { msg('⚠ WhatsApp belum terpasang di HP ini.'); return; }
      const m = getMeta(root, p), id = packId(kind), files = [];
      for (let i = 0; i < list.length; i++) {
        msg('Menyiapkan pack… ' + (i + 1) + '/' + list.length);
        const name = 's' + (i + 1) + '.webp'; files.push({ file: name, emojis: ['😀'] });
        await WAN.call('writeFile', { identifier: id, name, data: WAN.b64(list[i].u8) });
      }
      await WAN.call('writeFile', { identifier: id, name: 'tray.png', data: WAN.b64(list[0].tray) });
      await WAN.call('commitPack', { identifier: id, name: m.name, publisher: m.publisher, animated: kind === 'anim', tray: 'tray.png', stickers: files });
      msg('Membuka WhatsApp…');
      const r = await WAN.call('addToWhatsApp', { identifier: id, name: m.name });
      msg(r && r.added ? '✓ Pack masuk ke WhatsApp.' : r && r.error ? '⚠ WhatsApp menolak: ' + r.error : 'Dibatalkan.');
    } catch (e) { msg('⚠ ' + (e && e.message || e)); }
    finally { btn.disabled = items.length < 1; }
  };
  render();
  return {
    on,
    add(u8, tray) {
      if (items.length >= 30) { toast('Maksimal 30 stiker per pack'); return false; }
      items.push({ u8, tray, url: URL.createObjectURL(new Blob([u8], { type: 'image/webp' })) }); render();
      toast('Ditambahkan ke pack (' + items.length + ')'); return true;
    }
  };
}

/* =====================================================================
   EDITOR STIKER (dipakai Pembuat Sticker & Sticker Bersuara)
   - Gambar/video: geser dengan 1 jari, cubit (2 jari) / scroll untuk zoom.
   - Tulis kata: muncul di stiker dengan ukuran otomatis pas, bisa digeser,
     dicubit untuk ubah ukuran & putar, ganti warna, atau dihapus.
   ===================================================================== */
const ST_COLORS = ['#ffffff', '#000000', '#facc15', '#ef4444', '#22c55e', '#3b82f6', '#ec4899', '#a855f7'];
const stFont = s => `900 ${Math.round(s)}px Impact, 'Arial Black', 'Segoe UI', sans-serif`;
const ST_WRAP = 470;
function stLayout(c, it) {
  c.font = stFont(it.size);
  const lines = [];
  for (const para of String(it.t).split('\n')) {
    const words = para.split(/\s+/).filter(Boolean); let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (!line || c.measureText(t).width <= ST_WRAP) line = t; else { lines.push(line); line = w; } }
    lines.push(line);
  }
  const lh = it.size * 1.08, w = Math.max(10, ...lines.map(l => c.measureText(l).width)) + it.size * .3;
  return { lines, lh, w, h: lines.length * lh + it.size * .15 };
}
function stDrawText(c, it) {
  const L = stLayout(c, it), y0 = -(L.lines.length - 1) * L.lh / 2;
  const hex = it.color.replace('#', ''), lum = (parseInt(hex.slice(0, 2), 16) * .299 + parseInt(hex.slice(2, 4), 16) * .587 + parseInt(hex.slice(4, 6), 16) * .114) / 255;
  c.save(); c.translate(it.x, it.y); c.rotate(it.rot || 0);
  c.font = stFont(it.size); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = Math.max(3, it.size / 5); c.strokeStyle = lum < .35 ? '#fff' : '#000';
  L.lines.forEach((l, i) => c.strokeText(l, 0, y0 + i * L.lh));
  c.fillStyle = it.color; L.lines.forEach((l, i) => c.fillText(l, 0, y0 + i * L.lh));
  c.restore(); return L;
}
const stTextUi = (p, chips) => `
  <div class="tb-row" style="margin-top:10px;flex-wrap:nowrap"><input id="${p}-tx" class="field" type="text" maxlength="80" enterkeyhint="done" placeholder="Tulis kata…" style="flex:1;min-width:0"><button id="${p}-ta" class="tb-btn" type="button">＋ Teks</button></div>
  <div class="tb-row" style="margin-top:8px">${ST_COLORS.map(c => `<button type="button" class="st-dot" data-col="${c}" style="background:${c}" aria-label="Warna ${c}"></button>`).join('')}<button type="button" class="tb-chip" id="${p}-td" style="display:none">🗑 Hapus teks</button></div>
  <div class="tb-row" style="margin-top:8px">${chips || ''}</div>`;

function stEditor(root, p, o) {
  const q = s => root.querySelector(s), cv = q('#' + p + '-cv'), c = cv.getContext('2d');
  const T = { x: 256, y: 256, s: 1 }, texts = [];
  let sel = -1, color = '#ffffff', locked = false, raf = 0, mode = o.mode || 'contain';
  const tx = q('#' + p + '-tx'), ta = q('#' + p + '-ta'), td = q('#' + p + '-td'), dots = [...root.querySelectorAll('.st-dot')];

  function place(w, h) {
    const s = (mode === 'cover' ? Math.max(512 / w, 512 / h) : Math.min(470 / w, 470 / h)) * T.s;
    return [T.x - w * s / 2, T.y - h * s / 2, w * s, h * s];
  }
  function paint(ctx, withSel) {
    ctx.clearRect(0, 0, 512, 512); o.draw(ctx, place);
    texts.forEach((it, i) => {
      const L = stDrawText(ctx, it);
      if (withSel && i === sel) {
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot || 0);
        ctx.setLineDash([10, 7]); ctx.lineWidth = 3; ctx.strokeStyle = '#6366f1'; ctx.strokeRect(-L.w / 2 - 8, -L.h / 2 - 8, L.w + 16, L.h + 16); ctx.restore();
      }
    });
  }
  function redraw() {
    if (raf) return;
    raf = requestAnimationFrame(() => { raf = 0; if (!o.canDraw || o.canDraw()) paint(c, true); });
  }
  /* ukuran teks otomatis pas di stiker & tidak keluar dari bidang 512x512 */
  function fit(it) { for (let s = 110; s >= 18; s -= 2) { it.size = s; const L = stLayout(c, it); if (L.w <= 480 && L.h <= 230) return; } }
  /* kotak luar teks setelah diputar */
  const bbox = it => { const L = stLayout(c, it), cs = Math.abs(Math.cos(it.rot || 0)), sn = Math.abs(Math.sin(it.rot || 0)); return [L.w * cs + L.h * sn, L.w * sn + L.h * cs]; };
  function shrink(it) { let [w, h] = bbox(it); while ((w > 504 || h > 504) && it.size > 14) { it.size -= 2; [w, h] = bbox(it); } }
  function keepIn(it) {
    const [w, h] = bbox(it), hw = Math.min(w / 2, 256), hh = Math.min(h / 2, 256);
    it.x = clamp(it.x, hw, 512 - hw); it.y = clamp(it.y, hh, 512 - hh);
  }
  function syncUi() {
    ta.textContent = sel >= 0 ? '✓ Selesai' : '＋ Teks'; td.style.display = sel >= 0 ? '' : 'none';
    const cur = sel >= 0 ? texts[sel].color : color; dots.forEach(d => d.classList.toggle('on', d.dataset.col === cur));
  }
  function select(i) { sel = i; tx.value = i >= 0 ? texts[i].t : ''; syncUi(); redraw(); }
  ta.onclick = () => {
    if (sel >= 0) { if (!texts[sel].t.trim()) texts.splice(sel, 1); select(-1); return; }
    const t = tx.value.trim(); if (!t) { tx.focus(); toast('Tulis kata dulu'); return; }
    const n = texts.length, it = { t, x: 256, y: 256, rot: 0, size: 64, color };
    fit(it); const L = stLayout(c, it);
    if (n === 0) it.y = 512 - L.h / 2 - 10; else if (n === 1) it.y = L.h / 2 + 10;
    keepIn(it); texts.push(it); select(texts.length - 1);
  };
  tx.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ta.click(); } };
  tx.oninput = () => { if (sel < 0) return; const it = texts[sel]; it.t = tx.value; shrink(it); keepIn(it); redraw(); };
  dots.forEach(d => d.onclick = () => { color = d.dataset.col; if (sel >= 0) texts[sel].color = color; syncUi(); redraw(); });
  td.onclick = () => { if (sel >= 0) { texts.splice(sel, 1); select(-1); } };

  /* ---- sentuh / mouse ---- */
  const pts = new Map(); let g = null;
  const P = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * 512 / r.width, y: (e.clientY - r.top) * 512 / r.height }; };
  const hit = pt => {
    for (let i = texts.length - 1; i >= 0; i--) {
      const it = texts[i], L = stLayout(c, it), a = -(it.rot || 0), dx = pt.x - it.x, dy = pt.y - it.y;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= L.w / 2 + 14 && Math.abs(ly) <= L.h / 2 + 14) return i;
    }
    return -1;
  };
  const two = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(b.x - a.x, b.y - a.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x), m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; };
  function begin() {
    if (pts.size >= 2) {
      const t = two(), tgt = sel >= 0 ? texts[sel] : T;
      g = { two: true, t0: t, o: { ...tgt } };
    } else if (pts.size === 1) {
      const pt = [...pts.values()][0];
      if (!g || !g.keep) { const h = hit(pt); if (h !== sel) select(h); }
      g = { two: false, p0: pt, o: { ...(sel >= 0 ? texts[sel] : T) } };
    } else g = null;
  }
  cv.addEventListener('pointerdown', e => {
    if (locked || !o.ready()) return;
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) { }
    pts.set(e.pointerId, P(e)); begin();
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !g) return;
    pts.set(e.pointerId, P(e));
    const it = sel >= 0 ? texts[sel] : null;
    if (g.two && pts.size >= 2) {
      const t = two(), k = t.d / g.t0.d, mx = t.m.x - g.t0.m.x, my = t.m.y - g.t0.m.y;
      if (it) { it.size = clamp(g.o.size * k, 14, 220); it.rot = g.o.rot + (t.a - g.t0.a); it.x = g.o.x + mx; it.y = g.o.y + my; shrink(it); keepIn(it); }
      else { T.s = clamp(g.o.s * k, .15, 8); T.x = g.o.x + mx; T.y = g.o.y + my; }
    } else if (!g.two) {
      const pt = P(e), dx = pt.x - g.p0.x, dy = pt.y - g.p0.y;
      if (it) { it.x = g.o.x + dx; it.y = g.o.y + dy; keepIn(it); } else { T.x = g.o.x + dx; T.y = g.o.y + dy; }
    }
    redraw();
  });
  const end = e => { if (!pts.delete(e.pointerId)) return; g = pts.size ? { keep: true } : null; if (pts.size) begin(); o.onChange && o.onChange(); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('wheel', e => {
    if (locked || !o.ready()) return; e.preventDefault();
    const k = Math.exp(-e.deltaY * .0015);
    if (sel >= 0) { const it = texts[sel]; it.size = clamp(it.size * k, 14, 220); shrink(it); keepIn(it); } else T.s = clamp(T.s * k, .15, 8);
    redraw();
  }, { passive: false });

  syncUi();
  return {
    paint, redraw, select,
    set locked(v) { locked = v; if (v && sel >= 0) select(-1); },
    reset(m) { if (m) mode = m; T.x = T.y = 256; T.s = 1; redraw(); },
    /* render bersih (tanpa kotak pilihan) */
    clean(ctx) { paint(ctx, false); }
  };
}

/* =====================================================================
   8. PEMBUAT STICKER (512x512, WebP < 100KB + metadata WhatsApp)
   ===================================================================== */
function removeBg(canvas, tol) {
  const w = canvas.width, h = canvas.height, c = canvas.getContext('2d'), id = c.getImageData(0, 0, w, h), d = id.data;
  const cs = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; });
  if (cs.filter(p => p[3] < 20).length >= 3) return;
  let r = 0, g = 0, b = 0, n = 0; cs.forEach(p => { if (p[3] >= 20) { r += p[0]; g += p[1]; b += p[2]; n++; } }); r /= n; g /= n; b /= n;
  const near = i => { const dr = d[i] - r, dg = d[i + 1] - g, db = d[i + 2] - b; return Math.sqrt(dr * dr + dg * dg + db * db) <= tol; };
  const seen = new Uint8Array(w * h), st = new Int32Array(w * h); let sp = 0;
  const push = (x, y) => { const k = y * w + x; if (seen[k] || !near(k * 4)) return; seen[k] = 1; st[sp++] = k; };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (sp) { const k = st[--sp], x = k % w, y = (k / w) | 0; if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x;
    if (seen[k]) d[k * 4 + 3] = 0;
    else if ((x > 0 && seen[k - 1]) || (x < w - 1 && seen[k + 1]) || (y > 0 && seen[k - w]) || (y < h - 1 && seen[k + w])) d[k * 4 + 3] = Math.min(d[k * 4 + 3], 190);
  }
  c.putImageData(id, 0, 0);
}
TBX.removeBg = removeBg;


const STK_SUB = {};
const registerSub = (k, t) => { STK_SUB[k] = t; };
registerSub('foto', {
  id: 'pembuat-sticker', name: 'Pembuat Sticker', category: 'Creative', badge: 'BARU',
  description: 'Buat stiker WhatsApp dari foto: hapus latar, garis tepi, dan tulis kata yang bisa digeser.',
  keywords: 'sticker stiker whatsapp wa telegram hapus latar background remover meme teks tulisan kata webp png pack',
  icon: '<path d="M20 12V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6l8-8z"/><path d="M14 20v-4a2 2 0 0 1 2-2h4"/>',
  mount(root) {
    css();
    root.innerHTML = `
    <div class="tb-card" style="margin-top:0">
      <input id="st-f" type="file" accept="image/*" class="field">
      <div class="tb-chk" style="width:100%;max-width:380px;margin:10px auto 0;border-radius:12px;overflow:hidden"><canvas id="st-cv" width="512" height="512" style="width:100%;display:block;touch-action:none;cursor:grab"></canvas></div>
      ${stTextUi('st', '<button type="button" class="tb-chip on" id="st-bg">Hapus latar</button><button type="button" class="tb-chip on" id="st-ol">Garis tepi</button><button type="button" class="tb-chip" id="st-rs">Reset posisi</button>')}
      <div class="tb-grid" style="margin-top:4px">${metaHtml('st')}</div>
    </div>
    <div class="tb-card">
      <div class="tb-row" style="justify-content:center"><button class="tb-btn" id="st-add" disabled style="display:none">➕ Tambah ke pack</button><button class="tb-btn alt" id="st-png" disabled>Simpan PNG</button><button class="tb-btn alt" id="st-webp" disabled>Unduh WebP</button></div>
      <p id="st-info" class="tb-note" style="text-align:center"></p></div>
    ${packHtml('st')}
    ${waSendHtml('st')}`;
    const q = s => root.querySelector(s);
    const base = document.createElement('canvas'), cut = document.createElement('canvas'), L = document.createElement('canvas'), O = document.createElement('canvas'), X = document.createElement('canvas');
    L.width = L.height = O.width = O.height = X.width = X.height = 512;
    const lc = L.getContext('2d'), oc = O.getContext('2d'); let ready = false;
    const bgOn = () => q('#st-bg').classList.contains('on'), olOn = () => q('#st-ol').classList.contains('on');
    const ed = stEditor(root, 'st', {
      mode: 'contain', ready: () => ready,
      draw(c, place) {
        if (!ready) return;
        const [x, y, w, h] = place(cut.width, cut.height);
        lc.clearRect(0, 0, 512, 512); lc.drawImage(cut, x, y, w, h);
        if (olOn()) {
          const r = 8; oc.globalCompositeOperation = 'source-over'; oc.clearRect(0, 0, 512, 512);
          for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; oc.drawImage(L, Math.cos(a) * r, Math.sin(a) * r); }
          oc.globalCompositeOperation = 'source-in'; oc.fillStyle = '#ffffff'; oc.fillRect(0, 0, 512, 512);
          c.drawImage(O, 0, 0);
        }
        c.drawImage(L, 0, 0);
      }
    });
    const pk = packBind(root, 'st', 'static');
    if (pk.on) { q('#st-add').style.display = ''; q('#st-png').style.display = q('#st-webp').style.display = 'none'; }
    const btns = ['#st-png', '#st-webp', '#st-add', '#st-wsend'].map(q).filter(Boolean);
    const setBusy = b => { btns.forEach(x => x.disabled = b || !ready); ed.locked = b; };
    const info = t => q('#st-info').textContent = t || '';
    /* render bersih (tanpa kotak pilihan teks) ke kanvas ekspor */
    const clean = () => { ed.clean(X.getContext('2d')); return X; };
    function rebuild() {
      if (!ready) return;
      cut.width = base.width; cut.height = base.height; const x = cut.getContext('2d'); x.clearRect(0, 0, cut.width, cut.height); x.drawImage(base, 0, 0);
      if (bgOn()) removeBg(cut, 45);
      ed.redraw();
    }
    q('#st-f').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const img = await loadImage(f), sc = Math.min(1, 900 / Math.max(img.width, img.height));
        base.width = Math.max(1, Math.round(img.width * sc)); base.height = Math.max(1, Math.round(img.height * sc));
        const bx = base.getContext('2d'); bx.clearRect(0, 0, base.width, base.height); bx.drawImage(img, 0, 0, base.width, base.height);
        ready = true; setBusy(false); info(''); ed.reset(); rebuild();
      } catch (err) { toast(err.message); }
      e.target.value = '';
    };
    q('#st-bg').onclick = () => { q('#st-bg').classList.toggle('on'); rebuild(); };
    q('#st-ol').onclick = () => { q('#st-ol').classList.toggle('on'); ed.redraw(); };
    q('#st-rs').onclick = () => ed.reset();
    async function makeWebp() {
      setBusy(true); info('Membuat WebP…');
      try {
        const r = await WA.fitStatic(clean(), getMeta(root, 'st'));
        if (!r) { info('Browser ini tidak bisa membuat WebP. Pakai Chrome/Edge/Firefox terbaru, atau simpan PNG.'); return null; }
        info('WebP 512×512: ' + WA.kb(r.u8.length) + (r.ok ? ' ✓' : ' ⚠ di atas 100 KB, perkecil gambar atau teks'));
        return r;
      } catch (err) { toast('Gagal membuat WebP: ' + err.message); return null; } finally { setBusy(false); }
    }
    q('#st-png').onclick = () => clean().toBlob(b => { if (!b) return; download(b, 'sticker.png'); info('sticker.png (' + WA.kb(b.size) + ') diunduh ke perangkat, belum masuk WhatsApp.'); }, 'image/png');
    q('#st-webp').onclick = async () => { const r = await makeWebp(); if (r) download(new Blob([r.u8], { type: 'image/webp' }), 'sticker.webp'); };
    q('#st-add').onclick = async () => {
      const r = await makeWebp(); if (!r) return;
      if (!r.ok) { toast('Stiker di atas 100 KB, WhatsApp akan menolaknya'); return; }
      pk.add(r.u8, await u8of(await trayPng(clean())));
    };
    waBind(root, 'st', async () => { const r = await makeWebp(); return r && r.ok ? new Blob([r.u8], { type: 'image/webp' }) : null; });
    ed.redraw();
  }
});

/* =====================================================================
   9. STICKER BERSUARA
   Fakta penting: format stiker WhatsApp (WebP) tidak punya jalur audio, jadi
   suara tidak bisa ditanam di dalam stiker. Yang bisa dilakukan, dan yang
   dikerjakan tool ini, adalah menghasilkan satu paket yang bekerja nyata:
     a) stiker animasi WebP 512x512 (<500 KB, <=10 dtk, metadata WhatsApp)
     b) audio klip yang cocok (MP3, atau WAV bila MP3 tak bisa dibuat)
     c) video MP4 persegi 512x512 (H.264 + AAC/MP3) yang gambar + suaranya menyatu
   Cara kirim: stiker (a) lalu suara (b) berurutan, atau video (c) sebagai video.

   Perbaikan di versi ini:
   - MP4 dibuat sendiri (WebCodecs H.264 + muxer MP4 bawaan), tidak lagi bergantung
     pada MediaRecorder yang di banyak perangkat hanya menghasilkan WebM (ditolak WhatsApp).
   - Audio dari video besar tidak lagi di-decode utuh (memori habis -> "tanpa audio");
     bagian yang dipilih direkam real-time dari video.
   - Progres, tombol Batal, pesan galat yang jelas, dan alur kirim berurutan.
   ===================================================================== */
const SV_BUDGET = 500000 - 3000;
const SV_LADDER = [[15, .75], [15, .6], [12, .6], [12, .5], [10, .5], [10, .4], [10, .3], [8, .3], [8, .2], [6, .2], [6, .1], [5, .05]];
const SV_DECODE_MAX = 40 * 1024 * 1024;   /* video lebih besar dari ini: audio direkam real-time, tidak di-decode utuh */
const AC = () => window.AudioContext || window.webkitAudioContext;
const mkCtx = () => { try { return new (AC())({ sampleRate: 44100 }); } catch (e) { return new (AC())(); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const joinU8 = list => { let n = 0; list.forEach(a => n += a.length); const o = new Uint8Array(n); let p = 0; list.forEach(a => { o.set(a, p); p += a.length; }); return o; };

function wavBlob(a) {
  const nch = a.chs.length, n = a.n, buf = new ArrayBuffer(44 + n * nch * 2), v = new DataView(buf);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); v.setUint32(4, 36 + n * nch * 2, true); ws(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nch, true);
  v.setUint32(24, a.sr, true); v.setUint32(28, a.sr * nch * 2, true); v.setUint16(32, nch * 2, true); v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, n * nch * 2, true);
  let o = 44; for (let i = 0; i < n; i++) for (let k = 0; k < nch; k++) { v.setInt16(o, Math.round(clamp(a.chs[k][i], -1, 1) * 32767), true); o += 2; }
  return new Blob([buf], { type: 'audio/wav' });
}
/* lamejs dimuat dari CDN (cdnjs, cadangan jsDelivr); hasilnya disimpan supaya tidak diunduh dua kali */
let lamePromise = null;
function loadScript(src, ms) {
  return new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = src;
    const t = setTimeout(() => { s.remove(); no(new Error('timeout')); }, ms);
    s.onload = () => { clearTimeout(t); ok(); };
    s.onerror = () => { clearTimeout(t); s.remove(); no(new Error('gagal memuat')); };
    document.head.appendChild(s);
  });
}
function loadLame() {
  if (window.lamejs && window.lamejs.Mp3Encoder) return Promise.resolve(window.lamejs);
  if (lamePromise) return lamePromise;
  const srcs = ['https://cdnjs.cloudflare.com/ajax/libs/lamejs/1.2.1/lame.min.js', 'https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js'];
  return lamePromise = (async () => {
    for (const s of srcs) { try { await loadScript(s, 9000); if (window.lamejs && window.lamejs.Mp3Encoder) return window.lamejs; } catch (e) { } }
    throw new Error('lamejs');
  })().catch(e => { lamePromise = null; throw e; });
}
/* PCM -> MP3 (byte mentah). Laju sampel harus 32000/44100/48000; selain itu diubah ke 44100 dulu. */
function resampleAudio(a, to) {
  if (a.sr === to) return a;
  const k = to / a.sr, n = Math.floor(a.n * k);
  return { sr: to, n, chs: a.chs.map(src => { const o = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / k, i0 = Math.floor(x), f = x - i0, s0 = src[i0] || 0, s1 = src[Math.min(i0 + 1, src.length - 1)] || 0; o[i] = s0 + (s1 - s0) * f; } return o; }) };
}
function mp3Bytes(L, a0) {
  const a = [32000, 44100, 48000].includes(a0.sr) ? a0 : resampleAudio(a0, 44100);
  const nch = a.chs.length, e = new L.Mp3Encoder(nch, a.sr, 128), parts = [];
  const i16 = f => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) o[i] = Math.round(clamp(f[i], -1, 1) * 32767); return o; };
  for (let i = 0; i < a.n; i += 1152) {
    const l = i16(a.chs[0].subarray(i, i + 1152)), out = nch === 2 ? e.encodeBuffer(l, i16(a.chs[1].subarray(i, i + 1152))) : e.encodeBuffer(l);
    if (out.length) parts.push(new Uint8Array(out));
  }
  const end = e.flush(); if (end.length) parts.push(new Uint8Array(end));
  return { bytes: joinU8(parts), sr: a.sr, ch: nch };
}
const mp3Blob = (L, a) => new Blob([mp3Bytes(L, a).bytes], { type: 'audio/mpeg' });

/* ---------------------------------------------------------------------
   MUXER MP4 (H.264 + AAC atau MP3), tanpa pustaka luar.
   Struktur: ftyp, moov (faststart), mdat. Dipakai untuk video bersuara yang
   dibuat WebCodecs, supaya hasilnya MP4 sungguhan yang diterima WhatsApp.
   --------------------------------------------------------------------- */
const MP4 = (() => {
  const b32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], b16 = n => [n >> 8 & 255, n & 255];
  const str = s => [...s].map(c => c.charCodeAt(0));
  const zeros = n => new Array(n).fill(0);
  const U = x => x instanceof Uint8Array ? x : Uint8Array.from(x);
  const box = (type, ...parts) => { const body = joinU8(parts.map(U)); return joinU8([U([...b32(8 + body.length), ...str(type)]), body]); };
  const full = (type, ver, flags, ...parts) => box(type, [ver, flags >> 16 & 255, flags >> 8 & 255, flags & 255], ...parts);
  const MATRIX = [0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000].flatMap(b32);
  const rle = d => { const o = []; d.forEach(v => { const l = o[o.length - 1]; if (l && l[1] === v) l[0]++; else o.push([1, v]); }); return o; };
  const desc = (tag, payload) => { const n = payload.length; return [tag, ...(n < 128 ? [n] : [0x80 | n >> 21 & 127, 0x80 | n >> 14 & 127, 0x80 | n >> 7 & 127, n & 127]), ...payload]; };
  const SR_IDX = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000];
  /* AudioSpecificConfig AAC-LC: 5 bit tipe(2) + 4 bit indeks laju + 4 bit kanal */
  const ascFor = (sr, ch) => { const i = Math.max(0, SR_IDX.indexOf(sr)), v = 2 << 11 | i << 7 | ch << 3; return Uint8Array.from([v >> 8, v & 255]); };

  /* MP3 mentah -> daftar frame (MPEG-1 Layer III, 1152 sampel/frame) */
  function splitMp3(d) {
    const BR = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], SR = [44100, 48000, 32000], frames = [];
    let p = 0, sr = 0, ch = 2;
    while (p + 4 <= d.length) {
      if (d[p] !== 0xFF || (d[p + 1] & 0xFE) !== 0xFA) { p++; continue; }
      const br = BR[d[p + 2] >> 4], si = d[p + 2] >> 2 & 3;
      if (!br || d[p + 2] >> 4 === 15 || si === 3) { p++; continue; }
      const len = Math.floor(144000 * br / SR[si]) + (d[p + 2] >> 1 & 1);
      if (p + len > d.length) break;
      frames.push(d.subarray(p, p + len)); sr = SR[si]; ch = (d[p + 3] >> 6) === 3 ? 1 : 2; p += len;
    }
    return { frames, sr, ch };
  }
  /* Annex B (00 00 01 / 00 00 00 01) -> AVCC + avcC dari SPS/PPS; dipakai bila encoder tidak memberi `description` */
  function annexbToAvcc(samples) {
    let sps = null, pps = null;
    const out = samples.map(s => {
      const d = s.d, nals = []; let i = 0, st = -1;
      for (; i + 3 <= d.length; i++) {
        if (d[i] === 0 && d[i + 1] === 0 && (d[i + 2] === 1 || (d[i + 2] === 0 && d[i + 3] === 1))) {
          if (st >= 0) nals.push(d.subarray(st, i));
          i += d[i + 2] === 1 ? 2 : 3; st = i + 1;
        }
      }
      if (st >= 0) nals.push(d.subarray(st));
      const keep = [];
      nals.forEach(n => { const t = n[0] & 31; if (t === 7) sps = sps || n; else if (t === 8) pps = pps || n; else keep.push(n); });
      return { ...s, d: joinU8(keep.map(n => joinU8([U(b32(n.length)), n]))) };
    });
    if (!sps || !pps) throw new Error('SPS/PPS H.264 tidak ditemukan');
    const avcC = joinU8([U([1, sps[1], sps[2], sps[3], 0xFF, 0xE1, ...b16(sps.length)]), sps, U([1, ...b16(pps.length)]), pps]);
    return { samples: out, avcC };
  }

  /* v: {w,h,ts,avcC,samples:[{d,dur,key}]}  a: {codec:'aac'|'mp3',sr,ch,asc,samples:[{d,dur}]} | null */
  function mux(v, a) {
    const tot = s => s.reduce((x, y) => x + y.dur, 0);
    const vDur = tot(v.samples), aDur = a ? tot(a.samples) : 0, movieMs = Math.max(1, Math.round(Math.max(vDur / v.ts, a ? aDur / a.sr : 0) * 1000));
    const sizes = s => joinU8([U(b32(0)), U(b32(s.length)), ...s.map(x => U(b32(x.d.length)))]);
    const stbl = (entry, s, off, key) => box('stbl',
      full('stsd', 0, 0, b32(1), entry),
      full('stts', 0, 0, b32(rle(s.map(x => x.dur)).length), ...rle(s.map(x => x.dur)).flatMap(([c, d]) => [b32(c), b32(d)])),
      ...(key ? [full('stss', 0, 0, b32(key.length), ...key.map(b32))] : []),
      full('stsc', 0, 0, b32(1), b32(1), b32(s.length), b32(1)),
      full('stsz', 0, 0, sizes(s)),
      full('stco', 0, 0, b32(1), b32(off)));
    const trak = (id, kind, ts, dur, w, h, entry, s, off, key) => box('trak',
      full('tkhd', 0, 3, b32(0), b32(0), b32(id), b32(0), b32(Math.round(dur * 1000 / ts)), zeros(8), b16(0), b16(0), b16(kind === 'soun' ? 0x0100 : 0), b16(0), MATRIX, b32(w << 16), b32(h << 16)),
      box('mdia',
        full('mdhd', 0, 0, b32(0), b32(0), b32(ts), b32(dur), [0x55, 0xC4, 0, 0]),
        full('hdlr', 0, 0, b32(0), str(kind), zeros(12), [...str(kind === 'vide' ? 'VideoHandler' : 'SoundHandler'), 0]),
        box('minf', kind === 'vide' ? full('vmhd', 0, 1, zeros(8)) : full('smhd', 0, 0, zeros(4)),
          box('dinf', full('dref', 0, 0, b32(1), full('url ', 0, 1))),
          stbl(entry, s, off, key))));
    const avc1 = box('avc1', zeros(6), b16(1), zeros(16), b16(v.w), b16(v.h), b32(0x00480000), b32(0x00480000), b32(0), b16(1), zeros(32), b16(0x18), [0xFF, 0xFF], box('avcC', v.avcC));
    const keys = []; v.samples.forEach((s, i) => { if (s.key) keys.push(i + 1); });
    let mp4a = null;
    if (a) {
      const dsi = a.codec === 'aac' ? desc(5, [...a.asc]) : [];
      const esds = full('esds', 0, 0, desc(3, [0, 0, 0, ...desc(4, [a.codec === 'aac' ? 0x40 : 0x6B, 0x15, 0, 0, 0, ...b32(0), ...b32(a.codec === 'aac' ? 128000 : 128000), ...dsi]), ...desc(6, [2])]));
      mp4a = box('mp4a', zeros(6), b16(1), zeros(8), b16(a.ch), b16(16), b16(0), b16(0), b32((a.sr * 65536) >>> 0), esds);
    }
    const moov = (vo, ao) => box('moov',
      full('mvhd', 0, 0, b32(0), b32(0), b32(1000), b32(movieMs), b32(0x00010000), b16(0x0100), zeros(10), MATRIX, zeros(24), b32(a ? 3 : 2)),
      trak(1, 'vide', v.ts, vDur, v.w, v.h, avc1, v.samples, vo, keys),
      ...(a ? [trak(2, 'soun', a.sr, aDur, 0, 0, mp4a, a.samples, ao)] : []));
    const ftyp = box('ftyp', str('isom'), b32(512), str('isom'), str('iso2'), str('avc1'), str('mp41'));
    const vBytes = joinU8(v.samples.map(s => s.d)), aBytes = a ? joinU8(a.samples.map(s => s.d)) : new Uint8Array(0);
    const moovLen = moov(0, 0).length, base = ftyp.length + moovLen + 8;
    return joinU8([ftyp, moov(base, base + vBytes.length), U([...b32(8 + vBytes.length + aBytes.length), ...str('mdat')]), vBytes, aBytes]);
  }
  return { mux, splitMp3, annexbToAvcc, ascFor };
})();
TBX.MP4 = MP4;

registerSub('video', {
  id: 'sticker-suara', name: 'Sticker Bersuara', category: 'Creative', badge: 'BARU',
  description: 'Ubah video jadi stiker animasi WhatsApp dengan tulisan yang bisa digeser, lengkap dengan suara yang dikirim menyusul.',
  keywords: 'sticker stiker bersuara suara audio animasi video whatsapp wa webp mp3 gif teks tulisan kata pack',
  icon: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
  mount(root) {
    css();
    const rg = (id, l, mn, mx, v, st = 1) => `<div><label class="tb-lbl">${l}: <b id="sv-${id}-o">${v}</b></label><input id="sv-${id}" class="tb-rng" type="range" min="${mn}" max="${mx}" step="${st}" value="${v}"></div>`;
    root.classList.add('sv2');
    root.innerHTML = `
    <div class="sv-hero">
      <div class="sv-hero-ic"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg></div>
      <div><h3>Sticker Bersuara</h3><p>Ubah video menjadi stiker animasi WhatsApp lengkap dengan suaranya.</p></div>
    </div>
    <section class="sv-sec">
      <header class="sv-sh"><span class="sv-n">1</span><div><b>Video &amp; tampilan</b><small>Pilih video, lalu geser gambar untuk mengatur posisi</small></div></header>
      <input id="sv-f" type="file" accept="video/*" class="field">
      <div class="tb-chk sv-canvas"><canvas id="sv-cv" width="512" height="512" style="width:100%;display:block;touch-action:none;cursor:grab"></canvas></div>
      ${stTextUi('sv', '<button type="button" class="tb-chip on" data-fit="cover">Penuh</button><button type="button" class="tb-chip" data-fit="contain">Muat semua</button>')}
    </section>
    <section class="sv-sec">
      <header class="sv-sh"><span class="sv-n">2</span><div><b>Pengaturan</b><small>Durasi, nama pack, dan sumber suara</small></div></header>
      <div class="tb-grid">
        ${rg('s', 'Mulai (detik)', 0, 0, 0, .1)}${rg('l', 'Durasi (detik, maks 10)', 1, 10, 5, .5)}
        ${metaHtml('sv')}
        <div><label class="tb-lbl">Sumber suara</label><select id="sv-am" class="field"><option value="video">Suara dari video</option><option value="file">File audio sendiri</option><option value="none">Tanpa suara</option></select></div>
        <div id="sv-afw" style="display:none"><label class="tb-lbl">File audio</label><input id="sv-af" type="file" accept="audio/*" class="field"></div>
        ${rg('v', 'Volume (%)', 0, 200, 100)}
      </div>
    </section>
    <div class="sv-actions"><button class="tb-btn alt" id="sv-prev" disabled>▶ Pratinjau + suara</button><button class="tb-btn sv-primary" id="sv-go" disabled>Buat sticker bersuara</button><button class="tb-btn alt" id="sv-stop" style="display:none">Batal</button></div>
    <div id="sv-pgw" class="sv-pgw" style="display:none"><div id="sv-pg"></div></div>
    <p id="sv-info" class="sv-info"></p>
    <p class="sv-foot">WhatsApp tidak bisa menyimpan suara di dalam stiker. Kirim stiker terlebih dulu, lalu suaranya ke chat yang sama.</p>
    <div id="sv-res"></div>
    ${packHtml('sv')}`;
    const q = s => root.querySelector(s), cv = q('#sv-cv'), c = cv.getContext('2d');
    const vid = document.createElement('video'); vid.muted = true; vid.playsInline = true; vid.preload = 'auto'; vid.setAttribute('playsinline', ''); vid.setAttribute('webkit-playsinline', '');
    let vfile = null, vurl = '', D = 0, busy = false, previewing = false, cancel = false, urls = [];
    const info = (t, f) => {
      q('#sv-info').textContent = t || '';
      const w = q('#sv-pgw'); if (f == null) { w.style.display = 'none'; return; }
      w.style.display = 'block'; q('#sv-pg').style.width = Math.round(clamp(f, 0, 1) * 100) + '%';
    };
    const chk = () => { if (cancel) throw new Error('CANCEL'); };
    /* progres bertahap: stage(0.2, 0.6) -> fungsi (teks, 0..1) yang dipetakan ke 20%..60% */
    const stage = (a, b) => (t, f) => info(t, a + (b - a) * clamp(f == null ? 0 : f, 0, 1));
    const ed = stEditor(root, 'sv', {
      mode: 'cover', ready: () => !!D, canDraw: () => !previewing && !busy,
      draw(ctx, place) {
        const sw = vid.videoWidth, sh = vid.videoHeight; if (!sw || !sh) return;
        const [x, y, w, h] = place(sw, sh);
        try { ctx.drawImage(vid, x, y, w, h); } catch (e) { }
      }
    });
    const pk = packBind(root, 'sv', 'anim');
    /* frame bersih (tanpa kotak pilihan teks) */
    const compose = ctx => ed.clean(ctx);
    root.querySelectorAll('[data-fit]').forEach(b => b.onclick = () => {
      root.querySelectorAll('[data-fit]').forEach(x => x.classList.toggle('on', x === b)); ed.reset(b.dataset.fit);
    });
    const seekTo = t => new Promise(ok => {
      t = clamp(t, 0, Math.max(0, D - 0.04));
      if (Math.abs(vid.currentTime - t) < 0.001 && vid.readyState >= 2) return ok();
      let done = false; const fin = () => { if (done) return; done = true; vid.removeEventListener('seeked', fin); clearTimeout(to); ok(); };
      const to = setTimeout(fin, 4000); vid.addEventListener('seeked', fin); vid.currentTime = t;
    });
    const lenNow = () => clamp(+q('#sv-l').value, .5, Math.max(.5, Math.min(10, D - (+q('#sv-s').value))));
    const setBusy = b => {
      busy = b; ed.locked = b; q('#sv-go').disabled = b || !D; q('#sv-prev').disabled = b || !D;
      q('#sv-stop').style.display = b ? '' : 'none'; q('#sv-stop').disabled = false;
    };
    q('#sv-stop').onclick = () => { cancel = true; q('#sv-stop').disabled = true; info('Membatalkan…'); };
    async function showStart() { if (!D) return; await seekTo(+q('#sv-s').value); ed.redraw(); }

    q('#sv-f').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      if (vurl) URL.revokeObjectURL(vurl);
      vfile = f; vurl = URL.createObjectURL(f); D = 0; setBusy(true); info('Membaca video…');
      vid.src = vurl;
      try {
        await new Promise((ok, no) => { vid.onloadedmetadata = ok; vid.onerror = () => no(new Error('Video tidak bisa dibaca di perangkat ini')); });
        D = vid.duration; if (!isFinite(D) || D <= 0) throw new Error('Durasi video tidak terbaca');
        const sEl = q('#sv-s'); sEl.max = Math.max(0, Math.floor((D - 0.5) * 10) / 10); sEl.value = 0; q('#sv-s-o').textContent = '0';
        const lEl = q('#sv-l'); lEl.max = Math.min(10, Math.max(1, Math.floor(D * 2) / 2)); lEl.value = Math.min(5, lEl.max); q('#sv-l-o').textContent = lEl.value;
        setBusy(false); ed.reset(); await showStart(); info('');
      } catch (err) { D = 0; setBusy(false); q('#sv-go').disabled = q('#sv-prev').disabled = true; info(err.message); toast(err.message); }
      e.target.value = '';
    };
    ['s', 'l', 'v'].forEach(id => q('#sv-' + id).addEventListener('input', e => {
      q('#sv-' + id + '-o').textContent = e.target.value;
      if (id === 's') { clearTimeout(q('#sv-s')._t); q('#sv-s')._t = setTimeout(showStart, 120); const l = q('#sv-l'); l.max = Math.min(10, Math.max(1, Math.floor((D - (+e.target.value)) * 2) / 2)); if (+l.value > +l.max) { l.value = l.max; q('#sv-l-o').textContent = l.value; } }
    }));
    q('#sv-am').onchange = () => q('#sv-afw').style.display = q('#sv-am').value === 'file' ? 'block' : 'none';

    /* ---------- audio ---------- */
    const peakOf = chs => { let p = 0; chs.forEach(a => { for (let i = 0; i < a.length; i += 7) { const v = a[i] < 0 ? -a[i] : a[i]; if (v > p) p = v; } }); return p; };
    /* volume + fade 30 ms di awal/akhir supaya tidak "klik" */
    function finishAudio(a) {
      if (!a || !a.n) return null;
      const g = +q('#sv-v').value / 100, fade = Math.min(Math.floor(a.sr * .03), a.n >> 1);
      a.chs.forEach(ch => { for (let i = 0; i < a.n; i++) { let m = g; if (i < fade) m *= i / fade; else if (i > a.n - fade) m *= (a.n - i) / fade; ch[i] = clamp(ch[i] * m, -1, 1); } });
      return a;
    }
    /* decode berkas (hanya yang tidak terlalu besar) lalu potong bagian yang dipilih */
    async function decodeSegment(src, off, len) {
      if (!AC()) return null;
      let ctx; try {
        ctx = mkCtx(); const buf = await ctx.decodeAudioData(await src.arrayBuffer());
        const sr = buf.sampleRate, s0 = Math.floor(off * sr), n = Math.min(Math.floor(len * sr), buf.length - s0);
        if (n <= 0) return null;
        const chs = []; for (let k = 0; k < Math.min(2, buf.numberOfChannels); k++) chs.push(buf.getChannelData(k).slice(s0, s0 + n));
        return { chs, sr, n };
      } catch (err) { return null; } finally { try { ctx && ctx.close(); } catch (e) { } }
    }
    /* rekam real-time suara dari video (aman untuk video besar: hanya `len` detik yang masuk memori) */
    async function captureSegment(start, len, prog) {
      const cap = vid.captureStream || vid.mozCaptureStream; if (!AC() || !cap) return null;
      const ac = mkCtx(); try { await ac.resume(); } catch (e) { }
      const L = [], R = []; let node = null, sp = null, mute = null, got = 0, stereo = false;
      try {
        await seekTo(start); await vid.play();
        const st = cap.call(vid); let tr = st.getAudioTracks();
        for (let i = 0; i < 10 && !tr.length; i++) { await sleep(60); tr = st.getAudioTracks(); }
        if (!tr.length) return null;
        node = ac.createMediaStreamSource(new MediaStream([tr[0]]));
        sp = ac.createScriptProcessor(4096, 2, 2); mute = ac.createGain(); mute.gain.value = 0;
        sp.onaudioprocess = e => {
          const b = e.inputBuffer, l = b.getChannelData(0); L.push(l.slice()); got += l.length;
          if (b.numberOfChannels > 1) { stereo = true; R.push(b.getChannelData(1).slice()); } else R.push(l.slice());
        };
        node.connect(sp); sp.connect(mute); mute.connect(ac.destination);
        const t0 = performance.now();
        await new Promise(done => { const tick = () => {
          const el = (performance.now() - t0) / 1000; prog('Merekam suara dari video… ' + Math.min(len, el).toFixed(1) + '/' + len.toFixed(1) + ' dtk', el / len);
          if (cancel || el >= len + .2 || vid.ended) done(); else setTimeout(tick, 100);
        }; tick(); });
      } finally {
        vid.pause(); try { sp && (sp.onaudioprocess = null); node && node.disconnect(); sp && sp.disconnect(); } catch (e) { }
        try { ac.close(); } catch (e) { }
      }
      chk();
      const n = Math.min(Math.floor(len * ac.sampleRate), got); if (n <= 0) return null;
      const cat1 = list => { const o = new Float32Array(got); let p = 0; list.forEach(a => { o.set(a, p); p += a.length; }); return o.subarray(0, n).slice(); };
      return { chs: stereo ? [cat1(L), cat1(R)] : [cat1(L)], sr: ac.sampleRate, n };
    }
    /* hasil: {audio} | {audio:null, why} */
    async function prepareAudio(start, len, prog) {
      const mode = q('#sv-am').value; if (mode === 'none') return { audio: null };
      if (mode === 'file') {
        const f = q('#sv-af').files[0]; if (!f) return { audio: null, why: 'Belum ada file audio dipilih, hasil dibuat tanpa suara.' };
        prog('Membaca file audio…', .3);
        const a = await decodeSegment(f, 0, len);
        return a && peakOf(a.chs) > 1e-4 ? { audio: finishAudio(a) } : { audio: null, why: 'File audio tidak bisa dibaca di perangkat ini (coba MP3/M4A/WAV), hasil dibuat tanpa suara.' };
      }
      let a = null;
      if (vfile.size <= SV_DECODE_MAX) { prog('Membaca suara dari video…', .3); a = await decodeSegment(vfile, start, len); }
      chk();
      if (!a || !(peakOf(a.chs) > 1e-4)) { a = null; try { a = await captureSegment(start, len, prog); } catch (e) { if (e.message === 'CANCEL') throw e; a = null; } }
      if (a && peakOf(a.chs) > 1e-4) return { audio: finishAudio(a) };
      return { audio: null, why: 'Bagian video ini tidak punya suara yang terbaca, jadi hasil dibuat tanpa suara. Pilih "File audio sendiri" untuk menambah suara.' };
    }

    /* ---------- WebP animasi ---------- */
    async function buildAnimated(start, len, meta, prog) {
      const wc = document.createElement('canvas'); wc.width = wc.height = 512; const wx = wc.getContext('2d'), cache = {};
      const sample = async qv => {
        if (cache[qv]) return cache[qv]; let tot = 0;
        for (const f of [.1, .5, .9]) { chk(); await seekTo(start + len * f); compose(wx); const b = await WA.toWebp(wc, qv); if (!b) throw new Error('NOWEBP'); tot += b.size; }
        return cache[qv] = tot / 3;
      };
      let idx = SV_LADDER.length - 1, eff = len;
      prog('Menentukan kualitas stiker…', 0);
      for (let i = 0; i < SV_LADDER.length; i++) { const [fps, qv] = SV_LADDER[i]; if ((await sample(qv) + 60) * Math.round(len * fps) * 1.05 <= SV_BUDGET) { idx = i; break; } if (i === SV_LADDER.length - 1) { const [f2, q2] = SV_LADDER[i]; eff = Math.max(1, Math.floor(len * SV_BUDGET / ((await sample(q2) + 60) * Math.round(len * f2) * 1.05) * 2) / 2); } }
      for (let attempt = 0; attempt < 5; attempt++) {
        const [fps, qv] = SV_LADDER[idx], N = Math.max(2, Math.round(eff * fps)), dur = Math.round(1000 / fps), frames = [];
        for (let i = 0; i < N; i++) {
          chk(); prog('Stiker: frame ' + (i + 1) + '/' + N + ' (' + fps + ' fps)' + (attempt ? ' · percobaan ' + (attempt + 1) : ''), i / N);
          await seekTo(start + i / fps); compose(wx);
          const b = await WA.toWebp(wc, qv); if (!b) throw new Error('NOWEBP');
          frames.push({ u8: await WA.bytes(b), dur });
        }
        const u8 = WA.buildAnim(frames, 512, 512, meta);
        if (u8.length <= 500000) return { u8, ok: true, fps, q: qv, dur: N * dur / 1000 };
        if (idx < SV_LADDER.length - 1) idx++; else eff = Math.max(1, Math.floor(eff * 0.8 * 2) / 2);
        if (attempt === 4) return { u8, ok: false, fps, q: qv, dur: N * dur / 1000 };
      }
    }

    /* ---------- audio -> trek MP4 (AAC lewat WebCodecs bila ada, jika tidak MP3 lewat lamejs) ---------- */
    async function audioTrack(audio, lame) {
      if (window.AudioEncoder && window.AudioData) {
        try {
          const ch = audio.chs.length, sr = audio.sr, cfg = { codec: 'mp4a.40.2', sampleRate: sr, numberOfChannels: ch, bitrate: 128000 };
          const sup = await AudioEncoder.isConfigSupported(cfg);
          if (sup && sup.supported) {
            const out = []; let bad = null;
            const enc = new AudioEncoder({ output: ck => { const d = new Uint8Array(ck.byteLength); ck.copyTo(d); out.push(d); }, error: e => { bad = e; } });
            enc.configure(cfg);
            const step = 8192;
            for (let i = 0; i < audio.n && !bad; i += step) {
              const m = Math.min(step, audio.n - i), buf = new Float32Array(m * ch);
              for (let k = 0; k < ch; k++) buf.set(audio.chs[k].subarray(i, i + m), k * m);
              const ad = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: m, numberOfChannels: ch, timestamp: Math.round(i * 1e6 / sr), data: buf });
              enc.encode(ad); ad.close();
              while (enc.encodeQueueSize > 6) await sleep(4);
            }
            if (!bad) await enc.flush();
            try { enc.close(); } catch (e) { }
            if (!bad && out.length) return { codec: 'aac', sr, ch, asc: MP4.ascFor(sr, ch), samples: out.map(d => ({ d, dur: 1024 })) };
          }
        } catch (e) { /* lanjut ke MP3 */ }
      }
      if (lame) {
        try {
          const m = mp3Bytes(lame, audio), sp = MP4.splitMp3(m.bytes);
          if (sp.frames.length) return { codec: 'mp3', sr: sp.sr, ch: sp.ch, samples: sp.frames.map(d => ({ d, dur: 1152 })) };
        } catch (e) { }
      }
      return null;
    }

    /* ---------- MP4 bersuara: H.264 lewat WebCodecs + muxer sendiri (hasil MP4 sungguhan) ---------- */
    const mp4Ok = () => !!(window.VideoEncoder && window.VideoFrame);
    async function makeMp4(start, len, audio, lame, prog) {
      if (!mp4Ok()) return null;
      const FPS = 30, S = 512;
      const cfg = { codec: 'avc1.42E01F', width: S, height: S, bitrate: 1500000, framerate: FPS, avc: { format: 'avc' } };
      let sup; try { sup = await VideoEncoder.isConfigSupported(cfg); } catch (e) { return null; }
      if (!sup || !sup.supported) return null;
      const vs = []; let avcC = null, bad = null;
      const enc = new VideoEncoder({
        output: (ck, meta) => {
          const d = new Uint8Array(ck.byteLength); ck.copyTo(d); vs.push({ d, ts: ck.timestamp, key: ck.type === 'key' });
          const ds = meta && meta.decoderConfig && meta.decoderConfig.description;
          if (ds && !avcC) avcC = ds instanceof ArrayBuffer ? new Uint8Array(ds.slice(0)) : new Uint8Array(ds.buffer, ds.byteOffset, ds.byteLength).slice();
        },
        error: e => { bad = e; }
      });
      enc.configure(cfg);
      const oc = document.createElement('canvas'), tc = document.createElement('canvas'); oc.width = oc.height = tc.width = tc.height = S;
      const ox = oc.getContext('2d'), tx = tc.getContext('2d');
      const draw = () => { ox.fillStyle = '#000'; ox.fillRect(0, 0, S, S); tx.clearRect(0, 0, S, S); compose(tx); ox.drawImage(tc, 0, 0); };
      try {
        await seekTo(start); draw(); await vid.play();
        let last = -1, first = -1, n = 0; const t0 = performance.now();
        await new Promise(done => { const tick = () => {
          if (cancel || bad) return done();
          const t = vid.currentTime - start, wall = (performance.now() - t0) / 1000;
          if (t >= len || vid.ended || wall > len + 6) return done();
          if (vid.readyState >= 2 && t - last >= 1 / FPS - .004 && enc.encodeQueueSize < 10) {
            draw();
            if (first < 0) first = t;
            const fr = new VideoFrame(oc, { timestamp: Math.round(Math.max(0, t - first) * 1e6) });
            try { enc.encode(fr, { keyFrame: n % 60 === 0 }); } catch (e) { bad = e; } fr.close(); last = t; n++;
          }
          prog('Video MP4: ' + Math.min(len, Math.max(0, t)).toFixed(1) + '/' + len.toFixed(1) + ' dtk', t / len);
          requestAnimationFrame(tick);
        }; tick(); });
      } finally { vid.pause(); }
      chk();
      if (!bad) { try { await enc.flush(); } catch (e) { bad = e; } }
      try { enc.close(); } catch (e) { }
      if (bad || vs.length < 2) return null;
      let samples = vs;
      if (!avcC) { const r = MP4.annexbToAvcc(vs); samples = r.samples; avcC = r.avcC; }
      /* durasi per sampel dari selisih timestamp (skala 90 kHz), tanpa drift */
      const TS = 90000, pos = samples.map(s => Math.round(s.ts * TS / 1e6));
      samples = samples.map((s, i) => ({ d: s.d, key: s.key, dur: i < samples.length - 1 ? Math.max(1, pos[i + 1] - pos[i]) : 0 }));
      samples[samples.length - 1].dur = samples.length > 1 ? samples[samples.length - 2].dur : Math.round(TS / FPS);
      prog('Menyusun file MP4…', .95);
      const at = audio ? await audioTrack(audio, lame) : null;
      const u8 = MP4.mux({ w: S, h: S, ts: TS, avcC, samples }, at);
      return { blob: new Blob([u8], { type: 'video/mp4' }), type: 'video/mp4', ext: 'mp4', audioCodec: at ? at.codec : null };
    }

    /* ---------- cadangan: rekam real-time (MediaRecorder) bila WebCodecs tidak ada ---------- */
    async function recordVideo(start, len, audio, prog) {
      if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
      /* MP4 hanya dipakai bila H.264 + AAC (satu-satunya yang diterima WhatsApp); 'video/mp4' polos bisa berisi VP9 sehingga tidak dipakai */
      const mimes = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      const mime = mimes.find(m => MediaRecorder.isTypeSupported(m)); if (!mime) return null;
      const oc = document.createElement('canvas'); oc.width = oc.height = 512; const ox = oc.getContext('2d'), tc = document.createElement('canvas'); tc.width = tc.height = 512;
      const stream = oc.captureStream(30); let ac = null, node = null;
      if (audio && AC()) {
        ac = mkCtx(); try { await ac.resume(); } catch (e) { }
        const buf = ac.createBuffer(audio.chs.length, audio.n, audio.sr); audio.chs.forEach((d, i) => buf.copyToChannel(d, i));
        node = ac.createBufferSource(); node.buffer = buf; const dest = ac.createMediaStreamDestination(); node.connect(dest); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
      }
      const frame = () => { ox.fillStyle = '#000'; ox.fillRect(0, 0, 512, 512); const t = tc.getContext('2d'); t.clearRect(0, 0, 512, 512); compose(t); ox.drawImage(tc, 0, 0); };
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1500000, audioBitsPerSecond: 128000 }), parts = [];
      rec.ondataavailable = e => e.data && e.data.size && parts.push(e.data);
      const stopped = new Promise(ok => rec.onstop = ok);
      await seekTo(start); frame(); rec.start(250);
      try { await vid.play(); } catch (e) { rec.stop(); throw new Error('Browser menolak memutar video untuk perekaman'); }
      node && node.start(); const t0 = performance.now();
      await new Promise(done => { const tick = () => { const el = (performance.now() - t0) / 1000; frame(); prog('Merekam video bersuara… ' + Math.min(len, el).toFixed(1) + '/' + len.toFixed(1) + ' dtk', el / len); if (cancel || el >= len || vid.ended) done(); else requestAnimationFrame(tick); }; tick(); });
      vid.pause(); try { node && node.stop(); } catch (e) { } rec.stop(); await stopped; try { ac && ac.close(); } catch (e) { }
      chk();
      const type = mime.split(';')[0]; return { blob: new Blob(parts, { type }), type, ext: type === 'video/mp4' ? 'mp4' : 'webm', audioCodec: audio ? 'rec' : null };
    }

    /* ---------- pratinjau ---------- */
    q('#sv-prev').onclick = async () => {
      if (!D || busy) return; const start = +q('#sv-s').value, len = lenNow(); setBusy(true); previewing = true; cancel = false;
      let ac = null, node = null, usedVideoAudio = false;
      try {
        await seekTo(start);
        const mode = q('#sv-am').value, vol = +q('#sv-v').value / 100;
        if (mode === 'video') { vid.muted = false; vid.volume = clamp(vol, 0, 1); usedVideoAudio = true; }
        else if (mode === 'file' && q('#sv-af').files[0] && AC()) {
          const a = await decodeSegment(q('#sv-af').files[0], 0, len);
          if (a) { finishAudio(a); ac = mkCtx(); await ac.resume(); const b = ac.createBuffer(a.chs.length, a.n, a.sr); a.chs.forEach((d, i) => b.copyToChannel(d, i)); node = ac.createBufferSource(); node.buffer = b; node.connect(ac.destination); }
        }
        try { await vid.play(); } catch (e) { if (usedVideoAudio) { vid.muted = true; await vid.play(); toast('Browser menahan suara pratinjau, putar tanpa suara.'); } else throw e; }
        node && node.start(); const t0 = performance.now();
        await new Promise(done => { const tick = () => { compose(c); if (cancel || (performance.now() - t0) / 1000 >= len || vid.ended) done(); else requestAnimationFrame(tick); }; tick(); });
      } catch (err) { toast('Pratinjau gagal: ' + err.message); }
      vid.pause(); vid.muted = true; try { node && node.stop(); ac && ac.close(); } catch (e) { }
      previewing = false; cancel = false; setBusy(false); showStart();
    };

    /* ---------- hasil ---------- */
    const fileOf = (blob, name, asSticker) => new File([blob], name, { type: asSticker ? 'image/webp' : blob.type });
    async function sendFile(blob, name, title, asSticker) {
      /* WebP dikirim bertipe image/webp supaya WhatsApp membacanya sebagai stiker; audio/MP4 tetap file biasa */
      if (await shareFiles([fileOf(blob, name, asSticker)], title, { wa: true })) return true;
      download(blob, name); toast('Bagikan langsung tidak tersedia di perangkat ini, file disimpan. Buka WhatsApp lalu lampirkan file-nya.'); return false;
    }
    function item(title, blob, name, preview, note) {
      const u = URL.createObjectURL(blob); urls.push(u);
      const d = document.createElement('div'); d.className = 'tb-card';
      d.innerHTML = `<b>${esc(title)}</b> <span class="tb-note">${esc(name)} · ${WA.kb(blob.size)}</span><div style="margin:8px 0" class="sv-pv">${preview(u)}</div>${note ? `<p class="tb-note" style="margin:0 0 8px">${esc(note)}</p>` : ''}<div class="tb-row"></div>`;
      const row = d.querySelector('.tb-row');
      const b1 = document.createElement('button'); b1.className = 'tb-btn'; b1.textContent = 'Unduh'; b1.onclick = () => download(blob, name);
      row.append(b1); q('#sv-res').appendChild(d); return d;
    }
    /* panel "Kirim ke WhatsApp": langkah berurutan stiker -> suara, atau video bersuara */
    function sendCard(wb, w, aBlob) {
      const d = document.createElement('div'); d.className = 'tb-card';
      d.innerHTML = `<b>Kirim ke WhatsApp</b>
        <p class="tb-note" style="margin:4px 0 10px">${aBlob ? 'Suara tidak bisa ditanam di dalam stiker WhatsApp, jadi kirim berurutan ke chat yang sama: <b>① stiker</b> lalu <b>② suara</b>.' : 'Kirim stikernya ke chat tujuan.'}</p>
        <div class="tb-row"><button class="tb-btn" data-s="1" ${w.ok ? '' : 'disabled'}>① Kirim stiker</button>${aBlob ? '<button class="tb-btn alt" data-s="2">② Kirim suara</button>' : ''}</div>
        <p class="tb-note" data-m></p>`;
      const m = d.querySelector('[data-m]'), b = n => d.querySelector('[data-s="' + n + '"]');
      b(1).onclick = async () => {
        if (!w.ok) { toast('Stiker di atas 500 KB, WhatsApp akan menolaknya'); return; }
        if (await sendFile(wb, 'sticker-animasi.webp', 'Stiker', true)) {
          b(1).textContent = '✓ Stiker dikirim'; b(1).classList.add('alt');
          if (b(2)) { b(2).classList.remove('alt'); m.textContent = 'Sekarang kembali ke aplikasi ini lalu tekan ② Kirim suara, pilih chat yang sama.'; }
        }
      };
      if (b(2)) b(2).onclick = async () => { if (await sendFile(aBlob, aBlob.type === 'audio/mpeg' ? 'suara-sticker.mp3' : 'suara-sticker.wav', 'Suara stiker', false)) { b(2).textContent = '✓ Suara dikirim'; b(2).classList.add('alt'); m.textContent = ''; } };
      q('#sv-res').appendChild(d);
    }
    q('#sv-go').onclick = async () => {
      if (!D || busy) return; ed.select(-1); cancel = false; setBusy(true); urls.forEach(URL.revokeObjectURL); urls = []; q('#sv-res').innerHTML = '';
      const start = +q('#sv-s').value, len = lenNow(), meta = getMeta(root, 'sv'), notes = [];
      const sa = stage(0, .15), sw = stage(.15, .85);
      try {
        info('Menyiapkan suara…', 0);
        const pa = await prepareAudio(start, len, sa), audio = pa.audio; chk();
        if (pa.why) notes.push(pa.why);
        const w = await buildAnimated(start, len, meta, sw); chk();
        const wb = new Blob([w.u8], { type: 'image/webp' });
        /* MP3 dulu (dipakai file audio sekaligus trek MP4 bila AAC tidak ada) */
        let lame = null, aBlob = null;
        if (audio) {
          info('Membuat file audio…', .6);
          try { lame = await loadLame(); } catch (e) { lame = null; }
          aBlob = lame ? (() => { try { return mp3Blob(lame, audio); } catch (e) { return null; } })() : null;
          if (!aBlob) { aBlob = wavBlob(audio); notes.push('MP3 tidak bisa dibuat (pemuat MP3 tidak terjangkau), audio disimpan sebagai WAV.'); }
        }
        info('Menyusun hasil…', .99);

        /* ringkasan + pratinjau yang menyatukan stiker dan suara */
        const sum = document.createElement('div'); sum.className = 'tb-card';
        const chips = [`Stiker ${num(w.dur, 1)} dtk · ${w.fps} fps · ${WA.kb(w.u8.length)}${w.ok ? ' ✓' : ' ⚠ >500 KB'}`];
        if (aBlob) chips.push('Suara ' + (aBlob.type === 'audio/mpeg' ? 'MP3' : 'WAV') + ' · ' + WA.kb(aBlob.size));
        const su = URL.createObjectURL(wb); urls.push(su);
        sum.className = 'tb-card sv-done';
        sum.innerHTML = `<div class="sv-done-h"><span class="sv-ok">✓</span><b>Sticker bersuara siap</b></div><div class="sv-done-b"><div class="tb-chk sv-stage"><img src="${su}" alt="stiker animasi"></div>
          <div class="sv-done-i">${chips.map(t => `<span class="sv-pill">${esc(t)}</span>`).join('')}<button class="tb-btn sv-primary" data-play>${aBlob ? '▶ Putar stiker + suara' : '▶ Putar ulang'}</button></div></div>`;
        let audioEl = null; if (aBlob) { audioEl = new Audio(URL.createObjectURL(aBlob)); urls.push(audioEl.src); audioEl.preload = 'auto'; }
        sum.querySelector('[data-play]').onclick = () => {
          const holder = sum.querySelector('.sv-stage'), im = document.createElement('img'); im.style.cssText = 'width:100%;display:block'; im.alt = 'stiker animasi';
          im.src = su + '#' + Date.now(); holder.innerHTML = ''; holder.appendChild(im);
          if (audioEl) { try { audioEl.currentTime = 0; const p = audioEl.play(); p && p.catch && p.catch(() => toast('Browser menahan suara. Tekan tombol putar sekali lagi.')); } catch (e) { } }
        };
        q('#sv-res').appendChild(sum);
        sendCard(wb, w, aBlob);
        const wd = document.createElement('div'); wd.innerHTML = waSendHtml('sv'); q('#sv-res').appendChild(wd.firstElementChild);
        waBind(root, 'sv', async () => w.ok ? wb : null, aBlob && aBlob.type === 'audio/mpeg' ? async () => aBlob : null);

        const sd = item('Stiker animasi', wb, 'sticker-animasi.webp', u => `<div class="tb-chk" style="width:160px;border-radius:10px;overflow:hidden"><img src="${u}" style="width:100%;display:block" alt="stiker animasi"></div>`);
        const sRow = sd.querySelector('.tb-row');
        if (pk.on) {
          const addIt = async () => { await seekTo(start); const t = document.createElement('canvas'); t.width = t.height = 512; compose(t.getContext('2d')); const ok = pk.add(w.u8, await u8of(await trayPng(t))); showStart(); return ok; };
          const ab = document.createElement('button'); ab.className = 'tb-btn alt'; ab.textContent = '➕ Tambah ke pack';
          ab.onclick = async () => { if (!w.ok) { toast('Stiker di atas 500 KB, WhatsApp akan menolaknya'); return; } if (await addIt()) ab.disabled = true; };
          sRow.appendChild(ab);
          const go = document.createElement('button'); go.className = 'tb-btn'; go.textContent = '📲 Jadikan stiker WhatsApp';
          go.onclick = async () => {
            if (!w.ok) { toast('Stiker di atas 500 KB, WhatsApp akan menolaknya'); return; }
            if (!ab.disabled && (await addIt())) ab.disabled = true;
            const wa = q('#sv-wa'); if (wa) { wa.scrollIntoView({ block: 'center' }); wa.click(); }
          };
          sRow.appendChild(go);
        }
        if (notes.length) { const nt = document.createElement('p'); nt.className = 'tb-note'; nt.innerHTML = notes.map(esc).join('<br>'); q('#sv-res').appendChild(nt); }
        info('Selesai ✓'); q('#sv-res').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } catch (err) {
        const m = err.message === 'CANCEL' ? 'Dibatalkan.' : err.message === 'NOWEBP' ? 'Perangkat ini tidak bisa membuat WebP. Pakai Chrome/Edge/Firefox terbaru.' : 'Gagal: ' + err.message;
        info(m); if (err.message !== 'CANCEL') toast(m);
      }
      vid.pause(); vid.muted = true; cancel = false; setBusy(false); showStart();
    };
  }
});

/* =====================================================================
   10. CEK NOMOR KARTU SIM
   Semua di browser, tanpa server: nomor dinormalisasi (08 / 628 / +628),
   divalidasi panjangnya, lalu operator ditebak dari 4 digit prefix.
   Indonesia tidak punya portabilitas nomor, jadi prefix = operator asal.
   Ada mode cek massal (satu nomor per baris) + ekspor CSV, dan daftar
   kode USSD untuk melihat nomor kartu sendiri.
   ===================================================================== */
const SIM_OPS = [
  { op: 'Telkomsel', grp: 'Telkomsel', brand: 'simPATI / Halo / Loop', c: '#ef4444', p: ['0811', '0812', '0813', '0821', '0822', '0823'] },
  { op: 'Telkomsel', grp: 'Telkomsel', brand: 'Kartu As / by.U', c: '#ef4444', p: ['0851', '0852', '0853'] },
  { op: 'Indosat', grp: 'Indosat Ooredoo Hutchison', brand: 'IM3 / Mentari / Matrix', c: '#f59e0b', p: ['0814', '0815', '0816', '0855', '0856', '0857', '0858'] },
  { op: 'Tri (3)', grp: 'Indosat Ooredoo Hutchison', brand: 'Tri', c: '#a855f7', p: ['0895', '0896', '0897', '0898', '0899'] },
  { op: 'XL', grp: 'XLSmart', brand: 'XL / XL Prioritas', c: '#3b82f6', p: ['0817', '0818', '0819', '0859', '0877', '0878'] },
  { op: 'Axis', grp: 'XLSmart', brand: 'AXIS', c: '#8b5cf6', p: ['0831', '0832', '0833', '0838'] },
  { op: 'Smartfren', grp: 'XLSmart', brand: 'Smartfren', c: '#ec4899', p: ['0881', '0882', '0883', '0884', '0885', '0886', '0887', '0888', '0889'] },
  { op: 'Ceria', grp: 'Sampoerna Telekomunikasi', brand: 'Net1 / Ceria', c: '#14b8a6', p: ['0828'] },
  { op: 'Byru', grp: 'PSN (satelit)', brand: 'Byru', c: '#64748b', p: ['0868'] }
];
const SIM_MAP = {}; SIM_OPS.forEach(o => o.p.forEach(p => SIM_MAP[p] = o));
const SIM_CC = { 1: 'Amerika Serikat/Kanada', 7: 'Rusia/Kazakhstan', 20: 'Mesir', 27: 'Afrika Selatan', 31: 'Belanda', 33: 'Prancis', 34: 'Spanyol', 39: 'Italia', 44: 'Inggris', 49: 'Jerman', 60: 'Malaysia', 61: 'Australia', 63: 'Filipina', 64: 'Selandia Baru', 65: 'Singapura', 66: 'Thailand', 81: 'Jepang', 82: 'Korea Selatan', 84: 'Vietnam', 86: 'Tiongkok', 90: 'Turki', 91: 'India', 92: 'Pakistan', 670: 'Timor Leste', 673: 'Brunei', 852: 'Hong Kong', 886: 'Taiwan', 966: 'Arab Saudi', 971: 'Uni Emirat Arab', 974: 'Qatar' };
const SIM_USSD = [
  ['Telkomsel', '*808#', 'Atau buka MyTelkomsel. Cek NIK terdaftar: *444#'],
  ['Indosat (IM3)', '*888#', 'Alternatif *123*30#, atau aplikasi myIM3'],
  ['Tri (3)', '*998#', 'Alternatif *111*1#, atau aplikasi bima+'],
  ['XL', '*808#', 'Pilih menu Info > Info Kartu. Cek NIK: *123*4444#'],
  ['Axis', '*808#', 'Pilih menu My Info, atau aplikasi AXISnet'],
  ['Smartfren', '*999#', 'Atau aplikasi MySF']
];

/** Analisis satu nomor. Kembalikan objek hasil (selalu ada .ok dan .msg). */
function simCheck(raw) {
  const input = String(raw || '').trim();
  let d = input.replace(/[^\d+]/g, '');
  if (!d.replace(/\+/g, '')) return { input, ok: false, msg: 'Kosong / tidak ada angka' };
  const plus = d.startsWith('+'); d = d.replace(/\+/g, '');
  if (d.startsWith('00')) { d = d.slice(2); }
  else if (!plus && d.startsWith('0')) d = '62' + d.slice(1);
  else if (!plus && d.startsWith('8')) d = '62' + d;
  if (!d.startsWith('62')) {
    const cc = [3, 2, 1].map(n => d.slice(0, n)).find(c => SIM_CC[c]);
    return { input, ok: false, intl: true, e164: '+' + d, msg: cc ? `Nomor luar negeri (+${cc} ${SIM_CC[cc]}), bukan kartu SIM Indonesia` : 'Kode negara tidak dikenali / bukan nomor Indonesia' };
  }
  const local = '0' + d.slice(2), base = { input, local, e164: '+' + d, intl62: d };
  if (local[1] !== '8') return { ...base, ok: false, msg: 'Bukan nomor seluler (kemungkinan telepon rumah/kantor PSTN, kode area 0' + local.slice(1, 3) + '…)' };
  const o = SIM_MAP[local.slice(0, 4)];
  if (!o) return { ...base, ok: false, msg: `Prefix ${local.slice(0, 4)} tidak terdaftar untuk operator seluler mana pun` };
  const n = local.length;
  if (n < 10) return { ...base, ...o, ok: false, msg: `Terlalu pendek (${n} digit). Nomor seluler Indonesia 10–13 digit` };
  if (n > 13) return { ...base, ...o, ok: false, msg: `Terlalu panjang (${n} digit). Nomor seluler Indonesia 10–13 digit` };
  return { ...base, ...o, ok: true, len: n, pretty: local.replace(/^(\d{4})(\d{4})(\d+)$/, '$1-$2-$3'), msg: 'Format valid' };
}
TBX.simCheck = simCheck;


/* =====================================================================
   PEMBUAT STICKER GABUNGAN: tab Teks (Brat) | Foto | Video
   ===================================================================== */
registerTool({
  id: 'pembuat-sticker', name: 'Membuat Sticker', category: 'Creative', badge: 'BARU',
  description: 'Satu tempat untuk stiker WhatsApp: teks gaya Brat, foto, dan video (animasi + suara).',
  keywords: 'sticker stiker whatsapp wa brat teks foto video gambar gif animasi suara audio webp png pack hapus latar meme',
  icon: STK_SUB.foto.icon,
  mount(root) {
    css();
    if (!document.getElementById('stk-tabs-css')) {
      const s = document.createElement('style'); s.id = 'stk-tabs-css';
      s.textContent = `.stk-tabs{display:flex;gap:4px;padding:4px;border:1px solid rgba(127,127,127,.3);border-radius:12px;background:rgba(127,127,127,.1);margin-bottom:6px}
.stk-tab{flex:1;border:0;background:transparent;color:inherit;padding:10px 6px;border-radius:9px;font-weight:600;font-size:14px;cursor:pointer;white-space:nowrap}
.stk-tab.on{background:#1f1d1a;color:#fff}
.stk-pane[hidden]{display:none}
.stk-brat{width:100%;max-width:340px;aspect-ratio:1;margin:10px auto;border-radius:14px;border:1px solid rgba(127,127,127,.3);overflow:hidden;display:block;background:#fff}
.stk-brat canvas{width:100%;height:100%;display:block}`;
      document.head.appendChild(s);
    }
    root.innerHTML = `<div class="stk-tabs" role="tablist">
      <button type="button" class="stk-tab on" data-t="brat">T Teks (Brat)</button>
      <button type="button" class="stk-tab" data-t="foto">🖼 Foto</button>
      <button type="button" class="stk-tab" data-t="video">🎬 Video</button></div>
      <div class="stk-pane" data-p="brat"></div><div class="stk-pane" data-p="foto" hidden></div><div class="stk-pane" data-p="video" hidden></div>`;
    const mounted = {};
    const pane = k => root.querySelector('.stk-pane[data-p="' + k + '"]');
    function mountBrat(r) {
      r.innerHTML = `<div class="tb-card" style="margin-top:0">
        <div class="stk-brat"><canvas id="br-cv" width="512" height="512"></canvas></div>
        <label class="tb-lbl">Gaya</label>
        <select id="br-st" class="field"><option value="brat">Brat (putih, hitam, blur)</option><option value="green">Brat hijau</option><option value="dark">Gelap</option><option value="pink">Pink</option></select>
        <label class="tb-lbl">Teks <span id="br-n" style="float:right;font-weight:400">0/250</span></label>
        <textarea id="br-tx" class="field" rows="3" maxlength="250" placeholder="halo nexa"></textarea>
        <div class="tb-grid" style="margin-top:6px">${metaHtml('br')}</div>
        <div class="tb-row" style="justify-content:center;margin-top:10px"><button class="tb-btn alt" id="br-png">Simpan PNG</button><button class="tb-btn" id="br-webp">Unduh WebP</button></div>
        <p id="br-info" class="tb-note" style="text-align:center"></p></div>`;
      const q = s => r.querySelector(s), cv = q('#br-cv'), cx = cv.getContext('2d');
      const THEME = { brat: ['#ffffff', '#000000', 1.5], green: ['#8ACE00', '#000000', 1.5], dark: ['#111111', '#ffffff', 0], pink: ['#ffb3d9', '#3a0a24', 1] };
      function wrap(text, maxW, font) {
        cx.font = font; const out = [];
        text.split('\n').forEach(par => {
          let line = '';
          par.split(/\s+/).filter(Boolean).forEach(w => {
            const t = line ? line + ' ' + w : w;
            if (cx.measureText(t).width <= maxW) line = t; else { if (line) out.push(line); line = w; }
          });
          out.push(line);
        });
        return out;
      }
      function draw(target, blurOn) {
        const c = target, x = c.getContext('2d'), th = THEME[q('#br-st').value] || THEME.brat, S = 512, pad = 36;
        const text = (q('#br-tx').value || '').trim() || 'halo nexa';
        x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = th[0]; x.fillRect(0, 0, S, S);
        let size = 220, lines;
        for (; size >= 28; size -= 4) {
          const font = '500 ' + size + 'px "Arial Narrow", Arial, "Helvetica Neue", sans-serif';
          cx.font = font; lines = wrap(text, S - pad * 2, font);
          if (lines.length * size * 1.02 <= S - pad * 2 && lines.every(l => cx.measureText(l).width <= S - pad * 2)) break;
        }
        const font = '500 ' + size + 'px "Arial Narrow", Arial, "Helvetica Neue", sans-serif';
        const off = document.createElement('canvas'); off.width = off.height = S; const ox = off.getContext('2d');
        ox.fillStyle = th[1]; ox.font = font; ox.textBaseline = 'top';
        const lh = size * 1.02, y0 = pad;
        lines.forEach((l, i) => ox.fillText(l, pad, y0 + i * lh));
        x.save(); if (th[2] && blurOn) x.filter = 'blur(' + th[2] + 'px)'; x.drawImage(off, 0, 0); x.restore();
      }
      const redraw = () => { q('#br-n').textContent = q('#br-tx').value.length + '/250'; draw(cv, true); };
      q('#br-tx').oninput = redraw; q('#br-st').onchange = redraw; redraw();
      const info = t => q('#br-info').textContent = t || '';
      q('#br-png').onclick = () => cv.toBlob(b => { if (!b) return; download(b, 'brat.png'); info('brat.png diunduh.'); }, 'image/png');
      q('#br-webp').onclick = async () => {
        info('Membuat WebP…');
        try {
          const rr = await WA.fitStatic(cv, getMeta(r, 'br'));
          if (!rr) { info('Browser ini tidak bisa membuat WebP. Simpan PNG saja.'); return; }
          download(new Blob([rr.u8], { type: 'image/webp' }), 'brat-sticker.webp');
          info('WebP ' + WA.kb(rr.u8.length) + (rr.ok ? ' ✓' : ' ⚠ di atas 100 KB'));
        } catch (e) { info('Gagal: ' + e.message); }
      };
    }
    function show(k) {
      root.querySelectorAll('.stk-tab').forEach(b => b.classList.toggle('on', b.dataset.t === k));
      root.querySelectorAll('.stk-pane').forEach(p => p.hidden = p.dataset.p !== k);
      if (!mounted[k]) {
        mounted[k] = true;
        try { k === 'brat' ? mountBrat(pane(k)) : STK_SUB[k].mount(pane(k)); }
        catch (e) { pane(k).innerHTML = '<p class="tb-bad">Gagal memuat tab: ' + esc(e.message) + '</p>'; }
      }
    }
    root.querySelectorAll('.stk-tab').forEach(b => b.onclick = () => show(b.dataset.t));
    show('brat');
  }
});

registerTool({
  id: 'cek-nomor-sim', name: 'Cek Nomor Kartu SIM', category: 'Utilities', badge: 'BARU',
  description: 'Cek operator, validitas, dan format nomor kartu SIM Indonesia. Bisa cek banyak nomor sekaligus.',
  keywords: 'cek nomor sim kartu operator provider prefix telkomsel indosat im3 tri xl axis smartfren byu nomor hp valid ussd cek nomor sendiri',
  icon: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M9 2v3h6V2"/><rect x="8.5" y="10" width="7" height="8" rx="1"/><path d="M12 10v8M8.5 14h7"/>',
  mount(root) {
    css();
    root.innerHTML = `
    <div class="tb-card" style="margin-top:0">
      <div class="tb-row"><button class="tb-chip on" data-m="1">Satu nomor</button><button class="tb-chip" data-m="n">Banyak nomor</button></div>
      <div id="sc-one">
        <label class="tb-lbl">Nomor HP</label>
        <input id="sc-in" class="field" type="tel" inputmode="tel" autocomplete="off" placeholder="0812-3456-7890 atau +62 812…">
        <div id="sc-out" style="margin-top:10px"></div>
      </div>
      <div id="sc-many" style="display:none">
        <label class="tb-lbl">Tempel nomor (satu per baris, atau dipisah koma)</label>
        <textarea id="sc-ta" class="field tb-ta" placeholder="081234567890&#10;+6285712345678&#10;0896 1234 5678"></textarea>
        <div class="tb-row" style="margin-top:8px"><button id="sc-go" class="tb-btn">Cek Semua</button><button id="sc-csv" class="tb-btn alt" disabled>Unduh CSV</button><button id="sc-cp" class="tb-btn alt" disabled>Salin yang valid</button></div>
        <div id="sc-sum" style="margin-top:10px"></div><div id="sc-tbl" style="overflow-x:auto"></div>
      </div>
    </div>
    <div class="tb-card"><b>Lupa nomor sendiri?</b>
      <div id="sc-ussd" class="tb-grid" style="margin-top:8px"></div></div>
    <div class="tb-card"><b>Daftar prefix operator</b><div id="sc-pre" style="margin-top:8px"></div></div>`;
    const q = s => root.querySelector(s);
    const tag = r => `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${r.c || '#94a3b8'};margin-right:6px;vertical-align:middle"></span>`;

    /* mode */
    root.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      root.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === b));
      q('#sc-one').style.display = b.dataset.m === '1' ? '' : 'none'; q('#sc-many').style.display = b.dataset.m === 'n' ? '' : 'none';
    });

    /* satu nomor (langsung saat mengetik) */
    const out = q('#sc-out');
    function one() {
      const v = q('#sc-in').value; if (!v.trim()) { out.innerHTML = ''; return; }
      const r = simCheck(v);
      if (!r.op && !r.ok) { out.innerHTML = `<p class="tb-bad" style="margin:0;font-weight:600">✗ ${esc(r.msg)}</p>`; return; }
      out.innerHTML = `
        <div style="font-size:20px;font-weight:700">${tag(r)}${esc(r.op)} <span class="${r.ok ? 'tb-good' : 'tb-bad'}" style="font-size:14px">${r.ok ? '✓ ' : '✗ '}${esc(r.msg)}</span></div>
        <div class="tb-note" style="margin:2px 0 8px">${esc(r.brand)} · grup ${esc(r.grp)}</div>
        ${stats([['Format lokal', esc(r.pretty || r.local)], ['Internasional', esc(r.e164)], ['Prefix', esc(r.local.slice(0, 4))], ['Jumlah digit', r.local.length]])}
        ${r.ok ? `<div class="tb-row" style="margin-top:10px">
          <button class="tb-btn alt" data-cp="${esc(r.local)}">Salin 08…</button><button class="tb-btn alt" data-cp="${esc(r.e164)}">Salin +62…</button>
          <a class="tb-btn alt" style="text-decoration:none" href="tel:${esc(r.e164)}">Telepon</a>
          <a class="tb-btn alt" style="text-decoration:none" href="sms:${esc(r.e164)}">SMS</a>
          <a class="tb-btn" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/${esc(r.intl62)}">Chat WhatsApp</a></div>` : ''}`;
    }
    q('#sc-in').oninput = one;
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-cp]'); if (!b) return;
      const t = b.dataset.cp;
      if (window.Util && Util.copy) Util.copy(t); else navigator.clipboard && navigator.clipboard.writeText(t).then(() => toast('Disalin'));
    });

    /* banyak nomor */
    let rows = [];
    const csvCell = s => /[",\n;]/.test(s) ? '"' + String(s).replace(/"/g, '""') + '"' : String(s);
    q('#sc-go').onclick = () => {
      const items = q('#sc-ta').value.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
      if (!items.length) { toast('Tempel nomor dulu'); return; }
      if (items.length > 5000) toast('Hanya 5000 nomor pertama yang dicek');
      const seen = new Set();
      rows = items.slice(0, 5000).map(s => { const r = simCheck(s); r.dup = !!(r.e164 && seen.has(r.e164)); r.e164 && seen.add(r.e164); return r; });
      const ok = rows.filter(r => r.ok), cnt = {};
      ok.forEach(r => cnt[r.op] = (cnt[r.op] || 0) + 1);
      const dup = rows.filter(r => r.dup).length;
      q('#sc-sum').innerHTML = stats([['Total', rows.length], ['Valid', `<span class="tb-good">${ok.length}</span>`], ['Tidak valid', `<span class="tb-bad">${rows.length - ok.length}</span>`], ['Duplikat', dup]]) +
        (ok.length ? `<div style="margin-top:10px">${Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, v]) => {
          const c = SIM_OPS.find(o => o.op === k).c, pct = v / ok.length * 100;
          return `<div style="display:flex;align-items:center;gap:8px;font-size:13px;margin:4px 0"><span style="width:86px">${esc(k)}</span><div style="flex:1;height:10px;border-radius:6px;background:rgba(127,127,127,.2);overflow:hidden"><div style="height:100%;width:${pct}%;background:${c}"></div></div><b style="width:64px;text-align:right">${v} · ${Math.round(pct)}%</b></div>`;
        }).join('')}</div>` : '');
      const shown = rows.slice(0, 300);
      q('#sc-tbl').innerHTML = `<table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:10px"><thead><tr style="text-align:left;opacity:.75"><th style="padding:6px">#</th><th style="padding:6px">Nomor</th><th style="padding:6px">Operator</th><th style="padding:6px">Keterangan</th></tr></thead><tbody>${shown.map((r, i) => `<tr style="border-top:1px solid rgba(127,127,127,.2)"><td style="padding:6px;opacity:.6">${i + 1}</td><td style="padding:6px;font-family:ui-monospace,Menlo,monospace">${esc(r.local || r.input)}</td><td style="padding:6px;white-space:nowrap">${r.op ? tag(r) + esc(r.op) : '–'}</td><td style="padding:6px" class="${r.ok && !r.dup ? 'tb-good' : 'tb-bad'}">${esc(r.dup ? 'Duplikat' : r.msg)}</td></tr>`).join('')}</tbody></table>` +
        (rows.length > shown.length ? `<p class="tb-note">Tabel menampilkan 300 baris pertama. CSV berisi semua ${rows.length} baris.</p>` : '');
      q('#sc-csv').disabled = q('#sc-cp').disabled = false;
    };
    q('#sc-csv').onclick = () => {
      const head = ['input', 'format_lokal', 'format_internasional', 'operator', 'merek', 'grup', 'valid', 'duplikat', 'keterangan'];
      const lines = [head.join(',')].concat(rows.map(r => [r.input, r.local || '', r.e164 || '', r.op || '', r.brand || '', r.grp || '', r.ok ? 'ya' : 'tidak', r.dup ? 'ya' : 'tidak', r.msg].map(csvCell).join(',')));
      download(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), 'cek-nomor-sim.csv');
    };
    q('#sc-cp').onclick = () => {
      const t = [...new Set(rows.filter(r => r.ok).map(r => r.local))].join('\n');
      if (!t) { toast('Tidak ada nomor valid'); return; }
      if (window.Util && Util.copy) Util.copy(t); else navigator.clipboard && navigator.clipboard.writeText(t).then(() => toast('Disalin'));
    };

    /* USSD + tabel prefix */
    q('#sc-ussd').innerHTML = SIM_USSD.map(([op, code, note]) =>
      `<a class="tb-stat" style="text-decoration:none;color:inherit;display:block" href="tel:${encodeURIComponent(code)}"><span>${esc(op)}</span><b style="font-family:ui-monospace,Menlo,monospace">${esc(code)}</b><span style="margin-top:4px">${esc(note)}</span></a>`).join('');
    q('#sc-pre').innerHTML = SIM_OPS.map(o => `<div style="margin:6px 0;font-size:13px">${tag(o)}<b>${esc(o.op)}</b> <span class="tb-note">${esc(o.brand)}</span><div style="font-family:ui-monospace,Menlo,monospace;opacity:.85;margin-left:16px">${o.p.join(' · ')}</div></div>`).join('');
  }
});

/* =====================================================================
   11. VIDEO / FOTO HD  (pengganti Ryntax Remini)
   Naikkan resolusi foto & video sampai 4K (3840 px) langsung di perangkat.
   Pipeline WebGL 2 tahap: (1) upscale bicubic Catmull-Rom, (2) denoise
   bilateral + pertajam luma + clarity + koreksi warna. Video diproses
   frame-per-frame lalu direkam ulang (MediaRecorder) beserta audionya.
   ===================================================================== */
const HD_RES = [
  { id: 0, name: 'Asli', sub: 'Ukuran sama', L: 0 },
  { id: 720, name: 'HD', sub: '720p · 1280', L: 1280 },
  { id: 1080, name: 'Full HD', sub: '1080p · 1920', L: 1920 },
  { id: 1440, name: '2K QHD', sub: '1440p · 2560', L: 2560 },
  { id: 2160, name: '4K UHD', sub: '2160p · 3840', L: 3840 }
];
/* satuan UI: sh 0-100, dn 0-100, cl 0-100, ct/sa/br/wm -100..100, sd 0-100 */
const HD_PRESET = {
  natural: { n: 'Natural', sh: 35, dn: 25, cl: 20, ct: 0, sa: 8, br: 0, wm: 0, sd: 10 },
  tajam: { n: 'Detail Tajam', sh: 70, dn: 20, cl: 50, ct: 12, sa: 12, br: 0, wm: 0, sd: 10 },
  potret: { n: 'Potret Halus', sh: 25, dn: 55, cl: 10, ct: 6, sa: 5, br: 3, wm: 10, sd: 22 },
  dokumen: { n: 'Dokumen / Teks', sh: 85, dn: 15, cl: 30, ct: 35, sa: -10, br: 5, wm: 0, sd: 0 },
  vivid: { n: 'Vivid', sh: 50, dn: 25, cl: 40, ct: 16, sa: 35, br: 0, wm: 5, sd: 10 }
};
const HD_SL = [
  ['sh', 'Ketajaman', 0, 100], ['dn', 'Reduksi noise', 0, 100], ['cl', 'Kejernihan (clarity)', 0, 100],
  ['ct', 'Kontras', -100, 100], ['sa', 'Saturasi', -100, 100], ['br', 'Kecerahan', -100, 100],
  ['wm', 'Suhu warna', -100, 100], ['sd', 'Angkat bayangan', 0, 100]
];
const HD_VS = 'attribute vec2 p;uniform float uF;varying vec2 v;void main(){gl_Position=vec4(p,0.,1.);v=vec2(p.x*.5+.5,uF>.5?.5-p.y*.5:p.y*.5+.5);}';
const HD_FS1 = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uT;uniform vec2 uSize;varying vec2 v;
vec3 T(vec2 q){return texture2D(uT,q).rgb;}
void main(){
 vec2 sp=v*uSize,tc=floor(sp-.5)+.5,f=sp-tc,f2=f*f;
 vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f2*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f2*(-.5+.5*f);
 vec2 w12=w1+w2,o12=w2/w12,t0=(tc-1.)/uSize,t3=(tc+2.)/uSize,t12=(tc+o12)/uSize;
 vec3 r=T(vec2(t0.x,t0.y))*w0.x*w0.y+T(vec2(t12.x,t0.y))*w12.x*w0.y+T(vec2(t3.x,t0.y))*w3.x*w0.y
  +T(vec2(t0.x,t12.y))*w0.x*w12.y+T(vec2(t12.x,t12.y))*w12.x*w12.y+T(vec2(t3.x,t12.y))*w3.x*w12.y
  +T(vec2(t0.x,t3.y))*w0.x*w3.y+T(vec2(t12.x,t3.y))*w12.x*w3.y+T(vec2(t3.x,t3.y))*w3.x*w3.y;
 gl_FragColor=vec4(clamp(r,0.,1.),1.);
}`;
const HD_FS2 = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uT;uniform vec2 uPx;uniform float uStep,uDn,uSh,uCl,uCt,uSa,uBr,uWm,uSd,uLo,uGain;varying vec2 v;
vec3 S(vec2 o){return texture2D(uT,v+o*uPx*uStep).rgb;}
float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
 vec3 c0=S(vec2(0.)),c1=S(vec2(-1.,-1.)),c2=S(vec2(0.,-1.)),c3=S(vec2(1.,-1.)),c4=S(vec2(-1.,0.)),c5=S(vec2(1.,0.)),c6=S(vec2(-1.,1.)),c7=S(vec2(0.,1.)),c8=S(vec2(1.,1.));
 vec3 bl=(c0*4.+(c2+c4+c5+c7)*2.+(c1+c3+c6+c8))/16.;
 vec3 base=c0;
 if(uDn>.001){
  float sg=.02+uDn*.13,iv=1./(sg*sg);
  float a1=exp(-dot(c1-c0,c1-c0)*iv)*.7,a2=exp(-dot(c2-c0,c2-c0)*iv),a3=exp(-dot(c3-c0,c3-c0)*iv)*.7,a4=exp(-dot(c4-c0,c4-c0)*iv);
  float a5=exp(-dot(c5-c0,c5-c0)*iv),a6=exp(-dot(c6-c0,c6-c0)*iv)*.7,a7=exp(-dot(c7-c0,c7-c0)*iv),a8=exp(-dot(c8-c0,c8-c0)*iv)*.7;
  vec3 den=(c0+c1*a1+c2*a2+c3*a3+c4*a4+c5*a5+c6*a6+c7*a7+c8*a8)/(1.+a1+a2+a3+a4+a5+a6+a7+a8);
  base=mix(c0,den,clamp(uDn*1.4,0.,1.));
 }
 float y=L(base);
 if(uSh>.001){float d=clamp((y-L(bl))*uSh*1.6,-.2,.2);base+=d;}
 if(uCl>.001){
  vec3 q=S(vec2(-3.,-3.))+S(vec2(0.,-3.))+S(vec2(3.,-3.))+S(vec2(-3.,0.))+S(vec2(3.,0.))+S(vec2(-3.,3.))+S(vec2(0.,3.))+S(vec2(3.,3.))+c0;
  float m=1.-abs(2.*y-1.);
  base+=(y-L(q/9.))*uCl*.9*m;
 }
 base=(base-uLo)*uGain;
 float yy=L(base);
 base+=uSd*pow(clamp(1.-yy,0.,1.),2.)*.22;
 base+=uBr*.2;
 base=(base-.5)*uCt+.5;
 float g=L(base);base=mix(vec3(g),base,uSa);
 base.r+=uWm*.07;base.b-=uWm*.07;
 gl_FragColor=vec4(clamp(base,0.,1.),1.);
}`;
function hdPipeline() {
  const cv = document.createElement('canvas');
  const gl = cv.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = fs => { const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, HD_VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link'); return p; };
  let p1, p2; try { p1 = prog(HD_FS1); p2 = prog(HD_FS2); } catch (e) { return null; }
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b)); return t; };
  const src = tex(), mid = tex(), fbo = gl.createFramebuffer();
  const U = (p, n) => gl.getUniformLocation(p, n);
  let W = 0, H = 0;
  return {
    cv, max: Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), 8192),
    size(w, h) {
      if (w === W && h === H) return; W = cv.width = w; H = cv.height = h;
      gl.bindTexture(gl.TEXTURE_2D, mid); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mid, 0);
    },
    draw(source, sw, sh, o) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, W, H);
      gl.useProgram(p1); gl.uniform1i(U(p1, 'uT'), 0); gl.uniform2f(U(p1, 'uSize'), sw, sh); gl.uniform1f(U(p1, 'uF'), 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
      gl.bindTexture(gl.TEXTURE_2D, mid);
      gl.useProgram(p2); gl.uniform1i(U(p2, 'uT'), 0); gl.uniform1f(U(p2, 'uF'), 0); gl.uniform2f(U(p2, 'uPx'), 1 / W, 1 / H);
      [['uStep', Math.max(1, Math.sqrt(W / sw))], ['uDn', o.dn / 100], ['uSh', o.sh / 50], ['uCl', o.cl / 100], ['uCt', 1 + o.ct / 200], ['uSa', 1 + o.sa / 100],
       ['uBr', o.br / 100], ['uWm', o.wm / 100], ['uSd', o.sd / 100], ['uLo', o.lo], ['uGain', 1 / Math.max(.2, o.hi - o.lo)]].forEach(([n, v]) => gl.uniform1f(U(p2, n), v));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
}
/* auto level: persentil 0,4% / 99,6% dari kecerahan (kembalikan 0..1) */
function hdLevels(source, sw, sh) {
  const c = hdLevels.c || (hdLevels.c = document.createElement('canvas')); c.width = 96; c.height = Math.max(1, Math.round(96 * sh / sw));
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(source, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data, h = new Uint32Array(256), n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) h[(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) | 0]++;
  let a = 0, lo = 0, hi = 255; for (let v = 0; v < 256; v++) { a += h[v]; if (a >= n * 0.004) { lo = v; break; } }
  a = 0; for (let v = 255; v >= 0; v--) { a += h[v]; if (a >= n * 0.004) { hi = v; break; } }
  if (hi - lo < 64) { lo = 0; hi = 255; }
  return [lo / 255, hi / 255];
}
function hdCss() {
  if (document.getElementById('hd-css')) return;
  const s = document.createElement('style'); s.id = 'hd-css';
  s.textContent = `
.hd{display:flex;flex-direction:column;gap:14px}
.hd-hero{display:flex;gap:14px;align-items:center;padding:16px;border-radius:20px;background:linear-gradient(135deg,rgba(255,255,255,.10),rgba(255,255,255,.03));border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.hd-hero i{flex:none;width:48px;height:48px;border-radius:15px;display:grid;place-items:center;background:linear-gradient(135deg,#8a8e94,#3b3e43);color:#fff;font-style:normal;font-size:20px;font-weight:800}
.hd-hero h3{margin:0;font-size:17px;font-weight:800}.hd-hero p{margin:3px 0 0;font-size:12.5px;opacity:.72;line-height:1.45}
.hd-seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:14px;background:rgba(127,127,127,.16)}
.hd-seg button{border:0;border-radius:11px;padding:10px;background:transparent;color:inherit;font-weight:700;font-size:14px;cursor:pointer}
.hd-seg button.on{background:#e9eaec;color:#111;box-shadow:0 2px 8px rgba(0,0,0,.3)}
.hd-drop{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:24px 14px;border:1.5px dashed rgba(127,127,127,.5);border-radius:18px;cursor:pointer;background:rgba(127,127,127,.07);transition:.15s}
.hd-drop.drag,.hd-drop:hover{border-color:#cfd1d4;background:rgba(255,255,255,.08)}
.hd-drop b{font-size:15px}.hd-drop small{opacity:.7;font-size:12px}
.hd-sec{background:rgba(127,127,127,.09);border:1px solid rgba(127,127,127,.22);border-radius:20px;padding:16px}
.hd-sec>h4,.hd-sec>summary{margin:0 0 12px;font-size:13px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;opacity:.85;display:flex;align-items:center;gap:10px;cursor:default;list-style:none}
.hd-sec>summary{cursor:pointer;margin:0}.hd-sec[open]>summary{margin-bottom:12px}.hd-sec>summary::-webkit-details-marker{display:none}
.hd-sec>summary::after{content:'▾';margin-left:auto;opacity:.6}
.hd-n{width:22px;height:22px;border-radius:50%;display:inline-grid;place-items:center;background:#e9eaec;color:#111;font-size:12px}
.hd-res{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:8px}
.hd-res button{border:1px solid rgba(127,127,127,.35);background:rgba(127,127,127,.1);color:inherit;border-radius:14px;padding:10px 6px;cursor:pointer;line-height:1.25}
.hd-res button b{display:block;font-size:14px}.hd-res button small{display:block;font-size:10.5px;opacity:.65;margin-top:2px}
.hd-res button.on{background:#e9eaec;color:#111;border-color:#e9eaec}
.hd-sl{display:grid;grid-template-columns:1fr 1fr;gap:12px 18px}
@media(max-width:520px){.hd-sl{grid-template-columns:1fr}}
.hd-sl label{display:flex;justify-content:space-between;font-size:12.5px;font-weight:600;margin-bottom:4px}
.hd-sl output{font-variant-numeric:tabular-nums;opacity:.75}
.hd input[type=range]{width:100%;accent-color:#d8dadd}
.hd-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.hd-chk{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600}
.hd-go{width:100%;padding:15px;border-radius:16px;font-size:15px;font-weight:800;border:0;cursor:pointer;background:linear-gradient(180deg,#f2f3f4,#b9bcc0);color:#111;box-shadow:0 8px 22px rgba(0,0,0,.35)}
.hd-go:disabled{opacity:.45;cursor:not-allowed}.hd-go.stop{background:linear-gradient(180deg,#5b5f65,#3a3d42);color:#fff}
.hd-bar{height:8px;border-radius:99px;background:rgba(127,127,127,.25);overflow:hidden}.hd-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#8d9196,#f2f3f4);transition:width .2s}
.hd-st{font-size:13px;font-weight:600;min-height:18px}
.hd-cmp{position:relative;border-radius:16px;overflow:hidden;background:#000;max-width:100%}
.hd-cmp canvas{display:block;width:100%;height:auto}.hd-cmp canvas+canvas{position:absolute;inset:0}
.hd-tag{position:absolute;top:8px;padding:3px 9px;border-radius:99px;background:rgba(0,0,0,.6);color:#fff;font-size:11px;font-weight:700;z-index:2}
.hd-vid{width:100%;border-radius:16px;background:#000;max-height:60vh}
.hd-live{width:100%;height:auto;border-radius:16px;background:#000;display:block}
.hd-meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin-top:10px}
.hd-meta div{background:rgba(127,127,127,.12);border-radius:12px;padding:8px 10px}.hd-meta span{display:block;font-size:11px;opacity:.65}.hd-meta b{font-size:14px}
`;
  document.head.appendChild(s);
}
const hdFmtSize = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB';
const hdTime = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

registerTool({
  id: 'hd-upscaler', name: 'Video/Foto HD', category: 'Creative', badge: 'BARU',
  description: 'Jadikan foto & video jadi HD sampai 4K: upscale halus, pertajam detail, kurangi noise, atur warna. Diproses di perangkat.',
  keywords: 'hd 4k upscale foto video resolusi tingkatkan jernihkan pertajam remini enhance full hd 2k 1080p 720p kualitas',
  icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15V9M11 15V9M7 12h4M15 9h2a2 2 0 0 1 0 6h-2z"/>',
  mount(root) {
    css(); hdCss();
    const q = s => root.querySelector(s);
    root.innerHTML = `
<div class="hd">
  <div class="hd-hero"><i>HD</i><div><h3>Video/Foto HD</h3><p>Tingkatkan resolusi hingga 4K dengan upscale bicubic, penajaman adaptif, dan reduksi noise. Semua proses di perangkatmu, file tidak diunggah.</p></div></div>
  <div class="hd-seg" id="hd-mode"><button data-m="foto" class="on">🖼️ Foto</button><button data-m="video">🎬 Video</button></div>
  <label class="hd-drop" id="hd-drop"><input type="file" id="hd-f" accept="image/*" hidden><b id="hd-dt">Pilih foto atau seret ke sini</b><small id="hd-info">JPG, PNG, WebP</small></label>

  <div class="hd-sec"><h4><span class="hd-n">1</span>Resolusi output</h4>
    <div class="hd-res" id="hd-res">${HD_RES.map(r => `<button type="button" data-r="${r.id}" class="${r.id === 2160 ? 'on' : ''}"><b>${r.name}</b><small>${r.sub}</small></button>`).join('')}</div>
    <div class="tb-note" id="hd-dim">Pilih file untuk melihat ukuran hasil.</div></div>

  <div class="hd-sec"><h4><span class="hd-n">2</span>Preset peningkatan</h4>
    <div class="tb-scroll" id="hd-pre">${Object.entries(HD_PRESET).map(([k, v]) => `<button type="button" class="tb-chip ${k === 'natural' ? 'on' : ''}" data-p="${k}">${v.n}</button>`).join('')}</div></div>

  <div class="hd-sec"><h4><span class="hd-n">3</span>Penyesuaian</h4>
    <div class="hd-sl">${HD_SL.map(([k, n, a, b]) => `<div><label for="hd-${k}">${n}<output id="hd-${k}-o">0</output></label><input type="range" id="hd-${k}" min="${a}" max="${b}" value="0"></div>`).join('')}</div>
    <div class="tb-row" style="margin-top:12px"><label class="hd-chk"><input type="checkbox" id="hd-au" checked> Perbaiki cahaya otomatis</label><button type="button" class="tb-btn alt" id="hd-rs" style="margin-left:auto;padding:7px 12px;font-size:12px">Reset</button></div></div>

  <details class="hd-sec"><summary><span class="hd-n">4</span>Pengaturan output</summary>
    <div class="hd-two" id="hd-o-foto">
      <div><label class="tb-lbl">Format foto</label><select id="hd-ff" class="field"><option value="image/jpeg">JPG</option><option value="image/png">PNG (tanpa kompresi)</option><option value="image/webp">WebP</option></select></div>
      <div><label class="tb-lbl">Kualitas <b id="hd-fq-o">95</b>%</label><input type="range" id="hd-fq" min="60" max="100" value="95"></div>
    </div>
    <div class="hd-two" id="hd-o-video" hidden>
      <div><label class="tb-lbl">Kualitas video</label><select id="hd-vq" class="field"><option value="0.08">Hemat ukuran</option><option value="0.12" selected>Seimbang</option><option value="0.2">Maksimal</option></select></div>
      <div><label class="tb-lbl">Frame rate</label><select id="hd-fps" class="field"><option value="0">Ikuti video asli</option><option value="24">24 fps</option><option value="30">30 fps</option><option value="60">60 fps</option></select></div>
      <div><label class="tb-lbl">Audio</label><select id="hd-au2" class="field"><option value="1">Sertakan audio</option><option value="0">Tanpa audio</option></select></div>
    </div></details>

  <button type="button" class="hd-go" id="hd-go" disabled>Tingkatkan ke 4K UHD</button>
  <div class="hd-bar" id="hd-bar" hidden><i></i></div>
  <div class="hd-st" id="hd-st" aria-live="polite"></div>
  <div id="hd-out"></div>
</div>`;

    let mode = 'foto', file = null, media = null, res = 2160, busy = false, cancel = false, resultBlob = null, resultName = '';
    const P = {}; let auto = true;
    const nameBase = () => (file ? file.name.replace(/\.[^.]+$/, '') : 'hasil') + '-HD';
    const getP = () => { const o = {}; HD_SL.forEach(([k]) => { o[k] = +q('#hd-' + k).value; }); return o; };
    function setP(o) { HD_SL.forEach(([k]) => { q('#hd-' + k).value = o[k]; q('#hd-' + k + '-o').textContent = o[k]; }); }
    function setSt(t, c) { const e = q('#hd-st'); e.textContent = t; e.style.color = c || ''; }
    function dims() {
      if (!media) return null;
      const r = HD_RES.find(x => x.id === res), L = Math.max(media.w, media.h);
      let k = r.L ? Math.max(1, r.L / L) : 1;
      const cap = mode === 'foto' ? (hdGL ? hdGL.max : 4096) : 4096; if (L * k > cap) k = cap / L;
      let w = Math.round(media.w * k), h = Math.round(media.h * k); if (mode === 'video') { w += w % 2; h += h % 2; }
      return { w, h, k };
    }
    let hdGL = null; try { hdGL = hdPipeline(); } catch (e) { hdGL = null; }
    function refreshDim() {
      const go = q('#hd-go'), r = HD_RES.find(x => x.id === res);
      go.textContent = busy ? '■ Hentikan' : (r.id ? 'Tingkatkan ke ' + r.name : 'Tingkatkan kualitas');
      const d = dims(); if (!d) return;
      let t = `${media.w} × ${media.h} → ${d.w} × ${d.h} px (${d.k.toFixed(2)}×)`;
      if (r.L && Math.max(media.w, media.h) >= r.L) t += ' · Sumber sudah ≥ target, ukuran tetap dan hanya kualitas yang ditingkatkan.';
      if (mode === 'video' && d.w * d.h > 3e6) t += ' · 4K butuh perangkat kuat; bila patah-patah, pilih Full HD.';
      if (!hdGL) t += ' · WebGL tidak tersedia: memakai mode dasar.';
      q('#hd-dim').textContent = t;
    }
    function setMode(m) {
      if (busy) return; mode = m; file = null; media = null; q('#hd-out').innerHTML = ''; setSt('');
      root.querySelectorAll('#hd-mode button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
      q('#hd-f').accept = m === 'foto' ? 'image/*' : 'video/*'; q('#hd-f').value = '';
      q('#hd-dt').textContent = m === 'foto' ? 'Pilih foto atau seret ke sini' : 'Pilih video atau seret ke sini';
      q('#hd-info').textContent = m === 'foto' ? 'JPG, PNG, WebP' : 'MP4, WebM, MOV (yang bisa diputar perangkat)';
      q('#hd-o-foto').hidden = m !== 'foto'; q('#hd-o-video').hidden = m !== 'video';
      q('#hd-dim').textContent = 'Pilih file untuk melihat ukuran hasil.'; q('#hd-go').disabled = true; refreshDim();
    }
    async function takeFile(f) {
      if (!f || busy) return;
      const isV = f.type.startsWith('video/'), isI = f.type.startsWith('image/');
      if (!isV && !isI) { setSt('Format file tidak didukung.', '#d93a3a'); return; }
      if ((isV ? 'video' : 'foto') !== mode) setMode(isV ? 'video' : 'foto');
      file = f; q('#hd-out').innerHTML = ''; setSt('Membaca file…');
      try {
        if (mode === 'foto') {
          const img = await loadImage(f); media = { el: img, w: img.naturalWidth, h: img.naturalHeight };
        } else {
          const v = document.createElement('video'); v.preload = 'auto'; v.playsInline = true; v.src = URL.createObjectURL(f);
          await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = () => no(new Error('Video tidak bisa dibaca di perangkat ini')); });
          if (!isFinite(v.duration)) { await new Promise(r => { v.onseeked = v.ontimeupdate = r; v.currentTime = 1e7; setTimeout(r, 3000); }); v.onseeked = v.ontimeupdate = null; v.currentTime = 0; }
          if (!isFinite(v.duration) || !v.duration) throw new Error('Durasi video tidak terbaca. Coba file MP4 lain.');
          media = { el: v, w: v.videoWidth, h: v.videoHeight, dur: v.duration };
        }
        q('#hd-info').textContent = `${f.name} · ${hdFmtSize(f.size)} · ${media.w}×${media.h}` + (media.dur ? ' · ' + hdTime(media.dur) : '');
        q('#hd-go').disabled = false; setSt('Siap. Atur resolusi & penyesuaian, lalu tekan tombol di bawah.'); refreshDim();
      } catch (e) { media = null; q('#hd-go').disabled = true; setSt(e.message || 'Gagal membaca file', '#d93a3a'); }
    }
    q('#hd-f').onchange = e => takeFile(e.target.files[0]);
    const drop = q('#hd-drop');
    ['dragover', 'dragenter'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('drag'); }));
    drop.addEventListener('drop', e => takeFile(e.dataTransfer.files[0]));
    root.querySelectorAll('#hd-mode button').forEach(b => b.onclick = () => setMode(b.dataset.m));
    root.querySelectorAll('#hd-res button').forEach(b => b.onclick = () => { res = +b.dataset.r; root.querySelectorAll('#hd-res button').forEach(x => x.classList.toggle('on', x === b)); refreshDim(); });
    let presetKey = 'natural';
    root.querySelectorAll('#hd-pre [data-p]').forEach(b => b.onclick = () => { presetKey = b.dataset.p; root.querySelectorAll('#hd-pre .tb-chip').forEach(x => x.classList.toggle('on', x === b)); setP(HD_PRESET[presetKey]); });
    HD_SL.forEach(([k]) => q('#hd-' + k).addEventListener('input', e => { q('#hd-' + k + '-o').textContent = e.target.value; root.querySelectorAll('#hd-pre .tb-chip').forEach(x => x.classList.remove('on')); }));
    q('#hd-rs').onclick = () => { setP(HD_PRESET.natural); presetKey = 'natural'; root.querySelectorAll('#hd-pre .tb-chip').forEach(x => x.classList.toggle('on', x.dataset.p === 'natural')); q('#hd-au').checked = true; };
    q('#hd-fq').oninput = e => { q('#hd-fq-o').textContent = e.target.value; };
    setP(HD_PRESET.natural);

    /* render satu frame ke pipeline (atau fallback 2D) */
    let fb = null;
    function frame(src, sw, sh, d, o) {
      if (hdGL) { hdGL.size(d.w, d.h); hdGL.draw(src, sw, sh, o); return hdGL.cv; }
      fb = fb || document.createElement('canvas'); fb.width = d.w; fb.height = d.h;
      const x = fb.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.filter = `contrast(${1 + o.ct / 200}) saturate(${1 + o.sa / 100}) brightness(${1 + o.br / 200})`; x.drawImage(src, 0, 0, d.w, d.h); x.filter = 'none'; return fb;
    }
    const params = lv => { const o = getP(); o.lo = lv ? lv[0] : 0; o.hi = lv ? lv[1] : 1; return o; };

    /* ---------- FOTO ---------- */
    async function doPhoto() {
      const d = dims(), o = params(q('#hd-au').checked ? hdLevels(media.el, media.w, media.h) : null);
      setSt('Memproses foto…'); await new Promise(r => setTimeout(r, 30));
      let srcEl = media.el, sw = media.w, sh = media.h;
      if (hdGL && Math.max(sw, sh) > hdGL.max) { const k = hdGL.max / Math.max(sw, sh), c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(sh * k); c.getContext('2d').drawImage(srcEl, 0, 0, c.width, c.height); srcEl = c; sw = c.width; sh = c.height; }
      const out = frame(srcEl, sw, sh, d, o), fmt = q('#hd-ff').value, ql = +q('#hd-fq').value / 100;
      const blob = await new Promise(r => out.toBlob(r, fmt, ql));
      if (!blob) throw new Error('Gagal membuat file hasil (foto terlalu besar untuk perangkat ini). Pilih resolusi lebih kecil.');
      resultBlob = blob; resultName = nameBase() + (d.w >= 3800 || d.h >= 3800 ? '-4K' : '') + (fmt === 'image/png' ? '.png' : fmt === 'image/webp' ? '.webp' : '.jpg');
      const pw = Math.min(d.w, 1400), ph = Math.round(pw * d.h / d.w);
      q('#hd-out').innerHTML = `<div class="hd-sec"><h4>Hasil</h4><div class="hd-cmp" id="hd-cmp"><span class="hd-tag" style="left:8px">HASIL HD</span><span class="hd-tag" style="right:8px">ASLI</span><canvas id="hd-ca"></canvas><canvas id="hd-cb"></canvas></div>
        <input type="range" id="hd-sl" min="0" max="100" value="50" class="tb-rng" style="margin-top:10px" aria-label="Geser perbandingan (kiri: hasil, kanan: asli)">
        <div class="hd-meta"><div><span>Resolusi</span><b>${d.w}×${d.h}</b></div><div><span>Ukuran file</span><b>${hdFmtSize(blob.size)}</b></div><div><span>Asli</span><b>${media.w}×${media.h}</b></div></div>
        <div class="tb-row" style="margin-top:12px"><button class="tb-btn" id="hd-dl" style="flex:1">⬇ Unduh ${resultName.split('.').pop().toUpperCase()}</button></div></div>`;
      const ca = q('#hd-ca'), cb = q('#hd-cb'); ca.width = cb.width = pw; ca.height = cb.height = ph;
      const xa = ca.getContext('2d'), xb = cb.getContext('2d'); xa.imageSmoothingQuality = xb.imageSmoothingQuality = 'high';
      xa.drawImage(out, 0, 0, pw, ph); xb.drawImage(media.el, 0, 0, pw, ph);
      const clip = () => { ca.style.clipPath = `inset(0 ${100 - q('#hd-sl').value}% 0 0)`; ca.style.position = 'absolute'; ca.style.inset = '0'; cb.style.position = 'static'; };
      q('#hd-sl').oninput = clip; clip();
      q('#hd-dl').onclick = () => download(resultBlob, resultName);
      setSt(`Selesai: ${d.w} × ${d.h} px.`, '#22c55e');
    }

    /* ---------- VIDEO ---------- */
    async function doVideo() {
      if (!window.MediaRecorder) throw new Error('Perangkat/browser ini belum mendukung perekaman video (MediaRecorder).');
      const d = dims(), v = media.el, fpsSel = +q('#hd-fps').value, wantAudio = q('#hd-au2').value === '1', useAuto = q('#hd-au').checked;
      const mimes = ['video/mp4;codecs=avc1.640033', 'video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      const mime = mimes.find(m => MediaRecorder.isTypeSupported(m)) || '';
      const outFps = fpsSel || 30, bps = clamp(Math.round(d.w * d.h * outFps * +q('#hd-vq').value), 2e6, 80e6);
      const live = document.createElement('div'); live.innerHTML = '<div class="hd-sec"><h4>Pratinjau proses</h4></div>';
      const ctxMain = hdGL ? hdGL.cv : (fb = fb || document.createElement('canvas')); 
      q('#hd-out').innerHTML = ''; q('#hd-out').appendChild(live);
      const pv = document.createElement('canvas'); pv.className = 'hd-live'; pv.width = 640; pv.height = Math.round(640 * d.h / d.w); live.firstChild.appendChild(pv);
      const px = pv.getContext('2d');
      hdGL && hdGL.size(d.w, d.h); const target = hdGL ? hdGL.cv : (fb.width = d.w, fb.height = d.h, fb);
      const stream = target.captureStream(fpsSel || undefined);
      let actx = null;
      if (wantAudio) {
        try {
          actx = media.actx || (media.actx = new (window.AudioContext || window.webkitAudioContext)()); if (actx.state === 'suspended') actx.resume();
          const dest = actx.createMediaStreamDestination(); media.asrc = media.asrc || actx.createMediaElementSource(v);
          media.asrc.connect(dest); media.dest = dest; dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
        } catch (e) { actx = null; }
      }
      const chunks = [], rec = new MediaRecorder(stream, Object.assign({ videoBitsPerSecond: bps }, mime ? { mimeType: mime } : {}));
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      const finished = new Promise(r => { rec.onstop = r; });
      let lv = useAuto ? hdLevels(v, media.w, media.h) : null, n = 0, lastT = 0, running = true, t0 = performance.now();
      const draw = () => {
        if (!running) return;
        if (useAuto && n++ % 20 === 0) { const nl = hdLevels(v, media.w, media.h); lv = lv ? [lv[0] * .7 + nl[0] * .3, lv[1] * .7 + nl[1] * .3] : nl; }
        const out = frame(v, media.w, media.h, d, params(lv));
        if (!hdGL) { /* fallback: 2D canvas sudah ditarget captureStream */ }
        px.drawImage(out, 0, 0, pv.width, pv.height);
        const p = v.currentTime / media.dur; q('#hd-bar').firstChild.style.width = (p * 100).toFixed(1) + '%';
        const el = (performance.now() - t0) / 1000; setSt(`Memproses ${Math.round(p * 100)}% · sisa ± ${hdTime(media.dur - v.currentTime)} · jangan tutup atau pindah tab`);
        lastT = v.currentTime;
      };
      const loopRVFC = () => { if (!running) return; v.requestVideoFrameCallback(() => { draw(); loopRVFC(); }); };
      const loopRAF = () => { if (!running) return; draw(); requestAnimationFrame(loopRAF); };
      v.currentTime = 0; v.playbackRate = 1; v.muted = false; v.volume = 1;
      await new Promise(r => { v.onseeked = r; if (v.currentTime === 0) r(); });
      rec.start(500);
      const ended = new Promise(r => { v.onended = r; });
      await v.play();
      ('requestVideoFrameCallback' in v) ? loopRVFC() : loopRAF();
      await Promise.race([ended, new Promise(r => { const iv = setInterval(() => { if (cancel) { clearInterval(iv); r(); } }, 150); ended.then(() => clearInterval(iv)); })]);
      running = false; try { v.pause(); } catch (e) { }
      if (rec.state !== 'inactive') rec.stop(); await finished;
      stream.getTracks().forEach(t => t.stop()); if (media.asrc && media.dest) { try { media.asrc.disconnect(media.dest); } catch (e) { } }
      if (cancel) { q('#hd-out').innerHTML = ''; setSt('Proses dihentikan.'); return; }
      const type = (rec.mimeType || mime || 'video/webm').split(';')[0], ext = type.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type }); resultBlob = blob; resultName = nameBase() + (d.w >= 3800 || d.h >= 3800 ? '-4K' : '') + '.' + ext;
      const url = URL.createObjectURL(blob);
      q('#hd-out').innerHTML = `<div class="hd-sec"><h4>Hasil</h4><video class="hd-vid" controls playsinline src="${url}"></video>
        <div class="hd-meta"><div><span>Resolusi</span><b>${d.w}×${d.h}</b></div><div><span>Ukuran file</span><b>${hdFmtSize(blob.size)}</b></div><div><span>Format</span><b>${ext.toUpperCase()}</b></div><div><span>Bitrate</span><b>${(bps / 1e6).toFixed(0)} Mbps</b></div></div>
        <div class="tb-row" style="margin-top:12px"><button class="tb-btn" id="hd-dl" style="flex:1">⬇ Unduh ${ext.toUpperCase()}</button></div>
        ${ext === 'webm' ? '<div class="tb-note">Perangkat ini merekam ke WebM. Putar di browser/VLC; bila perlu MP4, konversi dengan aplikasi lain.</div>' : ''}</div>`;
      q('#hd-dl').onclick = () => download(resultBlob, resultName);
      setSt(`Selesai: ${d.w} × ${d.h} px.`, '#22c55e');
    }

    q('#hd-go').onclick = async () => {
      if (busy) { cancel = true; setSt('Menghentikan…'); return; }
      if (!media) return;
      busy = true; cancel = false; const go = q('#hd-go'); q('#hd-bar').hidden = mode !== 'video'; q('#hd-bar').firstChild.style.width = '0'; refreshDim();
      if (mode === 'foto') go.disabled = true;
      try { await (mode === 'foto' ? doPhoto() : doVideo()); }
      catch (e) { setSt('Gagal: ' + (e.message || e), '#d93a3a'); }
      busy = false; go.disabled = false; q('#hd-bar').hidden = true; refreshDim();
    };
    refreshDim();
  }
});

})();
