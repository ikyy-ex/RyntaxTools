/* Animasi ikon (gambar-garis / wipe yang membuat ikon berkedip saat tampil di layar) DIHAPUS.
   Berkas ini sengaja dikosongkan; hanya membersihkan sisa kelas animasi bila ada. */
(function () {
  'use strict';
  document.querySelectorAll('.rta-draw,.rta-wipe').forEach(function (el) { el.classList.remove('rta-draw', 'rta-wipe'); });
})();
