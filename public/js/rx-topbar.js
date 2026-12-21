/* Bilah atas: judul halaman saat digulir, judul besar di Beranda */
(function () {
  var NAMES = { home: 'Beranda', profile: 'Profil', search: 'Tools', game: 'Games', music: 'Music', leaderboard: 'Leaderboard', community: 'Chat' };
  function update() {
    var top = document.querySelector('header.rx-top'); if (!top) return;
    var t = top.querySelector('.rx-tb-title');
    if (!t) {
      t = document.createElement('span'); t.className = 'rx-tb-title'; top.appendChild(t);
      var g = document.createElement('button'); g.type = 'button'; g.id = 'rx-tb-gear'; g.className = 'rx-ibtn';
      g.setAttribute('aria-label', 'Pengaturan'); g.innerHTML = '<i class="fas fa-gear"></i>';
      g.onclick = function () { var b = document.querySelector('#profile-page [data-pfact="menu"]'); if (b) b.click(); };
      top.appendChild(g);
    }
    var page = document.querySelector('.page.active'), id = page ? page.id.replace(/-page$/, '') : 'home';
    var name = id === 'profile' && document.querySelector('#profile-page .pfx-name [data-rx-name]');
    var text = name ? name.textContent : NAMES[id] || '';
    if (t.textContent !== text) t.textContent = text;
    if (top.getAttribute('data-page') !== id) top.setAttribute('data-page', id);
    top.classList.toggle('rx-scrolled', window.scrollY > (id === 'profile' ? 110 : 40));
    var home = document.getElementById('home-page');
    if (home && !home.querySelector(':scope > .rx-lt')) {
      var h = document.createElement('div'); h.className = 'rx-lt';
      h.innerHTML = '<small>' + new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }) + '</small><h1>Beranda</h1>';
      home.prepend(h);
    }
  }
  var queued = false;
  function later() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; update(); }); }
  addEventListener('scroll', later, { passive: true });
  addEventListener('click', function () { setTimeout(later, 250); }, true);
  addEventListener('load', later);
  setInterval(update, 1000);
})();
