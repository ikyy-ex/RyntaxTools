/* Mockup 3D, Studio 3D, Template PPT, Rapikan Teks. Pustaka dimuat hanya saat dipakai. */
(function () {
  'use strict';
  const S = window.RxStudio, CDN = 'https://cdn.jsdelivr.net/npm/', IMG = 'image/png,image/jpeg,image/webp';
  const area = (k, label, rows) => S.field(label, '<textarea class="field" data-k="' + k + '" rows="' + rows + '"></textarea>');
  const acts = h => '<div class="st-acts">' + h + '</div>', row = h => '<div class="st-row">' + h + '</div>';
  const post = body => S.api('/api/design', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  async function viewer(ui) {
    const three = CDN + 'three@0.147.0/';
    await S.script(three + 'build/three.min.js', () => window.THREE);
    await S.script(three + 'examples/js/controls/OrbitControls.js', () => THREE.OrbitControls);
    const cv = ui.el('view'), R = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.1, 100), group = new THREE.Group();
    const sun = new THREE.DirectionalLight(0xffffff, 0.7); sun.position.set(3, 5, 4);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 0.8), sun, group);
    scene.background = new THREE.Color('#dfe3e8'); cam.position.set(2.5, 1.5, 5);
    cv.hidden = false; cv.style.cssText = 'width:100%;aspect-ratio:1;touch-action:none';
    const ctl = new THREE.OrbitControls(cam, cv);
    const draw = () => {
      const w = cv.clientWidth; if (!w) return;
      R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.setSize(w, w, false); R.render(scene, cam);
    };
    ctl.addEventListener('change', draw); addEventListener('resize', draw);
    const free = o => o.traverse(m => { if (m.geometry) m.geometry.dispose(); [].concat(m.material || []).forEach(x => { if (x.map) x.map.dispose(); x.dispose(); }); });
    const timer = setInterval(() => { if (cv.isConnected) return; clearInterval(timer); removeEventListener('resize', draw); free(scene); ctl.dispose(); R.dispose(); R.forceContextLoss(); }, 2000);
    return { scene, group, draw, free, png: name => { draw(); cv.toBlob(b => b ? S.save(b, name) : ui.say('Gagal membuat PNG.', true)); } };
  }
  const mat = o => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.6 }, o));
  const mesh = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); return o; };

  registerTool({
    id: 'mockup-3d', name: 'Mockup 3D', category: 'Image', badge: 'BARU', description: 'Pasang desainmu pada ponsel, kemasan, mug, atau bingkai 3D.', keywords: 'mockup 3d produk kemasan mug poster',
    icon: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
    mount(root) {
      const ui = S.ui(root, S.file('f', 'Gambar desain', IMG) + row(S.select('kind', 'Produk', [['phone', 'Ponsel'], ['box', 'Kemasan'], ['mug', 'Mug'], ['frame', 'Bingkai poster']]) + S.input('color', 'Warna produk', 'color', '#222222') + S.input('bg', 'Latar', 'color', '#dfe3e8')) + '<canvas class="st-view" data-k="view" hidden></canvas><p class="st-note">Geser untuk memutar, cubit atau scroll untuk zoom.</p>' + acts(S.btn('dl', 'Unduh PNG', true)));
      let v, img;
      /* potong gambar agar mengisi bidang tanpa gepeng */
      const tex = ratio => {
        if (!img) return mat({ color: '#ffffff' });
        const c = S.canvas(1024 * Math.min(1, ratio), 1024 / Math.max(1, ratio)), k = Math.max(c.width / img.width, c.height / img.height);
        c.getContext('2d').drawImage(img, (c.width - img.width * k) / 2, (c.height - img.height * k) / 2, img.width * k, img.height * k);
        const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return mat({ map: t });
      };
      function build() {
        if (!v) return;
        v.free(v.group); v.group.clear(); v.scene.background.set(ui.val('bg'));
        const kind = ui.val('kind'), body = mat({ color: ui.val('color') }), add = (...a) => v.group.add(mesh(...a));
        const slab = (w, h, d, pad) => { add(new THREE.BoxGeometry(w, h, d), body); add(new THREE.PlaneGeometry(w - pad, h - pad), tex((w - pad) / (h - pad)), 0, 0, d / 2 + 0.002); };
        if (kind === 'phone') slab(1.5, 3.1, 0.16, 0.1);
        else if (kind === 'frame') slab(2.2, 3, 0.12, 0.25);
        else if (kind === 'box') slab(1.9, 2.6, 0.9, 0);
        else {
          add(new THREE.CylinderGeometry(1, 1, 2.2, 64), [body, body, body]);
          add(new THREE.CylinderGeometry(1.004, 1.004, 1.8, 64, 1, true, -2.2, 4.4), tex(4.4 / 1.8));
          add(new THREE.TorusGeometry(0.6, 0.13, 12, 32, Math.PI), body, 0, 0, -1); v.group.children[2].rotation.set(0, Math.PI / 2, -Math.PI / 2);
        }
        v.draw();
      }
      const start = () => ui.run(async () => { if (!v) v = await viewer(ui); build(); });
      ui.on('f', 'change', () => ui.run(async () => { img = await S.image(S.need(ui.el('f').files[0]), 1600); if (!v) v = await viewer(ui); build(); }));
      ['kind', 'color', 'bg'].forEach(k => ui.on(k, 'input', build));
      ui.on('dl', 'click', () => v ? v.png('mockup-3d.png') : ui.say('Pratinjau belum siap.', true));
      start();
    }
  });

  registerTool({
    id: 'studio-3d', name: 'Studio 3D', category: 'Image', badge: 'BARU', description: 'Susun bentuk 3D, atur warna dan posisi, lalu ekspor PNG atau GLB.', keywords: 'studio 3d model objek glb render',
    icon: '<path d="M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10"/>',
    mount(root) {
      const ui = S.ui(root, row(S.select('shape', 'Bentuk', [['Box', 'Kubus'], ['Sphere', 'Bola'], ['Cylinder', 'Tabung'], ['Cone', 'Kerucut'], ['Torus', 'Donat']]) + S.select('obj', 'Objek dipilih', [])) + acts(S.btn('add', 'Tambah', true) + S.btn('del', 'Hapus')) +
        '<canvas class="st-view" data-k="view" hidden></canvas>' + row(S.input('color', 'Warna', 'color', '#4f8cff') + S.range('s', 'Ukuran', 2, 30, 10) + S.range('x', 'Kiri / kanan', -30, 30, 0) + S.range('y', 'Bawah / atas', -30, 30, 0) + S.range('z', 'Belakang / depan', -30, 30, 0) + S.range('rx', 'Putar X', -180, 180, 0) + S.range('ry', 'Putar Y', -180, 180, 0)) + acts(S.btn('png', 'Unduh PNG') + S.btn('glb', 'Unduh GLB')));
      let v, n = 0;
      const sel = () => v && v.group.children.find(o => o.name === ui.val('obj'));
      const sync = () => {
        const o = sel(); if (!o) return;
        ui.el('color').value = '#' + o.material.color.getHexString(); ui.el('s').value = o.scale.x * 10;
        ['x', 'y', 'z'].forEach(a => { ui.el(a).value = o.position[a] * 10; });
        ui.el('rx').value = THREE.MathUtils.radToDeg(o.rotation.x); ui.el('ry').value = THREE.MathUtils.radToDeg(o.rotation.y);
      };
      const add = () => {
        if (!v) return;
        if (v.group.children.length >= 30) return ui.say('Maksimal 30 objek.', true);
        const t = ui.val('shape'), args = { Box: [1, 1, 1], Sphere: [0.6, 32, 20], Cylinder: [0.5, 0.5, 1, 32], Cone: [0.6, 1.2, 32], Torus: [0.5, 0.2, 16, 48] }[t];
        const o = mesh(new THREE[t + 'Geometry'](...args), mat({ color: ui.val('color') }), (n % 5) * 0.4, 0, 0);
        o.name = 'Objek ' + (++n); v.group.add(o);
        ui.el('obj').add(new Option(o.name + ' (' + ui.el('shape').selectedOptions[0].text + ')', o.name)); ui.el('obj').value = o.name; sync(); v.draw();
      };
      const start = () => ui.run(async () => { if (!v) { v = await viewer(ui); add(); } });
      ui.on('add', 'click', () => v ? add() : start());
      ui.on('del', 'click', () => { const o = sel(); if (!o) return; v.free(o); v.group.remove(o); ui.el('obj').selectedOptions[0].remove(); sync(); v.draw(); });
      ui.on('obj', 'change', sync);
      ['color', 's', 'x', 'y', 'z', 'rx', 'ry'].forEach(k => ui.on(k, 'input', () => {
        const o = sel(); if (!o) return;
        o.material.color.set(ui.val('color')); o.scale.setScalar(ui.val('s') / 10); o.position.set(ui.val('x') / 10, ui.val('y') / 10, ui.val('z') / 10);
        o.rotation.set(ui.val('rx') * Math.PI / 180, ui.val('ry') * Math.PI / 180, 0); v.draw();
      }));
      ui.on('png', 'click', () => v && v.png('studio-3d.png'));
      ui.on('glb', 'click', () => ui.run(async () => {
        S.need(v && v.group.children.length, 'Tambahkan objek dulu.');
        await S.script(CDN + 'three@0.147.0/examples/js/exporters/GLTFExporter.js', () => THREE.GLTFExporter);
        const data = await new Promise((ok, no) => new THREE.GLTFExporter().parse(v.group, ok, no, { binary: true }));
        S.save(new Blob([data], { type: 'model/gltf-binary' }), 'studio-3d.glb');
      }));
      start();
    }
  });

  /* "# Judul" lalu "- poin" */
  const outline = text => text.split('\n').reduce((a, l) => {
    l = l.trim(); if (!l) return a;
    if (l[0] === '#') a.push({ title: l.replace(/^#+\s*/, ''), points: [] });
    else if (a.length) a[a.length - 1].points.push(l.replace(/^[-•*]\s*/, ''));
    return a;
  }, []);

  registerTool({
    id: 'template-ppt', name: 'Template PPT', category: 'PDF', badge: 'BARU', description: 'Buat presentasi PowerPoint dari topik atau kerangka sendiri.', keywords: 'template ppt pptx powerpoint presentasi slide',
    icon: '<path d="M3 4h18v12H3zM12 16v5M8 21h8"/>',
    mount(root) {
      const ui = S.ui(root, S.input('topic', 'Topik', 'text', '', 'maxlength="500"') + row(S.input('n', 'Jumlah slide', 'number', 7, 'min="3" max="12"') + S.select('theme', 'Tema', [['FFFFFF,1F2937,2563EB', 'Terang'], ['111827,F9FAFB,38BDF8', 'Gelap'], ['FFF7ED,431407,EA580C', 'Hangat'], ['ECFDF5,064E3B,059669', 'Hijau']])) + acts(S.btn('ai', 'Buat kerangka dengan AI', true)) +
        area('out', 'Kerangka (bisa diedit): "# Judul slide", lalu "- poin"', 12) + acts(S.btn('dl', 'Unduh PPTX', true)));
      ui.on('ai', 'click', () => ui.run(async () => {
        const topic = S.need(ui.val('topic').trim(), 'Isi topik dulu.'); ui.say('AI sedang menyusun slide…');
        const r = await post({ op: 'ppt', topic, slides: +ui.val('n') });
        ui.el('out').value = r.slides.map(s => '# ' + s.title + '\n' + s.points.map(p => '- ' + p).join('\n')).join('\n\n'); ui.say('Kerangka siap. Periksa isinya sebelum diunduh.');
      }));
      ui.on('dl', 'click', () => ui.run(async () => {
        const slides = outline(ui.val('out')); S.need(slides.length, 'Kerangka masih kosong. Awali judul slide dengan #.');
        await S.script(CDN + 'pptxgenjs@3.12.0/dist/pptxgen.bundle.js', () => window.PptxGenJS);
        const p = new PptxGenJS(), [bg, fg, ac] = ui.val('theme').split(','); p.layout = 'LAYOUT_WIDE';
        slides.forEach((s, i) => {
          const sl = p.addSlide(), cover = i === 0; sl.background = { color: bg };
          sl.addShape('rect', { x: 0, y: 0, w: cover ? 0.35 : 0.15, h: 7.5, fill: { color: ac } });
          sl.addText(s.title, { x: 0.8, y: cover ? 1.8 : 0.4, w: 11.7, h: cover ? 2 : 1.1, fontSize: cover ? 40 : 30, bold: true, color: fg, fit: 'shrink' });
          if (s.points.length) sl.addText(s.points.map(t => ({ text: t, options: { bullet: !cover, breakLine: true } })), { x: 0.8, y: cover ? 4.1 : 1.8, w: 11.7, h: cover ? 2.4 : 5, fontSize: 20, color: fg, valign: 'top', fit: 'shrink' });
        });
        S.save(await p.write({ outputType: 'blob' }), 'presentasi.pptx');
      }));
    }
  });

  function tidy(t) {
    return t.replace(/\r\n?/g, '\n').replace(/[\u200B\uFEFF]/g, '').split(/\n\s*\n/).map(par => par.split('\n')
      .map(l => l.replace(/[ \t\u00A0]+/g, ' ').trim()
        .split(' ').map(w => /:\/\/|www\.|@/.test(w) ? w : w.replace(/([,;!?])(?=\p{L})/gu, '$1 ')).join(' ').replace(/ +([,.;:!?])(?=\s|$)/g, '$1'))
      /* gabungkan baris terpotong, pertahankan daftar */
      .reduce((a, l) => !a ? l : a + (/^([-•*]|\d+[.)])\s/.test(l) || /[.!?:]$/.test(a) ? '\n' : ' ') + l, '')).filter(Boolean).join('\n\n');
  }

  registerTool({
    id: 'rapikan-teks', name: 'Rapikan Teks', category: 'Text', badge: 'BARU', description: 'Bersihkan spasi dan baris berantakan, atau perbaiki ejaan dengan AI.', keywords: 'rapikan teks spasi paragraf ejaan typo',
    icon: '<path d="M4 6h16M4 12h10M4 18h16"/>',
    mount(root) {
      const ui = S.ui(root, area('in', 'Teks asli', 9) + acts(S.btn('fast', 'Rapikan cepat', true) + S.btn('ai', 'Perbaiki dengan AI')) + area('out', 'Hasil', 9) + acts(S.btn('cp', 'Salin') + S.btn('dl', 'Unduh TXT')));
      const need = k => S.need(ui.val(k).trim(), k === 'in' ? 'Tempel teks dulu.' : 'Belum ada hasil.');
      ui.on('fast', 'click', () => ui.run(async () => { ui.el('out').value = tidy(need('in')); ui.say('Selesai, diproses di perangkatmu.'); }));
      ui.on('ai', 'click', () => ui.run(async () => { const text = need('in'); ui.say('AI sedang memperbaiki…'); ui.el('out').value = (await post({ op: 'rapikan', text })).text; ui.say('Selesai.'); }));
      ui.on('cp', 'click', () => ui.run(async () => {
        need('out'); const o = ui.el('out');
        try { await navigator.clipboard.writeText(o.value); } catch (e) { o.select(); S.need(document.execCommand('copy'), 'Salin manual: teks sudah dipilih.'); }
        ui.say('Tersalin.');
      }));
      ui.on('dl', 'click', () => ui.run(async () => S.save(new Blob([need('out')], { type: 'text/plain' }), 'teks-rapi.txt')));
    }
  });
})();
