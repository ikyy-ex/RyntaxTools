/* Animasi Teks, Transisi, Aset Animasi Transparan. Semua dirender di perangkat (tanpa API). */
(function () {
  'use strict';
  const S = window.RxStudio;
  const row = h => '<div class="st-row">' + h + '</div>';
  const SIZE = () => S.select('size', 'Ukuran', [['720x1280', '9:16'], ['720x720', '1:1'], ['1280x720', '16:9']]);
  const DUR = () => S.select('dur', 'Durasi', [[2, '2 detik'], [3, '3 detik'], [4, '4 detik'], [6, '6 detik']], 3);
  const ease = p => 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);

  /* pratinjau berulang + ekspor video / urutan PNG */
  function stage(ui, name, draw, opt) {
    const cv = ui.el('view'), x = cv.getContext('2d');
    let t0 = performance.now(), busy = false, seen = false;
    const dur = () => +ui.val('dur');
    function paint(t) {
      const [w, h] = ui.val('size').split('x').map(Number);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      x.clearRect(0, 0, w, h); x.save(); draw(x, w, h, t / dur(), t); x.restore();
    }
    cv.hidden = false;
    requestAnimationFrame(function loop(now) {
      if (cv.isConnected) seen = true; else if (seen) return;
      if (!busy) paint(((now - t0) / 1000) % dur());
      requestAnimationFrame(loop);
    });
    const lock = fn => ui.run(async () => {
      const els = [...ui.box.querySelectorAll('select, input, textarea')];
      busy = true; els.forEach(e => { e.disabled = true; });
      try { await fn(); } finally { busy = false; t0 = performance.now(); els.forEach(e => { e.disabled = false; }); }
    });
    ui.on('video', 'click', () => lock(async () => {
      const clear = opt.transparent();
      const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].concat(clear ? [] : ['video/mp4']);
      const mime = window.MediaRecorder && cv.captureStream && types.find(m => MediaRecorder.isTypeSupported(m));
      S.need(mime, 'Perangkat ini tidak bisa merekam video.' + (opt.zip ? ' Pakai Unduh PNG (ZIP).' : ''));
      if (opt.start) await opt.start();
      paint(0);
      const stream = cv.captureStream(30), rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6e6 }), parts = [];
      rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      const done = new Promise(ok => { rec.onstop = ok; });
      rec.start(); ui.say('Merekam… biarkan layar tetap terbuka.');
      let hidden = false;
      await new Promise(ok => {
        const a = performance.now();
        (function step() {
          const t = (performance.now() - a) / 1000;
          hidden = document.hidden || !cv.isConnected;
          if (hidden || t >= dur()) return ok();
          paint(t); ui.progress(t / dur()); setTimeout(step, 1000 / 30);
        })();
      });
      rec.stop(); await done; stream.getTracks().forEach(k => k.stop()); if (opt.stop) opt.stop();
      S.need(!hidden, 'Rekaman dibatalkan karena halaman ditutup atau disembunyikan.');
      const ext = mime.includes('mp4') ? 'mp4' : 'webm';
      S.save(new Blob(parts, { type: 'video/' + ext }), name + '.' + ext);
      ui.say(clear ? 'Selesai. Jika editormu tidak membaca transparansi WebM, pakai PNG (ZIP).' : 'Selesai.');
    }));
    ui.on('zip', 'click', () => lock(async () => {
      S.need(opt.transparent() || !opt.alphaOnly, 'Latar harus transparan.');
      await S.script('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js', () => window.JSZip);
      const zip = new JSZip(), fps = 20, n = Math.round(dur() * fps);
      for (let i = 0; i < n; i++) {
        paint(i / fps);
        zip.file('frame_' + String(i + 1).padStart(4, '0') + '.png', await S.blob(cv, 'image/png'));
        ui.progress((i + 1) / n); ui.say('Membuat frame ' + (i + 1) + '/' + n + ' (20 fps)'); await S.tick();
      }
      S.save(await zip.generateAsync({ type: 'blob', compression: 'STORE' }), name + '-png.zip');
      ui.say('Selesai: ' + n + ' frame PNG, 20 fps.');
    }));
  }
  const VIEW = '<canvas class="st-view st-chk" data-k="view"></canvas>';
  const acts = zip => '<div class="st-acts">' + S.btn('video', 'Unduh video', true) + (zip ? S.btn('zip', 'Unduh PNG (ZIP)') : '') + '</div>';

  registerTool({
    id: 'animasi-teks', name: 'Animasi Teks', category: 'Creative', badge: 'BARU', description: 'Buat teks bergerak, lalu unduh sebagai video atau PNG transparan.', keywords: 'animasi teks text motion typing neon video',
    icon: '<path d="M4 7V5h12v2M10 5v12M7 17h6M19 9v10"/>',
    mount(root) {
      const ui = S.ui(root, S.field('Teks (maks. 6 baris)', '<textarea class="field" data-k="text" rows="3" maxlength="200">Teks kamu</textarea>') +
        row(S.select('fx', 'Gaya', [['type', 'Ketik'], ['rise', 'Naik'], ['bounce', 'Pantul'], ['wave', 'Gelombang'], ['zoom', 'Zoom'], ['neon', 'Neon']]) + SIZE() + DUR()) +
        row(S.input('color', 'Warna teks', 'color', '#ffffff') + S.select('mode', 'Latar', [['clear', 'Transparan'], ['solid', 'Warna']]) + S.input('bg', 'Warna latar', 'color', '#111827')) + VIEW + acts(true));
      stage(ui, 'animasi-teks', (x, w, h, p, t) => {
        if (ui.val('mode') === 'solid') { x.fillStyle = ui.val('bg'); x.fillRect(0, 0, w, h); }
        const lines = ui.val('text').split('\n').slice(0, 6), fx = ui.val('fx'), color = ui.val('color');
        let size = Math.min(w, h) * 0.14; x.font = '900 ' + size + 'px system-ui, sans-serif';
        const wide = Math.max(1, ...lines.map(l => x.measureText(l).width));
        if (wide > w * 0.88) { size *= w * 0.88 / wide; x.font = '900 ' + size + 'px system-ui, sans-serif'; }
        x.textBaseline = 'middle'; x.fillStyle = color;
        const total = lines.reduce((a, l) => a + Array.from(l).length, 0);
        let shown = fx === 'type' ? Math.floor(total * p / 0.7) : total, i = 0;
        x.translate(w / 2, h / 2);
        if (fx === 'zoom') { const k = 0.2 + 0.8 * ease(p / 0.4); x.scale(k, k); x.globalAlpha = ease(p / 0.3); }
        if (fx === 'neon') { x.shadowColor = color; x.shadowBlur = size * (0.3 + 0.25 * Math.sin(t * 6)); }
        lines.forEach((line, n) => {
          const chars = Array.from(line), y = (n - (lines.length - 1) / 2) * size * 1.3;
          if (fx === 'wave' || fx === 'bounce') {
            let cx = -x.measureText(line).width / 2;
            chars.forEach(c => {
              const q = Math.min(1, Math.max(0, p * 2.5 - i++ / (total || 1)));
              const dy = fx === 'wave' ? Math.sin(t * 6 - i * 0.6) * size * 0.18 : -Math.abs(Math.cos(q * Math.PI * 2.5)) * (1 - q) * h * 0.3;
              x.globalAlpha = fx === 'bounce' ? Math.min(1, q * 4) : 1;
              x.fillText(c, cx, y + dy); cx += x.measureText(c).width;
            });
          } else {
            const q = ease((p - n * 0.08) / 0.4), part = chars.slice(0, Math.max(0, shown)).join('');
            shown -= chars.length;
            if (fx === 'rise') x.globalAlpha = q;
            x.fillText(part, -x.measureText(line).width / 2, y + (fx === 'rise' ? (1 - q) * size * 1.5 : 0));
          }
        });
      }, { zip: true, transparent: () => ui.val('mode') === 'clear' });
    }
  });

  registerTool({
    id: 'transisi-video', name: 'Transisi', category: 'Media', badge: 'BARU', description: 'Gabungkan dua foto atau klip video dengan efek transisi.', keywords: 'transisi transition video foto fade geser zoom',
    icon: '<rect x="3" y="5" width="10" height="10" rx="1"/><rect x="11" y="9" width="10" height="10" rx="1"/>',
    mount(root) {
      const ACC = 'image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime';
      const ui = S.ui(root, S.file('a', 'Foto / video pertama', ACC) + S.file('b', 'Foto / video kedua', ACC) +
        row(S.select('fx', 'Transisi', [['fade', 'Pudar'], ['slide', 'Geser'], ['wipe', 'Sapu'], ['circle', 'Lingkaran'], ['zoom', 'Zoom'], ['black', 'Lewat hitam']]) + SIZE() + DUR()) +
        VIEW + '<p class="st-note">Klip dipakai dari awal, tanpa suara.</p>' + acts(false));
      const media = {};
      ['a', 'b'].forEach(k => ui.on(k, 'change', () => ui.run(async () => {
        const f = S.need(ui.el(k).files[0]); delete media[k];
        const url = URL.createObjectURL(f), video = f.type.startsWith('video');
        const m = document.createElement(video ? 'video' : 'img');
        await new Promise((ok, no) => {
          m.onerror = () => no(new Error('Berkas tidak bisa dibaca di perangkat ini.'));
          if (video) { m.muted = m.playsInline = m.loop = true; m.preload = 'auto'; m.onloadeddata = ok; } else m.onload = ok;
          m.src = url;
        }).finally(() => { if (!video) URL.revokeObjectURL(url); });
        media[k] = m; ui.say('');
      })));
      const put = (x, m, w, h, label) => {
        if (!m) { x.fillStyle = label === '1' ? '#374151' : '#6b7280'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '700 40px system-ui'; x.textAlign = 'center'; x.fillText('Pilih berkas ' + label, w / 2, h / 2); return; }
        const mw = m.videoWidth || m.naturalWidth, mh = m.videoHeight || m.naturalHeight, k = Math.max(w / mw, h / mh);
        x.drawImage(m, (w - mw * k) / 2, (h - mh * k) / 2, mw * k, mh * k);
      };
      const videos = () => Object.values(media).filter(m => m.play);
      stage(ui, 'transisi', (x, w, h, p) => {
        const q = Math.min(1, Math.max(0, (p - 0.3) / 0.4)), fx = ui.val('fx');
        const A = () => put(x, media.a, w, h, '1'), B = () => put(x, media.b, w, h, '2');
        if (q <= 0) return A(); if (q >= 1) return B();
        if (fx === 'black') { q < 0.5 ? A() : B(); x.globalAlpha = 1 - Math.abs(q - 0.5) * 2; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); return; }
        if (fx === 'slide') { x.translate(-w * q, 0); A(); x.translate(w, 0); B(); return; }
        A();
        if (fx === 'fade') x.globalAlpha = q;
        else if (fx === 'zoom') { x.globalAlpha = q; x.translate(w / 2, h / 2); x.scale(2 - q, 2 - q); x.translate(-w / 2, -h / 2); }
        else { x.beginPath(); if (fx === 'wipe') x.rect(0, 0, w * q, h); else x.arc(w / 2, h / 2, Math.hypot(w, h) / 2 * q, 0, 7); x.clip(); }
        B();
      }, {
        transparent: () => false,
        start: async () => { S.need(media.a && media.b, 'Pilih dua berkas dulu.'); await Promise.all(videos().map(m => { m.currentTime = 0; return m.play(); })); },
        stop: () => videos().forEach(m => m.pause())
      });
    }
  });

  /* acak tetap (sama tiap frame) supaya animasi bisa berulang mulus */
  const rnd = i => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
  registerTool({
    id: 'aset-transparan', name: 'Aset Animasi Transparan', category: 'Creative', badge: 'BARU', description: 'Overlay konfeti, hati, kilau, salju, panah, dan loading berlatar transparan.', keywords: 'aset animasi transparan overlay konfeti hati salju green screen png webm',
    icon: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 17v4M17 19h4"/>',
    mount(root) {
      const ui = S.ui(root, row(S.select('fx', 'Aset', [['confetti', 'Konfeti'], ['heart', 'Hati'], ['spark', 'Kilau'], ['snow', 'Salju'], ['arrow', 'Panah'], ['load', 'Loading']]) + S.input('color', 'Warna', 'color', '#ff4d6d') + SIZE() + DUR()) + VIEW + acts(true));
      stage(ui, 'aset', (x, w, h, p) => {
        const fx = ui.val('fx'), m = Math.min(w, h), color = ui.val('color');
        x.fillStyle = x.strokeStyle = color; x.lineCap = x.lineJoin = 'round';
        if (fx === 'arrow') {
          x.translate(w / 2, h / 2 + Math.sin(p * Math.PI * 6) * m * 0.06); x.lineWidth = m * 0.09;
          x.beginPath(); x.moveTo(0, -m * 0.25); x.lineTo(0, m * 0.22); x.moveTo(-m * 0.16, m * 0.06); x.lineTo(0, m * 0.23); x.lineTo(m * 0.16, m * 0.06); x.stroke(); return;
        }
        if (fx === 'load') { x.lineWidth = m * 0.05; const a = p * Math.PI * 6; x.beginPath(); x.arc(w / 2, h / 2, m * 0.2, a, a + 4.2); x.stroke(); return; }
        for (let i = 0; i < 60; i++) {
          const fall = (rnd(i + 1) + p) % 1, s = m * (0.012 + rnd(i + 2) * 0.022);
          x.save();
          x.translate(rnd(i + 3) * w + Math.sin((p + rnd(i)) * Math.PI * 2) * m * 0.03, fx === 'spark' ? rnd(i + 4) * h : (fx === 'heart' ? 1 - fall : fall) * (h + s * 6) - s * 3);
          if (fx === 'confetti') { x.fillStyle = [color, '#ffd166', '#06d6a0', '#4cc9f0'][i % 4]; x.rotate(p * Math.PI * 4 + i); x.fillRect(-s, -s / 2, s * 2, s); }
          else if (fx === 'snow') { x.beginPath(); x.arc(0, 0, s / 2, 0, 7); x.fill(); }
          else if (fx === 'heart') { x.beginPath(); x.moveTo(0, s); x.bezierCurveTo(-s * 2, -s * 0.4, -s * 0.8, -s * 1.8, 0, -s * 0.6); x.bezierCurveTo(s * 0.8, -s * 1.8, s * 2, -s * 0.4, 0, s); x.fill(); }
          else { const k = s * 1.6 * Math.abs(Math.sin((p * 2 + rnd(i)) * Math.PI)); x.beginPath(); x.moveTo(0, -k); x.quadraticCurveTo(0, 0, k, 0); x.quadraticCurveTo(0, 0, 0, k); x.quadraticCurveTo(0, 0, -k, 0); x.quadraticCurveTo(0, 0, 0, -k); x.fill(); }
          x.restore();
        }
      }, { zip: true, transparent: () => true });
    }
  });
})();
