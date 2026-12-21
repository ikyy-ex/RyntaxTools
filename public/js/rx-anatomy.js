/* Organ Manusia 3D: fitur tambahan (lapisan, kamera, potongan, cari, tur, kuis, tutor AI) */
window.RxAnatomy = { attach(x) {
  const T = x.THREE, root = x.root, O = x.ORGANS;
  const v = a => new T.Vector3(...a), save = (k, d) => { try { if (d === undefined) return localStorage.getItem(k); localStorage.setItem(k, d); } catch (e) {} };
  const on = { kulit: true, rangka: true, organ: true, otot: false, saraf: false, darah: false };
  const G = { otot: new T.Group(), saraf: new T.Group(), darah: new T.Group() };
  Object.values(G).forEach(g => x.scene.add(g));
  /* Otot: bentuk skematis pada dada, perut, bahu, leher */
  const mm = new T.MeshStandardMaterial({ color: 0xb4474f, roughness: .55, transparent: true, opacity: .72 });
  const sg = new T.SphereGeometry(1, 24, 18);
  const otot = (p, s, rz = 0) => [-1, 1].forEach(k => { const m = new T.Mesh(sg, mm); m.position.set(p[0] * k, p[1], p[2]); m.scale.set(...s); m.rotation.z = rz * k; G.otot.add(m); });
  otot([.105, .66, .17], [.11, .075, .035], .2); otot([.25, .77, .02], [.065, .09, .075], .5); otot([.045, 1.02, .065], [.022, .11, .022], -.3);
  [.46, .35, .24, .13].forEach(y => otot([.047, y, .175], [.04, .048, .022])); otot([.14, .28, .12], [.04, .2, .045], -.15);
  /* Saraf: sumsum tulang belakang dan cabang */
  const nm = new T.MeshBasicMaterial({ color: 0xfacc15 });
  const tube = (pts, r, g, m) => { const c = new T.CatmullRomCurve3(pts.map(v)); g.add(new T.Mesh(new T.TubeGeometry(c, 32, r, 6, false), m)); return c; };
  tube([[0, 1.4, -.02], [0, 1.05, -.06], [0, .5, -.09], [0, 0, -.07]], .012, G.saraf, nm);
  [.92, .72, .55, .38, .2, .04].forEach((y, i) => [-1, 1].forEach(k => tube([[0, y, -.08], [k * .11, y - .04, -.03], [k * (i ? .19 : .33), y - .1, .03]], .004, G.saraf, nm)));
  /* Peredaran darah: pembuluh + partikel mengalir */
  const flows = [], dot = new T.SphereGeometry(.011, 8, 8);
  [[0xef4444, [[.03, .7, .05], [.02, .82, .02], [-.01, .78, -.05], [-.015, .35, -.06], [-.015, -.12, -.05]]], [0x3b82f6, [[-.04, -.12, -.04], [-.045, .32, -.04], [-.04, .68, .03], [-.04, .85, .02]]],
   [0xef4444, [[.02, .82, .02], [.05, 1.05, .03], [.04, 1.4, .02]]], [0xef4444, [[0, .8, 0], [.2, .8, 0], [.33, .5, 0]]], [0x3b82f6, [[-.33, .5, 0], [-.2, .8, 0], [-.04, .8, .02]]]].forEach(([col, pts]) => {
    const m = new T.MeshBasicMaterial({ color: col }), c = tube(pts, .006, G.darah, m);
    for (let i = 0; i < 9; i++) { const d = new T.Mesh(dot, m); G.darah.add(d); flows.push({ d, c, o: i / 9 }); }
  });
  /* Potongan melintang */
  const plane = new T.Plane(v([0, 0, -1]), 1);
  const setQ = q => { const r = { rendah: 1, sedang: 1.5, tinggi: 2 }[q] || 1.5; x.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, r)); x.renderer.setSize(x.stage.clientWidth, x.stage.clientHeight); save('rx-anat-q', q); };

  const box = document.createElement('div'); box.className = 'rx-an';
  const b = (a, t) => '<button type="button" class="chip text-xs" ' + a + '>' + t + '</button>';
  box.innerHTML = '<style>.rx-an{margin-top:12px;padding:14px;border-radius:18px;background:rgba(24,28,34,.62);border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(18px);color:#eef0f3;display:grid;gap:10px}.rx-an div.r{display:flex;flex-wrap:wrap;gap:6px}.rx-an .field{width:100%;min-width:0}.rx-an .out{font-size:.85rem;line-height:1.5;white-space:pre-wrap}.rx-an input[type=range]{width:100%}</style>' +
    '<input class="field" data-q type="search" placeholder="Cari organ (nama atau Latin)" aria-label="Cari organ"><div class="r" data-res></div>' +
    '<div class="r">' + Object.keys(on).map(k => b('data-l="' + k + '" aria-pressed="' + on[k] + '"', k[0].toUpperCase() + k.slice(1))).join('') + '</div>' +
    '<div class="r">' + b('data-c="0"', 'Depan') + b('data-c="1"', 'Belakang') + b('data-c="0.5"', 'Samping') + b('data-tur="1"', 'Tur berpemandu ▶') + b('data-kuis="1"', 'Kuis') + '</div>' +
    '<label class="text-xs">Potongan melintang<input type="range" data-cut min="0" max="100" value="0"></label>' +
    '<label class="text-xs">Kualitas grafis <select class="field" data-gq><option value="rendah">Hemat (HP)</option><option value="sedang">Sedang</option><option value="tinggi">Tinggi</option></select></label>' +
    '<div class="out" data-out aria-live="polite"></div>' +
    '<input class="field" data-ask maxlength="300" placeholder="Tanya Tutor AI tentang organ terpilih" aria-label="Pertanyaan"><button type="button" class="btn text-xs" data-send>Tanya Tutor AI</button>';
  root.appendChild(box);
  const $ = s => box.querySelector(s), out = $('[data-out]');
  const q = save('rx-anat-q') || (innerWidth < 700 ? 'sedang' : 'tinggi'); $('[data-gq]').value = q; setQ(q);
  const paint = () => box.querySelectorAll('[data-l]').forEach(e => e.classList.toggle('active', on[e.dataset.l])); paint();
  let tur = -1, ans = null;
  box.addEventListener('input', e => {
    if (e.target.matches('[data-q]')) { const s = e.target.value.trim().toLowerCase(); $('[data-res]').innerHTML = s ? O.filter(o => (o.name + ' ' + o.latin).toLowerCase().includes(s)).map(o => b('data-o="' + o.id + '"', o.name)).join('') || 'Tidak ditemukan.' : ''; }
    if (e.target.matches('[data-cut]')) { const n = +e.target.value; plane.constant = .3 - n * .0035; x.renderer.clippingPlanes = n ? [plane] : []; }
    if (e.target.matches('[data-gq]')) setQ(e.target.value);
  });
  box.addEventListener('click', async e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.l) { on[d.l] = !on[d.l]; t.setAttribute('aria-pressed', on[d.l]); paint(); }
    else if (d.o) x.select(d.o);
    else if (d.c) x.moveCam(+d.c * Math.PI, Math.PI / 2, x.cam.radius, x.cam.target.clone(), 700);
    else if (d.tur) { tur = (tur + 1) % O.length; const o = O[tur]; x.select(o.id); out.textContent = 'Tur ' + (tur + 1) + '/' + O.length + ': ' + o.name + '\n' + o.summary; t.textContent = 'Tur: berikutnya ▶'; }
    else if (d.kuis) { const o = O[Math.random() * O.length | 0]; ans = o.id; const set = [o, ...O.filter(p => p !== o).sort(() => Math.random() - .5).slice(0, 3)].sort(() => Math.random() - .5);
      out.innerHTML = 'Organ apa yang berfungsi: ' + x.esc(o.functions[Math.random() * o.functions.length | 0]) + '<div class="r">' + set.map(p => b('data-j="' + p.id + '"', p.name)).join('') + '</div>'; }
    else if (d.j) { const o = O.find(p => p.id === ans); out.textContent = (d.j === ans ? 'Benar. ' : 'Belum tepat. Jawabannya ' + o.name + '. ') + o.fact; x.select(ans); }
    else if ('send' in d) {
      const ask = $('[data-ask]').value.trim(), o = O.find(p => p.id === x.sel()); if (!ask) return;
      t.disabled = true; out.textContent = 'Tutor sedang menjawab…';
      const sys = 'Kamu tutor anatomi berbahasa Indonesia. Jawab ringkas, berdasarkan pengetahuan anatomi baku. Katakan jika tidak yakin, jangan mengarang sumber, dan jangan mendiagnosis.' + (o ? ' Organ terpilih: ' + o.name + ' (' + o.latin + '). ' + o.summary : '');
      try { const r = await fetch('/api/snifox', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'system', content: sys }, { role: 'user', content: ask }] }) });
        const j = await r.json(); if (!r.ok) throw new Error(j.error); out.textContent = j.reply + '\n\nJawaban AI, bukan nasihat medis. Cek ke buku anatomi atau tenaga medis.'; }
      catch (err) { out.textContent = err.message || 'Tutor tidak bisa dihubungi. Periksa koneksi.'; }
      t.disabled = false;
    }
  });
  return t => {
    if (!on.kulit) x.body.visible = false;
    if (!on.rangka) x.skel.visible = false;
    Object.values(x.groups).forEach(g => g.visible = on.organ);
    for (const k in G) G[k].visible = on[k];
    if (on.darah) flows.forEach(f => f.d.position.copy(f.c.getPointAt((t * .25 + f.o) % 1)));
  };
} };
