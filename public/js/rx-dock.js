/* Dock kaca Ryntax Music: pemutar mini + navigasi, menciut saat digulir ke bawah */
(function () {
  'use strict';
  var q = function (s) { return document.querySelector(s); };
  var I = function (p) { return '<svg viewBox="0 0 24 24">' + p + '</svg>'; };
  var IC = {
    home: I('<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>'), lib: I('<path d="M9 18V4l8 3M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"/>'),
    me: I('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 16-5 16 0"/>'), tools: I('<path d="M4 8h16v12H4zM9 8V4h6v4M4 13h16"/>'),
    lead: I('<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H3c0 3 2 5 4 5M17 6h4c0 3-2 5-4 5M12 14v6M8 20h8"/>'),
    chat: I('<path d="M4 5h16v11H9l-5 4z"/>'),
    search: I('<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>'), heart: I('<path d="M12 21C-4 11 6-1 12 7c6-8 16 4 0 14z"/>'),
    next: I('<path d="M3 5l9 7-9 7zM12 5l9 7-9 7z"/>')
  };
  function btn(k, label, teks) { return '<button type="button" data-d="' + k + '" aria-label="' + label + '">' + IC[k] + (teks ? '<span>' + label + '</span>' : '') + '</button>'; }
  var d = document.createElement('div'); d.id = 'rx-dock';
  d.innerHTML = '<div class="dk-player"><button type="button" data-d="open" aria-label="Buka pemutar"><i class="dk-cv"></i><span><b></b><small></small></span></button>' +
    btn('heart', 'Suka') + '<button type="button" data-d="pp" aria-label="Putar atau jeda"></button>' + btn('next', 'Berikutnya') + '</div>' +
    '<nav class="dk-nav"><i class="dk-pil"></i>' + btn('home', 'Beranda', 1) + btn('tools', 'Tools', 1) + btn('lead', 'Leaderboard', 1) + btn('chat', 'Chat', 1) + btn('me', 'Profil', 1) + '</nav>' + btn('search', 'Cari');
  var KE = { home: 'home', tools: 'tools', lead: 'leaderboard', chat: 'chat', me: 'profile' };
  var HAL = { search: 'tools', rewards: 'lead', community: 'chat', profile: 'me', home: 'home' };
  var URUT = ['home', 'tools', 'lead', 'chat', 'me'];
  function klik(s) { var e = q(s); if (e) e.click(); }
  function buka(t, sub) { klik('.rm-tabs [data-tab="' + t + '"]'); if (sub) setTimeout(function () { klik('.rm-subs [data-tab="' + sub + '"]'); }, 80); window.scrollTo(0, 0); }
  d.addEventListener('click', function (e) {
    var b = e.target.closest('[data-d]'); if (!b) return;
    var k = b.dataset.d;
    if (d.classList.contains('kecil') && b.parentNode.className === 'dk-nav') { d.classList.remove('kecil'); return; }
    if (k === 'open') klik('.rm-mini .rm-mnow');
    else if (k === 'heart') klik('.rm-mini [data-c="like"]');
    else if (k === 'pp') klik('.rm-mini [data-c="pp"]');
    else if (k === 'next') klik('.rm-mini [data-c="next"]');
    else if (k === 'search') { var c = q('#rx-cari'); if (c) c.click(); }
    else klik('.rx-bnav:not(#rx-mnav) [data-rx="' + KE[k] + '"]');
    d.classList.remove('kecil'); setTimeout(sync, 60); setTimeout(sync, 300);
  });
  /* Pustaka & akun musik dibuka dari bagian atas Beranda */
  document.addEventListener('click', function (e) {
    var m = e.target.closest('[data-salam]'); if (!m) return;
    if (m.dataset.salam === 'lib') buka('library', 'liked'); else buka('library', 'profile');
  });
  function set(el, html) { if (el && el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } }
  function sync() {
    var musik = document.body.classList.contains('rx-music-view'), hal = q('.page.active');
    var tab = musik ? 'home' : HAL[hal ? hal.id.replace(/-page$/, '') : ''];
    d.hidden = !tab; document.body.classList.toggle('rx-dock-on', !!tab); if (!tab) return;
    d.dataset.tab = tab;
    var t = q('.rm-mini .rm-t'), a = q('.rm-mini .rm-a'), c = q('.rm-mini .rm-mcv'), p = q('.rm-mini .rm-mpp'), l = q('.rm-mini [data-c="like"]');
    var ada = !!(t && t.textContent) && (musik || t.textContent !== 'Belum ada lagu');
    d.classList.toggle('tanpa-lagu', !ada);
    if (ada) {
      set(d.querySelector('b'), t.innerHTML); set(d.querySelector('small'), a ? a.innerHTML : '');
      set(d.querySelector('.dk-cv'), c ? c.innerHTML : ''); d.querySelector('.dk-cv').style.cssText = c ? c.style.cssText : '';
      set(d.querySelector('[data-d="pp"]'), p ? p.innerHTML : '');
      d.querySelector('[data-d="heart"]').classList.toggle('suka', !!l && (l.classList.contains('on') || l.getAttribute('aria-pressed') === 'true'));
    }
    d.querySelectorAll('.dk-nav button').forEach(function (b) { b.classList.toggle('aktif', b.dataset.d === tab); });
    d.querySelector('.dk-pil').style.transform = 'translateX(' + URUT.indexOf(tab) * 100 + '%)';
  }
  var lastY = 0;
  window.addEventListener('scroll', function (e) {
    var s = e.target === document ? document.scrollingElement : e.target;
    if (!s || d.hidden || d.contains(s) || s.scrollHeight - s.clientHeight < 200) return;
    var y = s.scrollTop;
    if (Math.abs(y - lastY) < 8) return;
    d.classList.toggle('kecil', y > lastY && y > 60); lastY = y;
  }, true);
  /* Tombol cari di navbar atas: Beranda, Tools, Leaderboard, Chat, Profil */
  var c = document.createElement('button'); c.type = 'button'; c.id = 'rx-cari'; c.setAttribute('aria-label', 'Cari'); c.innerHTML = IC.search;
  c.onclick = function () {
    if (document.body.classList.contains('rx-music-view')) { buka('results'); return; }
    window.showPage('search');
    setTimeout(function () { var i = q('#search-input'); if (i) i.focus(); }, 250);
  };
  function taruhCari() {
    var musik = document.body.classList.contains('rx-music-view'), hal = q('.page.active');
    var id = hal ? hal.id.replace(/-page$/, '') : '', top = q('header.rx-top');
    var induk = musik || !top ? document.body : top;
    if (c.parentNode !== induk) induk.appendChild(c);
    c.hidden = !(musik || ['search', 'rewards', 'community', 'profile'].indexOf(id) > -1);
    c.className = induk === document.body ? 'melayang' : '';
  }
  taruhCari(); setInterval(taruhCari, 300);
  document.body.appendChild(d); sync(); setInterval(sync, 400);
})();
