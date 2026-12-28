/* =====================================================================
   RIXALYS — TAMPILAN BARU (js/rx-avesa.js)
   Dimuat PALING AKHIR (setelah ryntax-layout.js). Hanya mengubah TAMPILAN:
   Daftar tool (halaman Tools): bagian per kategori + kartu bergambar 2 kolom
   Logika tool, game, auth, database, dan API tidak disentuh.
   ===================================================================== */
(function () {
  'use strict';
  if (window.__rxAvesa) return; window.__rxAvesa = true;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };

  /* ---------- Data kategori (sama dengan daftar di fitur.js) ---------- */
  var CAT = {
    downloader: ['Downloader', 'Downloader'],
    media: ['Media & Hiburan', 'Media'],
    gambar: ['Gambar & Desain', 'Gambar'],
    kreatif: ['Kreatif & Meme', 'Kreatif'],
    dokumen: ['PDF & Dokumen', 'PDF'],
    teks: ['Teks', 'Teks'],
    developer: ['Developer', 'Dev'],
    kalkulator: ['Kalkulator', 'Hitung'],
    keuangan: ['Keuangan', 'Uang'],
    kesehatan: ['Kesehatan', 'Sehat'],
    edukasi: ['Edukasi & Sains', 'Belajar'],
    ibadah: ['Ibadah', 'Ibadah'],
    ai: ['AI', 'AI'],
    info: ['Cek & Info', 'Info'],
    utilitas: ['Utilitas', 'Utilitas']
  };
  var ORDER = ['gambar', 'dokumen', 'media', 'downloader', 'ai', 'kreatif', 'teks', 'edukasi', 'developer', 'kalkulator', 'keuangan', 'kesehatan', 'ibadah', 'info', 'utilitas'];
  var PER_SECTION = 6;      /* kartu per kategori di tab SEMUA */
  var PER_HOME = 4;         /* kartu per kategori di Beranda */

  function labelOf(id) { return (CAT[id] || [id || 'Lainnya'])[0]; }
  function shortOf(id) { return (CAT[id] || [0, id || 'Lainnya'])[1]; }
  function hash(s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function sentence(s) { s = String(s || '').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }
  function allTools() { return (window.tools || []).filter(function (t) { return !t.hidden; }); }

  /* ---------- Kartu ---------- */
  function iconHTML(t) {
    try { if (typeof iconOf === 'function') return iconOf(t); } catch (e) { /* abaikan */ }
    return t.svg ? t.svg : '<i class="' + esc(t.icon || 'fas fa-cube') + '"></i>';
  }
  function rightChip(t) {
    var b = (t.badges || []).filter(function (x) { return x && x !== 'DISEMATKAN'; })[0];
    if (b) return '<span class="av-chip r">' + esc(sentence(b)) + '</span>';
    if (t.hot) return '<span class="av-chip r hot">Hot</span>';
    return '';
  }
  function cardInner(t) {
    var h = hash(t.id || t.name), rot = (h % 15) - 7;
    return '<div class="av-thumb" style="--rot:' + rot + 'deg">' +
        '<span class="av-chip l">' + esc(shortOf(t.category)) + '</span>' + rightChip(t) +
        '<span class="av-tile" aria-hidden="true">' + iconHTML(t) + '</span><span class="av-sub"></span>' +
      '</div>' +
      '<strong class="av-title">' + esc(t.name) + '</strong>' +
      '<span class="av-desc">' + esc(t.desc) + '</span>';
  }
  function gradClass(t) { return 'av-g-' + (CAT[t.category] ? t.category : 'default'); }
  function makeCard(t, onOpen) {
    var c = document.createElement('div');
    c.className = 'av-card ' + gradClass(t);
    c.setAttribute('role', 'button'); c.tabIndex = 0;
    c.setAttribute('aria-label', t.name + '. ' + (t.desc || ''));
    c.innerHTML = cardInner(t);
    c.addEventListener('click', onOpen);
    c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } });
    return c;
  }

  /* ---------- Bagian (judul + jumlah + "Semua ... →") ---------- */
  function makeSection(title, count, allLabel, onAll) {
    var s = document.createElement('section'); s.className = 'av-sec';
    var hd = document.createElement('div'); hd.className = 'av-sec-hd';
    hd.innerHTML = '<h2>' + esc(title) + '</h2><span class="av-count">' + count + '</span>';
    if (onAll) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'av-all';
      b.innerHTML = esc(allLabel) + ' <i class="fas fa-arrow-right"></i>';
      b.addEventListener('click', onAll); hd.appendChild(b);
    }
    var g = document.createElement('div'); g.className = 'av-grid';
    s.appendChild(hd); s.appendChild(g);
    s._grid = g;
    return s;
  }

  /* ---------- Halaman Tools: ubah hasil renderTools menjadi tampilan katalog ---------- */
  var busy = false;
  function lookup() {
    var m = new Map();
    (window.tools || []).forEach(function (t) { if (!m.has(t.name)) m.set(t.name, t); });
    return m;
  }
  function plainTitle(el) {
    var tt = el.querySelector('.tool-title'); if (!tt) return '';
    var c = tt.cloneNode(true);
    c.querySelectorAll('.hot-badge,.stack-count').forEach(function (n) { n.remove(); });
    return c.textContent.replace(/\s+/g, ' ').trim();
  }
  function transformList() {
    if (busy) return;
    var box = $('#tools-container'); if (!box) return;
    if (box.querySelector('.rx-skel-wrap, .sk-wrap')) return;           /* masih skeleton */
    var wrappers = Array.prototype.slice.call(box.querySelectorAll(':scope > .tool-card-wrapper'));
    if (!wrappers.length) return;
    busy = true;
    try {
      var map = lookup();
      var items = [];
      wrappers.forEach(function (w) {
        var t = map.get(plainTitle(w)); if (!t) return;
        items.push({ w: w, t: t });
      });
      var notes = Array.prototype.slice.call(box.querySelectorAll(':scope > div:not(.tool-card-wrapper)'));

      var q = (typeof searchQuery === 'string' ? searchQuery : '').trim();
      var cat = (typeof activeCategory === 'string' ? activeCategory : 'semua');

      /* kartu lama dipakai ulang agar onclick bawaan (openCard) tetap berjalan */
      items.forEach(function (it) {
        var w = it.w, t = it.t;
        w.className = 'tool-card-wrapper av-card no-anim ' + gradClass(t);
        w.setAttribute('role', 'button'); w.tabIndex = 0;
        w.setAttribute('aria-label', t.name + '. ' + (t.desc || ''));
        w.innerHTML = cardInner(t);
        w.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); w.click(); } };
      });

      var frag = document.createDocumentFragment();
      notes.forEach(function (n) { frag.appendChild(n); });

      if (q) {                                                           /* hasil pencarian: kisi datar */
        var gs = document.createElement('div'); gs.className = 'av-grid';
        items.forEach(function (it) { gs.appendChild(it.w); });
        frag.appendChild(gs);
      } else if (cat !== 'semua') {                                      /* satu kategori: semua kartu */
        var sec = makeSection(labelOf(cat), items.length);
        items.forEach(function (it) { sec._grid.appendChild(it.w); });
        frag.appendChild(sec);
      } else {                                                           /* tab SEMUA: per kategori */
        var by = {};
        items.forEach(function (it) { (by[it.t.category] = by[it.t.category] || []).push(it); });
        var ids = Object.keys(by).sort(function (a, b) {
          var ia = ORDER.indexOf(a), ib = ORDER.indexOf(b);
          return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
        });
        ids.forEach(function (id) {
          var list = by[id], more = list.length > PER_SECTION;
          var s = makeSection(labelOf(id), list.length, 'Semua', more ? function () { openCategory(id); } : null);
          list.slice(0, PER_SECTION).forEach(function (it) { s._grid.appendChild(it.w); });
          frag.appendChild(s);
        });
      }
      box.innerHTML = '';
      box.appendChild(frag);
    } finally { busy = false; }
  }
  function openCategory(id) {
    try {
      if (typeof activeCategory !== 'undefined') activeCategory = id;
      if (typeof renderCategories === 'function') renderCategories();
      if (typeof renderTools === 'function') renderTools(true);
      window.scrollTo({ top: 0 });
    } catch (e) { /* abaikan */ }
  }

  /* bungkus renderTools: setiap render ulang otomatis diubah ke tampilan baru */
  function wrapRender() {
    if (typeof window.renderTools !== 'function' || window.renderTools.__av) return;
    var orig = window.renderTools;
    var w = function () { var r = orig.apply(this, arguments); try { transformList(); } catch (e) { console.error('[rx-avesa]', e); } return r; };
    w.__av = true; window.renderTools = w;
    try { renderTools = w; } catch (e) { /* abaikan */ }
  }
  wrapRender();

  function boot() {
    wrapRender();
    var tries = 0, iv = setInterval(function () { tries++; wrapRender(); if (tries > 40) clearInterval(iv); }, 150);
    /* render ulang daftar tool bila sudah tampil sebelum skrip ini terpasang */
    setTimeout(function () { try { if (typeof renderTools === 'function' && $('#tools-container .tool-card-wrapper:not(.av-card)')) renderTools(false); } catch (e) { /* abaikan */ } }, 400);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
