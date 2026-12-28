/* RIXALYS — sensor kata kasar/jorok. Kata diganti bintang (***) saat dikirim & saat ditampilkan.
   Memahami huruf berulang ("koooontol"), angka/simbol pengganti huruf ("k0nt0l", "@su") dan pemisah titik/strip ("k.o.n.t.o.l"). */
(function () {
  'use strict';
  if (window.RxCensor) return;
  const SWAP = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's' };
  /* boleh muncul di dalam kata */
  const SUB = ['kontol', 'kntl', 'memek', 'pepek', 'ngentot', 'ngentod', 'ngewe', 'bangsat', 'bajingan', 'jancuk', 'jancok', 'jancik', 'jembut', 'pukimak', 'kimak', 'pantek', 'lonte', 'jablay', 'titit', 'colmek', 'bokep', 'goblok', 'tolol', 'brengsek', 'keparat', 'sialan', 'kampret', 'anjing', 'idiot',
    'fuck', 'bitch', 'asshole', 'bastard', 'nigger', 'nigga', 'faggot', 'pussy', 'dickhead', 'porno'];
  /* hanya sebagai kata utuh (agar kata biasa seperti "class" atau "asumsi" tidak ikut tersensor) */
  const WORD = ['asu', 'babi', 'tai', 'taik', 'cuk', 'peler', 'coli', 'perek', 'entot', 'anjg', 'bgst', 'ajg', 'shit', 'cunt', 'whore', 'slut', 'dick', 'cock', 'porn', 'sex', 'bacot'];
  const pat = w => w.split('').map(c => c + '+').join('[.\\-_]?');
  const reSub = new RegExp('(?:' + SUB.map(pat).join('|') + ')', 'g');
  const reWord = new RegExp('(^|[^a-z0-9])(' + WORD.map(pat).join('|') + ')(?=[^a-z0-9]|$)', 'g');
  const norm = s => s.split('').map(c => { const l = c.toLowerCase(); c = l.length === 1 ? l : c; return SWAP[c] || c; }).join('');

  function ranges(s) {
    const n = norm(s), out = []; let m;
    reSub.lastIndex = 0; while ((m = reSub.exec(n))) { if (!m[0]) { reSub.lastIndex++; continue; } out.push([m.index, m.index + m[0].length]); }
    reWord.lastIndex = 0; while ((m = reWord.exec(n))) { const st = m.index + m[1].length; out.push([st, st + m[2].length]); }
    return out.sort((a, b) => a[0] - b[0]);
  }
  function censor(text) {
    const s = String(text == null ? '' : text); if (!s) return s;
    const r = ranges(s); if (!r.length) return s;
    let res = '', pos = 0;
    for (const [a, b] of r) { if (b <= pos) continue; const st = Math.max(a, pos); res += s.slice(pos, st) + '*'.repeat(Math.max(3, b - st)); pos = b; }
    return res + s.slice(pos);
  }
  window.RxCensor = censor;
  censor.has = s => ranges(String(s || '')).length > 0;
})();
