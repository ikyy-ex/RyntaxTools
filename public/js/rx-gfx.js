/* Pengaturan grafik game (tersimpan di perangkat). Otomatis = perilaku bawaan game. */
(function () {
  const get = k => { try { return localStorage.getItem(k) || 'auto'; } catch (e) { return 'auto'; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  window.RxGfx = {
    quality: () => get('rx-gfx-q'), fpsPref: () => get('rx-gfx-fps'),
    setQuality: v => set('rx-gfx-q', v), setFps: v => set('rx-gfx-fps', v),
    fps: () => +get('rx-gfx-fps') || 0,
    dpr: max => Math.min(window.devicePixelRatio || 1, max, { low: 1, medium: 1.5 }[get('rx-gfx-q')] || max)
  };
})();
