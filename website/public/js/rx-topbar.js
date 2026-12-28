/* Bilah atas: judul halaman saat digulir, judul besar di Beranda */
(function () {
  var NAMES = { home: 'Beranda', profile: 'Profil', search: 'Tools', game: 'Games', music: 'Music', leaderboard: 'Leaderboard', rewards: 'Leaderboard', community: 'Chat', collection: 'Collection' };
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
    progress(top, id);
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
