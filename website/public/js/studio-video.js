/* =====================================================================
   RIXALYS STUDIO VIDEO — js/studio-video.js
   Video to MP3, Video to GIF, Video Converter, Kompres Video (di perangkat)
   Subtitle Generator (audio dikirim per potongan ke /api/transcribe)
   Konversi video: Mediabunny (WebCodecs, cepat) dengan cadangan MediaRecorder.
   ===================================================================== */
(function () {
  'use strict';
  const S = window.RxStudio;
  const VID = 'video/*,.mkv,.mov';
  const MB_URL = 'https://cdn.jsdelivr.net/npm/mediabunny@1.55.4/+esm';
  const LAME = 'https://cdnjs.cloudflare.com/ajax/libs/lamejs/1.2.1/lame.min.js';
  const MAX_BYTES = 500 * 1048576;

  function pick(ui) {
    const f = S.need(ui.el('f').files[0], 'Pilih video dulu.');
    S.need(f.size <= MAX_BYTES, 'Maksimal 500 MB agar perangkat tidak kehabisan memori.');
    return f;
  }
  function openVideo(file) {
    return new Promise((ok, no) => {
      const v = document.createElement('video'), url = URL.createObjectURL(file);
      v.preload = 'auto'; v.playsInline = true; v.muted = true;
      const fail = () => { URL.revokeObjectURL(url); no(new Error('Video ini tidak bisa diputar di perangkat. Coba MP4 atau WebM.')); };
      const t = setTimeout(fail, 20000);
      v.onloadeddata = () => { clearTimeout(t); ok({ v, close: () => { v.pause(); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); } }); };
      v.onerror = () => { clearTimeout(t); fail(); };
      v.src = url; v.load();
    });
  }
  const seek = (v, t) => new Promise((ok, no) => {
    if (Math.abs(v.currentTime - t) < 0.001) return ok();
    const timer = setTimeout(() => { v.onseeked = null; no(new Error('Gagal membaca frame video.')); }, 10000);
    v.onseeked = () => { clearTimeout(timer); v.onseeked = null; ok(); };
    v.currentTime = t;
  });
  /* dekode trek audio pada sample rate tertentu */
  async function audioOf(file, rate, maxMin) {
    /* cek durasi SEBELUM dekode: audio panjang bisa menghabiskan memori HP */
    const secs = await new Promise(ok => { const m = document.createElement('video'), u = URL.createObjectURL(file), end = d => { clearTimeout(t); URL.revokeObjectURL(u); ok(d); }, t = setTimeout(() => end(0), 8000); m.preload = 'metadata'; m.onloadedmetadata = () => end(m.duration); m.onerror = () => end(0); m.src = u; });
    const tooLong = 'Durasi maksimal ' + maxMin + ' menit.';
    S.need(!(isFinite(secs) && secs > maxMin * 60), tooLong);
    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    S.need(Ctx, 'Perangkat tidak mendukung pemrosesan audio.');
    const buf = await file.arrayBuffer();
    let a;
    try { a = await new Ctx(1, 1, rate).decodeAudioData(buf); }
    catch (e) { throw new Error('Audio tidak bisa dibaca. Video mungkin tanpa suara atau formatnya tidak didukung.'); }
    S.need(a.duration <= maxMin * 60, tooLong);
    return a;
  }
  const i16 = f => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) { const s = Math.max(-1, Math.min(1, f[i])); o[i] = s < 0 ? s * 32768 : s * 32767; } return o; };

  /* ---------- 1. Video to MP3 ---------- */
  registerTool({
    id: 'video-to-mp3', name: 'Video to MP3', category: 'Media', badge: 'BARU', description: 'Ambil suara dari video menjadi file MP3.', keywords: 'video to mp3 audio ekstrak suara lagu convert',
    icon: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    mount(root) {
      const ui = S.ui(root, S.file('f', 'Video (maks 20 menit)', VID) + S.select('kbps', 'Kualitas', [[128, '128 kbps'], [192, '192 kbps'], [320, '320 kbps']], 192) +
        '<div class="st-acts">' + S.btn('go', 'Ubah ke MP3', true) + S.btn('dl', 'Unduh MP3') + '</div><audio controls data-k="player" style="width:100%" hidden></audio>');
      let out = null, name = '', url = '';
      ui.on('go', 'click', () => ui.run(async () => {
        const f = pick(ui); out = null; ui.say('Membaca audio…'); ui.progress(0.02);
        await S.script(LAME, () => window.lamejs && window.lamejs.Mp3Encoder);
        const a = await audioOf(f, 44100, 20), ch = Math.min(2, a.numberOfChannels);
        const enc = new window.lamejs.Mp3Encoder(ch, a.sampleRate, +ui.val('kbps')), L = a.getChannelData(0), R = ch > 1 ? a.getChannelData(1) : null, parts = [];
        const STEP = 1152 * 100;
        for (let i = 0; i < L.length; i += STEP) {
          if (!ui.alive()) return;
          const l = i16(L.subarray(i, i + STEP)), chunk = R ? enc.encodeBuffer(l, i16(R.subarray(i, i + STEP))) : enc.encodeBuffer(l);
          if (chunk.length) parts.push(new Uint8Array(chunk));
          ui.progress(i / L.length); ui.say('Menyandikan MP3…'); await S.tick();
        }
        const end = enc.flush(); if (end.length) parts.push(new Uint8Array(end));
        out = new Blob(parts, { type: 'audio/mpeg' }); name = S.base(f) + '.mp3';
        if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(out);
        const p = ui.el('player'); p.src = url; p.hidden = false; ui.say('Selesai: ' + S.size(out.size));
      }));
      ui.on('dl', 'click', () => { if (out) S.save(out, name); else ui.say('Ubah video dulu.', true); });
    }
  });

  /* ---------- 2. Video to GIF (encoder GIF89a sendiri, tanpa pustaka) ---------- */
  function palette(frames) { /* median cut dari sampel semua frame */
    const px = [], total = frames.reduce((n, f) => n + f.length / 4, 0), step = Math.max(1, Math.floor(total / 40000));
    let n = 0;
    for (const f of frames) for (; n < f.length / 4; n += step) px.push([f[n * 4], f[n * 4 + 1], f[n * 4 + 2]]);
    const range = b => { let best = [0, -1]; for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; for (const p of b) { if (p[c] < lo) lo = p[c]; if (p[c] > hi) hi = p[c]; } if (hi - lo > best[1]) best = [c, hi - lo]; } return best; };
    const make = b => { const [c, r] = range(b); return { b, c, score: r * Math.sqrt(b.length) }; };
    const boxes = [make(px)];
    while (boxes.length < 256) {
      let bi = -1; for (let i = 0; i < boxes.length; i++) if (boxes[i].b.length > 1 && boxes[i].score > 0 && (bi < 0 || boxes[i].score > boxes[bi].score)) bi = i;
      if (bi < 0) break;
      const { b, c } = boxes[bi]; b.sort((p, q) => p[c] - q[c]); const m = b.length >> 1;
      boxes.splice(bi, 1, make(b.slice(0, m)), make(b.slice(m)));
    }
    const pal = new Uint8Array(768);
    boxes.forEach((bx, i) => { for (let c = 0; c < 3; c++) pal[i * 3 + c] = Math.round(bx.b.reduce((s, p) => s + p[c], 0) / bx.b.length); });
    return { pal, n: boxes.length };
  }
  function lzw(idx) {
    const out = []; let acc = 0, bits = 0, size = 9, next = 258; const table = new Map();
    const emit = code => { acc |= code << bits; bits += size; while (bits >= 8) { out.push(acc & 255); acc >>>= 8; bits -= 8; } };
    emit(256); let prefix = idx[0];
    for (let i = 1; i < idx.length; i++) {
      const k = idx[i], key = (prefix << 8) | k, hit = table.get(key);
      if (hit !== undefined) { prefix = hit; continue; }
      emit(prefix);
      if (next < 4096) { table.set(key, next++); if (next > (1 << size) && size < 12) size++; }
      else { emit(256); table.clear(); size = 9; next = 258; }
      prefix = k;
    }
    emit(prefix); emit(257); if (bits) out.push(acc & 255);
    return out;
  }
  async function gif(frames, w, h, delay, onStep) {
    const { pal, n } = palette(frames), near = new Int16Array(32768).fill(-1), parts = [];
    const head = [71, 73, 70, 56, 57, 97, w & 255, w >> 8, h & 255, h >> 8, 0xf7, 0, 0];
    parts.push(new Uint8Array(head), pal, new Uint8Array([0x21, 0xff, 11, 78, 69, 84, 83, 67, 65, 80, 69, 50, 46, 48, 3, 1, 0, 0, 0]));
    const idx = new Uint8Array(w * h);
    for (let f = 0; f < frames.length; f++) {
      const d = frames[f];
      for (let i = 0; i < w * h; i++) {
        const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        let best = near[key];
        if (best < 0) { let dist = 1e9; for (let c = 0; c < n; c++) { const dr = r - pal[c * 3], dg = g - pal[c * 3 + 1], db = b - pal[c * 3 + 2], v = 3 * dr * dr + 4 * dg * dg + 2 * db * db; if (v < dist) { dist = v; best = c; } } near[key] = best; }
        idx[i] = best;
      }
      const data = lzw(idx), blocks = [0x21, 0xf9, 4, 4, delay & 255, delay >> 8, 0, 0, 0x2c, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, 0, 8];
      for (let i = 0; i < data.length; i += 255) { const s = data.slice(i, i + 255); blocks.push(s.length); for (const x of s) blocks.push(x); }
      blocks.push(0); parts.push(new Uint8Array(blocks));
      if (onStep) await onStep((f + 1) / frames.length);
    }
    parts.push(new Uint8Array([0x3b]));
    return new Blob(parts, { type: 'image/gif' });
  }
  registerTool({
    id: 'video-to-gif', name: 'Video to GIF', category: 'Media', badge: 'BARU', description: 'Jadikan potongan video (maks 15 detik) sebagai GIF.', keywords: 'video to gif animasi meme convert',
    icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 10H8a2 2 0 0 0 0 4h2v-2M13 10v4M16 14v-4h2M16 12h1.5"/>',
    mount(root) {
      const ui = S.ui(root, S.file('f', 'Video', VID) + '<div class="st-row">' + S.input('start', 'Mulai (detik)', 'number', 0, 'min="0" step="0.5"') + S.input('dur', 'Durasi (maks 15)', 'number', 5, 'min="0.5" max="15" step="0.5"') +
        S.select('width', 'Lebar', [[240, '240 px'], [320, '320 px'], [480, '480 px']], 320) + S.select('fps', 'Kelancaran', [[5, '5 fps'], [10, '10 fps'], [15, '15 fps']], 10) + '</div>' +
        '<div class="st-acts">' + S.btn('go', 'Buat GIF', true) + S.btn('dl', 'Unduh GIF') + '</div><img class="st-view" data-k="view" alt="Hasil GIF" hidden>');
      let out = null, name = '', url = '';
      ui.on('go', 'click', () => ui.run(async () => {
        const f = pick(ui); out = null; ui.say('Membuka video…');
        const o = await openVideo(f);
        try {
          const v = o.v, total = isFinite(v.duration) ? v.duration : 3600, start = Math.max(0, +ui.val('start') || 0);
          S.need(start < total, 'Waktu mulai melewati durasi video.');
          const dur = Math.min(15, Math.max(0.5, +ui.val('dur') || 5), total - start), fps = +ui.val('fps');
          const w = Math.min(+ui.val('width'), v.videoWidth), h = Math.round(w * v.videoHeight / v.videoWidth);
          const c = S.canvas(w, h), x = c.getContext('2d', { willReadFrequently: true }), frames = [], count = Math.max(1, Math.round(dur * fps));
          for (let i = 0; i < count; i++) {
            if (!ui.alive()) return;
            await seek(v, Math.min(total - 0.01, start + i / fps)); x.drawImage(v, 0, 0, w, h); frames.push(x.getImageData(0, 0, w, h).data);
            ui.progress(i / count * 0.5); ui.say('Mengambil frame ' + (i + 1) + '/' + count);
          }
          ui.say('Menyusun GIF…');
          out = await gif(frames, w, h, Math.round(100 / fps), async p => { ui.progress(0.5 + p / 2); await S.tick(); });
          name = S.base(f) + '.gif';
          if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(out);
          const img = ui.el('view'); img.src = url; img.hidden = false; ui.say('Selesai: ' + S.size(out.size) + ' (' + w + '×' + h + ')');
        } finally { o.close(); }
      }));
      ui.on('dl', 'click', () => { if (out) S.save(out, name); else ui.say('Buat GIF dulu.', true); });
    }
  });

  /* ---------- 3 & 4. Konversi / kompres video ---------- */
  const MIME = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska' };
  const even = n => Math.max(2, Math.round(n / 2) * 2);
  /* ukuran keluaran: "short" = sisi pendek maksimum (720p), tidak pernah memperbesar */
  function sizeFor(meta, short) {
    if (!short || !meta || !meta.w) return null;
    const s = Math.min(meta.w, meta.h); if (s <= short) return null;
    return { w: even(meta.w * short / s), h: even(meta.h * short / s) };
  }
  async function viaMediabunny(ui, file, job) {
    const mb = await import(MB_URL);
    const input = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(file) });
    const Format = { mp4: mb.Mp4OutputFormat, webm: mb.WebMOutputFormat, mov: mb.MovOutputFormat, mkv: mb.MkvOutputFormat }[job.ext];
    const output = new mb.Output({ format: new Format(), target: new mb.BufferTarget() });
    const video = {}, audio = {};
    const dim = sizeFor(job.meta, job.short);
    if (dim) { if (job.meta.w >= job.meta.h) video.height = dim.h; else video.width = dim.w; }
    if (job.ext === 'mp4' && await mb.canEncodeVideo('avc')) video.codec = 'avc';
    if (job.vbps) { video.bitrate = job.vbps; video.forceTranscode = true; audio.bitrate = job.abps; audio.forceTranscode = true; }
    const conv = await mb.Conversion.init({ input, output, video, audio, showWarnings: false });
    /* jangan diam-diam menghasilkan video tanpa suara / tanpa gambar */
    if (!conv.isValid || conv.discardedTracks.some(d => d.reason !== 'discarded_by_user')) throw new Error('codec tidak didukung');
    conv.onProgress = p => { ui.progress(p); if (!ui.alive()) conv.cancel(); };
    await conv.execute();
    return new Blob([output.target.buffer], { type: MIME[job.ext] });
  }
  async function viaRecorder(ui, file, job) {
    const codecs = job.ext === 'mp4' ? ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4'] : job.ext === 'webm' ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'] : [];
    const mime = window.MediaRecorder && codecs.find(t => MediaRecorder.isTypeSupported(t));
    S.need(mime, 'Perangkat ini tidak bisa membuat ' + job.ext.toUpperCase() + '. Coba format lain (MP4/WebM) atau perbarui Chrome / Android System WebView.');
    const o = await openVideo(file), v = o.v;
    let ac = null, timer = 0;
    try {
      const dim = sizeFor(job.meta, job.short) || { w: even(v.videoWidth), h: even(v.videoHeight) };
      const c = S.canvas(dim.w, dim.h), x = c.getContext('2d'), stream = c.captureStream(30);
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) { ac = new AC(); await ac.resume(); const dest = ac.createMediaStreamDestination(); ac.createMediaElementSource(v).connect(dest); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t)); v.muted = false; }
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: job.vbps || Math.min(12e6, Math.max(8e5, dim.w * dim.h * 4)), audioBitsPerSecond: job.abps || 128000 });
      const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      const stopped = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = () => no(new Error('Perekaman video gagal.')); });
      const draw = () => { x.drawImage(v, 0, 0, dim.w, dim.h); if (isFinite(v.duration)) ui.progress(v.currentTime / v.duration); };
      await v.play(); draw(); rec.start(1000); timer = setInterval(draw, 33);
      await new Promise((ok, no) => {
        v.onended = ok; v.onerror = () => no(new Error('Pemutaran video gagal.'));
        const watch = setInterval(() => {
          if (!ui.alive() || document.hidden) { clearInterval(watch); no(new Error('Proses dibatalkan: biarkan layar tetap terbuka selama konversi.')); }
          else if (v.ended) { clearInterval(watch); ok(); }
        }, 500);
      });
      draw(); rec.stop(); await stopped;
      return new Blob(chunks, { type: MIME[job.ext] });
    } finally { clearInterval(timer); o.close(); if (ac) ac.close(); }
  }
  async function probe(file) {
    try { const o = await openVideo(file), m = { w: o.v.videoWidth, h: o.v.videoHeight, dur: o.v.duration }; o.close(); return m; }
    catch (e) { return null; }
  }
  async function transcode(ui, file, job) {
    if (window.VideoEncoder) {
      try { ui.say('Memproses video…'); ui.progress(0.01); return await viaMediabunny(ui, file, job); }
      catch (e) { console.warn('[studio] jalur cepat gagal, pakai perekam:', e && e.message); if (!ui.alive()) throw e; }
    }
    if (job.target && job.ext === 'mp4' && !(window.MediaRecorder && MediaRecorder.isTypeSupported('video/mp4'))) job.ext = 'webm';
    ui.say('Memproses dengan mode kompatibel (selama durasi video). Jangan tutup layar ini.'); ui.progress(0.01);
    return viaRecorder(ui, file, job);
  }
  function videoTool(def, controls, plan) {
    registerTool({
      ...def, category: 'Media', badge: 'BARU',
      mount(root) {
        const ui = S.ui(root, S.file('f', 'Video (maks 500 MB)', VID) + controls + '<div class="st-acts">' + S.btn('go', def.action, true) + S.btn('dl', 'Unduh video') + '</div><video class="st-view" data-k="view" controls playsinline hidden></video>' +
          '<p class="st-note">Diproses di perangkat, video tidak diunggah.</p>');
        let out = null, name = '', url = '';
        ui.on('go', 'click', () => ui.run(async () => {
          const f = pick(ui); out = null; ui.el('view').hidden = true; ui.say('Membaca video…');
          const job = plan(ui, f, await probe(f));
          const blob = await transcode(ui, f, job);
          S.need(blob.size > 0, 'Hasil kosong. Coba video lain.');
          out = blob; name = S.base(f) + def.suffix + '.' + job.ext;
          if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(out);
          const p = ui.el('view'); p.src = url; p.hidden = false;
          ui.say(S.size(f.size) + ' → ' + S.size(out.size) + (job.vbps && out.size >= f.size ? '\nHasil tidak lebih kecil. Turunkan target ukuran.' : job.target && out.size > job.target * 1.05 ? '\nSedikit di atas target. Turunkan target bila perlu.' : ''));
        }));
        ui.on('dl', 'click', () => { if (out) S.save(out, name); else ui.say('Proses video dulu.', true); });
      }
    });
  }
  videoTool(
    { id: 'video-converter', name: 'Video Converter', action: 'Konversi', suffix: '-konversi', description: 'Ubah video ke MP4, WebM, MOV, atau MKV dan atur resolusi.', keywords: 'video converter konversi mp4 webm mov mkv ubah format resolusi', icon: '<path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3"/>' },
    '<div class="st-row">' + S.select('ext', 'Format hasil', [['mp4', 'MP4'], ['webm', 'WebM'], ['mov', 'MOV'], ['mkv', 'MKV']]) + S.select('res', 'Resolusi', [[0, 'Asli'], [1080, '1080p'], [720, '720p'], [480, '480p']], 0) + '</div>',
    (ui, f, meta) => {
      S.need(meta || !+ui.val('res'), 'Ukuran video ini tidak terbaca. Pilih Resolusi: Asli.');
      return { ext: ui.val('ext'), short: +ui.val('res'), meta };
    }
  );
  videoTool(
    { id: 'kompres-video', name: 'Kompres Video', action: 'Kompres', suffix: '-kecil', description: 'Kecilkan video ke perkiraan ukuran yang kamu mau (hasil MP4/WebM).', keywords: 'kompres video compress kecilkan ukuran mb whatsapp', icon: '<path d="m23 7-7 5 7 5zM1 5h15v14H1zM5 9l3 3-3 3"/>' },
    S.input('mb', 'Target ukuran (MB)', 'number', 16, 'min="1" max="400" step="1" inputmode="decimal"'),
    (ui, f, meta) => {
      const target = (+ui.val('mb') || 0) * 1048576;
      S.need(target >= 1048576, 'Target minimal 1 MB.');
      S.need(target < f.size, 'Video sudah lebih kecil dari target (' + S.size(f.size) + ').');
      S.need(meta && isFinite(meta.dur) && meta.dur > 0, 'Durasi video tidak terbaca. Konversi ke MP4 dulu.');
      const abps = 96000, vbps = Math.floor(target * 8 * 0.95 / meta.dur - abps);
      S.need(vbps >= 100000, 'Target terlalu kecil untuk durasi ini. Minimal sekitar ' + Math.ceil(meta.dur * (100000 + abps) / 8 / 0.95 / 1048576) + ' MB.');
      const short = vbps >= 4e6 ? 1080 : vbps >= 1.8e6 ? 720 : vbps >= 7e5 ? 480 : 360;
      const mp4 = window.VideoEncoder || (window.MediaRecorder && MediaRecorder.isTypeSupported('video/mp4'));
      return { ext: mp4 ? 'mp4' : 'webm', short, meta, vbps, abps, target };
    }
  );

  /* ---------- 5. Subtitle Generator ---------- */
  const RATE = 16000, CHUNK = 120; /* 120 dtk WAV 16 kHz mono = 3,7 MB, di bawah batas body Vercel 4,5 MB */
  function cuts(data, rate, maxSec) { /* potong di titik paling senyap dalam 6 dtk terakhir agar kata tidak terbelah */
    const out = [0], max = maxSec * rate, win = Math.floor(rate / 5);
    while (data.length - out[out.length - 1] > max) {
      const end = out[out.length - 1] + max; let best = end - win, low = Infinity;
      for (let i = end - 6 * rate; i + win <= end; i += win) { let e = 0; for (let j = i; j < i + win; j += 4) e += data[j] * data[j]; if (e < low) { low = e; best = i; } }
      out.push(best + (win >> 1));
    }
    out.push(data.length); return out;
  }
  function wav(samples, rate) {
    const pcm = i16(samples), b = new ArrayBuffer(44), v = new DataView(b), s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    s(0, 'RIFF'); v.setUint32(4, 36 + pcm.byteLength, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, pcm.byteLength, true);
    return new Blob([b, pcm], { type: 'audio/wav' });
  }
  const stamp = (t, sep) => { const ms = Math.round(t * 1000), p = (n, l) => String(n).padStart(l || 2, '0'); return p(Math.floor(ms / 3600000)) + ':' + p(Math.floor(ms / 60000) % 60) + ':' + p(Math.floor(ms / 1000) % 60) + sep + p(ms % 1000, 3); };
  const toSrt = segs => segs.map((s, i) => (i + 1) + '\n' + stamp(s.start, ',') + ' --> ' + stamp(s.end, ',') + '\n' + s.text + '\n').join('\n');
  const toVtt = srt => 'WEBVTT\n\n' + srt.replace(/\r/g, '').replace(/(\d\d:\d\d:\d\d),(\d\d\d)/g, '$1.$2');

  registerTool({
    id: 'subtitle-generator', name: 'Subtitle Generator', category: 'Media', badge: 'BARU', description: 'Buat subtitle SRT/VTT otomatis dari video atau audio (AI).', keywords: 'subtitle generator srt vtt caption teks otomatis transkrip video audio',
    icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15h4M15 15h2M7 11h2M13 11h4"/>',
    mount(root) {
      const ui = S.ui(root, S.file('f', 'Video atau audio (maks 500 MB, 60 menit)', 'video/*,audio/*,.mkv,.mov') + S.select('lang', 'Bahasa ucapan', [['id', 'Indonesia'], ['en', 'Inggris'], ['ms', 'Melayu'], ['ar', 'Arab'], ['ja', 'Jepang'], ['ko', 'Korea'], ['zh', 'Mandarin'], ['', 'Deteksi otomatis']]) +
        '<div class="st-acts">' + S.btn('go', 'Buat subtitle', true) + S.btn('srt', 'Unduh SRT') + S.btn('vtt', 'Unduh VTT') + '</div><video class="st-view" data-k="view" controls playsinline hidden></video>' +
        S.field('Subtitle (bisa diedit)', '<textarea class="field" rows="10" data-k="out"></textarea>') + '<p class="st-note">Hanya audionya yang dikirim, per potongan 2 menit, ke Groq (Whisper). Perlu akun dan internet.</p>');
      let url = '', vtt = '', name = 'subtitle';
      function preview() {
        const v = ui.el('view'); if (v.hidden) return;
        v.querySelectorAll('track').forEach(t => t.remove()); if (vtt) URL.revokeObjectURL(vtt);
        vtt = URL.createObjectURL(new Blob([toVtt(ui.val('out'))], { type: 'text/vtt' }));
        const t = document.createElement('track'); t.kind = 'subtitles'; t.label = 'Subtitle'; t.default = true; t.src = vtt; v.appendChild(t); t.track.mode = 'showing';
      }
      ui.on('out', 'change', preview);
      ui.on('go', 'click', () => ui.run(async () => {
        const f = pick(ui); ui.say('Menyiapkan audio…'); ui.progress(0.02); ui.el('out').value = ''; name = S.base(f);
        const a = await audioOf(f, RATE, 60);
        const mono = a.getChannelData(0).slice();
        for (let c = 1; c < a.numberOfChannels; c++) { const d = a.getChannelData(c); for (let i = 0; i < mono.length; i++) mono[i] += d[i]; }
        if (a.numberOfChannels > 1) for (let i = 0; i < mono.length; i++) mono[i] /= a.numberOfChannels;
        const at = cuts(mono, RATE, CHUNK), segs = [];
        for (let n = 0; n < at.length - 1; n++) {
          if (!ui.alive()) return;
          ui.say('Mentranskripsi bagian ' + (n + 1) + ' dari ' + (at.length - 1) + '…'); ui.progress(n / (at.length - 1));
          const fd = new FormData(); fd.append('file', wav(mono.subarray(at[n], at[n + 1]), RATE), 'audio.wav'); fd.append('language', ui.val('lang'));
          let r;
          for (let tryNo = 0; ; tryNo++) {
            try { r = await S.api('/api/transcribe', { method: 'POST', body: fd }); break; }
            catch (e) { if (e.status !== 429 || tryNo >= 3) throw e; const wait = Math.min(60, (e.data && e.data.retryAfter) || 30); ui.say('Antrean penuh, mencoba lagi dalam ' + wait + ' detik…'); await new Promise(ok => setTimeout(ok, wait * 1000)); }
          }
          const off = at[n] / RATE, len = (at[n + 1] - at[n]) / RATE;
          r.segments.forEach(s => segs.push({ start: off + Math.min(s.start, len), end: off + Math.min(s.end, len), text: s.text }));
          ui.el('out').value = toSrt(segs); /* hasil sebagian tetap tersimpan bila bagian berikutnya gagal */
        }
        if (/^video/.test(f.type) || /\.(mkv|mov|mp4|webm)$/i.test(f.name)) { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(f); const v = ui.el('view'); v.src = url; v.hidden = false; preview(); }
        ui.say(segs.length ? 'Selesai: ' + segs.length + ' baris subtitle.' : 'Tidak ada ucapan yang terdeteksi.', !segs.length);
      }));
      const dl = ext => () => { const t = ui.val('out').trim(); if (!t) return ui.say('Buat subtitle dulu.', true); S.save(new Blob([ext === 'vtt' ? toVtt(t) : t + '\n'], { type: ext === 'vtt' ? 'text/vtt' : 'application/x-subrip' }), name + '.' + ext); };
      ui.on('srt', 'click', dl('srt')); ui.on('vtt', 'click', dl('vtt'));
    }
  });

  S._test = { gif, cuts, wav, toSrt, toVtt, sizeFor };
})();
