/* Bilah atas: judul halaman saat digulir, judul besar di Beranda */
(function () {
  var NAMES = { home: 'Beranda', profile: 'Profil', search: 'Tools', game: 'Games', music: 'Music', leaderboard: 'Leaderboard', community: 'Chat' };
  function update() {
    var top = document.querySelector('header.rx-top'); if (!top) return;
    var t = top.querySelector('.rx-tb-title');
    if (!t) {
      t = document.createElement('span'); t.className = 'rx-tb-title'; top.appendChild(t);
      var g = document.createElement('button'); g.type = 'button'; g.id = 'rx-tb-gear'; g.className = 'rx-ibtn';
      g.setAttribute('aria-label', 'Pengaturan'); g.innerHTML = '<i class="fas fa-gear rx-g-ic"></i><b>Setelan</b><i class="fas fa-chevron-right rx-g-go"></i>';
      g.onclick = function () { var b = document.querySelector('#profile-page [data-pfact="menu"]'); if (b) b.click(); };
      top.appendChild(g);
      var c = document.createElement('button'); c.type = 'button'; c.id = 'rx-tb-coin';
      c.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#f5b81f"/><circle cx="16" cy="16" r="11" fill="#fbd157"/><path d="M16 8l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fff"/></svg><b></b><i class="fas fa-plus" aria-hidden="true"></i>';
      c.onclick = function () { try { window.RT.profile.community('shop'); } catch (e) { } };
      top.appendChild(c);
    }
    var n = Number(window.RT && RT.xp && RT.xp.data.coins) || 0;
    var short = n >= 1e6 ? (Math.floor(n / 1e5) / 10) + 'M' : n >= 1e3 ? (Math.floor(n / 100) / 10) + 'K' : String(n);
    var coin = top.querySelector('#rx-tb-coin'), num = coin.querySelector('b');
    if (num.textContent !== short) { num.textContent = short; coin.setAttribute('aria-label', n + ' Ryntax Coins, buka toko'); }
    rows();
    var page = document.querySelector('.page.active'), id = page ? page.id.replace(/-page$/, '') : 'home';
    var name = id === 'profile' && document.querySelector('#profile-page .pfx-name [data-rx-name]');
    var text = name ? name.textContent : NAMES[id] || '';
    if (t.textContent !== text) t.textContent = text;
    if (top.getAttribute('data-page') !== id) top.setAttribute('data-page', id);
    progress(top, id);
    var home = document.getElementById('home-page');
    if (home && !home.querySelector(':scope > .rx-lt')) {
      var h = document.createElement('div'); h.className = 'rx-lt';
      h.innerHTML = '<small>' + new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }) + '</small><h1>Beranda</h1>';
      home.prepend(h);
    }
  }
  /* Notifikasi dan Menu dipindah ke daftar di halaman Profil */
  function rows() {
    var box = document.querySelector('#profile-page .pfx-acts');
    if (!box || box.querySelector('.rx-tb-row')) return;
    [['hdr-bell', 'fa-bell', 'Notifikasi'], ['rx-burger', 'fa-bars', 'Menu']].forEach(function (x) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'pfx-act rx-tb-row';
      b.innerHTML = '<i class="fas ' + x[1] + '"></i><span>' + x[2] + '</span>';
      b.onclick = function (e) { e.stopPropagation(); var t = document.getElementById(x[0]); if (t) t.click(); };
      box.appendChild(b);
    });
  }
  /* 0..1 mengikuti posisi jari: di Profil judul masuk saat nama tertutup bilah */
  function progress(top, id) {
    var el = id === 'profile' && document.querySelector('#profile-page .pfx-name');
    var v = el ? (top.getBoundingClientRect().bottom + 12 - el.getBoundingClientRect().top) / 40 : (window.scrollY - 24) / 48;
    top.style.setProperty('--p', Math.max(0, Math.min(1, v)).toFixed(3));
  }
  var queued = false;
  function later() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; update(); }); }
  addEventListener('scroll', later, { passive: true });
  addEventListener('click', function () { setTimeout(later, 250); }, true);
  addEventListener('load', later);
  setInterval(update, 1000);
})();
