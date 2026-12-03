/* =====================================================================
   TOOL BARU — tambahkan tool di file ini saja.
   Cukup salin salah satu contoh, ubah isinya. Tool otomatis muncul di
   Search, kategori, favorit, dll.
   Jangan ubah js/app.js atau js/fitur.js.

   Field: id, name, category, description, keywords, badge, icon, mount(root)
   Helper app yang boleh dipakai: Util.$, Util.$$, Util.fmt, Util.toast, Util.copy

   ISI FILE INI (8 tool):
     1. stabilizer-video     (Media)      Stabilkan video goyang
     2. latihan-tinggi-badan (Fitness)    Latihan peninggi badan + model 3D
     3. pembesar-otot        (Fitness)    Latihan pembesar otot + model 3D
     4. pengurus-badan       (Fitness)    Latihan pengurus badan + model 3D
     5. untung-rugi          (Calculators) Penghitung untung & rugi
     6. perbaiki-chord       (Music)      Perbaiki / transpose chord gitar
     7. sketsa-gambar        (Creative)   Ubah gambar apa saja jadi sketsa
     8. pembuat-sticker      (Creative)   Buat sticker (PNG/WebP 512x512)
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
function download(blob, name) {
  const u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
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
.tb-btn{background:#6366f1;color:#fff;border:0;border-radius:10px;padding:10px 14px;font-weight:600;cursor:pointer;font-size:14px}
.tb-btn:disabled{opacity:.45;cursor:not-allowed}
.tb-btn.alt{background:rgba(127,127,127,.28);color:inherit}
.tb-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.tb-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}
.tb-lbl{display:block;font-size:12px;font-weight:600;margin:8px 0 4px;opacity:.85}
.tb-chip{border:1px solid rgba(127,127,127,.35);background:rgba(127,127,127,.12);border-radius:999px;padding:6px 12px;font-size:13px;white-space:nowrap;cursor:pointer;color:inherit}
.tb-chip.on{background:#6366f1;border-color:#6366f1;color:#fff}
.tb-scroll{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px}
.tb-stat{background:rgba(127,127,127,.12);border-radius:12px;padding:10px 12px}
.tb-stat span{display:block;font-size:12px;opacity:.7}.tb-stat b{font-size:17px}
.tb-note{font-size:12px;opacity:.75;line-height:1.5;margin-top:8px}
.tb-view{width:100%;border-radius:14px;overflow:hidden;background:linear-gradient(#1e293b,#0b1220);touch-action:none;position:relative}
.tb-view canvas{display:block;width:100%}
.tb-chk{background-color:#fff;background-image:linear-gradient(45deg,#0002 25%,transparent 25%),linear-gradient(-45deg,#0002 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#0002 75%),linear-gradient(-45deg,transparent 75%,#0002 75%);background-size:16px 16px;background-position:0 0,0 8px,8px -8px,-8px 0}
.tb-pre{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;white-space:pre;overflow-x:auto;line-height:1.55}
.tb-ch{color:#f59e0b;font-weight:700}
.tb-good{color:#22c55e}.tb-bad{color:#ef4444}
input[type=range].tb-rng{width:100%}
textarea.tb-ta{width:100%;min-height:170px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px}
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
      <p class="tb-note">Tahap 1: video dianalisis (cepat). Tahap 2: video dirender ulang dengan kecepatan normal (lama = durasi video), jadi biarkan tab tetap terbuka. Zoom disesuaikan otomatis seperlunya agar tidak ada tepi hitam. Suara asli tetap dipertahankan.</p>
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
      };
      let done = false;
      const finish = () => {
        if (done) return; done = true; running = false; go.textContent = 'Mulai Stabilkan';
        try { v.pause(); } catch (e) { }
        if (rec.state !== 'inactive') { try { rec.requestData(); } catch (e) { } rec.stop(); }
        ac && ac.close && ac.close().catch(() => { });
        bar.style.width = '100%';
      };
      stopNow = finish; v.onended = finish;

      const draw = (t) => {
        const cx = clamp(corr(t, Cx), -mx, mx), cy = clamp(corr(t, Cy), -my, my);
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
        ctx.translate(W / 2 + cx, H / 2 + cy); ctx.scale(zoom, zoom);
        ctx.drawImage(v, -W / 2, -H / 2, W, H);
        if (useReq) vtrack.requestFrame();
        bar.style.width = (45 + t / v.duration * 55).toFixed(1) + '%';
      };
      const step = (now, meta) => {
        if (done) return;
        draw(meta && meta.mediaTime !== undefined ? meta.mediaTime : v.currentTime);
        next();
      };
      const next = () => { v.requestVideoFrameCallback ? v.requestVideoFrameCallback(step) : requestAnimationFrame(() => step()); };

      st.textContent = 'Tahap 2/2: merender… jangan tutup tab ini.'; go.textContent = 'Berhenti & simpan';
      draw(0); rec.start(500);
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
        <button id="c-go" class="tb-btn">Mulai Sesi</button>
        <p class="tb-note">Sesi menjalankan semua gerakan berurutan dengan hitung mundur dan bunyi beep.</p></div>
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

registerTool({
  id: 'perbaiki-chord', name: 'Perbaiki Chord Gitar', category: 'Music', badge: 'BARU',
  description: 'Rapikan penulisan chord, transpose nada, atur capo, dan lihat diagram jari gitar.',
  keywords: 'chord gitar kunci gitar perbaiki transpose capo diagram kord lagu akor',
  icon: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  mount(root) {
    css();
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
   8. PEMBUAT STICKER (512x512, PNG / WebP < 100KB untuk WhatsApp)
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

registerTool({
  id: 'pembuat-sticker', name: 'Pembuat Sticker', category: 'Creative', badge: 'BARU',
  description: 'Buat sticker dari foto: hapus latar, garis tepi, teks. Unduh PNG atau WebP 512×512.',
  keywords: 'sticker stiker whatsapp wa telegram hapus latar background remover meme teks webp png',
  icon: '<path d="M20 12V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6l8-8z"/><path d="M14 20v-4a2 2 0 0 1 2-2h4"/>',
  mount(root) {
    css();
    const rg = (id, l, mn, mx, v) => `<div><label class="tb-lbl">${l}: <b id="st-${id}-o">${v}</b></label><input id="st-${id}" class="tb-rng" type="range" min="${mn}" max="${mx}" value="${v}"></div>`;
    root.innerHTML = `
    <div class="tb-card" style="margin-top:0">
      <input id="st-f" type="file" accept="image/*" class="field">
      <label class="tb-lbl"><input id="st-bg" type="checkbox" checked> Hapus latar otomatis (cocok untuk latar polos)</label>
      <div class="tb-grid">
        ${rg('t', 'Toleransi latar', 5, 150, 45)}${rg('z', 'Zoom (%)', 40, 250, 100)}${rg('x', 'Geser X', -50, 50, 0)}${rg('y', 'Geser Y', -50, 50, 0)}${rg('o', 'Garis tepi', 0, 30, 8)}
        <div><label class="tb-lbl">Warna garis tepi</label><input id="st-oc" type="color" value="#ffffff" style="width:100%;height:38px"></div>
        <div><label class="tb-lbl">Teks atas</label><input id="st-tt" class="field" type="text" maxlength="40"></div>
        <div><label class="tb-lbl">Teks bawah</label><input id="st-tb" class="field" type="text" maxlength="40"></div>
        <div><label class="tb-lbl">Warna teks</label><input id="st-tc" type="color" value="#ffffff" style="width:100%;height:38px"></div>
      </div></div>
    <div class="tb-card"><div class="tb-chk" style="width:100%;max-width:360px;margin:0 auto;border-radius:12px;overflow:hidden"><canvas id="st-cv" width="512" height="512" style="width:100%;display:block"></canvas></div>
      <div class="tb-row" style="justify-content:center;margin-top:10px"><button class="tb-btn" id="st-png" disabled>Unduh PNG</button><button class="tb-btn alt" id="st-webp" disabled>Unduh WebP (WhatsApp)</button></div>
      <p id="st-info" class="tb-note" style="text-align:center">Pilih gambar untuk mulai.</p></div>`;
    const q = s => root.querySelector(s), cv = q('#st-cv'), c = cv.getContext('2d');
    const base = document.createElement('canvas'), cut = document.createElement('canvas'), L = document.createElement('canvas'), O = document.createElement('canvas');
    L.width = L.height = O.width = O.height = 512;
    const lc = L.getContext('2d'), oc = O.getContext('2d'); let ready = false;
    function rebuild() {
      if (!ready) return;
      cut.width = base.width; cut.height = base.height; const x = cut.getContext('2d'); x.clearRect(0, 0, cut.width, cut.height); x.drawImage(base, 0, 0);
      if (q('#st-bg').checked) removeBg(cut, +q('#st-t').value);
      draw();
    }
    function txt(s, y, bl) {
      if (!s) return; let fs = 64; const f = () => c.font = `900 ${fs}px Impact, 'Arial Black', sans-serif`; f();
      while (c.measureText(s).width > 480 && fs > 16) { fs -= 2; f(); }
      c.textAlign = 'center'; c.textBaseline = bl; c.lineJoin = 'round'; c.lineWidth = fs / 4; c.strokeStyle = '#000'; c.strokeText(s, 256, y); c.fillStyle = q('#st-tc').value; c.fillText(s, 256, y);
    }
    function draw() {
      c.clearRect(0, 0, 512, 512); if (!ready) return;
      const z = +q('#st-z').value / 100, dw = cut.width * z, dh = cut.height * z, r = +q('#st-o').value;
      lc.clearRect(0, 0, 512, 512); lc.drawImage(cut, 256 - dw / 2 + (+q('#st-x').value) * 5.12, 256 - dh / 2 + (+q('#st-y').value) * 5.12, dw, dh);
      if (r > 0) {
        oc.globalCompositeOperation = 'source-over'; oc.clearRect(0, 0, 512, 512);
        const steps = Math.max(24, r * 3);
        for (let i = 0; i < steps; i++) { const a = i / steps * PI * 2; oc.drawImage(L, Math.cos(a) * r, Math.sin(a) * r); }
        oc.globalCompositeOperation = 'source-in'; oc.fillStyle = q('#st-oc').value; oc.fillRect(0, 0, 512, 512);
        c.drawImage(O, 0, 0);
      }
      c.drawImage(L, 0, 0); txt(q('#st-tt').value, 14, 'top'); txt(q('#st-tb').value, 498, 'bottom');
    }
    q('#st-f').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const img = await loadImage(f), sc = Math.min(470 / img.width, 470 / img.height);
        base.width = Math.max(1, Math.round(img.width * sc)); base.height = Math.max(1, Math.round(img.height * sc));
        base.getContext('2d').clearRect(0, 0, base.width, base.height); base.getContext('2d').drawImage(img, 0, 0, base.width, base.height);
        ready = true; q('#st-png').disabled = q('#st-webp').disabled = false; q('#st-info').textContent = 'Atur zoom, garis tepi, dan teks sesuai selera.'; rebuild();
      } catch (err) { toast(err.message); }
    };
    ['t', 'z', 'x', 'y', 'o'].forEach(id => q('#st-' + id).addEventListener('input', e => { q('#st-' + id + '-o').textContent = e.target.value; id === 't' ? rebuild() : draw(); }));
    q('#st-bg').onchange = rebuild;
    ['oc', 'tt', 'tb', 'tc'].forEach(id => q('#st-' + id).addEventListener('input', draw));
    q('#st-png').onclick = () => cv.toBlob(b => b && download(b, 'sticker.png'), 'image/png');
    q('#st-webp').onclick = () => {
      let qual = .95;
      const tryIt = () => cv.toBlob(b => {
        if (!b) return toast('Gagal membuat WebP');
        if (b.type !== 'image/webp') { toast('Browser ini tidak mendukung WebP, unduh PNG saja'); return; }
        if (b.size > 100000 && qual > .2) { qual -= .1; return tryIt(); }
        download(b, 'sticker.webp'); q('#st-info').textContent = 'WebP: ' + Math.round(b.size / 1024) + ' KB' + (b.size > 100000 ? ' (di atas 100 KB, kecilkan zoom/garis tepi untuk WhatsApp)' : ' ✓ siap untuk WhatsApp');
      }, 'image/webp', qual);
      tryIt();
    };
    draw();
  }
});

})();
