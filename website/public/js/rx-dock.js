/* Dock kaca Rixalys Music: pemutar mini + navigasi, menciut saat digulir ke bawah */
(function () {
  'use strict';
  var q = function (s) { return document.querySelector(s); };
  var I = function (p) { return '<svg viewBox="0 0 24 24">' + p + '</svg>'; };
  var IC = {
    game: I('<path d="M7 8h10a5 5 0 0 1 4 8c-2 3-4 0-6-1H9c-2 1-4 4-6 1a5 5 0 0 1 4-8zM7 11v3M5.5 12.5h3M16 12h.01"/>'), home: I('<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>'), lib: I('<path d="M9 18V4l8 3M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"/>'),
    me: I('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 16-5 16 0"/>'), tools: I('<path d="M4 8h16v12H4zM9 8V4h6v4M4 13h16"/>'),
    lead: I('<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H3c0 3 2 5 4 5M17 6h4c0 3-2 5-4 5M12 14v6M8 20h8"/>'),
    chat: I('<path d="M4 5h16v11H9l-5 4z"/>'),
    coll: I('<rect width="8" height="18" x="3" y="3" rx="1"/><path d="M7 3v18"/><path d="M20.4 18.9c.2.5-.1 1.1-.6 1.3l-1.9.7c-.5.2-1.1-.1-1.3-.6L11.1 5.1c-.2-.5.1-1.1.6-1.3l1.9-.7c.5-.2 1.1.1 1.3.6Z"/>'),
    search: I('<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>'), heart: I('<path d="M12 21C-4 11 6-1 12 7c6-8 16 4 0 14z"/>'),
    next: I('<path d="M3 5l9 7-9 7zM12 5l9 7-9 7z"/>')
  };
  function btn(k, label, teks) { return '<button type="button" data-d="' + k + '" aria-label="' + label + '">' + IC[k] + (teks ? '<span>' + label + '</span>' : '') + '</button>'; }
  var d = document.createElement('div'); d.id = 'rx-dock';
  d.innerHTML = '<div class="dk-player"><button type="button" data-d="open" aria-label="Buka pemutar"><i class="dk-cv"></i><span><b></b><small></small></span></button>' +
    btn('heart', 'Suka') + '<button type="button" data-d="pp" aria-label="Putar atau jeda"></button>' + btn('next', 'Berikutnya') + '</div>' +
    '<nav class="dk-nav"><i class="dk-pil"></i>' + btn('home', 'Beranda', 1) + btn('game', 'Game', 1) + btn('lead', 'Leaderboard', 1) + btn('me', 'Profil', 1) + '</nav>' + btn('coll', 'Collection');
  var KE = { home: 'home', tools: 'tools', lead: 'leaderboard', me: 'profile' };
  var HAL = { search: 'tools', rewards: 'lead', profile: 'me', home: 'home', collection: 'coll' };
  var URUT = ['home', 'game', 'lead', 'me'];
  function klik(s) { var e = q(s); if (e) e.click(); }
  function buka(t, sub) { klik('.rm-tabs [data-tab="' + t + '"]'); if (sub) setTimeout(function () { klik('.rm-subs [data-tab="' + sub + '"]'); }, 80); window.scrollTo(0, 0); }
  d.addEventListener('click', function (e) {
    var b = e.target.closest('[data-d]'); if (!b) return;
    var k = b.dataset.d;
    if (d.classList.contains('kecil') && b.parentNode.className === 'dk-nav') { d.classList.remove('kecil'); return; }
    var tg = window.RyntaxTogether && RyntaxTogether.dock && RyntaxTogether.dock();
    if (tg && /^(open|heart|pp|next)$/.test(k)) RyntaxTogether.act(k);
    else if (k === 'open') klik('.rm-mini .rm-mnow');
    else if (k === 'heart') klik('.rm-mini [data-c="like"]');
    else if (k === 'pp') klik('.rm-mini [data-c="pp"]');
    else if (k === 'next') klik('.rm-mini [data-c="next"]');
    else if (k === 'coll') { if (window.RxCollection) window.RxCollection.open(); }
    else if (k === 'game') { if (window.RT) window.RT.nav.go('game'); }
    else klik('.rx-bnav:not(#rx-mnav) [data-rx="' + KE[k] + '"]');
    d.classList.remove('kecil'); setTimeout(sync, 60); setTimeout(sync, 300);
  });
  function set(el, html) { if (el && el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } }
  function sync() {
    var musik = document.body.classList.contains('rx-music-view'), hal = q('.page.active');
    var id = hal ? hal.id.replace(/-page$/, '') : '';
    /* Global Chat, Game, Together, Toko: hanya pemutar musik, menempel di paling bawah */
    var penuh = !musik && /^(community|game|together|shop)$/.test(id);
    d.classList.toggle('hanya-pemutar', penuh); if (penuh) d.classList.remove('kecil');
    var tab = musik ? 'home' : penuh ? 'hub' : HAL[id];
    d.hidden = !tab; document.body.classList.toggle('rx-dock-on', !!tab); if (!tab) return;
    d.dataset.tab = tab;
    var t = q('.rm-mini .rm-t'), a = q('.rm-mini .rm-a'), c = q('.rm-mini .rm-mcv'), p = q('.rm-mini .rm-mpp'), l = q('.rm-mini [data-c="like"]');
    var ada = !!(t && t.textContent) && (musik || t.textContent !== 'Belum ada lagu');
    var tg = window.RyntaxTogether && RyntaxTogether.dock && RyntaxTogether.dock();
    d.classList.toggle('together', !!tg); d.classList.toggle('tanpa-lagu', !ada && !tg);
    d.querySelector('[data-d="next"]').disabled = !!tg && !tg.canNext;
    if (tg) {
      var teks = function (s) { var x = document.createElement('i'); x.textContent = s; return x.innerHTML; };
      set(d.querySelector('b'), teks(tg.title)); set(d.querySelector('small'), '<em class="dk-chip"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2"/><path d="M8 8a6 6 0 000 8M16 8a6 6 0 010 8M5 5a10 10 0 000 14M19 5a10 10 0 010 14"/></svg>Dengar Bersama · ' + tg.count + '</em>' + teks(tg.artist));
      var pg = d.querySelector('.dk-pg'); if (!pg) { pg = document.createElement('i'); pg.className = 'dk-pg'; d.querySelector('.dk-player').appendChild(pg); }
      pg.style.setProperty('--p', tg.pct + '%');
      var cv = d.querySelector('.dk-cv'); set(cv, ''); cv.style.cssText = tg.cover ? 'background:url("' + tg.cover + '") center/cover' : '';
      set(d.querySelector('[data-d="pp"]'), '<svg viewBox="0 0 24 24"><path style="fill:currentColor" d="' + (tg.playing ? 'M7 5h3v14H7zM14 5h3v14h-3z' : 'M7 5l12 7-12 7z') + '"/></svg>');
      d.querySelector('[data-d="heart"]').classList.toggle('suka', tg.liked);
    }
    if (ada && !tg) {
      set(d.querySelector('b'), t.innerHTML); set(d.querySelector('small'), a ? a.innerHTML : '');
      set(d.querySelector('.dk-cv'), c ? c.innerHTML : ''); d.querySelector('.dk-cv').style.cssText = c ? c.style.cssText : '';
      set(d.querySelector('[data-d="pp"]'), p ? p.innerHTML : '');
      d.querySelector('[data-d="heart"]').classList.toggle('suka', !!l && (l.classList.contains('on') || l.getAttribute('aria-pressed') === 'true'));
    }
    d.querySelectorAll('.dk-nav button').forEach(function (b) { b.classList.toggle('aktif', b.dataset.d === tab); });
    d.querySelector('.dk-pil').style.transform = 'translateX(' + Math.max(0, URUT.indexOf(tab)) * 100 + '%)';
    d.querySelector('.dk-pil').style.opacity = URUT.indexOf(tab) < 0 ? '0' : '';
    var cb = d.querySelector('[data-d="coll"]'); if (cb) cb.classList.toggle('aktif', tab === 'coll');
  }
  var lastY = 0;
  window.addEventListener('scroll', function (e) {
    var s = e.target === document ? document.scrollingElement : e.target;
    if (!s || d.hidden || d.classList.contains('hanya-pemutar') || d.contains(s) || s.scrollHeight - s.clientHeight < 200) return;
    var y = s.scrollTop;
    if (Math.abs(y - lastY) < 8) return;
    d.classList.toggle('kecil', y > lastY && y > 60); lastY = y;
  }, true);
  document.body.appendChild(d); sync(); setInterval(sync, 400);
})();
