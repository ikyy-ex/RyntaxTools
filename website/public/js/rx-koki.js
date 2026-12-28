/* =====================================================================
   RIXALYS RESEP KOKI — Premium AI  (js/rx-koki.js + css/rx-koki.css)
   AI dipanggil hanya lewat backend /api/koki (tanpa kunci di browser).
   Data (favorit, riwayat, checklist, chat) tersimpan di perangkat.
   Memakai helper app: Util, esc, store, ENDPOINTS, registerTool.
   ===================================================================== */
(function () {
'use strict';

const RESEP_LOCAL = [
  { title: 'Nasi Goreng Sederhana', desc: 'Nasi goreng bumbu dasar, siap 10 menit.', ing: ['2 piring nasi', '2 siung bawang putih', '3 siung bawang merah', '2 sdm kecap manis', '1 butir telur', '1 sdt garam', '1 sdt kaldu bubuk'], steps: ['Haluskan bawang, tumis hingga harum.', 'Masukkan telur, orak-arik.', 'Tambahkan nasi, kecap, garam, dan kaldu.', 'Aduk rata hingga panas selama 3 menit, sajikan.'] },
  { title: 'Telur Dadar Padat', desc: 'Telur dadar tebal ala warung.', ing: ['3 butir telur', '1 batang daun bawang', '1 sdm tepung terigu', '1/2 sdt garam', '1/4 sdt merica'], steps: ['Kocok telur dengan semua bahan.', 'Panaskan minyak, tuang adonan.', 'Masak api kecil 3 menit, balik, angkat saat kecokelatan.'] },
  { title: 'Mie Goreng Jawa', desc: 'Mie goreng manis gurih.', ing: ['2 bungkus mie telur', '1 butir telur', '1 ikat sawi hijau', '3 sdm kecap manis', '3 siung bawang putih', '4 siung bawang merah'], steps: ['Rebus mie setengah matang 3 menit, tiriskan.', 'Tumis bumbu halus, masukkan telur.', 'Masukkan mie, sawi, dan kecap.', 'Aduk hingga matang merata.'] },
  { title: 'Sayur Sop Hangat', desc: 'Kuah bening segar dengan sayuran.', ing: ['2 buah wortel', '2 buah kentang', '200 g kol', '2 batang seledri', '3 siung bawang putih', '1 sdt garam', '1/2 sdt merica'], steps: ['Didihkan 1 liter air dengan bawang putih geprek.', 'Masukkan wortel dan kentang, masak 10 menit hingga empuk.', 'Tambahkan kol, garam, merica.', 'Taburi seledri sebelum disajikan.'] },
  { title: 'Tempe Orek Kecap', desc: 'Lauk manis pedas tahan lama.', ing: ['200 g tempe', '3 sdm kecap manis', '3 buah cabai', '3 siung bawang merah', '2 siung bawang putih', '1 sdt gula', '1/2 sdt garam'], steps: ['Potong tempe dadu, goreng setengah kering.', 'Tumis bumbu iris hingga harum.', 'Masukkan tempe, kecap, gula, garam.', 'Aduk hingga bumbu meresap, 5 menit.'] },
  { title: 'Es Teh Manis Segar', desc: 'Minuman klasik untuk cuaca panas.', ing: ['2 kantong teh', '500 ml air panas', '3 sdm gula', 'es batu secukupnya'], steps: ['Seduh teh dengan air panas 3 menit.', 'Larutkan gula ke dalam teh.', 'Tuang ke gelas berisi es batu.'] },
  { title: 'Ayam Goreng Bumbu Kuning', desc: 'Ayam empuk bumbu kunyit, gurih dan wangi.', ing: ['500 g ayam potong', '4 siung bawang putih', '3 siung bawang merah', '2 cm kunyit', '1 sdt ketumbar', '1 sdt garam', '500 ml air', 'minyak untuk menggoreng'], steps: ['Haluskan bawang, kunyit, ketumbar, garam.', 'Ungkep ayam dengan bumbu dan air hingga air menyusut, sekitar 20 menit.', 'Goreng ayam dalam minyak panas hingga kecokelatan.', 'Tiriskan dan sajikan dengan sambal.'] },
  { title: 'Sambal Terasi Mentah', desc: 'Sambal pedas segar untuk teman nasi.', ing: ['10 buah cabai rawit', '3 buah cabai merah', '1 sdt terasi bakar', '2 siung bawang putih', '1 buah tomat', '1/2 sdt garam', '1 sdt gula', 'perasan jeruk limau'], steps: ['Goreng sebentar cabai, tomat, dan bawang putih.', 'Ulek kasar bersama terasi, garam, dan gula.', 'Beri perasan jeruk limau, aduk rata.'] },
  { title: 'Soto Ayam Kuning', desc: 'Soto kuah kuning hangat dengan suwiran ayam.', ing: ['500 g ayam', '1,5 liter air', '5 siung bawang putih', '6 siung bawang merah', '3 cm kunyit', '2 batang serai', '2 lembar daun jeruk', '2 sdt garam', '2 butir telur rebus', 'soun, kol, seledri, bawang goreng'], steps: ['Rebus ayam hingga empuk, angkat, suwir.', 'Tumis bumbu halus, serai, dan daun jeruk hingga harum.', 'Masukkan tumisan ke kaldu, tambah garam, masak 15 menit.', 'Susun soun, kol, ayam, telur dalam mangkuk, siram kuah.', 'Taburi seledri dan bawang goreng.'] },
  { title: 'Bakwan Sayur Renyah', desc: 'Gorengan sayur crispy untuk camilan sore.', ing: ['150 g tepung terigu', '50 g tepung beras', '100 g kol iris', '1 buah wortel serut', '2 batang daun bawang', '1 sdt garam', '1/2 sdt merica', '250 ml air es'], steps: ['Campur tepung, garam, merica, dan air es.', 'Masukkan sayuran, aduk rata.', 'Goreng sesendok adonan dalam minyak panas hingga keemasan.'] },
  { title: 'Pisang Goreng Madu', desc: 'Pisang goreng tepung renyah dengan madu.', ing: ['6 buah pisang kepok', '100 g tepung terigu', '50 g tepung beras', '1 sdm gula', '1 sdt vanili', '150 ml air', 'madu secukupnya'], steps: ['Campur tepung, gula, vanili, dan air hingga kental.', 'Celup pisang ke adonan.', 'Goreng hingga kuning keemasan.', 'Siram madu sebelum disajikan.'] },
  { title: 'Tumis Kangkung Bawang Putih', desc: 'Tumis cepat 5 menit.', ing: ['2 ikat kangkung', '4 siung bawang putih', '3 buah cabai merah', '1 sdm saus tiram', '1/2 sdt garam', '1/2 sdt gula', '2 sdm minyak'], steps: ['Tumis bawang putih dan cabai hingga harum.', 'Masukkan kangkung, aduk cepat api besar.', 'Tambahkan saus tiram, garam, gula, masak 2 menit lalu angkat.'] },
  { title: 'Kolak Pisang Santan', desc: 'Takjil manis legit.', ing: ['5 buah pisang kepok', '200 g ubi', '100 g gula merah', '400 ml santan', '500 ml air', '2 lembar daun pandan', '1/2 sdt garam'], steps: ['Didihkan air, gula merah, dan pandan hingga larut.', 'Masukkan ubi, masak 10 menit.', 'Masukkan pisang dan santan, masak 10 menit sambil diaduk pelan.', 'Beri garam, angkat, sajikan hangat.'] },
  { title: 'Perkedel Kentang', desc: 'Perkedel lembut gurih.', ing: ['4 buah kentang', '2 butir telur', '2 siung bawang putih', '1 batang daun bawang', '1/2 sdt pala', '1 sdt garam', '1/2 sdt merica'], steps: ['Kukus kentang 20 menit, haluskan.', 'Campur bumbu halus, daun bawang, dan 1 telur.', 'Bentuk bulat pipih, celup kocokan telur.', 'Goreng hingga kecokelatan.'] },
  { title: 'Ayam Kecap Praktis', desc: 'Ayam masak kecap manis gurih.', ing: ['400 g ayam', '4 sdm kecap manis', '4 siung bawang putih', '1 buah bawang bombay', '1 buah tomat', '1/2 sdt merica', '1 sdt garam', '100 ml air'], steps: ['Tumis bawang putih dan bombay hingga harum.', 'Masukkan ayam, aduk hingga berubah warna.', 'Tambahkan kecap, merica, garam, air.', 'Masak 15 menit hingga bumbu meresap dan mengental.'] }
];

// Info tambahan resep bawaan: [kategori, porsi, menit, perkiraan biaya Rp, nama masakan untuk pencarian foto]
const INFO = {
  'Nasi Goreng Sederhana': ['Nasi & Mie', 2, 10, 14000, 'nasi goreng'],
  'Telur Dadar Padat': ['Sarapan', 2, 10, 10000, 'telur dadar'],
  'Mie Goreng Jawa': ['Nasi & Mie', 2, 20, 18000, 'mi goreng'],
  'Sayur Sop Hangat': ['Sup', 4, 25, 20000, 'sayur sop'],
  'Tempe Orek Kecap': ['Lauk', 3, 20, 12000, 'orek tempe'],
  'Es Teh Manis Segar': ['Minuman', 2, 5, 5000, 'es teh manis'],
  'Ayam Goreng Bumbu Kuning': ['Lauk', 4, 45, 38000, 'ayam goreng'],
  'Sambal Terasi Mentah': ['Lauk', 4, 15, 12000, 'sambal terasi'],
  'Soto Ayam Kuning': ['Sup', 5, 60, 50000, 'soto ayam'],
  'Bakwan Sayur Renyah': ['Camilan', 4, 25, 14000, 'bakwan sayur'],
  'Pisang Goreng Madu': ['Camilan', 4, 25, 22000, 'pisang goreng'],
  'Tumis Kangkung Bawang Putih': ['Sayur', 2, 10, 10000, 'cah kangkung'],
  'Kolak Pisang Santan': ['Camilan', 5, 30, 28000, 'kolak pisang'],
  'Perkedel Kentang': ['Camilan', 4, 45, 18000, 'perkedel'],
  'Ayam Kecap Praktis': ['Lauk', 3, 30, 30000, 'ayam kecap']
};
RESEP_LOCAL.forEach(r => { const x = INFO[r.title]; if (x) Object.assign(r, { kat: x[0], porsi: x[1], menit: x[2], biaya: x[3], alt: x[4] }); });

const KATEGORI = [['', 'Semua', 'fa-border-all'], ['Sarapan', 'Sarapan', 'fa-mug-hot'], ['Nasi & Mie', 'Nasi & Mie', 'fa-bowl-food'], ['Lauk', 'Lauk', 'fa-drumstick-bite'], ['Sayur', 'Sayur', 'fa-leaf'], ['Sup', 'Sup', 'fa-fire-burner'], ['Camilan', 'Camilan', 'fa-cookie-bite'], ['Minuman', 'Minuman', 'fa-glass-water']];
const FK = 'rx-resep-fav' /* kunci lama: favorit pengguna tetap ada */, HK = 'rx-resep-riwayat', CK = 'rx-resep-cek', PK = 'rx-resep-foto', CHK = 'rx-resep-chat', NK = 'rx-resep-selera';

/* ---------- helper ---------- */
const key = r => String(r.title).toLowerCase();
const ico = n => '<i class="fas ' + n + '" aria-hidden="true"></i>';
const rupiah = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
const okImg = u => /^https:\/\//.test(u || '');
const waktu = m => m >= 60 ? Math.floor(m / 60) + ' jam' + (m % 60 ? ' ' + (m % 60) + ' mnt' : '') : m + ' mnt';
// Perkiraan waktu bila sumber resep tidak menyertakannya.
function estMenit(r) {
  if (r.menit) return r.menit;
  let t = 0; (r.steps || []).forEach(s => { const m = /(\d+)\s*(menit|jam)/i.exec(s); t += m ? +m[1] * (m[2].toLowerCase() === 'jam' ? 60 : 1) : 3; });
  return Math.max(5, t);
}

const PECAHAN = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
function nilai(t) {
  t = t.trim();
  if (PECAHAN[t] != null) return PECAHAN[t];
  let m = /^(\d+)\s*([½¼¾⅓⅔])$/.exec(t); if (m) return +m[1] + PECAHAN[m[2]];
  m = /^(?:(\d+)\s+)?(\d+)\/(\d+)$/.exec(t); if (m) return (+m[1] || 0) + m[2] / m[3];
  return parseFloat(t.replace(',', '.'));
}
const ANGKA = '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+\\s*[½¼¾⅓⅔]|[½¼¾⅓⅔]|\\d+(?:[.,]\\d+)?)';
const RE_AWAL = new RegExp('^(' + ANGKA + ')(?:(\\s*[-–]\\s*)(' + ANGKA + '))?(.*)$');
function scaleIng(s, f) {
  if (f === 1) return s;
  const m = RE_AWAL.exec(String(s).trim()); if (!m) return s;
  // "1.000 g" = seribu gram (titik sebagai pemisah ribuan)
  const num = t => /^\d{1,3}\.\d{3}$/.test(t) ? +t.replace('.', '') : nilai(t);
  const out = t => String(Math.round(num(t) * f * 100) / 100).replace('.', ',');
  return out(m[1]) + (m[3] ? m[2] + out(m[3]) : '') + m[4];
}

// Markdown ringan untuk chat: teks di-escape dulu, baru diberi format (aman dari HTML sisipan).
function md(t) {
  let out = '', list = '';
  const close = () => { if (list) { out += '</' + list + '>'; list = ''; } };
  esc(t).split('\n').forEach(line => {
    let l = line.trim().replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>'), m;
    if ((m = /^(?:[-*•]|(\d+)[.)])\s+(.*)$/.exec(l))) {
      const tag = m[1] ? 'ol' : 'ul';
      if (list !== tag) { close(); list = tag; out += '<' + tag + (m[1] ? ' start="' + +m[1] + '"' : '') + '>'; }
      out += '<li>' + m[2] + '</li>'; return;
    }
    close();
    if (!l) return;
    out += (m = /^#{1,4}\s+(.*)$/.exec(l)) ? '<h5>' + m[1] + '</h5>' : '<p>' + l + '</p>';
  });
  close();
  return out;
}

async function api(url, body, timeout = 55000) {
  let r, d = null;
  try {
    r = await fetch(url, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : { Accept: 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: (window.AbortSignal && AbortSignal.timeout) ? AbortSignal.timeout(timeout) : undefined });
  } catch (e) { throw new Error('Tidak bisa terhubung ke server. Periksa internet lalu coba lagi.'); }
  try { d = await r.json(); } catch (e) { /* bukan JSON */ }
  if (!r.ok || !d) throw new Error((d && (d.message || d.error)) || 'Server belum siap (HTTP ' + r.status + ').');
  return d;
}
const KOKI = () => ENDPOINTS.koki || '/api/koki';

/* ---------- foto makanan asli (dicari lewat backend, di-cache di perangkat) ---------- */
let fotoCache = null; const fotoMiss = new Set(), fotoWait = new Map(), antre = []; let aktif = 0;
function fotoSimpan(k, v) {
  fotoCache[k] = v; const ks = Object.keys(fotoCache);
  if (ks.length > 150) ks.slice(0, ks.length - 150).forEach(x => delete fotoCache[x]);
  store.set(PK, fotoCache);
}
function pompa() { while (aktif < 3 && antre.length) { aktif++; antre.shift()().finally(() => { aktif--; pompa(); }); } }
function fotoUntuk(r) {
  if (!fotoCache) fotoCache = store.get(PK, {});
  const k = key(r);
  if (okImg(r.thumb)) return Promise.resolve({ url: r.thumb, sumber: r.sumber || '' });
  if (fotoCache[k]) return Promise.resolve(fotoCache[k]);
  if (fotoMiss.has(k)) return Promise.resolve(null);
  if (fotoWait.has(k)) return fotoWait.get(k);
  const p = new Promise(res => {
    antre.push(async () => {
      let v = null;
      try { const d = await api(KOKI() + '?' + new URLSearchParams({ foto: r.title, alt: r.alt || '' }), null, 20000); if (okImg(d.url)) { v = { url: d.url, sumber: d.sumber || '' }; fotoSimpan(k, v); } } catch (e) { /* kartu tetap memakai latar pengganti */ }
      if (!v) fotoMiss.add(k);
      fotoWait.delete(k); res(v);
    });
    pompa();
  });
  fotoWait.set(k, p); return p;
}
const IKON_KAT = { 'Minuman': 'fa-glass-water', 'Sup': 'fa-fire-burner', 'Camilan': 'fa-cookie-bite', 'Sayur': 'fa-leaf', 'Nasi & Mie': 'fa-bowl-food', 'Lauk': 'fa-drumstick-bite', 'Sarapan': 'fa-mug-hot' };
const bingkai = r => '<span class="kk-ph">' + ico(IKON_KAT[r.kat] || 'fa-utensils') + '</span>';
function isiFoto(el, r, credit) {
  if (!el) return;
  fotoUntuk(r).then(v => {
    if (!v || !el.isConnected) return;
    const im = new Image(); im.alt = 'Foto ' + r.title; im.referrerPolicy = 'no-referrer'; im.decoding = 'async';
    im.onload = () => { el.appendChild(im); el.classList.add('has'); if (credit && v.sumber && okImg(v.sumber)) { credit.href = v.sumber; credit.hidden = false; } };
    im.onerror = () => { if (fotoCache && fotoCache[key(r)]) { delete fotoCache[key(r)]; store.set(PK, fotoCache); } };
    im.src = v.url;
  });
}

registerTool({
  id: 'ryntax-resep', name: 'Rixalys Resep Koki', category: 'Media', badge: 'TERPOPULER',
  description: 'Asisten memasak AI: cari resep, masak dari bahan yang ada, menu sesuai budget, chat koki, mode masak, dan favorit.',
  keywords: 'resep masakan koki memasak makanan bahan langkah dapur kuliner masak favorit porsi timer ai chat budget menu',
  icon: '<path d="M6 13h12v3a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4zM9 4c-1 1 1 2 0 3M13 4c-1 1 1 2 0 3"/>',
  mount(root) {
    let fav = store.get(FK, []), hist = store.get(HK, []), tab = 'jelajah', kat = '', q = '', hasil = null, status = '', seq = 0;
    let aiMode = 'bahan', aiHasil = [], aiBusy = false, aiErr = '';
    const aiForm = { bahan: '', budget: '30000', porsi: '2', catatan: '', permintaan: '' };
    let chat = store.get(CHK, []), chatResep = null, chatBusy = false;
    let cur = null, porsi = 2, timerId = 0, wake = null, io = null;

    root.innerHTML = '<div class="kk"><div class="kk-main"></div><div class="kk-detail" hidden></div></div>';
    const K = Util.$('.kk', root), M = Util.$('.kk-main', root), D = Util.$('.kk-detail', root);
    const $ = (s, r) => Util.$(s, r || K), $$ = (s, r) => Util.$$(s, r || K);
    const on = (sel, ev, fn, r) => $$(sel, r).forEach(el => el.addEventListener(ev, e => fn(el, e)));
    const hidup = () => K.isConnected;

    const isFav = r => fav.some(f => key(f) === key(r));
    const salin = r => ({ title: r.title, desc: r.desc || '', thumb: r.thumb || '', sumber: r.sumber || '', kat: r.kat || '', porsi: r.porsi || 0, menit: r.menit || 0, biaya: r.biaya || 0, alt: r.alt || '', ing: r.ing, steps: r.steps });
    function toggleFav(r) {
      if (isFav(r)) fav = fav.filter(f => key(f) !== key(r)); else fav.unshift(salin(r));
      store.set(FK, fav);
    }
    const catat = r => { hist = [salin(r)].concat(hist.filter(h => key(h) !== key(r))).slice(0, 30); store.set(HK, hist); };

    /* ---------- kerangka ---------- */
    const TABS = [['jelajah', 'Jelajah', 'fa-compass'], ['ai', 'Dapur AI', 'fa-wand-magic-sparkles'], ['chat', 'Chat Koki', 'fa-comments'], ['fav', 'Favorit', 'fa-heart'], ['riwayat', 'Riwayat', 'fa-clock-rotate-left']];
    M.innerHTML = '<header class="kk-hero"><span class="kk-eyebrow">' + ico('fa-wand-magic-sparkles') + ' Rixalys AI Kitchen</span><h3>Masak apa hari ini?</h3><p>Cari resep, manfaatkan bahan di dapur, atau tanya langsung ke Koki AI.</p></header>' +
      '<nav class="kk-tabs" role="tablist">' + TABS.map(t => '<button type="button" role="tab" data-t="' + t[0] + '">' + ico(t[2]) + '<span>' + t[1] + '</span></button>').join('') + '</nav><div class="kk-view"></div>';
    const V = $('.kk-view');
    on('.kk-tabs [data-t]', 'click', el => go(el.dataset.t));
    function go(t) { tab = t; view(); }
    function view() {
      stopCook(); D.hidden = true; D.innerHTML = ''; M.hidden = false;
      $$('.kk-tabs [data-t]').forEach(b => { const a = b.dataset.t === tab; b.classList.toggle('on', a); b.setAttribute('aria-selected', a); });
      if (io) io.disconnect();
      ({ jelajah: vJelajah, ai: vAi, chat: vChat, fav: vFav, riwayat: vRiwayat })[tab]();
      V.classList.remove('kk-in'); void V.offsetWidth; V.classList.add('kk-in');
    }

    /* ---------- kartu ---------- */
    function card(r, i) {
      return '<article class="kk-card" style="--i:' + Math.min(i, 8) + '"><button type="button" class="kk-open" data-i="' + i + '"><span class="kk-img">' + bingkai(r) + '</span>' +
        '<span class="kk-body"><b class="kk-ct">' + esc(r.title) + '</b><span class="kk-cd">' + esc(r.desc || '') + '</span><span class="kk-meta"><span>' + ico('fa-clock') + ' ' + waktu(estMenit(r)) + '</span>' +
        (r.biaya ? '<span>' + ico('fa-wallet') + ' ±' + rupiah(r.biaya) + '</span>' : '<span>' + ico('fa-list-ul') + ' ' + r.ing.length + ' bahan</span>') + '</span></span></button>' +
        '<button type="button" class="kk-love' + (isFav(r) ? ' on' : '') + '" data-l="' + i + '" aria-label="Favorit" aria-pressed="' + isFav(r) + '">' + ico('fa-heart') + '</button></article>';
    }
    const skeleton = n => '<div class="kk-grid">' + '<div class="kk-sk rx-skel"></div>'.repeat(n) + '</div>';
    function grid(box, list, kosong) {
      box.innerHTML = list.length ? '<div class="kk-grid">' + list.map(card).join('') + '</div>' : '<div class="kk-empty">' + ico('fa-bowl-food') + '<p>' + kosong + '</p></div>';
      on('.kk-open', 'click', el => open(list[+el.dataset.i]), box);
      on('.kk-love', 'click', el => {
        const r = list[+el.dataset.l]; toggleFav(r);
        if (tab === 'fav') { view(); return; }
        el.classList.toggle('on', isFav(r)); el.setAttribute('aria-pressed', isFav(r));
      }, box);
      const cards = $$('.kk-card', box), load = i => isiFoto($('.kk-img', cards[i]), list[i]);
      if (!window.IntersectionObserver) { cards.forEach((c, i) => load(i)); return; }
      const obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { obs.unobserve(e.target); load(cards.indexOf(e.target)); } }), { rootMargin: '200px' });
      cards.forEach(c => obs.observe(c));
    }

    /* ---------- jelajah & pencarian ---------- */
    // Cocokkan semua kata (dipisah spasi/koma) pada nama atau bahan.
    const cocok = (r, text) => { const h = (r.title + ' ' + (r.desc || '') + ' ' + r.ing.join(' ')).toLowerCase(); return text.toLowerCase().split(/[\s,]+/).filter(Boolean).every(w => h.includes(w)); };
    // Rekomendasi personal: kategori dan bahan yang sering muncul di favorit/riwayat.
    function personal() {
      const bobot = {}, kata = r => r.ing.join(' ').toLowerCase().match(/[a-z]{4,}/g) || [];
      const tambah = (r, n) => { if (r.kat) bobot['#' + r.kat] = (bobot['#' + r.kat] || 0) + n * 3; new Set(kata(r)).forEach(w => { bobot[w] = (bobot[w] || 0) + n; }); };
      fav.slice(0, 20).forEach(r => tambah(r, 2)); hist.slice(0, 10).forEach(r => tambah(r, 1));
      if (!Object.keys(bobot).length) return [];
      const kenal = new Set(fav.concat(hist.slice(0, 5)).map(key));
      return RESEP_LOCAL.filter(r => !kenal.has(key(r))).map(r => [r, (bobot['#' + r.kat] || 0) + Array.from(new Set(kata(r))).reduce((n, w) => n + (bobot[w] || 0), 0) / 3]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
    }
    function vJelajah() {
      V.innerHTML = '<form class="kk-search" role="search">' + ico('fa-magnifying-glass') + '<input type="search" placeholder="Nama resep atau bahan…" aria-label="Cari resep berdasarkan nama atau bahan" autocomplete="off" enterkeyhint="search" maxlength="80" value="' + esc(q) + '"><button type="submit">Cari</button></form>' +
        '<div class="kk-cats">' + KATEGORI.map(c => '<button type="button" data-k="' + c[0] + '"' + (c[0] === kat ? ' class="on"' : '') + '>' + ico(c[2]) + ' ' + c[1] + '</button>').join('') + '</div>' +
        '<p class="kk-status" aria-live="polite"></p><div class="kk-me"></div><div class="kk-out"></div>';
      $('.kk-search', V).addEventListener('submit', e => { e.preventDefault(); cari($('input', V).value); });
      $('.kk-search input', V).addEventListener('search', e => { if (!e.target.value && q) cari(''); });
      on('[data-k]', 'click', el => { kat = el.dataset.k; $$('[data-k]', V).forEach(b => b.classList.toggle('on', b === el)); paint(); }, V);
      paint();
    }
    function paint() {
      if (tab !== 'jelajah' || !$('.kk-out', V)) return;
      const list = (hasil || RESEP_LOCAL).filter(r => !kat || r.kat === kat);
      $('.kk-status', V).textContent = status;
      const me = $('.kk-me', V), rec = (!q && !kat) ? personal() : [];
      me.innerHTML = rec.length ? '<h4 class="kk-h">Untuk kamu</h4><div class="kk-rec"></div><h4 class="kk-h">Semua resep</h4>' : '';
      if (rec.length) grid($('.kk-rec', me), rec, '');
      if (hasil === false) return;
      grid($('.kk-out', V), list, 'Belum ada resep yang cocok. Coba kata lain, atau buat lewat <b>Dapur AI</b>.');
    }
    async function cari(text) {
      q = String(text || '').trim(); const my = ++seq;
      if (!q) { hasil = null; status = ''; paint(); return; }
      const lokal = RESEP_LOCAL.filter(r => cocok(r, q));
      hasil = lokal; status = 'Mencari resep “' + q + '”…'; paint();
      if (!lokal.length) $('.kk-out', V).innerHTML = skeleton(4);
      let jauh = [], err = '';
      try { const d = await api(ENDPOINTS.resep + '?q=' + encodeURIComponent(q), null, 50000); jauh = (Array.isArray(d) ? d : d.results || []).filter(r => r && r.title && Array.isArray(r.ing) && Array.isArray(r.steps)); } catch (e) { err = e.message; }
      if (my !== seq || !hidup()) return;
      const seen = new Set();
      hasil = jauh.concat(lokal).filter(r => !seen.has(key(r)) && seen.add(key(r)));
      status = hasil.length + ' resep ditemukan' + (err ? ' (hanya koleksi bawaan: ' + err + ')' : '') + '.';
      paint();
    }

    /* ---------- dapur AI ---------- */
    const MODE = [['bahan', 'Dari bahanku', 'fa-carrot'], ['budget', 'Sesuai budget', 'fa-wallet'], ['menu', 'Ide menu', 'fa-lightbulb'], ['personal', 'Untukku', 'fa-user']];
    function field(id, label, html) { return '<label class="kk-field"><span>' + label + '</span>' + html.replace(/^<(\w+)/, '<$1 data-f="' + id + '"') + '</label>'; }
    function vAi() {
      const f = aiForm, inp = (id, extra) => '<input ' + extra + ' value="' + esc(f[id]) + '">';
      const porsiF = field('porsi', 'Porsi', inp('porsi', 'type="number" min="1" max="50" inputmode="numeric"'));
      const catatan = field('catatan', 'Catatan (opsional)', inp('catatan', 'maxlength="300" placeholder="mis. tidak pedas, alergi udang"'));
      const isi = aiMode === 'bahan' ? field('bahan', 'Bahan yang tersedia', '<textarea rows="3" maxlength="500" placeholder="mis. telur, tempe, cabai, bawang">' + esc(f.bahan) + '</textarea>') + porsiF + catatan
        : aiMode === 'budget' ? field('budget', 'Budget (Rupiah)', inp('budget', 'type="number" min="1000" step="1000" inputmode="numeric"')) + porsiF + catatan
          : aiMode === 'menu' ? field('permintaan', 'Mau masak apa?', '<textarea rows="3" maxlength="400" placeholder="mis. makan malam hangat untuk keluarga, di bawah 30 menit">' + esc(f.permintaan) + '</textarea>') + porsiF
            : '<p class="kk-note">Koki AI membaca ' + fav.length + ' favorit dan ' + hist.length + ' riwayat di perangkat ini untuk menebak seleramu.</p>' + catatan;
      V.innerHTML = '<div class="kk-cats">' + MODE.map(m => '<button type="button" data-m="' + m[0] + '"' + (m[0] === aiMode ? ' class="on"' : '') + '>' + ico(m[2]) + ' ' + m[1] + '</button>').join('') + '</div>' +
        '<form class="kk-panel kk-form">' + isi + '<button type="submit" class="kk-btn kk-pri"' + (aiBusy ? ' disabled' : '') + '>' + ico(aiBusy ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles') + (aiBusy ? ' Koki sedang meracik…' : ' Buatkan resep') + '</button></form>' +
        (aiErr ? '<p class="kk-err" role="alert">' + esc(aiErr) + '</p>' : '') + '<div class="kk-out"></div>';
      const simpan = () => $$('[data-f]', V).forEach(e => { aiForm[e.dataset.f] = e.value; });
      on('[data-f]', 'input', simpan, V);
      on('[data-m]', 'click', el => { aiMode = el.dataset.m; aiErr = ''; view(); }, V);
      $('form', V).addEventListener('submit', e => { e.preventDefault(); simpan(); minta(); });
      if (aiBusy) $('.kk-out', V).innerHTML = skeleton(3);
      else if (aiHasil.length) grid($('.kk-out', V), aiHasil, '');
    }
    async function minta() {
      if (aiBusy) return;
      const f = aiForm, body = { aksi: aiMode, porsi: +f.porsi || 2, catatan: f.catatan };
      if (aiMode === 'bahan') { body.bahan = f.bahan.trim(); if (!body.bahan) { aiErr = 'Isi dulu bahan yang kamu punya.'; return view(); } }
      if (aiMode === 'budget') { body.budget = +f.budget; if (!(body.budget >= 1000)) { aiErr = 'Budget minimal Rp1.000.'; return view(); } }
      if (aiMode === 'menu') { body.permintaan = f.permintaan.trim(); if (!body.permintaan) { aiErr = 'Ceritakan dulu menu yang kamu mau.'; return view(); } }
      if (aiMode === 'personal') { body.suka = fav.slice(0, 15).map(r => r.title); body.dilihat = hist.slice(0, 15).map(r => r.title); }
      aiBusy = true; aiErr = ''; view();
      try { aiHasil = (await api(KOKI(), body)).resep || []; } catch (e) { aiErr = e.message; }
      aiBusy = false;
      if (hidup() && tab === 'ai' && D.hidden) view();
    }

    /* ---------- chat koki ---------- */
    const SARAN = ['Menu sahur praktis untuk 3 orang', 'Pengganti santan yang lebih ringan?', 'Cara agar ayam goreng tetap juicy', 'Menu seminggu budget Rp200.000'];
    function vChat() {
      V.innerHTML = '<div class="kk-panel kk-chat">' +
        (chatResep ? '<div class="kk-ctx">' + ico('fa-book-open') + ' <span>Membahas: <b>' + esc(chatResep.title) + '</b></span><button type="button" data-x="ctx" aria-label="Lepas konteks resep">' + ico('fa-xmark') + '</button></div>' : '') +
        '<div class="kk-log" role="log" aria-live="polite">' +
        (chat.length ? chat.map(m => '<div class="kk-msg ' + (m.role === 'user' ? 'me' : 'ai') + '">' + (m.role === 'user' ? '<p>' + esc(m.content) + '</p>' : md(m.content)) + '</div>').join('') : '<div class="kk-empty">' + ico('fa-comments') + '<p>Halo! Aku Koki AI. Tanyakan apa saja soal masak.</p></div><div class="kk-saran">' + SARAN.map(s => '<button type="button">' + s + '</button>').join('') + '</div>') +
        (chatBusy ? '<div class="kk-msg ai kk-typing" aria-label="Koki sedang mengetik"><i></i><i></i><i></i></div>' : '') + '</div>' +
        '<form class="kk-send"><textarea rows="1" maxlength="2000" placeholder="Tanya Koki AI…" aria-label="Pesan untuk Koki AI"></textarea><button type="submit" class="kk-btn kk-pri" aria-label="Kirim"' + (chatBusy ? ' disabled' : '') + '>' + ico('fa-paper-plane') + '</button></form></div>' +
        (chat.length ? '<button type="button" class="kk-btn kk-quiet" data-x="clear">' + ico('fa-trash') + ' Hapus percakapan</button>' : '');
      const log = $('.kk-log', V), ta = $('textarea', V);
      log.scrollTop = log.scrollHeight;
      $('form', V).addEventListener('submit', e => { e.preventDefault(); kirim(ta.value); });
      ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); kirim(ta.value); } });
      on('.kk-saran button', 'click', el => kirim(el.textContent), V);
      on('[data-x="ctx"]', 'click', () => { chatResep = null; view(); }, V);
      on('[data-x="clear"]', 'click', () => { if (confirm('Hapus percakapan dengan Koki AI?')) { chat = []; store.set(CHK, chat); view(); } }, V);
    }
    async function kirim(text) {
      text = String(text || '').trim(); if (!text || chatBusy) return;
      const kini = chat.concat({ role: 'user', content: text }); chat = kini; chatBusy = true; store.set(CHK, chat.slice(-30)); view();
      let balas;
      try { balas = { role: 'assistant', content: (await api(KOKI(), { aksi: 'chat', messages: chat.filter(m => !m.galat).slice(-12).map(m => ({ role: m.role, content: m.content })), resep: chatResep })).reply }; }
      catch (e) { balas = { role: 'assistant', content: e.message, galat: true }; }
      chatBusy = false;
      if (chat !== kini) return; // percakapan dihapus saat menunggu
      chat = chat.concat(balas).slice(-30); store.set(CHK, chat);
      if (hidup() && tab === 'chat' && D.hidden) view();
    }

    /* ---------- favorit & riwayat ---------- */
    function vFav() {
      V.innerHTML = '<p class="kk-note">' + fav.length + ' resep tersimpan di perangkat ini.</p><div class="kk-out"></div>';
      grid($('.kk-out', V), fav, 'Belum ada favorit. Tekan ikon hati pada resep.');
    }
    function vRiwayat() {
      V.innerHTML = (hist.length ? '<div class="kk-row kk-between"><p class="kk-note">' + hist.length + ' resep terakhir dibuka.</p><button type="button" class="kk-btn kk-quiet">' + ico('fa-trash') + ' Hapus</button></div>' : '') + '<div class="kk-out"></div>';
      grid($('.kk-out', V), hist, 'Belum ada riwayat. Resep yang kamu buka muncul di sini.');
      on('.kk-row button', 'click', () => { if (confirm('Hapus riwayat resep?')) { hist = []; store.set(HK, hist); view(); } }, V);
    }

    /* ---------- detail ---------- */
    const atas = () => { const y = K.getBoundingClientRect().top + window.scrollY - 90; if (window.scrollY > y) window.scrollTo(0, Math.max(0, y)); };
    let asal = 0;
    function open(r) { asal = window.scrollY; cur = r; porsi = r.porsi || 2; catat(r); M.hidden = true; D.hidden = false; detail(); atas(); }
    function kembali() { view(); window.scrollTo(0, asal); }
    const faktor = () => porsi / (cur.porsi || 2);
    function teksResep() { const r = cur; return r.title + ' (' + porsi + ' porsi)\n\nBahan:\n' + r.ing.map(i => '- ' + scaleIng(i, faktor())).join('\n') + '\n\nLangkah:\n' + r.steps.map((s, i) => (i + 1) + '. ' + s).join('\n'); }
    function detail() {
      const r = cur, f = faktor(), cek = (store.get(CK, {})[key(r)]) || [];
      stopCook();
      D.innerHTML = '<div class="kk-row kk-between"><button type="button" class="kk-btn" data-a="back">' + ico('fa-arrow-left') + ' Kembali</button><button type="button" class="kk-btn' + (isFav(r) ? ' kk-pri' : '') + '" data-a="fav" aria-pressed="' + isFav(r) + '">' + ico('fa-heart') + (isFav(r) ? ' Tersimpan' : ' Favorit') + '</button></div>' +
        '<div class="kk-hero-img"><span class="kk-img">' + bingkai(r) + '</span><div class="kk-over">' + (r.kat ? '<span class="kk-eyebrow">' + esc(r.kat) + '</span>' : '') + '<h3>' + esc(r.title) + '</h3><p>' + esc(r.desc || '') + '</p></div></div>' +
        '<a class="kk-credit" target="_blank" rel="noopener noreferrer" hidden>Sumber foto: Wikimedia</a>' +
        '<div class="kk-stats"><div>' + ico('fa-clock') + '<b>' + waktu(estMenit(r)) + '</b><span>Perkiraan waktu</span></div><div>' + ico('fa-wallet') + '<b>' + (r.biaya ? '±' + rupiah(r.biaya * f) : '–') + '</b><span>Perkiraan biaya</span></div><div>' + ico('fa-users') + '<b>' + porsi + '</b><span>Porsi</span></div></div>' +
        '<div class="kk-actions"><button type="button" class="kk-btn kk-pri" data-a="cook">' + ico('fa-play') + ' Mulai masak</button><button type="button" class="kk-btn" data-a="ask">' + ico('fa-comments') + ' Tanya AI</button><button type="button" class="kk-btn" data-a="copy">' + ico('fa-copy') + ' Salin</button><button type="button" class="kk-btn" data-a="share">' + ico('fa-share-nodes') + ' Bagikan</button></div>' +
        '<p class="kk-err" role="alert" hidden></p><div class="kk-cols">' +
        '<section class="kk-panel"><div class="kk-row kk-between"><h4 class="kk-h">Bahan <small class="kk-count"></small></h4><div class="kk-step-porsi" role="group" aria-label="Jumlah porsi"><button type="button" data-p="-1" aria-label="Kurangi porsi">' + ico('fa-minus') + '</button><b>' + porsi + '</b><button type="button" data-p="1" aria-label="Tambah porsi">' + ico('fa-plus') + '</button></div></div>' +
        r.ing.map((x, i) => '<div class="kk-ing' + (cek.includes(i) ? ' done' : '') + '"><label><input type="checkbox" data-c="' + i + '"' + (cek.includes(i) ? ' checked' : '') + '><span>' + esc(scaleIng(x, f)) + '</span></label><button type="button" data-g="' + i + '" aria-label="Cari pengganti bahan">' + ico('fa-right-left') + '</button></div><div class="kk-alt" hidden></div>').join('') +
        (porsi !== (r.porsi || 2) ? '<button type="button" class="kk-btn kk-wide" data-a="porsi">' + ico('fa-wand-magic-sparkles') + ' Hitung ulang dengan AI untuk ' + porsi + ' porsi</button>' : '') +
        '<p class="kk-note">Centang bahan yang sudah siap. Ikon ⇄ mencari bahan pengganti.</p></section>' +
        '<section class="kk-panel"><h4 class="kk-h">Langkah</h4><ol class="kk-steps">' + r.steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol><button type="button" class="kk-btn kk-wide" data-a="detail">' + ico('fa-wand-magic-sparkles') + ' Jelaskan lebih terperinci</button></section></div>';
      isiFoto($('.kk-hero-img .kk-img', D), r, $('.kk-credit', D));
      const hitung = () => { const n = $$('[data-c]:checked', D).length; $('.kk-count', D).textContent = n + '/' + r.ing.length + ' siap'; };
      hitung();
      on('[data-c]', 'change', el => {
        el.closest('.kk-ing').classList.toggle('done', el.checked);
        const all = store.get(CK, {}); delete all[key(r)]; all[key(r)] = $$('[data-c]:checked', D).map(c => +c.dataset.c);
        const ks = Object.keys(all); if (ks.length > 40) delete all[ks[0]];
        store.set(CK, all); hitung();
      }, D);
      on('[data-p]', 'click', el => { porsi = Math.min(50, Math.max(1, porsi + +el.dataset.p)); detail(); }, D);
      on('[data-g]', 'click', el => ganti(el, +el.dataset.g), D);
      on('[data-a]', 'click', el => aksi(el.dataset.a, el), D);
    }
    async function aksi(a, el) {
      const r = cur;
      if (a === 'back') return kembali();
      if (a === 'fav') { toggleFav(r); return detail(); }
      if (a === 'cook') return cook(0);
      if (a === 'ask') { chatResep = salin(r); chatResep.porsi = porsi; chatResep.ing = r.ing.map(i => scaleIng(i, faktor())); return go('chat'); }
      if (a === 'copy') return Util.copy(teksResep());
      if (a === 'share') { if (navigator.share) { try { await navigator.share({ title: r.title, text: teksResep() }); } catch (e) { /* dibatalkan */ } } else Util.copy(teksResep()); return; }
      // porsi / detail lewat AI
      const err = $('.kk-err', D), lama = el.innerHTML; err.hidden = true; el.disabled = true; el.innerHTML = ico('fa-spinner fa-spin') + ' Koki sedang menghitung…';
      try {
        const kirimR = salin(r); kirimR.porsi = r.porsi || 2;
        const d = await api(KOKI(), { aksi: a, resep: kirimR, porsi });
        if (cur !== r || D.hidden || !hidup()) return;
        const baru = Object.assign(d.resep, { title: r.title, thumb: r.thumb || '', sumber: r.sumber || '', alt: r.alt || '', kat: d.resep.kat || r.kat });
        baru.porsi = a === 'porsi' ? porsi : (r.porsi || 2);
        perbarui(r, baru);
        Util.toast(a === 'porsi' ? 'Takaran disesuaikan untuk ' + porsi + ' porsi' : 'Langkah diperinci');
      } catch (e) {
        if (!el.isConnected) return;
        el.disabled = false; el.innerHTML = lama; err.textContent = e.message; err.hidden = false; err.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    }
    // Ganti resep yang sedang dibuka dengan versi baru (riwayat & favorit ikut diperbarui).
    function perbarui(lama, baru) {
      cur = baru;
      const i = fav.findIndex(f => key(f) === key(lama)); if (i >= 0) { fav[i] = salin(baru); store.set(FK, fav); }
      [hasil, aiHasil].forEach(l => { if (l) { const j = l.indexOf(lama); if (j >= 0) l[j] = baru; } });
      catat(baru);
      const all = store.get(CK, {}); delete all[key(baru)]; store.set(CK, all);
      detail();
    }
    async function ganti(btn, i) {
      const r = cur, box = btn.closest('.kk-ing').nextElementSibling;
      if (!box.hidden) { box.hidden = true; return; }
      box.hidden = false; box.innerHTML = '<p>' + ico('fa-spinner fa-spin') + ' Mencari pengganti…</p>';
      try {
        const d = await api(KOKI(), { aksi: 'ganti', resep: salin(r), bahan: scaleIng(r.ing[i], faktor()) });
        if (!box.isConnected) return;
        box.innerHTML = d.alternatif.map((a, n) => '<button type="button" data-n="' + n + '"><b>' + esc(a.nama) + '</b><span>' + esc(a.catatan) + '</span></button>').join('') + '<p>Ketuk salah satu untuk memakainya di resep.</p>';
        on('[data-n]', 'click', el => {
          const ing = r.ing.map(x => scaleIng(x, faktor())); ing[i] = d.alternatif[+el.dataset.n].nama;
          const baru = salin(r); baru.ing = ing; baru.porsi = porsi; if (r.biaya) baru.biaya = Math.round(r.biaya * faktor());
          perbarui(r, baru); Util.toast('Bahan diganti');
        }, box);
      } catch (e) { if (box.isConnected) box.innerHTML = '<p class="kk-err">' + esc(e.message) + '</p>'; }
    }

    /* ---------- mode masak ---------- */
    async function keepAwake() { try { if (navigator.wakeLock && !wake) wake = await navigator.wakeLock.request('screen'); if (!$('.kk-cook', D)) stopCook(); } catch (e) { /* tidak didukung */ } }
    function stopCook() { clearInterval(timerId); timerId = 0; try { if (wake) wake.release(); } catch (e) { /* abaikan */ } wake = null; }
    function cook(i) {
      const r = cur, n = r.steps.length, s = r.steps[i];
      clearInterval(timerId); timerId = 0;
      const tm = /(\d+)\s*(menit|jam|detik)/i.exec(s), secs = tm ? (+tm[1]) * ({ menit: 60, jam: 3600, detik: 1 }[tm[2].toLowerCase()]) : 0;
      D.innerHTML = '<div class="kk-cook"><div class="kk-row kk-between"><button type="button" class="kk-btn" data-c="x">' + ico('fa-xmark') + ' Tutup</button><b class="kk-cook-title">' + esc(r.title) + '</b></div>' +
        '<div class="kk-panel"><div class="kk-bar"><i style="width:' + Math.round((i + 1) / n * 100) + '%"></i></div><p class="kk-note">Langkah ' + (i + 1) + ' dari ' + n + '</p><div class="kk-big">' + esc(s) + '</div>' +
        (secs ? '<button type="button" class="kk-btn kk-timer" data-c="t">' + ico('fa-stopwatch') + ' <span>Mulai timer ' + esc(tm[0]) + '</span></button>' : '') +
        '<details><summary>Lihat bahan</summary><ul>' + r.ing.map(x => '<li>' + esc(scaleIng(x, faktor())) + '</li>').join('') + '</ul></details></div>' +
        '<div class="kk-nav"><button type="button" class="kk-btn" data-c="p"' + (i ? '' : ' disabled') + '>' + ico('fa-arrow-left') + ' Sebelumnya</button><button type="button" class="kk-btn kk-pri" data-c="n">' + (i < n - 1 ? 'Berikutnya ' + ico('fa-arrow-right') : ico('fa-check') + ' Selesai') + '</button></div></div>';
      keepAwake(); atas();
      on('[data-c="x"]', 'click', () => detail(), D);
      on('[data-c="p"]', 'click', () => cook(i - 1), D);
      on('[data-c="n"]', 'click', () => { if (i < n - 1) cook(i + 1); else { Util.toast('Selamat menikmati!'); detail(); } }, D);
      on('[data-c="t"]', 'click', el => {
        clearInterval(timerId);
        const out = $('span', el), akhir = Date.now() + secs * 1000, fmt = x => Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0');
        const tick = () => {
          if (!el.isConnected) { stopCook(); return; }
          const left = Math.max(0, Math.round((akhir - Date.now()) / 1000)); // berbasis jam, tetap akurat di latar belakang
          out.textContent = left ? fmt(left) : 'Waktu habis!';
          if (!left) { clearInterval(timerId); el.classList.add('done'); Util.toast('Timer selesai'); try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch (e) { /* abaikan */ } }
        };
        tick(); timerId = setInterval(tick, 500);
      }, D);
    }
    // Lepas kunci layar bila pengguna pindah halaman/tool saat mode masak.
    if (window.IntersectionObserver) new IntersectionObserver(es => { const e = es[es.length - 1]; if (!e.isIntersecting && (!hidup() || !K.offsetParent) && wake) { try { wake.release(); } catch (x) { /* abaikan */ } wake = null; } }).observe(K);

    view();
  }
});
})();
