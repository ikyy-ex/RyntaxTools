/* RYNTAX LIVE MUSIC STUDIO — Foto Live Music v3
 * Poster "foto live": foto sendiri + kartu musik kaca miring 3D yang melayang, kilau bintang,
 * lalu ekspor sebagai Video Live (MP4/WebM), Motion Photo (Android), atau foto PNG.
 * Pratinjau dan hasil ekspor digambar oleh mesin yang sama (kanvas), jadi hasilnya sama persis.
 * Kontrak global: registerTool({ id, name, category, badge, description, keywords, icon, mount })
 */
(function () {
  'use strict';

  /* ===================== konstanta ===================== */
  const FONT = '"Plus Jakarta Sans","Figtree",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
  const CARD_RATIO = 1.69; /* tinggi / lebar kartu */
  const TAU = Math.PI * 2;
  const RATIOS = { '9:16': [9, 16], '4:5': [4, 5], '1:1': [1, 1] };
  const MAX_CARDS = 6;

  /* posisi: x,y = titik tengah (0..1), w = lebar relatif, rz/ry/rx = derajat */
  const TEMPLATES = {
    video: { name: 'Melayang', slots: [
      { x: .83, y: .215, w: .33, rz: -11, ry: -20, rx: 5 },
      { x: .45, y: .158, w: .31, rz: 11, ry: 16, rx: 7 },
      { x: .18, y: .41, w: .32, rz: -6, ry: 20, rx: 3 },
      { x: .17, y: .73, w: .32, rz: -10, ry: 18, rx: -4 }] },
    trio: { name: 'Trio', slots: [
      { x: .24, y: .20, w: .38, rz: -9, ry: 18, rx: 6 },
      { x: .76, y: .31, w: .36, rz: 8, ry: -18, rx: 5 },
      { x: .27, y: .74, w: .40, rz: 7, ry: 16, rx: -5 }] },
    duo: { name: 'Duo', slots: [
      { x: .28, y: .22, w: .44, rz: -8, ry: 16, rx: 6 },
      { x: .70, y: .76, w: .44, rz: 8, ry: -16, rx: -5 }] },
    solo: { name: 'Solo', slots: [{ x: .5, y: .66, w: .58, rz: -4, ry: 12, rx: 4 }] }
  };

  const FILTERS = {
    asli: { name: 'Asli', bright: 0, contrast: 0, sat: 0, warm: 0, vig: 0, fade: 0 },
    senja: { name: 'Senja', bright: -6, contrast: 10, sat: -8, warm: 38, vig: 45, fade: 40 },
    sinema: { name: 'Sinema', bright: -10, contrast: 20, sat: -18, warm: 12, vig: 55, fade: 35 },
    lembut: { name: 'Lembut', bright: 8, contrast: -12, sat: -10, warm: 10, vig: 15, fade: 10 },
    malam: { name: 'Malam', bright: -18, contrast: 8, sat: -12, warm: -32, vig: 50, fade: 40 },
    mono: { name: 'Mono', bright: 0, contrast: 14, sat: -100, warm: 0, vig: 40, fade: 25 }
  };

  const defaults = () => ({
    v: 3,
    photo: { zoom: 1, px: 0, py: 0, blur: 0, filter: 'senja', bright: -6, contrast: 10, sat: -8, warm: 38, vig: 45, fade: 40 },
    style: { glass: 55, tone: 'auto', corner: 9 },
    motion: { float: 55, speed: 2, sheen: true },
    spark: { on: true, count: 6, size: 100, color: '#ffffff' },
    brand: { show: true, text: 'Ryntax' },
    caption: { text: '', x: .52, y: .62, size: 56, angle: 14 },
    out: { ratio: '9:16', dur: 6, res: 1080, audio: 'none', audioAt: 0 },
    template: 'video',
    cards: TEMPLATES.video.slots.map((s, i) => newCard(i + 1, s, i))
  });

  function newCard(n, slot, i) {
    return Object.assign({ uid: 'c' + Date.now().toString(36) + n + Math.random().toString(36).slice(2, 5), track: null, title: 'Judul Lagu ' + n, artist: 'Nama Penyanyi', coverData: '', art: i, behind: true, progress: [38, 62, 55, 44, 50, 33][i % 6], liked: false }, slot);
  }

  /* ===================== penyimpanan (IndexedDB) ===================== */
  const DB = {
    open() {
      return this._p || (this._p = new Promise((ok, no) => {
        const r = indexedDB.open('rx-fotolive', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
      }));
    },
    async get(k) { try { const db = await this.open(); return await new Promise(ok => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(undefined); }); } catch (e) { return undefined; } },
    async set(k, v) { try { const db = await this.open(); db.transaction('kv', 'readwrite').objectStore('kv').put(v, k); } catch (e) { /* mode privat: abaikan */ } }
  };

  /* ===================== util gambar ===================== */
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const loadImg = src => new Promise(res => { if (!src) return res(null); const im = new Image(); im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

  function rrect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  /* box blur 3x (mendekati gaussian) — dipakai agar sama di semua browser, termasuk yang tidak punya ctx.filter */
  function blurData(img, r) {
    const { data: d, width: w, height: h } = img; if (r < 1) return img;
    const tmp = new Uint8ClampedArray(d.length);
    const pass = (src, dst, len, lines, step, lineStep) => {
      const div = 2 * r + 1;
      for (let l = 0; l < lines; l++) {
        const base = l * lineStep;
        for (let ch = 0; ch < 4; ch++) {
          let sum = 0;
          for (let i = -r; i <= r; i++) sum += src[base + clamp(i, 0, len - 1) * step + ch];
          for (let i = 0; i < len; i++) {
            dst[base + i * step + ch] = sum / div;
            sum += src[base + Math.min(len - 1, i + r + 1) * step + ch] - src[base + Math.max(0, i - r) * step + ch];
          }
        }
      }
    };
    for (let k = 0; k < 3; k++) { pass(d, tmp, w, h, 4, w * 4); pass(tmp, d, h, w, w * 4, 4); }
    return img;
  }

  function blurredCopy(src, divisor, radius) {
    const c = mk(src.width / divisor, src.height / divisor), x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height);
    x.putImageData(blurData(d, Math.max(1, Math.round(radius))), 0, 0);
    return c;
  }

  function grade(ctx, W, H, p) {
    if (!p.bright && !p.contrast && !p.sat && !p.warm) return;
    const img = ctx.getImageData(0, 0, W, H), d = img.data;
    const b = p.bright * 1.1, k = 1 + p.contrast / 130, s = 1 + p.sat / 100, w = p.warm / 100;
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i], g = d[i + 1], bl = d[i + 2];
      const l = .299 * r + .587 * g + .114 * bl;
      r = l + (r - l) * s; g = l + (g - l) * s; bl = l + (bl - l) * s;
      r += w * 34; g += w * 9; bl -= w * 34;
      d[i] = (r - 128) * k + 128 + b; d[i + 1] = (g - 128) * k + 128 + b; d[i + 2] = (bl - 128) * k + 128 + b;
    }
    ctx.putImageData(img, 0, 0);
  }

  /* latar bawaan (sebelum pengguna memilih foto): langit senja */
  function demoPhoto() {
    const c = mk(900, 1600), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 1600);
    [[0, '#56687f'], [.34, '#b99d86'], [.52, '#e7a45c'], [.62, '#7a4a2c'], [1, '#150f0c']].forEach(s => g.addColorStop(s[0], s[1]));
    x.fillStyle = g; x.fillRect(0, 0, 900, 1600);
    const sun = x.createRadialGradient(650, 760, 0, 650, 760, 360);
    sun.addColorStop(0, 'rgba(255,250,225,1)'); sun.addColorStop(.14, 'rgba(255,214,140,.95)'); sun.addColorStop(1, 'rgba(255,150,60,0)');
    x.fillStyle = sun; x.fillRect(0, 0, 900, 1600);
    x.strokeStyle = 'rgba(30,22,20,.55)'; x.lineWidth = 4;
    for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(-20, 60 + i * 90); x.quadraticCurveTo(450, 300 + i * 80, 920, 360 + i * 100); x.stroke(); }
    x.fillStyle = '#1a120e'; x.beginPath(); x.moveTo(0, 1060); x.lineTo(900, 930); x.lineTo(900, 1600); x.lineTo(0, 1600); x.fill();
    return c;
  }

  const coverCache = new Map();
  function demoCover(i) {
    const key = 'demo' + i; if (coverCache.has(key)) return coverCache.get(key);
    const pal = [['#d9d4cc', '#5d636b'], ['#f0b27a', '#7a3b2e'], ['#8fa6b8', '#1f2a38'], ['#c8423b', '#4d1210'], ['#a8b88a', '#34452f'], ['#b9a2c9', '#3a2a4f']][i % 6];
    const c = mk(600, 600), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 400, 600);
    g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]); x.fillStyle = g; x.fillRect(0, 0, 600, 600);
    x.fillStyle = 'rgba(255,255,255,.22)';
    for (let r = 220; r > 40; r -= 60) { x.beginPath(); x.arc(420, 190, r, 0, TAU); x.fill(); }
    x.fillStyle = 'rgba(255,255,255,.9)'; x.font = `800 150px ${FONT}`; x.fillText('♫', 60, 530);
    coverCache.set(key, c); return c;
  }

  /* letak foto di kanvas (dipakai latar, masker karakter, dan kuas) */
  function placement(W, H, p, photo) {
    const iw = photo.naturalWidth || photo.width, ih = photo.naturalHeight || photo.height;
    const sc = Math.max(W / iw, H / ih) * p.zoom, w = iw * sc, h = ih * sc;
    return { x: (W - w) / 2 + p.px * (w - W) / 2, y: (H - h) / 2 + p.py * (h - H) / 2, w, h };
  }

  /* ===================== mesin render ===================== */
  function createRenderer() {
    const glc = mk(2, 2);
    let gl = null, prog, buf, aPos, aUv;
    const textures = new Map();
    try {
      gl = glc.getContext('webgl', { premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true });
      if (gl) {
        const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
        prog = gl.createProgram();
        gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec3 p;attribute vec2 uv;varying vec2 v;void main(){v=uv;gl_Position=vec4(p.xy*p.z,0.,p.z);}'));
        gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}'));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) gl = null;
        else { gl.useProgram(prog); buf = gl.createBuffer(); aPos = gl.getAttribLocation(prog, 'p'); aUv = gl.getAttribLocation(prog, 'uv'); }
      }
    } catch (e) { gl = null; }

    function drawWarped(ctx, id, tex, ver, quad, W, H) {
      if (!gl || gl.isContextLost()) { /* cadangan tanpa WebGL: miring afin */
        const [tl, tr, , bl] = quad;
        ctx.save(); ctx.transform((tr.x - tl.x) / tex.width, (tr.y - tl.y) / tex.width, (bl.x - tl.x) / tex.height, (bl.y - tl.y) / tex.height, tl.x, tl.y);
        ctx.drawImage(tex, 0, 0); ctx.restore(); return;
      }
      if (glc.width !== W || glc.height !== H) { glc.width = W; glc.height = H; }
      let t = textures.get(id);
      if (!t) {
        t = { tex: gl.createTexture(), ver: '' }; textures.set(id, t);
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      }
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      if (t.ver !== ver) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex); t.ver = ver; }
      const uv = [[0, 0], [1, 0], [1, 1], [0, 1]], data = [];
      [0, 1, 3, 3, 1, 2].forEach(i => data.push(quad[i].x / W * 2 - 1, 1 - quad[i].y / H * 2, quad[i].w, uv[i][0], uv[i][1]));
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STREAM_DRAW);
      gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 20, 12);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      const xs = quad.map(p => p.x), ys = quad.map(p => p.y);
      const x0 = clamp(Math.floor(Math.min(...xs)), 0, W), y0 = clamp(Math.floor(Math.min(...ys)), 0, H);
      const x1 = clamp(Math.ceil(Math.max(...xs)), 0, W), y1 = clamp(Math.ceil(Math.max(...ys)), 0, H);
      if (x1 > x0 && y1 > y0) ctx.drawImage(glc, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    }

    /* ---- latar ---- */
    let bgKey = '', bg = null, glassBg = null, tint = [150, 130, 115];
    function background(W, H, S, photo, photoId) {
      const p = S.photo, key = [W, H, photoId, p.zoom, p.px, p.py, p.blur, p.bright, p.contrast, p.sat, p.warm, p.vig, p.fade].join('|');
      if (key === bgKey) return;
      bgKey = key; bg = mk(W, H);
      const x = bg.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high';
      const at = placement(W, H, p, photo);
      x.drawImage(photo, at.x, at.y, at.w, at.h);
      if (p.blur > 0) { const b = blurredCopy(bg, 4, p.blur * W / 1080); x.drawImage(b, 0, 0, W, H); }
      grade(x, W, H, p);
      if (p.vig) {
        const g = x.createRadialGradient(W / 2, H * .46, Math.min(W, H) * .32, W / 2, H * .5, Math.hypot(W, H) * .6);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(8,4,2,${p.vig / 110})`); x.fillStyle = g; x.fillRect(0, 0, W, H);
      }
      if (p.fade) {
        const g = x.createLinearGradient(0, H * .55, 0, H);
        g.addColorStop(0, 'rgba(10,6,3,0)'); g.addColorStop(1, `rgba(10,6,3,${p.fade / 108})`); x.fillStyle = g; x.fillRect(0, H * .55, W, H * .45);
      }
      glassBg = blurredCopy(bg, 8, 5 * W / 1080);
      const one = mk(1, 1).getContext('2d'); one.drawImage(glassBg, 0, 0, 1, 1);
      tint = Array.from(one.getImageData(0, 0, 1, 1).data).slice(0, 3);
    }

    /* ---- lapisan karakter: foto yang sama, dipotong mengikuti masker ---- */
    let fg = null, fgKey = '';
    function foreground(W, H, S, photo, mask, maskVer) {
      const key = bgKey + '#' + maskVer;
      if (key === fgKey && fg) return fg;
      fgKey = key; fg = mk(W, H);
      const x = fg.getContext('2d'), r = placement(W, H, S.photo, photo);
      x.imageSmoothingQuality = 'high';
      x.drawImage(mask, r.x, r.y, r.w, r.h);
      x.globalCompositeOperation = 'source-in'; x.drawImage(bg, 0, 0);
      return fg;
    }

    /* ---- muka kartu (datar), lalu dimiringkan ---- */
    const faces = new Map();
    function face(card, idx, S, cover, coverId, pw, progress) {
      const dur = (card.track && card.track.duration) || 215;
      const ver = [pw, card.title, card.artist, coverId, card.liked, progress.toFixed(3), dur, S.style.glass, S.style.corner, S.brand.text].join('|');
      const hit = faces.get(card.uid); if (hit && hit.ver === ver) return hit;
      const PAD = 4, U = pw / 1000, c = mk(pw + PAD * 2, pw * CARD_RATIO + PAD * 2), x = c.getContext('2d');
      x.translate(PAD, PAD); x.scale(U, U); x.imageSmoothingQuality = 'high';
      const W = 1000, H = 1000 * CARD_RATIO, R = S.style.corner * 10, a = S.style.glass / 100;
      x.beginPath(); rrect(x, 0, 0, W, H, R);
      let g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, `rgba(255,255,255,${.08 + a * .2})`); g.addColorStop(.45, `rgba(255,255,255,${.02 + a * .08})`); g.addColorStop(1, `rgba(255,255,255,${.04 + a * .14})`);
      x.fillStyle = g; x.fill();
      /* tepi kaca */
      g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.35, 'rgba(255,255,255,.28)'); g.addColorStop(.7, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,.75)');
      x.strokeStyle = g; x.lineWidth = 11; x.beginPath(); rrect(x, 6, 6, W - 12, H - 12, R - 5); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 22; x.beginPath(); rrect(x, 24, 24, W - 48, H - 48, R - 20); x.stroke();

      const white = al => `rgba(255,255,255,${al})`;
      x.textBaseline = 'alphabetic';
      /* merek + menu */
      headphones(x, 100, 90, 28, white(.92));
      x.fillStyle = white(.92); x.font = `600 44px ${FONT}`; x.fillText(String(S.brand.text || '').slice(0, 18), 145, 106);
      [0, 1, 2].forEach(i => { x.beginPath(); x.arc(852 + i * 30, 90, 8, 0, TAU); x.fill(); });
      /* sampul */
      const CX = 75, CY = 155, CS = 850;
      x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 40 * U; x.shadowOffsetY = 18 * U;
      x.fillStyle = '#222'; x.beginPath(); rrect(x, CX, CY, CS, CS, 46); x.fill(); x.restore();
      x.save(); x.beginPath(); rrect(x, CX, CY, CS, CS, 46); x.clip();
      const iw = cover.naturalWidth || cover.width || 1, ih = cover.naturalHeight || cover.height || 1, sc = Math.max(CS / iw, CS / ih);
      x.drawImage(cover, CX + (CS - iw * sc) / 2, CY + (CS - ih * sc) / 2, iw * sc, ih * sc);
      x.restore();
      /* judul */
      const fit = (t, max) => { t = String(t || ''); if (x.measureText(t).width <= max) return t; while (t && x.measureText(t + '…').width > max) t = t.slice(0, -1); return t.trimEnd() + '…'; };
      x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 12 * U;
      x.fillStyle = '#fff'; x.font = `700 72px ${FONT}`; x.fillText(fit(card.title, 740), 78, 1118);
      x.fillStyle = white(.68); x.font = `500 52px ${FONT}`; x.fillText(fit(card.artist, 740), 78, 1192);
      heart(x, 890, 1150, 34, card.liked);
      /* progres */
      const bar = (y, f, h) => {
        x.lineCap = 'round'; x.lineWidth = h;
        x.strokeStyle = white(.32); x.beginPath(); x.moveTo(80, y); x.lineTo(920, y); x.stroke();
        x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(80, y); x.lineTo(80 + 840 * f, y); x.stroke();
      };
      bar(1272, progress, 13);
      x.fillStyle = '#fff'; x.beginPath(); x.arc(80 + 840 * progress, 1272, 21, 0, TAU); x.fill();
      const tm = n => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
      x.fillStyle = white(.62); x.font = `500 36px ${FONT}`;
      x.fillText(tm(dur * progress), 80, 1337); x.textAlign = 'right'; x.fillText('-' + tm(dur * (1 - progress)), 920, 1337); x.textAlign = 'left';
      /* kontrol */
      x.fillStyle = '#fff';
      const tri = (px, py, w, h, dir) => { x.beginPath(); x.moveTo(px, py - h); x.lineTo(px + w * dir, py); x.lineTo(px, py + h); x.closePath(); x.fill(); };
      tri(320, 1448, -58, 40, 1); tri(265, 1448, -58, 40, 1);
      x.beginPath(); rrect(x, 458, 1394, 30, 108, 9); rrect(x, 515, 1394, 30, 108, 9); x.fill();
      tri(680, 1448, 58, 40, 1); tri(735, 1448, 58, 40, 1);
      /* volume */
      x.fillStyle = white(.8);
      x.beginPath(); x.moveTo(78, 1578); x.lineTo(94, 1578); x.lineTo(114, 1560); x.lineTo(114, 1620); x.lineTo(94, 1602); x.lineTo(78, 1602); x.closePath(); x.fill();
      x.lineCap = 'round'; x.lineWidth = 10; x.strokeStyle = white(.3); x.beginPath(); x.moveTo(150, 1590); x.lineTo(850, 1590); x.stroke();
      x.strokeStyle = white(.85); x.beginPath(); x.moveTo(150, 1590); x.lineTo(640, 1590); x.stroke();
      x.lineWidth = 8; [18, 34].forEach(r => { x.beginPath(); x.arc(884, 1590, r, -.8, .8); x.stroke(); });
      const out = { canvas: c, ver, pad: PAD, pw };
      faces.set(card.uid, out); return out;
    }

    function headphones(x, cx, cy, r, color) {
      x.save(); x.strokeStyle = color; x.fillStyle = color; x.lineWidth = r * .22; x.lineCap = 'round';
      x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke();
      x.beginPath(); x.arc(cx, cy + r * .08, r * .5, Math.PI, 0); x.stroke();
      x.beginPath(); rrect(x, cx - r * .62, cy, r * .28, r * .48, r * .1); rrect(x, cx + r * .34, cy, r * .28, r * .48, r * .1); x.fill();
      x.restore();
    }
    function heart(x, cx, cy, r, fill) {
      x.save(); x.beginPath();
      x.moveTo(cx, cy + r * .85);
      x.bezierCurveTo(cx - r * 1.5, cy - r * .15, cx - r * .7, cy - r * 1.25, cx, cy - r * .4);
      x.bezierCurveTo(cx + r * .7, cy - r * 1.25, cx + r * 1.5, cy - r * .15, cx, cy + r * .85);
      if (fill) { x.fillStyle = '#ff4d67'; x.fill(); } else { x.strokeStyle = '#fff'; x.lineWidth = 7; x.stroke(); }
      x.restore();
    }

    function star(ctx, x, y, r, alpha, color, spin) {
      if (alpha <= .01) return;
      ctx.save(); ctx.translate(x, y); ctx.rotate(spin); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * .55);
      g.addColorStop(0, color); g.addColorStop(.25, color + '66'); g.addColorStop(1, color + '00');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * .55, 0, TAU); ctx.fill();
      ctx.fillStyle = color;
      for (let i = 0; i < 4; i++) {
        const len = i % 2 ? r * .8 : r * 1.15;
        ctx.beginPath(); ctx.moveTo(-r * .06, 0); ctx.lineTo(0, -len); ctx.lineTo(r * .06, 0); ctx.closePath(); ctx.fill();
        ctx.rotate(Math.PI / 2);
      }
      ctx.restore();
    }

    /* geometri kartu pada detik t. Semua gerak berulang pas dalam durasi klip (loop mulus). */
    function geometry(card, idx, W, H, S, t) {
      const unit = Math.min(W, H * .5625), D = S.out.dur;
      const cycles = Math.max(1, Math.round(S.motion.speed * D / 6));
      const ph = idx * 1.7, a = TAU * cycles * t / D + ph, m = S.motion.float / 100;
      const w = card.w * unit, h = w * CARD_RATIO;
      const cx = card.x * W + Math.cos(a) * m * unit * .006;
      const cy = card.y * H + Math.sin(a) * m * unit * .028;
      const rx = (card.rx + Math.cos(a) * m * 4) * Math.PI / 180;
      const ry = (card.ry + Math.sin(a + .9) * m * 6) * Math.PI / 180;
      const rz = (card.rz + Math.sin(a + 2) * m * 1.6) * Math.PI / 180;
      const F = unit * 1.9;
      const project = (lx, ly, lz) => {
        let y = ly * Math.cos(rx) - lz * Math.sin(rx), z = ly * Math.sin(rx) + lz * Math.cos(rx);
        const xx = lx * Math.cos(ry) + z * Math.sin(ry); z = -lx * Math.sin(ry) + z * Math.cos(ry);
        const X = xx * Math.cos(rz) - y * Math.sin(rz), Y = xx * Math.sin(rz) + y * Math.cos(rz);
        const wv = (F - z) / F;
        return { x: cx + X / wv, y: cy + Y / wv, w: wv };
      };
      const outline = lz => {
        const r = w * S.style.corner / 100, pts = [], hw = w / 2, hh = h / 2;
        [[hw - r, -hh + r, -90], [hw - r, hh - r, 0], [-hw + r, hh - r, 90], [-hw + r, -hh + r, 180]].forEach(([ax, ay, start]) => {
          for (let i = 0; i <= 8; i++) { const an = (start + i * 11.25) * Math.PI / 180; pts.push(project(ax + Math.cos(an) * r, ay + Math.sin(an) * r, lz)); }
        });
        return pts;
      };
      return { w, h, cx, cy, unit, project, outline, front: outline(0), a };
    }
    const path = (ctx, pts) => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); };

    /* opts: { S, photo, photoId, cover(card, i) -> [img, id], t, selected, guides } */
    function render(canvas, opts) {
      const { S, t } = opts, W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d'), D = S.out.dur;
      background(W, H, S, opts.photo, opts.photoId);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(bg, 0, 0);
      /* mode tandai karakter: hanya foto + sorotan merah */
      if (opts.editing) {
        const tmp = mk(W, H), x = tmp.getContext('2d'), r = placement(W, H, S.photo, opts.photo);
        if (opts.mask) { x.drawImage(opts.mask, r.x, r.y, r.w, r.h); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ff3d6e'; x.fillRect(0, 0, W, H); ctx.globalAlpha = .55; ctx.drawImage(tmp, 0, 0); ctx.globalAlpha = 1; }
        const l = opts.lasso;
        if (l && l.length > 1) { ctx.save(); ctx.lineWidth = Math.max(2, W / 220); ctx.setLineDash([W / 60, W / 90]); ctx.strokeStyle = '#fff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6; path(ctx, l); ctx.stroke(); ctx.restore(); }
        return { polys: [], capBox: null };
      }
      const geos = new Array(S.cards.length);
      const paintCard = (card, i) => {
        const g = geometry(card, i, W, H, S, t), { unit } = g;
        const thick = outlineThick(g);
        /* bayangan jatuh */
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = unit * .055; ctx.shadowOffsetX = W * 3; ctx.shadowOffsetY = unit * .022;
        ctx.fillStyle = '#000'; path(ctx, g.front.map(p => ({ x: p.x - W * 3, y: p.y }))); ctx.fill(); ctx.restore();
        /* ketebalan kaca */
        ctx.fillStyle = 'rgba(255,255,255,.2)'; path(ctx, thick); ctx.fill();
        /* kaca buram: potongan latar yang diburamkan */
        ctx.save(); path(ctx, g.front); ctx.clip();
        ctx.drawImage(glassBg, 0, 0, W, H);
        const tone = S.style.tone;
        ctx.fillStyle = tone === 'dark' ? 'rgba(12,10,12,.5)' : tone === 'light' ? 'rgba(255,255,255,.2)' : `rgba(${tint.map(v => Math.round(v * .62 + 24)).join(',')},.34)`;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
        /* isi kartu */
        const dur = (card.track && card.track.duration) || 215;
        const prog = clamp(card.progress / 100 + Math.floor(t * 4) / 4 / dur, 0, 1);
        const [img, imgId] = opts.cover(card, i);
        const pw = Math.round(Math.min(1100, card.w * unit * 1.2));
        const f = face(card, i, S, img, imgId, pw, prog);
        const e = f.pad * g.w / f.pw, hw = g.w / 2 + e, hh = g.h / 2 + e;
        drawWarped(ctx, card.uid, f.canvas, f.ver, [g.project(-hw, -hh, 0), g.project(hw, -hh, 0), g.project(hw, hh, 0), g.project(-hw, hh, 0)], W, H);
        /* kilap menyapu */
        if (S.motion.sheen) {
          const k = ((t / D + i * .23) % 1) * 3.2 - 1.1;
          const x0 = g.cx + k * g.w, gr = ctx.createLinearGradient(x0 - g.w * .35, g.cy - g.w * .2, x0 + g.w * .35, g.cy + g.w * .2);
          gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.13)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.save(); path(ctx, g.front); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); ctx.restore();
        }
        geos[i] = g;
      };
      /* urutan lapisan: kartu belakang -> karakter -> kartu depan */
      const hasMask = !!opts.mask;
      S.cards.forEach((c, i) => { if (!hasMask || c.behind !== false) paintCard(c, i); });
      if (hasMask) {
        ctx.drawImage(foreground(W, H, S, opts.photo, opts.mask, opts.maskVer), 0, 0);
        S.cards.forEach((c, i) => { if (c.behind === false) paintCard(c, i); });
      }

      /* kilau bintang */
      if (S.spark.on) {
        const unit = Math.min(W, H * .5625), cyc = Math.max(1, Math.round(D / 2.2));
        for (let i = 0; i < S.spark.count; i++) {
          const wave = Math.sin(TAU * cyc * t / D + i * 2.4);
          let p, r = unit * (.052 - (i % 3) * .006) * S.spark.size / 100, al = .55 + .45 * wave;
          if (i < geos.length) { const g = geos[i], side = S.cards[i].x > .62 || i % 2 === 0 ? 1 : -1; p = g.project(side * g.w * .42, -g.h * .46, 0); }
          else { p = { x: (((i * 0.618034 + .13) % 1) * .9 + .05) * W, y: (((i * 0.754877 + .31) % 1) * .8 + .06) * H }; r *= .6; al = Math.max(0, wave); }
          star(ctx, p.x, p.y, r * (.8 + .2 * wave), al, S.spark.color, wave * .12);
        }
      }

      /* teks bebas */
      const cap = S.caption; let capBox = null;
      if (cap.text) {
        const unit = Math.min(W, H * .5625), fs = cap.size * unit / 1080;
        ctx.save(); ctx.translate(cap.x * W, cap.y * H); ctx.rotate(cap.angle * Math.PI / 180);
        ctx.font = `800 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = fs * .28; ctx.shadowOffsetY = fs * .06;
        ctx.fillStyle = '#fff'; ctx.fillText(cap.text, 0, 0);
        capBox = { w: ctx.measureText(cap.text).width, h: fs * 1.5 };
        ctx.restore();
      }

      /* tanda merek bawah */
      if (S.brand.show && S.brand.text) {
        const unit = Math.min(W, H * .5625), fs = unit * .043;
        ctx.save(); ctx.font = `600 ${fs}px ${FONT}`; ctx.textBaseline = 'middle'; ctx.globalAlpha = .82;
        const tw = ctx.measureText(S.brand.text).width, total = tw + fs * 1.7, x = (W - total) / 2, y = H - unit * .08;
        ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = fs * .3;
        headphones(ctx, x + fs * .6, y, fs * .55, '#fff'); ctx.fillStyle = '#fff'; ctx.fillText(S.brand.text, x + fs * 1.7, y + fs * .04);
        ctx.restore();
      }

      /* penanda pilihan (hanya pratinjau) */
      const si = S.cards.findIndex(c => c.uid === opts.selected);
      if (opts.guides && si >= 0) {
        const g = geos[si], lw = Math.max(2, W / 260);
        ctx.save(); ctx.lineWidth = lw; ctx.setLineDash([lw * 4, lw * 3]); ctx.strokeStyle = '#ffb45e';
        path(ctx, g.outline(0)); ctx.stroke(); ctx.restore();
      }
      return { polys: geos.map(g => g.front), capBox };
    }
    function outlineThick(g) {
      const back = g.outline(-g.w * .045), dx = g.w * .016, dy = g.w * .018;
      return back.map((p, i) => ({ x: p.x + (g.front[i].x < g.cx ? -dx : dx), y: p.y + (g.front[i].y < g.cy ? -dy : dy) }));
    }

    function destroy() {
      textures.clear(); faces.clear(); bg = glassBg = fg = null; bgKey = fgKey = '';
      if (gl) { const l = gl.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); }
    }
    return { render, destroy, forget: () => faces.clear() };
  }

  /* Motion Photo (format Google): JPEG + metadata XMP + MP4 ditempel di akhir */
  async function makeMotionPhoto(jpgBlob, mp4Blob) {
    const jpg = new Uint8Array(await jpgBlob.arrayBuffer()), vlen = mp4Blob.size;
    if (jpg[0] !== 0xFF || jpg[1] !== 0xD8) throw new Error('bukan JPEG');
    let off = 2; if (jpg[2] === 0xFF && jpg[3] === 0xE0) off = 4 + ((jpg[4] << 8) | jpg[5]);
    const xml = '<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:GCamera="http://ns.google.com/photos/1.0/camera/" xmlns:Container="http://ns.google.com/photos/1.0/container/" xmlns:Item="http://ns.google.com/photos/1.0/container/item/" GCamera:MotionPhoto="1" GCamera:MotionPhotoVersion="1" GCamera:MotionPhotoPresentationTimestampUs="0" GCamera:MicroVideo="1" GCamera:MicroVideoVersion="1" GCamera:MicroVideoOffset="' + vlen + '" GCamera:MicroVideoPresentationTimestampUs="0"><Container:Directory><rdf:Seq><rdf:li rdf:parseType="Resource"><Container:Item Item:Mime="image/jpeg" Item:Semantic="Primary" Item:Length="0" Item:Padding="0"/></rdf:li><rdf:li rdf:parseType="Resource"><Container:Item Item:Mime="video/mp4" Item:Semantic="MotionPhoto" Item:Length="' + vlen + '" Item:Padding="0"/></rdf:li></rdf:Seq></Container:Directory></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>';
    const head = new TextEncoder().encode('http://ns.adobe.com/xap/1.0/\0'), body = new TextEncoder().encode(xml), len = 2 + head.length + body.length;
    const seg = new Uint8Array(2 + len); seg[0] = 0xFF; seg[1] = 0xE1; seg[2] = len >> 8; seg[3] = len & 255; seg.set(head, 4); seg.set(body, 4 + head.length);
    return new Blob([jpg.subarray(0, off), seg, jpg.subarray(off), mp4Blob], { type: 'image/jpeg' });
  }

  const pickRecorder = withAudio => {
    if (!window.MediaRecorder) return null;
    const list = withAudio
      ? ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mime = list.find(m => MediaRecorder.isTypeSupported(m));
    return mime ? { mime, ext: mime.includes('mp4') ? 'mp4' : 'webm', type: mime.split(';')[0] } : null;
  };

  /* ===================== antarmuka ===================== */
  const CSS = `
.rxlv{--bg:#101012;--panel:#17171a;--raise:#212126;--line:#2d3033;--txt:#f4f2ef;--mut:#9da1a6;--ac:#c2c4c8;color:var(--txt);background:var(--bg);border-radius:20px;border:1px solid var(--line);text-align:left;font-family:${FONT};line-height:1.45}
.rxlv *{box-sizing:border-box}
.rxlv button,.rxlv input,.rxlv select{font-family:inherit;margin:0;letter-spacing:normal;text-transform:none}
.rxlv button{cursor:pointer;color:var(--txt);background:var(--raise);border:1px solid var(--line);border-radius:11px;padding:9px 13px;font-size:13px;font-weight:700;box-shadow:none;display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:38px;transition:background .15s,border-color .15s,transform .1s}
.rxlv button:active{transform:scale(.97)}
.rxlv button:focus-visible,.rxlv input:focus-visible,.rxlv select:focus-visible{outline:2px solid var(--ac);outline-offset:2px}
.rxlv button:disabled{opacity:.45;cursor:default}
.rxlv button.pri{background:var(--ac);border-color:var(--ac);color:#171b1e}
.rxlv button.on{border-color:var(--ac);color:var(--ac);background:#222629}
.rxlv-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-bottom:1px solid var(--line)}
.rxlv-head b{font-size:15px;font-weight:800;display:block}.rxlv-head small{font-size:11.5px;color:var(--mut);display:block}
.rxlv-main{display:flex;flex-direction:column}
@media(min-width:900px){.rxlv-main{display:grid;grid-template-columns:minmax(0,1fr) 400px;align-items:start}}
.rxlv-view{display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px;background:radial-gradient(circle at 50% 30%,#222629,#101012 70%)}
@media(min-width:900px){.rxlv-view{position:sticky;top:8px}}
.rxlv-view canvas{display:block;max-width:100%;max-height:54vh;width:auto;height:auto;border-radius:14px;touch-action:none;cursor:grab;box-shadow:0 18px 44px rgba(0,0,0,.55)}
@media(min-width:900px){.rxlv-view canvas{max-height:76vh}}
@media(max-width:899px){.rxlv-view canvas{max-height:46vh}.rxlv-pane{max-height:34vh;min-height:190px;overflow-y:auto;overscroll-behavior:contain}.rxlv-res{max-height:none}.rxlv-head small{display:none}}
.rxlv-tools{display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center}
.rxlv-side{min-width:0;background:var(--panel)}
@media(min-width:900px){.rxlv-side{border-left:1px solid var(--line);align-self:stretch}}
.rxlv-tabs{display:grid;grid-template-columns:repeat(6,1fr);border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
@media(min-width:900px){.rxlv-tabs{border-top:0}}
.rxlv .rxlv-tabs button{flex-direction:column;gap:3px;border:0;border-radius:0;background:transparent;color:var(--mut);padding:9px 0 8px;font-size:11px;min-width:0;border-bottom:2px solid transparent}
.rxlv .rxlv-tabs button.on{color:var(--ac);border-bottom-color:var(--ac);background:transparent}
.rxlv-pane{display:none;padding:14px}.rxlv-pane.on{display:block}
.rxlv h4{margin:18px 0 9px;font-size:11.5px;font-weight:800;color:var(--mut);letter-spacing:.07em;text-transform:uppercase}
.rxlv h4:first-child{margin-top:0}
.rxlv-row{display:flex;gap:8px;flex-wrap:wrap}.rxlv-row>.grow{flex:1;min-width:0}
.rxlv-chips{display:flex;gap:7px;overflow-x:auto;padding-bottom:3px;scrollbar-width:none}.rxlv-chips button{flex:none}
.rxlv-sl{display:grid;grid-template-columns:104px minmax(0,1fr) 40px;gap:10px;align-items:center;font-size:12.5px;min-height:34px;margin:0;font-weight:600}
.rxlv-sl output{font-size:11.5px;color:var(--mut);text-align:right;font-variant-numeric:tabular-nums}
.rxlv .rxlv-sl input[type=range]{width:100%;accent-color:var(--ac);background:transparent;border:0;padding:0;height:26px;box-shadow:none}
.rxlv .rxlv-in{width:100%;min-width:0;background:var(--raise);border:1px solid var(--line);border-radius:11px;color:var(--txt);padding:10px 12px;font-size:14px;min-height:40px;box-shadow:none;outline-offset:0}
.rxlv-sw{display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:600;min-height:38px;margin:0}
.rxlv .rxlv-sw input{width:20px;height:20px;accent-color:var(--ac)}
.rxlv-tpl{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.rxlv .rxlv-tpl button{flex-direction:column;padding:8px 4px;font-size:11.5px}
.rxlv-tpl i{display:block;position:relative;width:42px;height:72px;border-radius:7px;background:linear-gradient(#62666c,#999da2 55%,#171b1e)}
.rxlv-tpl s{position:absolute;aspect-ratio:1/1.69;background:rgba(255,255,255,.55);border:1px solid #fff;border-radius:2px;translate:-50% -50%}
.rxlv-res{display:grid;grid-template-columns:minmax(0,1fr);gap:7px;margin-top:10px;max-height:330px;overflow:auto}
.rxlv-tr{display:flex;gap:9px;align-items:center;padding:7px;border:1px solid var(--line);border-radius:12px;background:var(--raise)}
.rxlv-tr img,.rxlv-tr .ph{width:42px;height:42px;border-radius:8px;object-fit:cover;flex:none;background:#323438;display:grid;place-items:center}
.rxlv-tr div{flex:1;min-width:0}.rxlv-tr b,.rxlv-tr small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rxlv-tr b{font-size:12.5px}.rxlv-tr small{font-size:11px;color:var(--mut)}
.rxlv .rxlv-tr button{padding:7px 9px;min-height:34px;flex:none}
.rxlv-note{font-size:11.5px;color:var(--mut);margin:9px 0 0}
.rxlv-status{padding:10px 14px;border-top:1px solid var(--line);font-size:12px;color:var(--mut);min-height:38px}
.rxlv-status.warn{color:var(--ac)}
.rxlv [hidden]{display:none!important}
.rxlv-bar{height:4px;background:var(--line);border-radius:4px;overflow:hidden;margin-top:12px}.rxlv-bar i{display:block;height:100%;width:0;background:var(--ac)}
.rxlv-exp{display:grid;gap:8px;margin-top:14px}.rxlv .rxlv-exp button{min-height:46px}
`;

  const ICON = {
    tpl: '<rect x="3" y="3" width="8" height="12" rx="2"/><rect x="13" y="9" width="8" height="12" rx="2"/>',
    photo: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m4 19 6-6 4 4 3-3 4 4"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    card: '<rect x="6" y="3" width="12" height="18" rx="3"/><path d="M9 15h6M9 18h6"/>',
    fx: '<path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>',
    out: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>'
  };
  const svg = (k, s) => `<svg width="${s || 18}" height="${s || 18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let active = null; /* hanya satu studio hidup */

  function mount(root) {
    if (active) active.destroy();
    let st = document.getElementById('rxlv-css');
    if (!st) { st = document.createElement('style'); st.id = 'rxlv-css'; document.head.appendChild(st); }
    st.textContent = CSS;

    const slider = (path, label, min, max, step) => `<label class="rxlv-sl"><span>${label}</span><input type="range" data-k="${path}" min="${min}" max="${max}" step="${step || 1}"><output></output></label>`;
    const toggle = (path, label) => `<label class="rxlv-sw">${label}<input type="checkbox" data-k="${path}"></label>`;

    root.innerHTML = `<div class="rxlv">
      <div class="rxlv-head"><div><b>Foto Live Music</b><small>Geser kartu di pratinjau, cubit untuk memperbesar</small></div><button class="pri" data-a="goexport">${svg('out', 16)}Ekspor</button></div>
      <div class="rxlv-main">
        <div class="rxlv-view">
          <canvas id="rxlv-cv" aria-label="Pratinjau foto live"></canvas>
          <div class="rxlv-tools"><button data-a="pickphoto">${svg('photo', 16)}Ganti foto</button><button data-a="anim">Jeda gerak</button><button data-a="listen">▶ Dengarkan</button><button data-a="subject">Karakter di depan kartu</button></div>
          <input type="file" id="rxlv-photo" accept="image/*" hidden><input type="file" id="rxlv-cover" accept="image/*" hidden>
        </div>
        <div class="rxlv-side">
          <div class="rxlv-tabs" role="tablist">
            ${[['tpl', 'Templat'], ['photo', 'Foto'], ['music', 'Lagu'], ['card', 'Kartu'], ['fx', 'Efek'], ['out', 'Ekspor']].map((t, i) => `<button role="tab" data-tab="${t[0]}" class="${i ? '' : 'on'}">${svg(t[0])}${t[1]}</button>`).join('')}
          </div>

          <div class="rxlv-pane on" data-pane="tpl">
            <h4>Susunan kartu</h4>
            <div class="rxlv-tpl">${Object.keys(TEMPLATES).map(k => `<button data-tpl="${k}"><i>${TEMPLATES[k].slots.map(s => `<s style="left:${s.x * 100}%;top:${s.y * 100}%;width:${s.w * 100}%;rotate:${s.rz}deg"></s>`).join('')}</i>${TEMPLATES[k].name}</button>`).join('')}</div>
            <h4>Gaya kaca</h4>
            <div class="rxlv-row">${[['auto', 'Ikut warna foto'], ['light', 'Bening'], ['dark', 'Gelap']].map(t => `<button class="grow" data-tone="${t[0]}">${t[1]}</button>`).join('')}</div>
            ${slider('style.glass', 'Kilau kaca', 0, 100)}${slider('style.corner', 'Sudut kartu', 4, 16)}
          </div>

          <div class="rxlv-pane" data-pane="photo">
            <h4>Karakter di depan kartu</h4>
            <div class="rxlv-row"><button class="grow pri" data-a="auto">Deteksi otomatis</button><button class="grow" data-tool="lasso">Lingkari</button></div>
            <div class="rxlv-row" style="margin-top:8px"><button class="grow" data-tool="brush">Kuas tambah</button><button class="grow" data-tool="erase">Penghapus</button></div>
            <div id="rxlv-edit" hidden>
              <label class="rxlv-sl"><span>Ukuran kuas</span><input type="range" id="rxlv-brush" min="10" max="120" value="40"><output></output></label>
              <div class="rxlv-row"><button class="grow" data-a="undo">Urungkan</button><button class="grow" data-a="clearmask">Bersihkan</button><button class="grow pri" data-a="done">Selesai</button></div>
            </div>
            <p class="rxlv-note">Tandai orang atau karakternya, lalu ketuk Selesai. Kartu akan berada di belakangnya. Deteksi otomatis mengirim foto ke layanan remove.bg.</p>
            <h4>Filter</h4>
            <div class="rxlv-chips">${Object.keys(FILTERS).map(k => `<button data-filter="${k}">${FILTERS[k].name}</button>`).join('')}</div>
            <h4>Posisi</h4>
            ${slider('photo.zoom', 'Zoom', 1, 3, .01)}${slider('photo.px', 'Geser X', -1, 1, .01)}${slider('photo.py', 'Geser Y', -1, 1, .01)}
            <h4>Warna & cahaya</h4>
            ${slider('photo.bright', 'Kecerahan', -50, 50)}${slider('photo.contrast', 'Kontras', -50, 60)}${slider('photo.sat', 'Saturasi', -100, 80)}${slider('photo.warm', 'Kehangatan', -80, 80)}
            ${slider('photo.blur', 'Buram', 0, 12)}${slider('photo.vig', 'Vinyet', 0, 90)}${slider('photo.fade', 'Gelap bawah', 0, 90)}
          </div>

          <div class="rxlv-pane" data-pane="music">
            <h4 id="rxlv-target">Lagu untuk kartu</h4>
            <form id="rxlv-form" class="rxlv-row"><input class="rxlv-in grow" id="rxlv-q" placeholder="Judul lagu atau penyanyi" autocomplete="off" aria-label="Cari lagu"><button class="pri" type="submit">Cari</button></form>
            <div class="rxlv-row" style="margin-top:8px"><button data-a="trend">Trending</button><button data-a="typeown">Tulis judul sendiri</button></div>
            <div class="rxlv-res" id="rxlv-res"></div>
            <p class="rxlv-note">Ketuk <b>Pakai</b> untuk mengisi kartu terpilih. Kartu berikutnya otomatis terpilih.</p>
          </div>

          <div class="rxlv-pane" data-pane="card">
            <div class="rxlv-chips" id="rxlv-cards"></div>
            <div id="rxlv-cardform">
              <h4>Isi kartu</h4>
              <input class="rxlv-in" data-c="title" maxlength="60" placeholder="Judul lagu" aria-label="Judul lagu">
              <input class="rxlv-in" data-c="artist" maxlength="50" placeholder="Penyanyi" aria-label="Penyanyi" style="margin-top:8px">
              <div class="rxlv-row" style="margin-top:8px"><button class="grow" data-a="pickcover">Ganti sampul</button><button class="grow" data-c="liked">♡ Suka</button></div>
              <h4>Posisi 3D</h4>
              ${slider('card.w', 'Ukuran', .18, .8, .01)}${slider('card.rz', 'Putar', -45, 45)}${slider('card.ry', 'Miring samping', -45, 45)}${slider('card.rx', 'Miring depan', -30, 30)}${slider('card.progress', 'Bar lagu', 0, 100)}
              <div class="rxlv-row" style="margin-top:12px"><button data-a="dup">Duplikat</button><button data-a="front">Ke depan</button><button data-a="back">Ke belakang</button><button data-a="del">Hapus</button></div>
            </div>
          </div>

          <div class="rxlv-pane" data-pane="fx">
            <h4>Gerak melayang</h4>
            ${slider('motion.float', 'Jarak gerak', 0, 100)}${slider('motion.speed', 'Kecepatan', 1, 5)}${toggle('motion.sheen', 'Kilap menyapu kaca')}
            <h4>Kilau bintang</h4>
            ${toggle('spark.on', 'Tampilkan kilau')}${slider('spark.count', 'Jumlah', 1, 20)}${slider('spark.size', 'Ukuran', 40, 220)}
            <div class="rxlv-row">${[['#ffffff', 'Putih'], ['#ffd98a', 'Emas'], ['#9fdcff', 'Biru'], ['#ffb3d4', 'Merah muda']].map(c => `<button class="grow" data-color="${c[0]}">${c[1]}</button>`).join('')}</div>
            <h4>Nama merek</h4>
            <input class="rxlv-in" data-k="brand.text" maxlength="18" aria-label="Nama merek">${toggle('brand.show', 'Tanda merek di bawah foto')}
            <h4>Teks pada foto</h4>
            <input class="rxlv-in" data-k="caption.text" maxlength="40" placeholder="mis. poster foto live" aria-label="Teks pada foto">
            ${slider('caption.size', 'Ukuran teks', 28, 110)}${slider('caption.angle', 'Kemiringan', -30, 30)}
            <p class="rxlv-note">Teks bisa digeser langsung di pratinjau.</p>
          </div>

          <div class="rxlv-pane" data-pane="out">
            <h4>Rasio</h4>
            <div class="rxlv-row">${Object.keys(RATIOS).map(r => `<button class="grow" data-ratio="${r}">${r}</button>`).join('')}</div>
            <h4>Durasi (loop mulus)</h4>
            <div class="rxlv-row">${[3, 6, 10, 15].map(d => `<button class="grow" data-dur="${d}">${d} dtk</button>`).join('')}</div>
            <h4>Kualitas</h4>
            <div class="rxlv-row"><button class="grow" data-res="720">HD 720p</button><button class="grow" data-res="1080">Full HD 1080p</button></div>
            <h4>Suara video</h4>
            <select class="rxlv-in" data-k="out.audio" aria-label="Sumber suara"><option value="none">Tanpa suara</option><option value="song">Lagu kartu terpilih (bila boleh diunduh)</option><option value="file">File audio dari perangkat</option></select>
            <input class="rxlv-in" type="file" id="rxlv-audio" accept="audio/*" style="margin-top:8px" hidden aria-label="File audio">
            <div id="rxlv-at">${slider('out.audioAt', 'Mulai dari (dtk)', 0, 180)}</div>
            <div class="rxlv-bar" hidden id="rxlv-bar"><i></i></div>
            <div class="rxlv-exp">
              <button class="pri" data-a="video">Simpan Video Live</button>
              <button data-a="motion">Simpan Motion Photo (Android)</button>
              <button data-a="png">Simpan Foto PNG</button>
              <button data-a="reset">Mulai dari awal</button>
            </div>
            <p class="rxlv-note">Biarkan layar tetap terbuka selama merekam. Motion Photo bergerak di Google Foto dan Galeri yang mendukung. Di iPhone, pakai Video Live.</p>
          </div>
        </div>
      </div>
      <div class="rxlv-status" id="rxlv-status" aria-live="polite"></div>
    </div>`;

    const $ = s => root.querySelector(s), $$ = s => Array.from(root.querySelectorAll(s));
    const cv = $('#rxlv-cv'), renderer = createRenderer(), audio = new Audio();
    let S = defaults(), selected = S.cards[0].uid, photo = demoPhoto(), photoId = 'demo', photoSeq = 0;
    let results = [], hit = { polys: [], capBox: null }, running = true, visible = true, alive = true, busy = false;
    let clock = 0, last = 0, dirty = true, audioFile = null, saveTimer = 0, ready = false;
    const covers = new Map(); /* kunci -> {img, id} */
    let mask = null, maskVer = 0, tool = '', lasso = null, brush = 40;
    const history = [];

    const say = (m, warn) => { const el = $('#rxlv-status'); el.textContent = m; el.classList.toggle('warn', !!warn); };
    const sel = () => S.cards.find(c => c.uid === selected) || null;
    const persist = () => { dirty = true; if (!ready) return; clearTimeout(saveTimer); saveTimer = setTimeout(() => DB.set('state', JSON.parse(JSON.stringify(S))), 400); };

    function coverFor(card, i) {
      const src = card.coverData || (card.track && (card.track.coverLg || card.track.cover)) || '';
      const art = card.art == null ? i : card.art;
      if (!src) return [demoCover(art), 'demo' + art];
      let e = covers.get(src);
      if (!e) {
        e = { img: null, p: null }; covers.set(src, e);
        e.p = loadImg(src).then(im => im || (/^https:/.test(src) && !src.startsWith(location.origin) ? loadImg('/api/proxy?url=' + encodeURIComponent(src)) : null))
          .then(im => { e.img = im; renderer.forget(); dirty = true; });
      }
      return e.img ? [e.img, 'src' + src.length + src.slice(-60)] : [demoCover(art), 'demo' + art];
    }

    function previewSize() {
      const [a, b] = RATIOS[S.out.ratio], H = S.out.ratio === '9:16' ? 1120 : S.out.ratio === '4:5' ? 900 : 760;
      const W = Math.round(H * a / b / 2) * 2;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; dirty = true; }
    }
    function draw(canvas, t, guides) {
      return renderer.render(canvas, { S, photo, photoId, cover: coverFor, t, selected, guides, mask, maskVer, editing: guides && !!tool, lasso });
    }
    function loop(now) {
      if (!alive) return;
      if (!root.isConnected) { destroy(); return; }
      requestAnimationFrame(loop);
      if (busy || !visible || document.hidden || !cv.offsetParent) { if (!audio.paused && !cv.offsetParent) audio.pause(); last = now; return; }
      if (now - last < 32 && !dirty) return;
      if (running) clock = (clock + Math.min(.1, (now - last) / 1000 || 0)) % S.out.dur;
      else if (!dirty) { last = now; return; }
      last = now; dirty = false; previewSize();
      hit = draw(cv, clock, true);
    }

    /* ---------- sinkron panel ---------- */
    const getPath = p => { const [a, b] = p.split('.'); return a === 'card' ? (sel() || {})[b] : S[a][b]; };
    function setPath(p, v) { const [a, b] = p.split('.'); if (a === 'card') { const c = sel(); if (c) c[b] = v; } else S[a][b] = v; }
    function show(el) {
      const v = getPath(el.dataset.k);
      if (el.type === 'checkbox') el.checked = !!v; else if (v !== undefined && document.activeElement !== el) el.value = v;
      const o = el.nextElementSibling;
      if (o && o.tagName === 'OUTPUT') o.textContent = el.dataset.k === 'card.w' ? Math.round(v * 100) : (el.step && +el.step < 1 ? Number(v || 0).toFixed(2) : v);
    }
    function sync() {
      $$('[data-k]').forEach(show);
      const mark = (attr, val) => $$(`[data-${attr}]`).forEach(b => b.classList.toggle('on', b.dataset[attr] === String(val)));
      mark('tpl', S.template); mark('tone', S.style.tone); mark('filter', S.photo.filter); mark('color', S.spark.color);
      mark('ratio', S.out.ratio); mark('dur', S.out.dur); mark('res', S.out.res);
      $('#rxlv-audio').hidden = S.out.audio !== 'file'; $('#rxlv-at').hidden = S.out.audio === 'none';
      const c = sel(), i = S.cards.indexOf(c);
      mark('tool', tool); $('#rxlv-edit').hidden = !tool;
      $('#rxlv-cards').innerHTML = S.cards.map((x, n) => `<button data-sel="${x.uid}" class="${x.uid === selected ? 'on' : ''}">Kartu ${n + 1}</button>`).join('') + (S.cards.length < MAX_CARDS ? '<button data-a="add">+ Tambah</button>' : '');
      $('#rxlv-cardform').hidden = !c;
      $('#rxlv-target').textContent = c ? `Lagu untuk Kartu ${i + 1}` : 'Cari lagu';
      if (c) {
        $$('input[data-c]').forEach(el => { if (document.activeElement !== el) el.value = c[el.dataset.c]; });
        const like = $('button[data-c=liked]'); like.classList.toggle('on', c.liked); like.textContent = c.liked ? '♥ Disukai' : '♡ Suka';
      }
    }
    function select(uid) { if (uid !== selected) { selected = uid; audio.pause(); } sync(); dirty = true; }
    function openTab(name) {
      $$('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
      $$('[data-pane]').forEach(p => p.classList.toggle('on', p.dataset.pane === name));
    }

    function applyTemplate(key) {
      const slots = TEMPLATES[key].slots;
      /* kartu berisi lagu didahulukan agar tidak hilang saat templat diganti */
      const filled = S.cards.filter(c => c.track || c.coverData), empty = S.cards.filter(c => !filled.includes(c)), pool = filled.concat(empty);
      S.cards = slots.map((s, i) => pool[i] ? Object.assign(pool[i], s) : newCard(i + 1, s, i));
      S.template = key; selected = S.cards[0].uid;
      if (filled.length > slots.length) say(`Templat ini memuat ${slots.length} kartu, jadi ${filled.length - slots.length} lagu dilepas.`, true);
    }

    function useTrack(t) {
      const c = sel() || S.cards[0]; if (!c) return say('Tambahkan kartu dulu.', true);
      c.track = { id: t.id, title: t.title, artist: t.artist, duration: t.duration, cover: t.cover, coverLg: t.coverLg, dl: t.dl, src: t.src };
      c.title = t.title || 'Tanpa judul'; c.artist = t.artist || 'Tanpa artis'; c.coverData = '';
      const i = S.cards.indexOf(c), next = S.cards.slice(i + 1).find(x => !x.track);
      say(`"${c.title}" dipasang di Kartu ${i + 1}.`);
      if (next) selected = next.uid;
      sync(); persist();
    }

    /* ---------- musik ---------- */
    async function search(url, label) {
      say(label); if (window.RxSkel) RxSkel.show($('#rxlv-res'), 'rows', 4, { h: 56 }); else $('#rxlv-res').innerHTML = '';
      try {
        const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
        results = (await r.json()).results || [];
        $('#rxlv-res').innerHTML = results.map((t, i) => `<div class="rxlv-tr">${t.cover ? `<img src="${esc(t.cover)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : '<span class="ph">♫</span>'}<div><b>${esc(t.title || '-')}</b><small>${esc(t.artist || 'Tanpa artis')} · ${esc(t.src || '')}</small></div>
          <button data-hear="${i}" aria-label="Dengarkan">▶</button>${t.dl === false ? '' : `<button data-get="${i}" aria-label="Unduh lagu">${svg('out', 14)}</button>`}<button class="pri" data-use="${i}">Pakai</button></div>`).join('');
        say(results.length ? results.length + ' lagu ditemukan.' : 'Tidak ada hasil. Coba kata kunci lain.', !results.length);
      } catch (e) { $('#rxlv-res').innerHTML = ''; say('Layanan musik belum bisa dihubungi. Anda tetap bisa menulis judul sendiri di tab Kartu.', true); }
    }
    function listen(track) {
      if (!track || !track.id) return say('Kartu ini belum punya lagu. Pilih lagu di tab Lagu.', true);
      const url = '/api/ryntax-music?stream=' + encodeURIComponent(track.id);
      if (audio.dataset.id === track.id && !audio.paused) return audio.pause();
      if (audio.dataset.id !== track.id) { audio.src = url; audio.dataset.id = track.id; }
      audio.play().catch(() => say('Audio dari sumber ini tidak bisa diputar.', true));
    }
    audio.onplay = () => { $('[data-a=listen]').textContent = '❚❚ Jeda lagu'; };
    audio.onpause = () => { $('[data-a=listen]').textContent = '▶ Dengarkan'; };

    /* ---------- foto ---------- */
    async function fileToJpeg(file, max) {
      const url = URL.createObjectURL(file), im = await loadImg(url); URL.revokeObjectURL(url);
      if (!im) throw new Error('Gambar tidak bisa dibaca. Coba format JPG atau PNG.');
      const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = mk(im.naturalWidth * k, im.naturalHeight * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      return { canvas: c, url: c.toDataURL('image/jpeg', .92) };
    }
    /* ---------- masker karakter ---------- */
    function newMask() {
      const iw = photo.naturalWidth || photo.width, ih = photo.naturalHeight || photo.height, k = Math.min(1, 1280 / Math.max(iw, ih));
      return mk(iw * k, ih * k);
    }
    const maskChanged = () => { maskVer++; dirty = true; };
    const saveMask = () => DB.set('mask', mask ? mask.toDataURL('image/png') : '');
    function snapshot() { history.push(mask ? mask.toDataURL('image/png') : ''); if (history.length > 8) history.shift(); }
    function dropMask() { mask = null; tool = ''; lasso = null; history.length = 0; maskChanged(); saveMask(); }
    async function restoreMask(url) {
      if (!url) { mask = null; return maskChanged(); }
      const im = await loadImg(url); if (!im) return;
      mask = mk(im.naturalWidth, im.naturalHeight); mask.getContext('2d').drawImage(im, 0, 0); maskChanged();
    }
    /* titik kanvas -> titik masker */
    function toMask(p) {
      const r = placement(cv.width, cv.height, S.photo, photo);
      return { x: (p.x - r.x) / r.w * mask.width, y: (p.y - r.y) / r.h * mask.height, k: mask.width / r.w };
    }
    function stroke(a, b) {
      const x = mask.getContext('2d'), m = toMask(a), n = toMask(b);
      x.save(); x.globalCompositeOperation = tool === 'erase' ? 'destination-out' : 'source-over';
      x.strokeStyle = '#000'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = brush * m.k * cv.width / 630;
      x.beginPath(); x.moveTo(m.x, m.y); x.lineTo(n.x + .01, n.y); x.stroke(); x.restore(); maskChanged();
    }
    function fillLasso() {
      if (!lasso || lasso.length < 3) return;
      const x = mask.getContext('2d'); x.beginPath();
      lasso.forEach((p, i) => { const m = toMask(p); if (i) x.lineTo(m.x, m.y); else x.moveTo(m.x, m.y); });
      x.closePath(); x.fillStyle = '#000'; x.fill(); maskChanged();
    }
    async function autoMask() {
      if (busy) return;
      busy = true; say('Mendeteksi karakter…');
      const btn = $('[data-a=auto]'); btn.disabled = true;
      const forPhoto = photo;
      try {
        const iw = photo.naturalWidth || photo.width, ih = photo.naturalHeight || photo.height, k = Math.min(1, 1600 / Math.max(iw, ih)), c = mk(iw * k, ih * k);
        c.getContext('2d').drawImage(photo, 0, 0, c.width, c.height);
        const fd = new FormData(); fd.append('image_file', await toBlob(c, 'image/jpeg', .9), 'foto.jpg');
        const r = await fetch('/api/rembg', { method: 'POST', body: fd });
        if (!r.ok) { let why = ''; try { const d = await r.json(); why = d.error || d.message || ''; } catch (e) { /* bukan JSON */ } throw new Error(why || 'HTTP ' + r.status); }
        const url = URL.createObjectURL(await r.blob()), im = await loadImg(url); URL.revokeObjectURL(url);
        if (!im) throw new Error('hasil tidak terbaca');
        if (photo !== forPhoto) throw new Error('foto sudah diganti');
        snapshot(); mask = newMask(); mask.getContext('2d').drawImage(im, 0, 0, mask.width, mask.height);
        tool = ''; maskChanged(); saveMask(); say('Selesai. Kartu sekarang di belakang karakter. Rapikan dengan Kuas atau Penghapus bila perlu.');
      } catch (e) { say('Deteksi otomatis gagal (' + e.message + '). Pakai tombol Lingkari, hasilnya sama.', true); }
      busy = false; btn.disabled = false; sync(); dirty = true;
    }

    $('#rxlv-brush').oninput = e => { brush = +e.target.value; };

    $('#rxlv-photo').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try {
        const r = await fileToJpeg(f, 2400);
        photo = r.canvas; photoId = 'u' + (++photoSeq); Object.assign(S.photo, { zoom: 1, px: 0, py: 0 });
        DB.set('photo', r.url); dropMask(); sync(); persist(); say('Foto dipasang. Geser area kosong di pratinjau untuk mengatur posisinya.');
      } catch (err) { say(err.message, true); }
    };
    $('#rxlv-cover').onchange = async e => {
      const f = e.target.files[0], c = sel(); e.target.value = ''; if (!f || !c) return;
      try { c.coverData = (await fileToJpeg(f, 800)).url; persist(); } catch (err) { say(err.message, true); }
    };
    $('#rxlv-audio').onchange = e => { audioFile = e.target.files[0] || null; if (audioFile) say('Audio dipilih: ' + audioFile.name); };

    /* ---------- ekspor ---------- */
    const stamp = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().replace(/\D/g, '').slice(0, 14);
    function save(blob, name) {
      if (window.RxSave) return window.RxSave.save(blob, name);
      const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 4000);
    }
    async function exportCanvas() {
      const [a, b] = RATIOS[S.out.ratio], W = S.out.res, c = mk(W, Math.round(W * b / a / 2) * 2);
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      S.cards.forEach(coverFor);
      await Promise.race([Promise.all(Array.from(covers.values()).map(e => e.p)), new Promise(ok => setTimeout(ok, 8000))]);
      return c;
    }
    const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Gagal membuat gambar.')), type, q));

    async function loadAudio(ac) {
      let data;
      if (S.out.audio === 'file') {
        if (!audioFile) throw new Error('Pilih file audio dulu.');
        data = await audioFile.arrayBuffer();
      } else {
        const t = (sel() || {}).track;
        if (!t) throw new Error('Kartu terpilih belum punya lagu.');
        if (t.dl === false) throw new Error('Pemilik hak lagu ini tidak mengizinkan unduhan. Pilih lagu lain atau file audio sendiri.');
        const r = await fetch('/api/ryntax-music?proxy=1&download=' + encodeURIComponent(t.id));
        if (!r.ok || /json/.test(r.headers.get('content-type') || '')) throw new Error('Lagu ini tidak bisa diambil untuk video. Pilih lagu lain atau file audio sendiri.');
        data = await r.arrayBuffer();
      }
      return await new Promise((ok, no) => ac.decodeAudioData(data, ok, () => no(new Error('Format audio tidak didukung.'))));
    }

    async function record(forMotion) {
      const withAudio = S.out.audio !== 'none', rc = pickRecorder(withAudio);
      if (!rc || !cv.captureStream) throw new Error('Browser ini belum mendukung perekaman video. Coba Chrome atau Safari terbaru.');
      if (forMotion && rc.ext !== 'mp4') throw new Error('Motion Photo butuh perekaman MP4. Perbarui Chrome, atau pakai Simpan Video Live.');
      let ac = null, node = null, stream = null, canvas = null;
      const bar = $('#rxlv-bar');
      try {
        if (withAudio) { const AC = window.AudioContext || window.webkitAudioContext; ac = new AC(); ac.resume(); }
        say('Menyiapkan…');
        const buffer = withAudio ? await loadAudio(ac) : null;
        canvas = await exportCanvas(); const D = S.out.dur;
        /* kanvas ditempel di luar layar: sebagian browser tidak merekam kanvas yang lepas */
        canvas.style.cssText = 'position:fixed;left:-99999px;top:0'; document.body.appendChild(canvas);
        draw(canvas, 0, false);
        const cover = await toBlob(canvas, 'image/jpeg', .94);
        stream = canvas.captureStream(30);
        if (buffer) {
          const dest = ac.createMediaStreamDestination(), gain = ac.createGain();
          node = ac.createBufferSource(); node.buffer = buffer; node.loop = true; node.connect(gain); gain.connect(dest);
          gain.gain.setValueAtTime(1, ac.currentTime + Math.max(0, D - .8)); gain.gain.linearRampToValueAtTime(0, ac.currentTime + D);
          stream.addTrack(dest.stream.getAudioTracks()[0]);
        }
        const rec = new MediaRecorder(stream, { mimeType: rc.mime, videoBitsPerSecond: S.out.res >= 1080 ? 12e6 : 7e6 });
        const chunks = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        const stopped = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = () => no(new Error('Perekaman gagal. Coba kualitas 720p.')); });
        bar.hidden = false; rec.start(500); if (node) node.start(0, Math.min(S.out.audioAt, Math.max(0, buffer.duration - 1)));
        const t0 = performance.now(); let interrupted = false;
        await new Promise(done => {
          const frame = () => {
            const t = (performance.now() - t0) / 1000;
            if (document.hidden || !root.isConnected) { interrupted = true; return done(); }
            if (t >= D) return done();
            draw(canvas, t, false);
            bar.firstChild.style.width = (t / D * 100) + '%'; say(`Merekam… ${Math.ceil(D - t)} dtk lagi`);
            requestAnimationFrame(frame);
          };
          frame();
          document.addEventListener('visibilitychange', () => { if (document.hidden) { interrupted = true; done(); } }, { once: true });
        });
        rec.stop(); await stopped;
        if (interrupted) throw new Error('Perekaman terhenti karena layar ditinggalkan. Ulangi dan biarkan tetap terbuka.');
        const video = new Blob(chunks, { type: rc.type });
        if (!video.size) throw new Error('Video kosong. Coba lagi.');
        return { video, cover, ext: rc.ext };
      } finally {
        bar.hidden = true; bar.firstChild.style.width = '0';
        if (node) { try { node.stop(); } catch (e) { /* sudah berhenti */ } }
        if (stream) stream.getTracks().forEach(t => t.stop());
        if (ac) ac.close();
        if (canvas) canvas.remove();
        renderer.forget(); dirty = true;
      }
    }

    async function doExport(kind) {
      if (busy) return;
      busy = true; audio.pause();
      const buttons = $$('.rxlv-exp button'); buttons.forEach(b => b.disabled = true);
      try {
        if (kind === 'png') {
          say('Membuat foto…');
          const c = await exportCanvas(); draw(c, 0, false);
          const blob = await toBlob(c, 'image/png'); renderer.forget();
          say('Foto PNG siap.'); await save(blob, 'ryntax-foto-live-' + stamp() + '.png');
        } else {
          const r = await record(kind === 'motion');
          if (kind === 'motion') { const m = await makeMotionPhoto(r.cover, r.video); say('Motion Photo siap.'); await save(m, 'MVIMG_' + stamp() + '.jpg'); }
          else { say('Video Live siap (' + r.ext.toUpperCase() + ').'); await save(r.video, 'ryntax-foto-live-' + stamp() + '.' + r.ext); }
        }
      } catch (e) { say(e.message || 'Ekspor gagal.', true); }
      busy = false; dirty = true; buttons.forEach(b => b.disabled = false);
    }

    /* ---------- aksi tombol ---------- */
    const actions = {
      goexport() { tool = ''; sync(); openTab('out'); $('.rxlv-tabs').scrollIntoView({ behavior: 'smooth', block: 'start' }); },
      pickphoto() { $('#rxlv-photo').click(); },
      pickcover() { $('#rxlv-cover').click(); },
      anim(b) { running = !running; b.textContent = running ? 'Jeda gerak' : 'Gerakkan'; dirty = true; },
      listen() { listen((sel() || {}).track); },
      trend() { search('/api/ryntax-music?trending=1', 'Memuat trending…'); },
      typeown() { openTab('card'); const i = $('input[data-c=title]'); i.focus(); i.select(); },
      add() { if (S.cards.length >= MAX_CARDS) return; const n = S.cards.length, c = newCard(n + 1, { x: .5, y: .5, w: .34, rz: n % 2 ? 7 : -7, ry: n % 2 ? -16 : 16, rx: 4 }, n); S.cards.push(c); selected = c.uid; },
      dup() { const c = sel(); if (!c || S.cards.length >= MAX_CARDS) return say(`Maksimal ${MAX_CARDS} kartu.`, true); const d = Object.assign({}, c, { uid: newCard(0, {}, 0).uid, x: clamp(c.x + .08, 0, 1), y: clamp(c.y + .06, 0, 1) }); S.cards.push(d); selected = d.uid; },
      front() { const c = sel(); if (!c) return; c.behind = false; S.cards.push(S.cards.splice(S.cards.indexOf(c), 1)[0]); say(mask ? 'Kartu dipindah ke depan karakter.' : 'Kartu dipindah ke lapisan paling atas.'); },
      back() {
        const c = sel(); if (!c) return; c.behind = true; S.cards.unshift(S.cards.splice(S.cards.indexOf(c), 1)[0]);
        if (mask) return say('Kartu dipindah ke belakang karakter.');
        actions.subject(); say('Agar kartu ada di belakang karakter, tandai dulu karakternya: ketuk Lingkari lalu gambar mengelilinginya.', true);
      },
      subject() { openTab('photo'); $('[data-pane=photo]').scrollTop = 0; say('Pilih Deteksi otomatis, atau Lingkari karakternya sendiri.'); },
      auto() { autoMask(); },
      undo() { if (history.length) restoreMask(history.pop()).then(saveMask); },
      clearmask() { snapshot(); mask = null; maskChanged(); saveMask(); },
      done() { tool = ''; lasso = null; dirty = true; say(mask ? 'Karakter sekarang di depan kartu.' : 'Belum ada area yang ditandai.', !mask); },
      del() { S.cards = S.cards.filter(c => c.uid !== selected); selected = S.cards.length ? S.cards[S.cards.length - 1].uid : null; audio.pause(); },
      video() { doExport('video'); }, motion() { doExport('motion'); }, png() { doExport('png'); },
      reset() {
        if (!window.confirm('Hapus semua pengaturan dan foto, lalu mulai dari awal?')) return;
        S = defaults(); selected = S.cards[0].uid; photo = demoPhoto(); photoId = 'demo'; DB.set('photo', ''); dropMask(); audio.pause(); say('Studio dikembalikan ke awal.');
      }
    };

    root.querySelector('.rxlv').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.closest('form')) return;
      const d = b.dataset;
      if (busy && !d.tab) return;
      if (d.tab) { if (d.tab !== 'photo' && tool) { tool = ''; lasso = null; dirty = true; sync(); } return openTab(d.tab); }
      if (d.use !== undefined) return useTrack(results[+d.use]);
      if (d.hear !== undefined) return listen(results[+d.hear]);
      if (d.get !== undefined) {
        const t = results[+d.get], a = document.createElement('a');
        a.href = '/api/ryntax-music?proxy=1&download=' + encodeURIComponent(t.id); a.download = (t.title || 'lagu') + '.mp3';
        say('Meminta unduhan sesuai izin sumber lagu…'); document.body.appendChild(a); a.click(); a.remove(); return;
      }
      if (d.sel) return select(d.sel);
      if (d.tool) { tool = tool === d.tool ? '' : d.tool; lasso = null; dirty = true; sync(); if (tool) say(tool === 'lasso' ? 'Gambar garis mengelilingi karakter di pratinjau, lalu angkat jari.' : 'Usap pada pratinjau. Area merah = berada di depan kartu.'); return; }
      if (d.tpl) applyTemplate(d.tpl);
      else if (d.tone) S.style.tone = d.tone;
      else if (d.filter) { const { name, ...f } = FILTERS[d.filter]; Object.assign(S.photo, f, { filter: d.filter }); }
      else if (d.color) S.spark.color = d.color;
      else if (d.ratio) S.out.ratio = d.ratio;
      else if (d.dur) { S.out.dur = +d.dur; clock = 0; }
      else if (d.res) S.out.res = +d.res;
      else if (d.c === 'liked') { const c = sel(); if (c) c.liked = !c.liked; }
      else if (d.a && actions[d.a]) actions[d.a](b);
      else return;
      sync(); persist();
    });

    root.querySelector('.rxlv').addEventListener('input', e => {
      const el = e.target;
      if (el.dataset.k) {
        const v = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
        setPath(el.dataset.k, v);
        if (/^photo\.(bright|contrast|sat|warm|vig|fade)$/.test(el.dataset.k)) { S.photo.filter = ''; $$('[data-filter]').forEach(b => b.classList.remove('on')); }
        if (el.type === 'range') show(el);
        if (el.tagName === 'SELECT') sync();
        persist();
      } else if (el.dataset.c) { const c = sel(); if (c) { c[el.dataset.c] = el.value; persist(); } }
    });

    $('#rxlv-form').addEventListener('submit', e => {
      e.preventDefault();
      const q = $('#rxlv-q').value.trim(); if (!q) return say('Ketik judul lagu atau penyanyi dulu.', true);
      search('/api/ryntax-music?type=all&q=' + encodeURIComponent(q), 'Mencari musik…');
    });

    /* ---------- geser & cubit di pratinjau ---------- */
    const pointers = new Map(); let drag = null;
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * cv.width, y: (e.clientY - r.top) / r.height * cv.height }; };
    const inside = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
    function startDrag() {
      const pts = Array.from(pointers.values());
      if (!pts.length) { drag = null; return; }
      if (pts.length >= 2 && drag && drag.kind === 'card') {
        const [a, b] = pts, c = sel();
        drag = { kind: 'pinch', d: Math.hypot(b.x - a.x, b.y - a.y) || 1, an: Math.atan2(b.y - a.y, b.x - a.x), w: c.w, rz: c.rz };
      } else if (drag && drag.kind === 'pinch') drag = null;
    }
    cv.addEventListener('pointerdown', e => {
      if (busy) return;
      const p = pos(e);
      if (tool && pointers.size) return; /* saat menandai, satu jari saja */
      pointers.set(e.pointerId, p);
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* pointer sintetis */ }
      if (tool) {
        snapshot(); if (!mask) mask = newMask();
        if (tool === 'lasso') { lasso = [p]; drag = { kind: 'lasso' }; } else { drag = { kind: 'paint', p }; stroke(p, p); }
        dirty = true; return;
      }
      if (pointers.size > 1) return startDrag();
      const cap = S.caption, box = hit.capBox;
      if (box && Math.abs(p.x - cap.x * cv.width) < box.w / 2 + 12 && Math.abs(p.y - cap.y * cv.height) < box.h) { drag = { kind: 'cap', p, x: cap.x, y: cap.y }; return; }
      for (let i = hit.polys.length - 1; i >= 0; i--) {
        if (S.cards[i] && inside(p, hit.polys[i])) { const c = S.cards[i]; select(c.uid); drag = { kind: 'card', p, x: c.x, y: c.y }; return; }
      }
      drag = { kind: 'photo', p, x: S.photo.px, y: S.photo.py };
    });
    cv.addEventListener('pointermove', e => {
      if (!pointers.has(e.pointerId) || !drag) return;
      const p = pos(e); pointers.set(e.pointerId, p);
      if (drag.kind === 'lasso') { if (lasso) lasso.push(p); dirty = true; return; }
      if (drag.kind === 'paint') { stroke(drag.p, p); drag.p = p; return; }
      if (drag.kind === 'pinch') {
        const [a, b] = Array.from(pointers.values()), c = sel(); if (!b || !c) return;
        c.w = +clamp(drag.w * Math.hypot(b.x - a.x, b.y - a.y) / drag.d, .18, .8).toFixed(3);
        c.rz = Math.round(clamp(drag.rz + (Math.atan2(b.y - a.y, b.x - a.x) - drag.an) * 180 / Math.PI, -45, 45));
      } else {
        const dx = (p.x - drag.p.x) / cv.width, dy = (p.y - drag.p.y) / cv.height;
        const target = drag.kind === 'card' ? sel() : drag.kind === 'cap' ? S.caption : null;
        if (target) { target.x = +clamp(drag.x + dx, 0, 1).toFixed(4); target.y = +clamp(drag.y + dy, 0, 1).toFixed(4); }
        else {
          const iw = photo.naturalWidth || photo.width, ih = photo.naturalHeight || photo.height;
          const sc = Math.max(cv.width / iw, cv.height / ih) * S.photo.zoom, ox = (iw * sc - cv.width) / 2, oy = (ih * sc - cv.height) / 2;
          if (ox > 1) S.photo.px = +clamp(drag.x + (p.x - drag.p.x) / ox, -1, 1).toFixed(3);
          if (oy > 1) S.photo.py = +clamp(drag.y + (p.y - drag.p.y) / oy, -1, 1).toFixed(3);
        }
      }
      dirty = true;
    });
    const end = e => {
      if (!pointers.delete(e.pointerId)) return;
      if (drag && (drag.kind === 'lasso' || drag.kind === 'paint')) { if (drag.kind === 'lasso') fillLasso(); lasso = null; drag = null; dirty = true; saveMask(); return; }
      startDrag(); if (!pointers.size) { sync(); persist(); } };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

    const io = window.IntersectionObserver ? new IntersectionObserver(es => { visible = es[0].isIntersecting; dirty = true; }) : null;
    if (io) io.observe(cv);
    const watch = setInterval(() => { if (!root.isConnected) destroy(); else if (!cv.offsetParent) audio.pause(); }, 700);

    function destroy() {
      if (!alive) return;
      alive = false; clearInterval(watch); if (io) io.disconnect();
      audio.pause(); audio.removeAttribute('src'); renderer.destroy();
      if (active && active.destroy === destroy) active = null;
    }
    active = { destroy };

    /* ---------- init ---------- */
    sync(); previewSize(); hit = draw(cv, 0, true);
    (async () => {
      const [saved, savedPhoto, savedMask] = await Promise.all([DB.get('state'), DB.get('photo'), DB.get('mask')]);
      if (!alive) return;
      if (saved && saved.v === 3) {
        const d = defaults();
        Object.keys(d).forEach(k => { if (k === 'cards') d.cards = saved.cards || d.cards; else if (d[k] && typeof d[k] === 'object') Object.assign(d[k], saved[k]); else if (saved[k] !== undefined) d[k] = saved[k]; });
        if (d.out.audio === 'file') d.out.audio = 'none';
        S = d; selected = S.cards[0] ? S.cards[0].uid : null;
      }
      if (savedPhoto) { const im = await loadImg(savedPhoto); if (im && alive) { photo = im; photoId = 'saved'; } }
      if (savedMask) await restoreMask(savedMask);
      ready = true; dirty = true; sync();
      say(savedPhoto ? 'Proyek terakhir dimuat.' : 'Mulai dengan "Ganti foto", lalu isi lagu di tab Lagu.');
    })();
    requestAnimationFrame(loop);

    /* Handle untuk QA */
    window.RXLStudio = { get state() { return S; }, useTrack, root };
  }

  registerTool({
    id: 'ryntax-live-music-studio',
    name: 'Foto Live Music',
    category: 'Media',
    badge: 'NEW',
    description: 'Buat poster foto live: kartu musik kaca 3D melayang dengan kilau bintang di atas foto Anda, lalu simpan sebagai video, Motion Photo, atau PNG.',
    keywords: 'foto live music ryntax kartu musik kaca glassmorphism cari lagu poster musik video motion photo wallpaper kilau editor foto',
    icon: ICON.music,
    mount
  });
})();
