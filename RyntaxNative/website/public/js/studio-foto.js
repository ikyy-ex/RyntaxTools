/* =====================================================================
   RYNTAX STUDIO FOTO — js/studio-foto.js
   Kompres ke KB, Watermark, OCR (di perangkat, gratis)
   Ganti Background, Foto Produk, Pas Foto, Hapus Objek (AI lewat /api/ai-image)
   ===================================================================== */
(function () {
  'use strict';
  const S = window.RxStudio;
  const IMG = 'image/png,image/jpeg,image/webp';
  const VIEW = '<canvas class="st-view" data-k="view" hidden></canvas>';

  /* ---------- potong latar (dipakai 3 tool). Hasil disimpan per berkas agar API tidak dipanggil ulang ---------- */
  const cache = new WeakMap();
  function applyMask(src, mask) {
    const m = S.canvas(src.width, src.height), mx = m.getContext('2d'); mx.drawImage(mask, 0, 0, src.width, src.height);
    const out = S.canvas(src.width, src.height), x = out.getContext('2d'); x.drawImage(src, 0, 0);
    const d = x.getImageData(0, 0, out.width, out.height), a = mx.getImageData(0, 0, out.width, out.height).data;
    for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = d.data[i + 3] * a[i] / 255;
    x.putImageData(d, 0, 0); return out;
  }
  async function cutout(ui, file) {
    if (cache.has(file)) return cache.get(file);
    const src = await S.image(file, 2400);
    ui.say('Memisahkan objek dari latar dengan AI…');
    const r = await S.api('/api/ai-image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'mask', image: S.flat(S.shrink(src, 1600)).toDataURL('image/jpeg', 0.9) }) });
    const mask = await S.image(await (await fetch(r.mask)).blob(), 2400);
    const out = applyMask(src, mask); cache.set(file, out); return out;
  }
  /* kotak batas piksel yang tidak transparan */
  function bbox(c) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) throw new Error('Objek tidak terdeteksi. Coba foto dengan objek yang lebih jelas.');
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  function cover(x, img, W, H) { const k = Math.max(W / img.width, H / img.height); x.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k); }
  const AI_NOTE = '<p class="st-note">Memakai AI di server: foto dikirim ke fal.ai untuk diproses. Perlu akun dan internet.</p>';

  /* ---------- 1. Kompres ke KB ---------- */
  registerTool({
    id: 'kompres-kb', name: 'Kompres ke KB', category: 'Image', badge: 'BARU', description: 'Kecilkan foto sampai di bawah ukuran yang kamu tentukan (mis. 200 KB).', keywords: 'kompres kb compress ukuran foto cpns sscasn lamaran upload maksimal',
    icon: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>',
    mount(root) {
      const ui = S.ui(root, S.file('f', 'Foto', IMG) + '<div class="st-row">' + S.input('kb', 'Batas ukuran (KB)', 'number', 200, 'min="10" max="20000" inputmode="numeric"') +
        S.select('type', 'Format', [['image/jpeg', 'JPG'], ['image/webp', 'WebP']]) + '</div><div class="st-acts">' + S.btn('go', 'Kompres', true) + S.btn('dl', 'Unduh') + '</div>' + VIEW);
      let out = null, name = '';
      ui.on('f', 'change', () => { out = null; ui.el('view').hidden = true; ui.say(''); });
      ui.on('go', 'click', () => ui.run(async () => {
        const f = S.need(ui.el('f').files[0]), kb = +ui.val('kb'), type = ui.val('type');
        S.need(kb >= 10, 'Batas minimal 10 KB.');
        ui.say('Mengompres…'); out = null;
        const src = await S.image(f, 4096), r = await S.fit(type === 'image/jpeg' ? S.flat(src) : src, kb * 1024, type);
        out = r.blob; name = S.base(f) + '-' + kb + 'kb.' + (type === 'image/jpeg' ? 'jpg' : 'webp');
        S.show(ui.el('view'), await S.image(out, 1600));
        ui.say(S.size(f.size) + ' → ' + S.size(out.size) + ' (' + r.width + '×' + r.height + ' px)');
      }));
      ui.on('dl', 'click', () => { if (out) S.save(out, name); else ui.say('Kompres dulu.', true); });
    }
  });

  /* ---------- 2. Watermark ---------- */
  registerTool({
    id: 'watermark-foto', name: 'Watermark', category: 'Image', badge: 'BARU', description: 'Tambahkan watermark teks atau logo pada foto.', keywords: 'watermark tanda air logo teks cap hak cipta online shop',
    icon: '<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>',
    mount(root) {
      const ui = S.ui(root, S.file('f', 'Foto', IMG) + S.input('text', 'Teks watermark', 'text', 'RyntaxTools', 'maxlength="80"') + S.file('logo', 'Atau logo (opsional, menggantikan teks)', IMG) +
        '<div class="st-row">' + S.select('pos', 'Posisi', [['br', 'Kanan bawah'], ['bl', 'Kiri bawah'], ['tr', 'Kanan atas'], ['tl', 'Kiri atas'], ['c', 'Tengah'], ['tile', 'Berulang penuh']]) + S.input('color', 'Warna teks', 'color', '#ffffff') + '</div>' +
        '<div class="st-row">' + S.range('size', 'Ukuran', 2, 30, 6) + S.range('op', 'Transparansi', 10, 100, 60) + '</div><div class="st-acts">' + S.btn('dl', 'Unduh hasil', true) + '</div>' + VIEW);
      let base = null, logo = null, name = '';
      function draw() {
        if (!base) return;
        const v = ui.el('view'); S.show(v, base);
        const x = v.getContext('2d'), W = v.width, H = v.height, pos = ui.val('pos'), k = ui.val('size') / 100, text = ui.val('text').trim();
        let w, h;
        if (logo) { w = W * k * 3; h = w * logo.height / logo.width; }
        else { if (!text) return; h = Math.max(10, W * k); x.font = '700 ' + h + 'px Outfit, system-ui, sans-serif'; w = x.measureText(text).width; if (w > W * 0.94) { h *= W * 0.94 / w; x.font = '700 ' + h + 'px Outfit, system-ui, sans-serif'; w = x.measureText(text).width; } }
        x.globalAlpha = ui.val('op') / 100; x.fillStyle = ui.val('color'); x.textBaseline = 'top'; x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = h * 0.12;
        const put = (px, py) => logo ? x.drawImage(logo, px, py, w, h) : x.fillText(text, px, py);
        if (pos === 'tile') { const D = Math.hypot(W, H); x.translate(W / 2, H / 2); x.rotate(-Math.PI / 6); for (let y = -D / 2, r = 0; y < D / 2; y += h * 3.2, r++) for (let px = -D / 2 - (r % 2) * w / 2; px < D / 2; px += w + h * 2) put(px, y); }
        else { const m = W * 0.03; put(pos === 'c' ? (W - w) / 2 : pos[1] === 'l' ? m : W - w - m, pos === 'c' ? (H - h) / 2 : pos[0] === 't' ? m : H - h - m); }
        x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.shadowBlur = 0;
      }
      let raf = 0; const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
      ui.on('f', 'change', () => ui.run(async () => { const f = S.need(ui.el('f').files[0]); base = await S.image(f, 3000); name = S.base(f) + '-watermark'; draw(); ui.say(''); }));
      ui.on('logo', 'change', () => ui.run(async () => { const f = ui.el('logo').files[0]; logo = f ? await S.image(f, 800) : null; draw(); }));
      ['text', 'pos', 'color', 'size', 'op'].forEach(k => ui.on(k, 'input', later));
      ui.on('dl', 'click', () => ui.run(async () => { S.need(base, 'Pilih foto dulu.'); draw(); const png = /\.png$/i.test(ui.el('f').files[0].name); S.save(await S.blob(ui.el('view'), png ? 'image/png' : 'image/jpeg', 0.92), name + (png ? '.png' : '.jpg')); }));
    }
  });

  /* ---------- 3. OCR ---------- */
  const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  registerTool({
    id: 'ocr-teks', name: 'OCR (Gambar ke Teks)', category: 'Image', badge: 'BARU', description: 'Ambil teks dari foto, struk, atau tangkapan layar.', keywords: 'ocr gambar ke teks scan baca tulisan foto dokumen struk',
    icon: '<path d="M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3M8 9h8M8 12h8M8 15h5"/>',
    mount(root) {
      const ui = S.ui(root, S.file('f', 'Foto berisi teks', IMG) + S.select('lang', 'Bahasa', [['ind+eng', 'Indonesia + Inggris'], ['ind', 'Indonesia'], ['eng', 'Inggris']]) +
        '<div class="st-acts">' + S.btn('go', 'Baca teks', true) + S.btn('copy', 'Salin') + S.btn('dl', 'Unduh .txt') + '</div>' + S.field('Hasil (bisa diedit)', '<textarea class="field" rows="10" data-k="out"></textarea>') +
        '<p class="st-note">Diproses di perangkat. Pemakaian pertama mengunduh data bahasa (beberapa MB). Foto tegak, terang, dan tajam memberi hasil terbaik.</p>');
      ui.on('go', 'click', () => ui.run(async () => {
        const f = S.need(ui.el('f').files[0]);
        ui.say('Menyiapkan mesin OCR…'); ui.progress(0.02);
        await S.script(TESS, () => window.Tesseract);
        let worker;
        try {
          worker = await window.Tesseract.createWorker(ui.val('lang'), 1, { logger: m => { if (m.status === 'recognizing text') { ui.say('Membaca teks…'); ui.progress(m.progress); } } });
          const src = await S.image(f, 2400), r = await worker.recognize(S.flat(src));
          const text = (r.data.text || '').trim();
          ui.el('out').value = text; ui.say(text ? 'Selesai.' : 'Tidak ada teks yang terbaca.', !text);
        } finally { if (worker) await worker.terminate(); }
      }));
      ui.on('copy', 'click', () => Util.copy(ui.val('out')));
      ui.on('dl', 'click', () => { if (ui.val('out')) S.save(new Blob([ui.val('out')], { type: 'text/plain' }), 'hasil-ocr.txt'); else ui.say('Belum ada teks.', true); });
    }
  });

  /* ---------- 4. Ganti Background ---------- */
  registerTool({
    id: 'ganti-background', name: 'Ganti Background', category: 'Image', badge: 'BARU', description: 'Ganti latar foto dengan warna, gambar, blur, atau transparan (AI).', keywords: 'ganti background latar belakang bg ubah hapus transparan',
    icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    mount(root) {
      const ui = S.ui(root, S.file('f', 'Foto', IMG) + '<div class="st-row">' + S.select('mode', 'Latar baru', [['color', 'Warna'], ['image', 'Gambar sendiri'], ['blur', 'Blur latar asli'], ['none', 'Transparan']]) + S.input('color', 'Warna', 'color', '#ffffff') + '</div>' +
        S.file('bg', 'Gambar latar (untuk mode gambar)', IMG) + '<div class="st-acts">' + S.btn('go', 'Proses', true) + S.btn('dl', 'Unduh') + '</div><canvas class="st-view st-chk" data-k="view" hidden></canvas>' + AI_NOTE);
      let cut = null, orig = null, bg = null, file = null;
      function draw() {
        if (!cut) return;
        const v = ui.el('view'), mode = ui.val('mode'); v.width = cut.width; v.height = cut.height; v.hidden = false;
        const x = v.getContext('2d');
        if (mode === 'color') { x.fillStyle = ui.val('color'); x.fillRect(0, 0, v.width, v.height); }
        if (mode === 'image' && bg) cover(x, bg, v.width, v.height);
        if (mode === 'blur') { /* perkecil lalu perbesar: blur yang jalan di semua WebView */
          const t = S.shrink(orig, Math.max(24, Math.max(orig.width, orig.height) / 28)); x.imageSmoothingQuality = 'high'; x.drawImage(t, 0, 0, v.width, v.height); }
        x.drawImage(cut, 0, 0);
      }
      ui.on('f', 'change', () => { cut = null; ui.el('view').hidden = true; ui.say(''); });
      ui.on('bg', 'change', () => ui.run(async () => { const f = ui.el('bg').files[0]; bg = f ? await S.image(f, 2400) : null; if (bg) ui.el('mode').value = 'image'; draw(); }));
      ['mode', 'color'].forEach(k => ui.on(k, 'input', draw));
      ui.on('go', 'click', () => ui.run(async () => { file = S.need(ui.el('f').files[0]); orig = await S.image(file, 2400); cut = await cutout(ui, file); draw(); ui.say('Selesai. Ubah latar sesukamu tanpa proses ulang.'); }));
      ui.on('dl', 'click', () => ui.run(async () => {
        S.need(cut, 'Proses foto dulu.'); if (ui.val('mode') === 'image') S.need(bg, 'Pilih gambar latar dulu.');
        const png = ui.val('mode') === 'none'; S.save(await S.blob(ui.el('view'), png ? 'image/png' : 'image/jpeg', 0.93), S.base(file) + '-background.' + (png ? 'png' : 'jpg'));
      }));
    }
  });

  /* ---------- 5. Foto Produk Marketplace ---------- */
  registerTool({
    id: 'foto-produk', name: 'Foto Produk Marketplace', category: 'Image', badge: 'BARU', description: 'Foto produk latar bersih siap unggah ke Shopee, Tokopedia, TikTok Shop, Lazada (AI).', keywords: 'foto produk marketplace shopee tokopedia tiktok shop lazada katalog jualan latar putih',
    icon: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0"/>',
    mount(root) {
      const ui = S.ui(root, S.file('f', 'Foto produk', IMG) + '<div class="st-row">' + S.select('dim', 'Ukuran', [['1080x1080', '1:1 · 1080 px'], ['1600x1600', '1:1 · 1600 px'], ['1200x1600', '3:4 · 1200×1600'], ['1080x1920', '9:16 · 1080×1920']]) +
        S.input('color', 'Warna latar', 'color', '#ffffff') + '</div><div class="st-row">' + S.range('pad', 'Jarak tepi', 2, 25, 9) + S.select('shadow', 'Bayangan', [['1', 'Halus'], ['0', 'Tanpa']]) + '</div>' +
        '<div class="st-acts">' + S.btn('go', 'Buat foto produk', true) + S.btn('dl', 'Unduh JPG (maks 2 MB)') + '</div>' + VIEW + AI_NOTE);
      let cut = null, box = null, file = null;
      function draw() {
        if (!cut) return;
        const [W, H] = ui.val('dim').split('x').map(Number), v = ui.el('view'); v.width = W; v.height = H; v.hidden = false;
        const x = v.getContext('2d'); x.fillStyle = ui.val('color'); x.fillRect(0, 0, W, H);
        const p = Math.min(W, H) * ui.val('pad') / 100, k = Math.min((W - 2 * p) / box.w, (H - 2 * p) / box.h), w = box.w * k, h = box.h * k, px = (W - w) / 2, py = (H - h) / 2;
        if (ui.val('shadow') === '1') { x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = W * 0.03; x.shadowOffsetY = W * 0.015; }
        x.imageSmoothingQuality = 'high'; x.drawImage(cut, box.x, box.y, box.w, box.h, px, py, w, h);
        x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0;
      }
      ui.on('f', 'change', () => { cut = null; ui.el('view').hidden = true; ui.say(''); });
      ['dim', 'color', 'pad', 'shadow'].forEach(k => ui.on(k, 'input', draw));
      ui.on('go', 'click', () => ui.run(async () => { file = S.need(ui.el('f').files[0]); cut = null; const c = await cutout(ui, file); box = bbox(c); cut = c; draw(); ui.say('Selesai.'); }));
      ui.on('dl', 'click', () => ui.run(async () => { S.need(cut, 'Buat foto produk dulu.'); S.save((await S.fit(ui.el('view'), 2 * 1048576, 'image/jpeg')).blob, S.base(file) + '-produk.jpg'); }));
    }
  });

  /* ---------- 6. Pas Foto ---------- */
  const PAS = { '2x3': [236, 354], '3x4': [354, 472], '4x6': [472, 709] }; /* piksel pada 300 DPI */
  async function dpi300(blob) { /* tulis 300 DPI ke header JFIF agar ukuran cetak tepat */
    const u = new Uint8Array(await blob.arrayBuffer());
    if (u[2] === 0xff && u[3] === 0xe0 && u[6] === 0x4a) { u[13] = 1; u[14] = 1; u[15] = 44; u[16] = 1; u[17] = 44; }
    return new Blob([u], { type: 'image/jpeg' });
  }
  registerTool({
    id: 'pas-foto', name: 'Pas Foto', category: 'Image', badge: 'BARU', description: 'Buat pas foto 2×3, 3×4, 4×6 latar merah/biru/putih, plus lembar cetak 4R.', keywords: 'pas foto ktp ijazah lamaran merah biru 2x3 3x4 4x6 cetak 4r cpns',
    icon: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7 18c1-4 9-4 10 0"/>',
    mount(root) {
      const ui = S.ui(root, S.file('f', 'Foto wajah (tampak depan)', IMG) + '<div class="st-row">' + S.select('dim', 'Ukuran', [['2x3', '2×3 cm'], ['3x4', '3×4 cm'], ['4x6', '4×6 cm']], '3x4') +
        S.select('bg', 'Latar', [['#db1514', 'Merah'], ['#1e5bb8', 'Biru'], ['#ffffff', 'Putih'], ['asli', 'Asli (tanpa AI)']]) + '</div>' + S.range('zoom', 'Perbesar', 50, 300, 100) +
        '<div class="st-acts">' + S.btn('go', 'Buat pas foto', true) + S.btn('dl', 'Unduh foto') + S.btn('sheet', 'Unduh lembar 4R') + '</div><canvas class="st-view" data-k="view" style="touch-action:none;cursor:grab;height:320px" hidden></canvas>' +
        '<p class="st-note">Geser foto untuk mengatur posisi wajah. Latar merah, biru, dan putih memakai AI (fal.ai).</p>');
      let person = null, file = null, dx = 0, dy = 0, drag = null;
      function draw() {
        if (!person) return;
        const [W, H] = PAS[ui.val('dim')], v = ui.el('view'); v.width = W; v.height = H; v.hidden = false;
        const x = v.getContext('2d'), bg = ui.val('bg'), k = Math.max(W / person.width, H / person.height) * ui.val('zoom') / 100;
        x.fillStyle = bg === 'asli' ? '#fff' : bg; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high';
        x.drawImage(person, (W - person.width * k) / 2 + dx * W, (H - person.height * k) / 2 + dy * H, person.width * k, person.height * k);
      }
      async function make() {
        file = S.need(ui.el('f').files[0]); person = null;
        person = ui.val('bg') === 'asli' ? await S.image(file, 2400) : await cutout(ui, file);
        draw(); ui.say('Selesai. Geser dan perbesar untuk merapikan.');
      }
      const v = ui.el('view');
      v.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; v.setPointerCapture(e.pointerId); });
      v.addEventListener('pointermove', e => { if (!drag) return; const r = v.getBoundingClientRect(); dx += (e.clientX - drag[0]) / r.width; dy += (e.clientY - drag[1]) / r.height; drag = [e.clientX, e.clientY]; draw(); });
      ['pointerup', 'pointercancel'].forEach(n => v.addEventListener(n, () => { drag = null; }));
      ui.on('f', 'change', () => { person = null; dx = dy = 0; v.hidden = true; ui.say(''); });
      ui.on('zoom', 'input', draw); ui.on('dim', 'input', draw);
      ui.on('bg', 'change', () => { if (!person) return; ui.run(make); });
      ui.on('go', 'click', () => ui.run(make));
      ui.on('dl', 'click', () => ui.run(async () => { S.need(person, 'Buat pas foto dulu.'); S.save(await dpi300(await S.blob(v, 'image/jpeg', 0.95)), 'pasfoto-' + ui.val('dim') + '.jpg'); }));
      ui.on('sheet', 'click', () => ui.run(async () => {
        S.need(person, 'Buat pas foto dulu.');
        const sheet = S.canvas(1200, 1800), x = sheet.getContext('2d'), gap = 24, w = v.width, h = v.height;
        x.fillStyle = '#fff'; x.fillRect(0, 0, sheet.width, sheet.height);
        const cols = Math.floor((sheet.width - gap) / (w + gap)), rows = Math.floor((sheet.height - gap) / (h + gap));
        const ox = (sheet.width - cols * w - (cols - 1) * gap) / 2, oy = (sheet.height - rows * h - (rows - 1) * gap) / 2;
        x.strokeStyle = '#999';
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const px = ox + c * (w + gap), py = oy + r * (h + gap); x.drawImage(v, px, py); x.strokeRect(px - 0.5, py - 0.5, w + 1, h + 1); }
        S.save(await dpi300(await S.blob(sheet, 'image/jpeg', 0.95)), 'pasfoto-' + ui.val('dim') + '-lembar-4R.jpg');
        ui.say(cols * rows + ' foto dalam satu lembar 4R. Cetak dengan ukuran asli (100%).');
      }));
    }
  });

  /* ---------- 7. Hapus Objek ---------- */
  registerTool({
    id: 'hapus-objek', name: 'Hapus Objek', category: 'Image', badge: 'BARU', description: 'Tandai objek atau orang yang mengganggu, AI menghapusnya.', keywords: 'hapus objek orang benda eraser magic remove object bersihkan foto',
    icon: '<path d="m7 21-4-4a2 2 0 0 1 0-3L13 4a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-9 9zM22 21H7M9 8l7 7"/>',
    mount(root) {
      const ui = S.ui(root, S.file('f', 'Foto', IMG) + S.range('brush', 'Ukuran kuas', 1, 15, 4) + '<canvas class="st-view" data-k="view" style="touch-action:none;cursor:crosshair" hidden></canvas>' +
        '<div class="st-acts">' + S.btn('go', 'Hapus objek', true) + S.btn('undo', 'Urungkan goresan') + S.btn('back', 'Kembali ke asli') + S.btn('dl', 'Unduh') + '</div><p class="st-note">Sapukan kuas menutupi seluruh objek beserta bayangannya. Foto diproses AI di server (fal.ai, Bria Eraser).</p>');
      const v = ui.el('view');
      let orig = null, src = null, strokes = [], cur = null, file = null;
      function paint(x, list, color, grow) {
        x.strokeStyle = color; x.lineCap = x.lineJoin = 'round';
        list.forEach(s => { x.lineWidth = s.w + grow; x.beginPath(); x.moveTo(s.p[0][0], s.p[0][1]); s.p.forEach(p => x.lineTo(p[0] + 0.1, p[1])); x.stroke(); });
      }
      function draw() { if (!src) return; S.show(v, src); paint(v.getContext('2d'), strokes, 'rgba(255,60,60,.55)', 0); }
      const at = e => { const r = v.getBoundingClientRect(); return [(e.clientX - r.left) * v.width / r.width, (e.clientY - r.top) * v.height / r.height]; };
      v.addEventListener('pointerdown', e => { if (!src || ui.el('go').disabled) return; v.setPointerCapture(e.pointerId); cur = { w: Math.max(v.width, v.height) * ui.val('brush') / 100, p: [at(e)] }; strokes.push(cur); draw(); });
      v.addEventListener('pointermove', e => { if (cur) { cur.p.push(at(e)); draw(); } });
      ['pointerup', 'pointercancel'].forEach(n => v.addEventListener(n, () => { cur = null; }));
      ui.on('f', 'change', () => ui.run(async () => { file = S.need(ui.el('f').files[0]); orig = src = S.flat(await S.image(file, 2048)); strokes = []; draw(); ui.say('Sapukan kuas pada objek yang ingin dihapus.'); }));
      ui.on('undo', 'click', () => { strokes.pop(); draw(); });
      ui.on('back', 'click', () => { src = orig; strokes = []; draw(); });
      ui.on('go', 'click', () => ui.run(async () => {
        S.need(src, 'Pilih foto dulu.'); S.need(strokes.length, 'Tandai dulu objek yang ingin dihapus.');
        ui.say('AI sedang menghapus objek…');
        const small = S.shrink(src, 1536), k = small.width / src.width;
        const mask = S.canvas(small.width, small.height), mx = mask.getContext('2d'); mx.fillStyle = '#000'; mx.fillRect(0, 0, mask.width, mask.height); mx.scale(k, k); paint(mx, strokes, '#fff', 6 / k);
        const r = await S.api('/api/ai-image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'erase', image: small.toDataURL('image/jpeg', 0.9), mask: mask.toDataURL('image/png') }) });
        const res = await fetch(r.url); if (!res.ok) throw new Error('Hasil AI tidak bisa diunduh.');
        const done = await S.image(await res.blob(), 2048);
        /* hanya area yang ditandai yang diganti; piksel lain tetap kualitas asli */
        const patch = S.canvas(src.width, src.height), px = patch.getContext('2d'); paint(px, strokes, '#000', 16 / k);
        px.globalCompositeOperation = 'source-in'; px.drawImage(done, 0, 0, patch.width, patch.height);
        const next = S.flat(src); next.getContext('2d').drawImage(patch, 0, 0);
        src = next; strokes = []; draw(); ui.say('Selesai. Tandai lagi bila masih ada sisa.');
      }));
      ui.on('dl', 'click', () => ui.run(async () => { S.need(src, 'Pilih foto dulu.'); S.save(await S.blob(src, 'image/jpeg', 0.94), S.base(file) + '-bersih.jpg'); }));
    }
  });
})();
