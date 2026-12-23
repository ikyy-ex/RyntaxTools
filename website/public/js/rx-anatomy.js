/* Organ Manusia 3D: fitur tambahan (lapisan, kamera, potongan, cari, tur, kuis, tutor AI) */
window.RxAnatomy = { attach(x) {
  const T = x.THREE, root = x.root, O = x.ORGANS;
  const v = a => new T.Vector3(...a), save = (k, d) => { try { if (d === undefined) return localStorage.getItem(k); localStorage.setItem(k, d); } catch (e) {} };
  const on = { kulit: true, rangka: true, organ: true, otot: false, saraf: true, darah: true };
  const G = { otot: new T.Group(), saraf: new T.Group(), darah: new T.Group() };
  Object.values(G).forEach(g => x.scene.add(g));
  /* Otot: bentuk skematis pada dada, perut, bahu, leher */
  const mm = new T.MeshStandardMaterial({ color: 0xb4474f, roughness: .55, transparent: true, opacity: .72 });
  const sg = new T.SphereGeometry(1, 24, 18);
  const otot = (p, s, rz = 0) => [-1, 1].forEach(k => { const m = new T.Mesh(sg, mm); m.position.set(p[0] * k, p[1], p[2]); m.scale.set(...s); m.rotation.z = rz * k; G.otot.add(m); });
  otot([.105, .66, .17], [.11, .075, .035], .2); otot([.25, .77, .02], [.065, .09, .075], .5); otot([.045, 1.02, .065], [.022, .11, .022], -.3);
  [.46, .35, .24, .13].forEach(y => otot([.047, y, .175], [.04, .048, .022])); otot([.14, .28, .12], [.04, .2, .045], -.15);
  /* Otot anggota gerak (serat) + tulang lengan, tungkai, tengkorak */
  const fc = document.createElement('canvas'); fc.width = 64; fc.height = 64; const cx = fc.getContext('2d');
  cx.fillStyle = '#b34a52'; cx.fillRect(0, 0, 64, 64); for (let i = 0; i < 64; i += 2) { cx.fillStyle = 'rgba(' + (i % 4 ? '120,30,40' : '220,120,120') + ',.35)'; cx.fillRect(i, 0, 1, 64); }
  const ft = new T.CanvasTexture(fc); ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(2, 3);
  const lm = new T.MeshStandardMaterial({ map: ft, roughness: .5, transparent: true, opacity: .8 });
  const bm = new T.MeshStandardMaterial({ color: 0xe9dfc8, roughness: .55, transparent: true, opacity: .8 });
  const ell = (a, b, r, mat, grp, t0 = .08, t1 = .92) => { const p1 = v(a), p2 = v(b), d = p2.clone().sub(p1), s0 = p1.clone().addScaledVector(d, t0), s1 = p1.clone().addScaledVector(d, t1), dd = s1.clone().sub(s0);
    const m = new T.Mesh(sg, mat); m.position.copy(s0).addScaledVector(dd, .5); m.quaternion.setFromUnitVectors(v([0, 1, 0]), dd.clone().normalize()); m.scale.set(r, dd.length() * .5, r * .85); grp.add(m); };
  const cyl = (a, b, r) => { const p1 = v(a), p2 = v(b), d = p2.clone().sub(p1), m = new T.Mesh(new T.CylinderGeometry(r, r * 1.15, d.length(), 10), bm); m.position.copy(p1).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(v([0, 1, 0]), d.clone().normalize()); x.skel.add(m); const j = new T.Mesh(new T.SphereGeometry(r * 1.7, 12, 10), bm); j.position.copy(p1); x.skel.add(j); };
  [-1, 1].forEach(s => {
    const L = [[[s * .28, .77, 0], [s * .37, .36, .02], .056], [[s * .37, .36, .02], [s * .43, -.04, .07], .04], [[s * .135, -.28, 0], [s * .155, -.86, .01], .086], [[s * .155, -.86, .01], [s * .165, -1.42, -.01], .055]];
    L.forEach(([a, b, r]) => { ell(a, b, r, lm, G.otot); cyl(a, b, r * .26); });
  });
  /* Tengkorak: kranium, rahang, rongga mata & hidung */
  const sm = new T.MeshStandardMaterial({ color: 0xece4cf, roughness: .5, transparent: true, opacity: .5, depthWrite: false });
  const dk = new T.MeshBasicMaterial({ color: 0x050914, transparent: true, opacity: .85 });
  const bone = (m, p, sc, rot = [0, 0, 0]) => { const e = new T.Mesh(sg, m); e.position.set(...p); e.scale.set(...sc); e.rotation.set(...rot); x.skel.add(e); return e; };
  bone(sm, [0, 1.46, -.005], [.1, .115, .108]); bone(sm, [0, 1.385, .065], [.062, .05, .055]); bone(sm, [0, 1.335, .04], [.066, .028, .07]);
  [-1, 1].forEach(k => { bone(dk, [k * .04, 1.43, .098], [.021, .021, .012]); bone(sm, [k * .075, 1.4, .02], [.014, .045, .03]); });
  bone(dk, [0, 1.385, .118], [.01, .016, .008]);
  /* Tulang rusuk bawah, tulang dada, tulang selangka, panggul */
  [.3, .34, .38].forEach((ry, i) => [-1, 1].forEach(k => { const c = new T.CatmullRomCurve3([v([0, ry, -.11]), v([k * (.17 - i * .015), ry - .01, -.01]), v([k * (.06 - i * .01), ry - .04, .1])]); x.skel.add(new T.Mesh(new T.TubeGeometry(c, 16, .0065, 6, false), bm)); }));
  bone(bm, [0, .6, .128], [.026, .13, .012]);
  [-1, 1].forEach(k => { const c = new T.CatmullRomCurve3([v([k * .02, .77, .11]), v([k * .12, .795, .075]), v([k * .24, .79, .01])]); x.skel.add(new T.Mesh(new T.TubeGeometry(c, 14, .008, 6, false), bm));
    bone(bm, [k * .125, -.15, -.01], [.105, .085, .04], [.1, k * .4, k * .5]); bone(bm, [k * .035, -.3, .1], [.045, .014, .02], [0, 0, k * .4]); });
  bone(bm, [0, -.2, -.095], [.04, .08, .02]);
  /* Otak: lekuk (gyrus) pada permukaan */
  const ot = x.groups.otak; if (ot) ot.traverse(m => { if (!m.isMesh || m.userData.gy) return; m.userData.gy = 1; m.geometry = m.geometry.clone(); const ps = m.geometry.attributes.position, q = new T.Vector3();
    for (let i = 0; i < ps.count; i++) { q.fromBufferAttribute(ps, i); const l = q.length() || 1, d = Math.sin(q.x * 85 + q.y * 35) + Math.sin(q.y * 95 - q.z * 45) + Math.sin(q.z * 90 + q.x * 55); q.multiplyScalar(1 + d * .028 / Math.max(l, .05) * .5); ps.setXYZ(i, q.x, q.y, q.z); }
    m.geometry.computeVertexNormals(); });
  /* Saraf: sumsum tulang belakang dan cabang */
  const nm = new T.MeshBasicMaterial({ color: 0xfacc15 });
  const tube = (pts, r, g, m) => { const c = new T.CatmullRomCurve3(pts.map(v)); g.add(new T.Mesh(new T.TubeGeometry(c, 32, r, 6, false), m)); return c; };
  tube([[0, 1.4, -.02], [0, 1.05, -.06], [0, .5, -.09], [0, 0, -.07]], .012, G.saraf, nm);
  [.92, .72, .55, .38, .2, .04].forEach((y, i) => [-1, 1].forEach(k => tube([[0, y, -.08], [k * .11, y - .04, -.03], [k * (i ? .19 : .33), y - .1, .03]], .004, G.saraf, nm)));
  /* Saluran napas: trakea dan bronkus bercabang */
  G.bronkus = new T.Group(); x.scene.add(G.bronkus);
  const br = new T.MeshStandardMaterial({ color: 0xf1d6d6, roughness: .5 });
  tube([[0, 1.04, .03], [0, .8, .04]], .011, G.bronkus, br);
  [-1, 1].forEach(k => { [[[0, .8, .04], [k * .04, .74, .045], [k * .09, .66, .04]], [[k * .09, .66, .04], [k * .13, .6, .035], [k * .16, .5, .03]], [[k * .09, .66, .04], [k * .14, .68, .03], [k * .17, .72, .02]], [[k * .07, .7, .04], [k * .1, .55, .045], [k * .115, .42, .04]]].forEach((pts, i) => tube(pts, i ? .0055 : .008, G.bronkus, br)); });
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

  const E = x.esc, ic = (a, t) => '<button type="button" class="chip text-xs" ' + a + '>' + t + '</button>';
  const md = s => { let h = '', l = null; const cl = () => { if (l) { h += '</' + l + '>'; l = null; } };
    const inl = t => E(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
    String(s).split('\n').forEach(r => { let m;
      if ((m = r.match(/^\s*#{1,4}\s+(.*)/))) { cl(); h += '<h5>' + inl(m[1]) + '</h5>'; }
      else if ((m = r.match(/^\s*[-*•]\s+(.*)/))) { if (l !== 'ul') { cl(); h += '<ul>'; l = 'ul'; } h += '<li>' + inl(m[1]) + '</li>'; }
      else if ((m = r.match(/^\s*\d+[.)]\s+(.*)/))) { if (l !== 'ol') { cl(); h += '<ol>'; l = 'ol'; } h += '<li>' + inl(m[1]) + '</li>'; }
      else { cl(); if (r.trim()) h += '<p>' + inl(r) + '</p>'; } }); cl(); return h; };
  /* Pencarian ditaruh di atas daftar organ */
  const sb = document.createElement('div'); sb.style.margin = '0 0 8px';
  sb.innerHTML = '<input class="field rx-an-f" style="width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);border-radius:14px;color:#fff;padding:9px 12px;font-size:.85rem" data-q type="search" placeholder="Cari organ" aria-label="Cari organ"><div class="rr" data-res style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"></div>';
  const chips = root.querySelector('#org-chips'); chips.parentNode.insertBefore(sb, chips);
  const box = document.createElement('div'); box.className = 'rx-an';
  box.innerHTML =
    '<div class="ax-card"><h4>Tampilan Tubuh</h4><div class="rr">' + Object.keys(on).map(k => ic('data-l="' + k + '" aria-pressed="' + on[k] + '"', k[0].toUpperCase() + k.slice(1))).join('') + '</div><div class="rr">' + ic('data-c="0"', 'Depan') + ic('data-c="1"', 'Belakang') + ic('data-c="0.5"', 'Samping') + '</div></div>' +
    '<div class="ax-card"><h4>Belajar</h4><div class="rr">' + ic('data-tur="1"', 'Tur Berpemandu') + ic('data-turp="1"', '◀') + ic('data-turn="1"', '▶') + ic('data-kuis="1"', 'Kuis') + '</div><div class="tx" data-out aria-live="polite"></div></div>' +
    '<details class="ax-card wide"><summary>Pengaturan Lanjutan</summary><div style="display:grid;gap:10px;margin-top:10px"><div class="rr" style="align-items:center;flex-wrap:nowrap"><span class="text-xs" style="flex:none">Potongan Melintang</span><button type="button" class="btn text-xs" data-cs="-5" aria-label="Kurangi">−</button><input type="range" data-cut min="0" max="100" value="0" aria-label="Potongan melintang"><button type="button" class="btn text-xs" data-cs="5" aria-label="Tambah">+</button></div>' +
    '<label class="text-xs" style="display:grid;gap:4px">Kualitas Grafis<select class="field" data-gq><option value="rendah">Hemat (HP lama)</option><option value="sedang">Sedang</option><option value="tinggi">Tinggi</option></select></label></div></details>' +
    '<div class="ax-card wide"><h4>Tutor AI</h4><div class="ax-chat" data-chat></div><div class="rr">' + ic('data-sg="Jelaskan cara kerjanya"', 'Cara kerja') + ic('data-sg="Apa penyakit yang umum terjadi dan cara pencegahannya?"', 'Penyakit umum') + ic('data-sg="Bandingkan dengan organ lain di sekitarnya"', 'Bandingkan') + '</div><div style="display:flex;gap:8px"><input class="field" data-ask maxlength="300" placeholder="Ketik pertanyaan di sini…" aria-label="Pertanyaan"><button type="button" class="btn text-xs active" data-send aria-label="Kirim">Kirim ➤</button></div></div>';
  (root.querySelector('#org-stage') || root).parentNode.appendChild(box);
  const modes = root.querySelector('.ax-modes'); if (modes) box.querySelector('.ax-card').insertBefore(modes, box.querySelector('.ax-card .rr'));
  const $ = s => box.querySelector(s), out = $('[data-out]'), chat = $('[data-chat]'), hist = [];
  const q = save('rx-anat-q') || (innerWidth < 700 ? 'sedang' : 'tinggi'); $('[data-gq]').value = q; setQ(q);
  const paint = () => box.querySelectorAll('[data-l]').forEach(e => { e.classList.toggle('active', on[e.dataset.l]); e.setAttribute('aria-pressed', on[e.dataset.l]); }); paint();
  let tur = -1, ans = null, skor = [0, 0];
  const goTur = n => { tur = (tur + n + O.length) % O.length; const o = O[tur]; x.select(o.id); out.innerHTML = '<b>Tur ' + (tur + 1) + '/' + O.length + ': ' + E(o.name) + '</b><br>' + E(o.summary); };
  const cut = n => { plane.constant = .3 - n * .0035; x.renderer.clippingPlanes = n ? [plane] : []; };
  const say = (c, h) => { const m = document.createElement('div'); m.className = 'ax-msg ' + c; m.innerHTML = h; chat.appendChild(m); chat.scrollTop = chat.scrollHeight; return m; };
  const tanya = async ask => {
    const o = O.find(p => p.id === x.sel()); if (!ask) return; $('[data-ask]').value = ''; say('u', E(ask));
    const w = say('a', '<span class="ax-dots">Tutor sedang menjawab</span>'); $('[data-send]').disabled = true;
    const sys = 'Kamu tutor anatomi berbahasa Indonesia. Jawab ringkas dengan format Markdown (judul kecil, daftar, **tebal**). Gunakan pengetahuan anatomi baku, katakan jika tidak yakin, jangan mengarang sumber, jangan mendiagnosis.' + (o ? ' Organ terpilih: ' + o.name + ' (' + o.latin + '). ' + o.summary : '');
    try { const r = await fetch('/api/snifox', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'system', content: sys }, ...hist.slice(-6), { role: 'user', content: ask }] }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error); hist.push({ role: 'user', content: ask }, { role: 'assistant', content: j.reply }); w.innerHTML = md(j.reply) + '<p style="opacity:.55;font-size:.68rem">Bukan nasihat medis.</p>'; }
    catch (err) { w.textContent = err.message || 'Tutor tidak bisa dihubungi. Periksa koneksi.'; }
    $('[data-send]').disabled = false; chat.scrollTop = chat.scrollHeight;
  };
  document.querySelector('[data-q]').addEventListener('input', e => { const s = e.target.value.trim().toLowerCase(); sb.querySelector('[data-res]').innerHTML = s ? O.filter(o => (o.name + ' ' + o.latin).toLowerCase().includes(s)).map(o => ic('data-o="' + o.id + '"', E(o.name))).join('') || '<span class="text-xs">Tidak ditemukan.</span>' : ''; });
  sb.addEventListener('click', e => { const t = e.target.closest('[data-o]'); if (t) x.select(t.dataset.o); });
  box.addEventListener('input', e => { if (e.target.matches('[data-cut]')) cut(+e.target.value); if (e.target.matches('[data-gq]')) setQ(e.target.value); });
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-ask]')) tanya(e.target.value.trim()); });
  box.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.l) { on[d.l] = !on[d.l]; paint(); }
    else if (d.c) x.moveCam(+d.c * Math.PI, Math.PI / 2, x.cam.radius, x.cam.target.clone(), 700);
    else if (d.tur) { tur = -1; goTur(1); }
    else if (d.turn) goTur(1); else if (d.turp) goTur(-1);
    else if (d.kuis) { const o = O[Math.random() * O.length | 0]; ans = o.id; const set = [o, ...O.filter(p => p !== o).sort(() => Math.random() - .5).slice(0, 3)].sort(() => Math.random() - .5);
      out.innerHTML = '<b>Skor ' + skor[0] + '/' + skor[1] + '</b><br>Organ apa yang berfungsi: ' + E(o.functions[Math.random() * o.functions.length | 0]) + '<div class="rr" style="margin-top:6px">' + set.map(p => ic('data-j="' + p.id + '"', E(p.name))).join('') + '</div>'; }
    else if (d.j) { const o = O.find(p => p.id === ans); skor[1]++; if (d.j === ans) skor[0]++; out.innerHTML = (d.j === ans ? 'Benar. ' : 'Belum tepat, jawabannya <b>' + E(o.name) + '</b>. ') + E(o.fact) + '<br><b>Skor ' + skor[0] + '/' + skor[1] + '</b>'; x.select(ans); }
    else if (d.cs) { const r = $('[data-cut]'); r.value = Math.max(0, Math.min(100, +r.value + +d.cs)); cut(+r.value); }
    else if (d.sg) tanya(d.sg);
    else if ('send' in d) tanya($('[data-ask]').value.trim());
  });
  /* Opsional: taruh model tubuh berlisensi di public/models/human.glb sebagai kulit kaca */
  fetch('models/human.glb', { method: 'HEAD' }).then(r => { if (!r.ok) return;
    const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js';
    sc.onload = () => new T.GLTFLoader().load('models/human.glb', g => { const o = g.scene, bb = new T.Box3().setFromObject(o), sz = bb.getSize(new T.Vector3()), c = bb.getCenter(new T.Vector3());
      const k = 3.1 / sz.y; o.scale.setScalar(k); o.position.set(-c.x * k, .05 - c.y * k, -c.z * k);
      o.traverse(m => { if (m.isMesh) { m.material = x.skinMat; m.userData.isBody = true; } }); x.scene.add(o); x.body.visible = false; x.glb = o; });
    document.head.appendChild(sc); }).catch(() => {});
  return t => {
    if (x.glb) { x.glb.visible = on.kulit; x.body.visible = false; }
    if (!on.kulit) x.body.visible = false;
    if (!on.rangka) x.skel.visible = false;
    Object.values(x.groups).forEach(g => g.visible = on.organ); G.bronkus.visible = on.organ;
    for (const k in on) if (G[k]) G[k].visible = on[k];
    if (on.darah) flows.forEach(f => f.d.position.copy(f.c.getPointAt((t * .25 + f.o) % 1)));
  };
} };
