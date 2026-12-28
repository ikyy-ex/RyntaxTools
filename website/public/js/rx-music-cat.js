/* DIBUAT OTOMATIS dari server/lib/music-cat.mjs (node scripts/sync-music-cat.mjs). Jangan diubah langsung. */
(function () {
// Kategori lagu Rixalys Music: Indonesia ('id'), Inggris ('en'), Phonk ('phonk').
// Fungsi MURNI (tanpa akses jaringan/DOM) supaya sama persis dipakai di server dan di pemutar.
// SUMBER ASLI file ini. Salinan untuk browser (public/js/rx-music-cat.js) dibuat otomatis:  node scripts/sync-music-cat.mjs
//
// Urutan keyakinan:
//   1) Penanda eksplisit: [phonk] / [indonesia] / [inggris] di nama file, nama folder (Phonk/, Indonesia/, Inggris/), tag ID3 genre/bahasa.
//   2) Tebakan dari judul + artis (kamus kata Indonesia vs Inggris). Hanya dipakai bila tidak ada penanda eksplisit.
//   3) Tidak yakin -> '' (lagu tidak dipaksa masuk kategori mana pun, supaya tidak salah kelompok).

const CAT_NAMES = { id: 'Indonesia', en: 'Inggris', phonk: 'Phonk' };
const CAT_KEYS = ['id', 'en', 'phonk'];

const fold = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');

const R_PHONK = /phonk|montagem|brazilian funk|funk brasileiro/;
const R_ID_TAG = /(^|[^a-z0-9])(indonesia|indonesian|indo|ind|id|lagu indonesia|pop indonesia|dangdut|koplo|campursari|nusantara|lokal|nasional)($|[^a-z0-9])/;
const R_EN_TAG = /(^|[^a-z0-9])(inggris|english|eng|en|barat|western|international|internasional|lagu barat|lagu inggris|us|uk)($|[^a-z0-9])/;

/* Penanda eksplisit dari teks bebas (nama folder, tag, genre, bahasa). Hasil: 'phonk' | 'id' | 'en' | ''. */
function catExplicit(text) {
  const s = fold(text); if (!s.trim()) return '';
  if (R_PHONK.test(s)) return 'phonk';
  const a = R_ID_TAG.test(s), b = R_EN_TAG.test(s);
  return a && !b ? 'id' : b && !a ? 'en' : '';
}
/* Kode bahasa ID3 (TLAN: 'ind', 'eng', 'id', 'en', ...) */
function catFromLang(code) {
  const c = fold(code).replace(/[^a-z]/g, '').slice(0, 3);
  return /^(ind|id|in|ina)$/.test(c) ? 'id' : /^(eng|en)$/.test(c) ? 'en' : '';
}

const ID_W = new Set('aku kamu engkau kau kita kami mereka cinta cintaku sayang rindu rinduku hati hatiku jangan tak tidak bukan yang untuk dengan dalam pada saat ketika kalau jika bila karena tapi tetapi atau juga masih sudah belum akan ingin harus hanya selalu pernah lagi sangat sekali terlalu paling semua setiap sebuah ini itu sini situ sana tiada tanpa antara hingga sampai sejak sambil malam siang pagi sore senja hujan bulan bintang matahari langit laut pantai angin cahaya rembulan kopi rumah jalan pulang pergi datang kembali tinggal tinggalkan meninggalkan lupa lupakan ingat kenangan mimpi tidur bangun hidup mati kasih kekasih mantan patah luka air mata tangis bahagia sedih galau senyum tawa rasa jiwa dunia waktu hari esok kemarin nanti dulu kini sekarang selamat maaf terima bersama sendiri sepi doa harap harapan percaya setia janji bohong mungkin entah siapa kenapa mengapa bagaimana kapan berapa oh sayangku denganmu tanpamu untukmu bersamamu selamanya sebelum sesudah setelah belajar pelangi seperti sepertinya mencintai dicintai kucinta kuingin kubisa kutahu ku kau lelah letih lirih perih pedih rapuh runtuh jatuh bangkit tenang tentang terang gelap pelukan peluk genggam gengsi pamit pulanglah hilang menghilang menunggu menanti berharap berjuang bertahan berlari terbang melayang merindu merindukan kusayang kekasihku bidadari putri pangeran raja ratu negeri nusantara indonesia merdeka tanah air bumi sahabat teman sahabatku orang ibu ayah bapak mama papa kakak adik anak keluarga cantik tampan manis indah jelita pesona goyang joget dangdut koplo dendang bunga mawar melati pelita senandung syair puisi surat rahasia rahasiaku diam bicara bisikan suara nada irama lagu'.split(' '));
const EN_W = new Set('the and you your yours i me my mine we us our they them he she it is are was were be been am do does did dont cant wont not no yes love heart baby girl boy man woman night day time life world down up out in on off over under with without for from to of at by about like just all one never ever always again still now when what why how who where tonight feel feeling feelings want need know think say said go going gone come coming stay leave take make let get got give tell call run fall falling dance dancing dream dreams fire rain sun moon stars sky heaven hell blue black red white gold money home road street city light dark lonely alone broken crazy wild young old new good bad best better sweet cold hot high low long soon remember forget kiss touch hold hand hands eyes face mind soul body sorry thank thanks please hello goodbye stop wait believe true real free die live living lose lost found find hurt pain lies lie truth heaven angel angels devil sinner saint party girls boys friends friend summer winter spring autumn morning evening tonight forever together apart away back before after because cause maybe someone something nothing everything anything everybody nobody somebody into through behind beside between against around above below until while since if than then there here this that these those every each some any many much more most less few other another own same such only even also too very really quite rather already yet ago'.split(' '));
const ID_ARTISTS = /\b(tulus|dewa 19|sheila on 7|peterpan|raisa|isyana|hindia|nadin amizah|pamungkas|juicy luicy|mahalini|tiara andini|rizky febian|ebiet|armada|st12|slank|padi|ungu|kangen band|wali|d'masiv|dmasiv|afgan|yura yunita|judika|bernadya|lyodra|ziva magnolya|andmesh|vierra|glenn fredly|chrisye|iwan fals|rhoma irama|via vallen|nella kharisma|denny caknan|happy asmara|guyon waton|ndarboy|didi kempot|lesti|rossa|agnez mo|virgoun|fiersa besari|feby putri|sal priadi|ardhito pramono|reality club|the lantis|payung teduh|danilla|kunto aji|baskara|lomba sihir|nadhif basalamah|anneth|maudy ayunda|adera|kahitna|jikustik|letto|base jam|ada band|nidji|samsons|radja|hijau daun|geisha|repvblik|ipank|pasto|zivilia|wali band|cakra khan|aziz harun|ghea indrawari|keisya levronka|ari lasso|krisdayanti|titi dj|syahrini|ruth sahanaya|prince husein|nabila taqiyyah|elvy sukaesih|mansyur s|vidi aldiano|arsy widianto|tri suaka|zinidin zidan|fabio asher|ghaitsa|salma salsabil|lutfi aulia)\b/;

const EN_ARTISTS = /\b(the weeknd|weeknd|taylor swift|ed sheeran|billie eilish|dua lipa|ariana grande|justin bieber|bruno mars|adele|coldplay|imagine dragons|maroon 5|one direction|harry styles|olivia rodrigo|sia|shawn mendes|charlie puth|post malone|drake|eminem|rihanna|beyonce|lady gaga|katy perry|selena gomez|sam smith|lewis capaldi|the chainsmokers|marshmello|alan walker|avicii|calvin harris|david guetta|martin garrix|kygo|zayn|miley cyrus|doja cat|sabrina carpenter|lana del rey|arctic monkeys|linkin park|green day|nirvana|queen|the beatles|michael jackson|ed sheran|john legend|john mayer|passenger|jason mraz|james arthur|lauv|conan gray|joji|the neighbourhood|tame impala|twenty one pilots|bastille|oasis|blackpink|bts)\b/;
const words = s => fold(s).split(/[^a-z']+/).map(w => w.replace(/'/g, '')).filter(Boolean);
/* Tebakan bahasa dari judul + artis: 'id' | 'en' | ''. Skrip non-Latin (Korea, Jepang, Arab...) tidak ditebak. */
function catHint(title, artist) {
  const raw = String(title || '') + ' ' + String(artist || '');
  const letters = raw.replace(/[^\p{L}]/gu, ''); if (!letters) return '';
  const latin = (letters.match(/[A-Za-z\u00C0-\u024F]/g) || []).length;
  if (latin / letters.length < .8) return '';
  let id = ID_ARTISTS.test(fold(artist)) ? 3 : 0, en = EN_ARTISTS.test(fold(artist)) ? 3 : 0;
  for (const w of words(title)) {
    if (ID_W.has(w)) id += 2; else if (EN_W.has(w)) en += 1;
    else if (w.length >= 6 && /nya$/.test(w)) id += 2;
    else if (w.length >= 5 && /(ku|mu)$/.test(w) && !/^(haiku|kudzu|tofu)$/.test(w)) id += 1;
  }
  for (const w of words(artist)) if (ID_W.has(w) && w.length > 3) id += 1; else if (EN_W.has(w) && w.length > 3) en += .5;
  if (id >= 2 && id > en * 1.2) return 'id';
  if (en >= 1 && en > id * 1.2) return 'en';
  return '';
}

/* Kategori akhir sebuah lagu. t = { cat?, title, artist, album(=nama folder), genre, mood } */
function catOf(t) {
  if (!t) return '';
  if (CAT_KEYS.includes(t.cat)) return t.cat;
  if (/phonk/.test(fold(t.genre))) return 'phonk';
  return catExplicit([t.album, t.genre, t.mood].join(' / ')) || (R_PHONK.test(fold(t.title + ' ' + t.artist)) ? 'phonk' : '') || catHint(t.title, t.artist);
}
/* Dipakai oleh filter ?genre= di daftar lagu: chip "Indonesia" / "Phonk" = kategori. */
function catFromGenreParam(g) {
  g = fold(g).trim(); return g === 'indonesia' || g === 'indonesian' ? 'id' : g === 'inggris' || g === 'english' ? 'en' : g === 'phonk' ? 'phonk' : '';
}

window.RxCat = { CAT_NAMES, CAT_KEYS, catExplicit, catFromLang, catHint, catOf, catFromGenreParam };
})();
