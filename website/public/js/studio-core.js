/* =====================================================================
   RIXALYS STUDIO — js/studio-core.js
   Helper bersama untuk tool foto (studio-foto.js) dan video (studio-video.js).
   Memakai kelas UI bawaan (.field, .btn, .btn-primary). Tidak memuat pustaka
   apa pun sampai tool benar-benar dipakai.
   ===================================================================== */
(function () {
  'use strict';
  const S = window.RxStudio = {};

  function css() {
    if (document.getElementById('st-css')) return;
    const s = document.createElement('style'); s.id = 'st-css';
    s.textContent = '.st{display:flex;flex-direction:column;gap:12px}.st [hidden]{display:none!important}' +
      '.st-l{display:block;font-size:.85rem;font-weight:600;margin-bottom:6px}.st .field{width:100%;box-sizing:border-box}' +
      '.st input[type=color]{height:44px;padding:5px;cursor:pointer}' +
      '.st-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}.st-acts{display:flex;flex-wrap:wrap;gap:8px}' +
      '.st-view{max-width:100%;max-height:60vh;display:block;margin:0 auto;border-radius:14px;border:1px solid rgba(127,127,127,.3)}' +
      '.st-chk{background:repeating-conic-gradient(#888 0 25%,#aaa 0 50%) 0 0/16px 16px}' +
      '.st-bar{height:8px;border-radius:99px;background:rgba(127,127,127,.25);overflow:hidden}.st-bar i{display:block;height:100%;width:0;background:#9ea2a7;transition:width .2s}' +
      '.st-msg{font-size:.88rem;font-weight:600;line-height:1.5;margin:0;white-space:pre-line}.st-msg:empty{display:none}' +
      '.st-note{font-size:.76rem;opacity:.7;line-height:1.5;margin:0}.st input[type=range]{width:100%;accent-color:#8a8e94}.st button:disabled{opacity:.5;cursor:wait}';
    document.head.appendChild(s);
  }

  S.esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  S.field = (label, html) => '<label style="display:block"><span class="st-l">' + label + '</span>' + html + '</label>';
  S.select = (id, label, opts, sel) => S.field(label, '<select class="field" data-k="' + id + '">' + opts.map(([v, t]) => '<option value="' + v + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + t + '</option>').join('') + '</select>');
  S.range = (id, label, min, max, val) => S.field(label, '<input type="range" data-k="' + id + '" min="' + min + '" max="' + max + '" value="' + val + '">');
  S.input = (id, label, type, val, extra) => S.field(label, '<input class="field" type="' + type + '" data-k="' + id + '" value="' + S.esc(val) + '" ' + (extra || '') + '>');
  S.file = (id, label, accept) => S.field(label, '<input class="field" type="file" data-k="' + id + '" accept="' + accept + '">');
  S.btn = (id, text, primary) => '<button type="button" class="btn' + (primary ? ' btn-primary' : '') + '" data-k="' + id + '">' + text + '</button>';

  /* Kerangka tool: isi + bilah progres + pesan status */
  S.ui = function (root, html) {
    css();
    root.innerHTML = '<div class="st">' + html + '<div class="st-bar" hidden><i></i></div><p class="st-msg" aria-live="polite"></p></div>';
    const box = root.firstChild, bar = box.querySelector('.st-bar'), msg = box.querySelector('.st-msg');
    let busy = false;
    const ui = {
      box, el: k => box.querySelector('[data-k="' + k + '"]'), val: k => ui.el(k).value,
      alive: () => box.isConnected,
      say(t, bad) { msg.textContent = t || ''; msg.style.color = bad ? '#f08080' : ''; },
      progress(p) { bar.hidden = p == null; if (p != null) bar.firstChild.style.width = Math.round(Math.min(1, Math.max(0, p)) * 100) + '%'; },
      /* jalankan pekerjaan: tombol dikunci agar tidak ada permintaan ganda (hemat biaya API) */
      async run(fn) {
        if (busy) return; busy = true;
        const btns = Array.from(box.querySelectorAll('button, input[type=file]')).filter(b => !b.disabled);
        btns.forEach(b => { b.disabled = true; });
        try { await fn(); }
        catch (e) { console.error('[studio]', e); ui.say((e && e.message) || 'Proses gagal.', true); }
        finally { busy = false; btns.forEach(b => { b.disabled = false; }); ui.progress(null); }
      },
      on(k, ev, fn) { const n = ui.el(k); if (n) n.addEventListener(ev, fn); }
    };
    return ui;
  };
  S.need = (v, m) => { if (!v) throw new Error(m || 'Pilih berkas dulu.'); return v; };
  S.tick = () => new Promise(r => setTimeout(r, 0));
  S.base = f => String((f && f.name) || 'file').replace(/\.[^.]+$/, '').replace(/[^\w\- ]+/g, '_').slice(0, 60) || 'file';
  S.size = b => b >= 1048576 ? (b / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';

  S.save = function (blob, name) {
    if (window.RxSave) return window.RxSave.save(blob, name);
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 10000);
  };

  S.canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  /* File gambar -> canvas (orientasi EXIF diterapkan browser). Sisi terpanjang dibatasi agar aman di Android. */
  S.image = function (file, max) {
    return new Promise((ok, no) => {
      const u = URL.createObjectURL(file), i = new Image();
      i.onload = () => { URL.revokeObjectURL(u); const k = Math.min(1, (max || 3000) / Math.max(i.naturalWidth, i.naturalHeight)); const c = S.canvas(i.naturalWidth * k, i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c); };
      i.onerror = () => { URL.revokeObjectURL(u); no(new Error('Gambar tidak bisa dibaca. Gunakan JPG, PNG, atau WebP.')); };
      i.src = u;
    });
  };
  S.shrink = (c, max) => { const k = Math.min(1, max / Math.max(c.width, c.height)); if (k === 1) return c; const o = S.canvas(c.width * k, c.height * k); o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); return o; };
  S.flat = (c, color) => { const o = S.canvas(c.width, c.height), x = o.getContext('2d'); x.fillStyle = color || '#fff'; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, 0, 0); return o; };
  S.blob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => !b ? no(new Error('Gagal membuat gambar (memori tidak cukup?).')) : b.type !== type ? no(new Error('Format ini tidak didukung perangkat. Pilih JPG.')) : ok(b), type, q));
  S.show = (view, c) => { view.width = c.width; view.height = c.height; view.getContext('2d').drawImage(c, 0, 0); view.hidden = false; };

  /* Kompres ke batas byte: cari kualitas tertinggi; bila kualitas minimum masih kebesaran, perkecil dimensi. */
  S.fit = async function (src, maxBytes, type) {
    let c = src;
    for (let round = 0; round < 14; round++) {
      let lo = 0.35, hi = 0.95, best = null, q = 0;
      const top = await S.blob(c, type, hi);
      if (top.size <= maxBytes) return { blob: top, width: c.width, height: c.height, quality: hi };
      const low = await S.blob(c, type, lo);
      if (low.size <= maxBytes) {
        best = low; q = lo;
        for (let i = 0; i < 6; i++) { const mid = (lo + hi) / 2, b = await S.blob(c, type, mid); if (b.size <= maxBytes) { best = b; q = mid; lo = mid; } else hi = mid; }
        return { blob: best, width: c.width, height: c.height, quality: q };
      }
      const k = Math.min(0.9, Math.max(0.4, Math.sqrt(maxBytes / low.size) * 0.95));
      if (c.width * k < 16 || c.height * k < 16) break;
      const next = S.canvas(c.width * k, c.height * k); next.getContext('2d').drawImage(src, 0, 0, next.width, next.height); c = next;
    }
    throw new Error('Target terlalu kecil untuk gambar ini. Naikkan batas KB.');
  };

  /* Panggilan API AI dengan token akun */
  S.api = async function (url, opt) {
    const sb = window.RYNTAX_SUPABASE;
    let token = '';
    try { const r = await sb.auth.getSession(); token = r.data.session.access_token; } catch (e) { /* belum masuk */ }
    if (!token) throw new Error('Masuk ke akun Rixalys dulu untuk memakai fitur AI.');
    let res;
    try { res = await fetch(url, { ...opt, headers: { ...(opt.headers || {}), Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(65000) }); }
    catch (e) { throw new Error('Tidak bisa terhubung ke server. Periksa internet lalu coba lagi.'); }
    let data = null; try { data = await res.json(); } catch (e) { /* bukan JSON */ }
    if (!res.ok || !data) throw Object.assign(new Error((data && data.message) || 'Server menolak permintaan (HTTP ' + res.status + ').'), { status: res.status, data });
    return data;
  };

  S.script = (src, ok) => new Promise((done, no) => {
    if (ok()) return done();
    const s = document.createElement('script'); s.src = src; s.crossOrigin = 'anonymous';
    s.onload = () => ok() ? done() : no(new Error('Pustaka gagal dimuat.'));
    s.onerror = () => { s.remove(); no(new Error('Pustaka gagal dimuat. Periksa internet lalu coba lagi.')); };
    document.head.appendChild(s);
  });
})();
