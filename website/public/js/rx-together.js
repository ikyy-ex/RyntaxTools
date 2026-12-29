/* =====================================================================
   RIXALYS TOGETHER — dengar bareng + chat real-time (maks. 50 orang)
   Berdiri sendiri: tampilan hidup di Shadow DOM sehingga CSS/animasi Rixalys
   tidak terpengaruh. Backend: Supabase (SQL-RYNTAX-TOGETHER.sql).
   Musik: hanya S3 lewat /api/ryntax-music (Range streaming).
   ===================================================================== */
(function () {
  'use strict';
  if (window.__rxTogether) return; window.__rxTogether = true;

  const API = '/api/ryntax-music';
  const sb = () => window.RYNTAX_SUPABASE || null;
  const cz = s => (window.RxCensor ? window.RxCensor(s) : s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* abaikan */ } } };
  const coverUrl = id => /^s3:[\w.-]+$/.test(id || '') ? API + '?cover=' + encodeURIComponent(id) : '';
  const streamUrl = id => API + '?stream=' + encodeURIComponent(id);
  const ERR = {
    LOGIN: 'Masuk dulu untuk memakai Rixalys Together.', NO_ROOM: 'Ruangan tidak ditemukan atau sudah ditutup.', ROOM_FULL: 'Ruangan penuh (50 orang).',
    KICKED: 'Kamu telah dikeluarkan dari ruangan ini.', NOT_MEMBER: 'Kamu sudah tidak berada di ruangan.', HOST_ONLY: 'Hanya host yang bisa melakukan ini.',
    BAD_TRACK: 'Database Together belum diperbarui untuk lagu S3. Jalankan SQL-FIX-TOGETHER.sql di Supabase > SQL Editor.', QUEUE_FULL: 'Antrean penuh (100 lagu).', QUEUE_LIMIT: 'Maksimal 10 permintaan lagu per orang.',
    SLOW_DOWN: 'Terlalu cepat. Tunggu sebentar.', NOT_FRIEND: 'Kamu hanya bisa mengundang teman.'
  };
  const errText = e => {
    const m = String((e && (e.message || e)) || ''), k = Object.keys(ERR).find(x => m.includes(x));
    if (k) return ERR[k];
    if (/could not find|does not exist|PGRST20[25]|schema cache/i.test(m + (e && e.code || ''))) return 'Server Together belum disiapkan (jalankan SQL-RYNTAX-TOGETHER.sql).';
    if (/fetch|network/i.test(m)) return 'Koneksi bermasalah. Coba lagi.';
    return m || 'Terjadi kesalahan.';
  };

  const ICON = {
    back: '<path d="M15 5l-7 7 7 7"/>', more: '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></g>',
    plus: '<path d="M12 5v14M5 12h14"/>', qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 20h1"/>',
    list: '<path d="M9 7h11M9 12h11M9 17h11M4 7h.01M4 12h.01M4 17h.01"/>', share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.4 10.8l7.2-4.5M8.4 13.2l7.2 4.5"/>',
    down: '<path d="M6 9l6 6 6-6"/>', up: '<path d="M12 19V6M6 11l6-6 6 6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    play: '<path d="M7 5l12 7-12 7z" fill="currentColor"/>', pause: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" stroke="none"/>',
    next: '<path d="M4 6l8 6-8 6zM13 6l8 6-8 6z" fill="currentColor" stroke="none"/>', heart: '<path d="M12 20s-8-4.8-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 6.200-8 11-8 11z"/>',
    note: '<circle cx="8" cy="18" r="3"/><path d="M11 18V4l8 2v4l-8-2"/>', live: '<circle cx="12" cy="12" r="2"/><path d="M8 8a6 6 0 000 8M16 8a6 6 0 010 8M5 5a10 10 0 000 14M19 5a10 10 0 010 14"/>',
    reply: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 016 6v3"/>', copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/>',
    warn: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>', eye: '<path d="M3 3l18 18M10.6 6.1A10 10 0 0112 6c5 0 8.5 4 9.5 6a14 14 0 01-2.7 3.4M6.3 7.6C4.2 9 2.8 11 2.5 12c1 2 4.5 6 9.5 6 1.4 0 2.7-.3 3.8-.8"/>',
    out: '<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>', go: '<path d="M9 6l6 6-6 6"/>',
    crown: '<path d="M3 8l5 4 4-7 4 7 5-4-2 11H5z" fill="#fff" stroke="none"/>'
  };
  const svg = (n, s) => '<svg viewBox="0 0 24 24" width="' + (s || 22) + '" height="' + (s || 22) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[n] + '</svg>';

  const CSS = `
:host{all:initial}
*{box-sizing:border-box;margin:0;padding:0;font-family:Inter,Outfit,system-ui,-apple-system,Roboto,sans-serif;-webkit-tap-highlight-color:transparent}
button,input{font:inherit;color:inherit;border:0;background:none;outline:none}
button{cursor:pointer}button:disabled{opacity:.35;cursor:default}
button:focus-visible,input:focus-visible{outline:2px solid #8ab4ff;outline-offset:2px}
[hidden]{display:none!important}
.app{position:fixed;left:0;right:0;top:0;height:100%;height:100dvh;z-index:98000;background:#0e1114;color:#fff;display:flex;justify-content:center}
.col{width:100%;max-width:520px;height:100%;display:flex;flex-direction:column;min-height:0;position:relative;overflow:hidden}
.hd{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 14px) 14px 10px}
.hd h1{flex:1;text-align:center;font-size:17px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb{width:42px;height:42px;flex:none;border-radius:50%;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.13);display:grid;place-items:center}
.seg{display:flex;margin:4px 16px 0;background:#202327;border-radius:99px;padding:2px}
.seg button{flex:1;padding:10px;border-radius:99px;font-size:13px;font-weight:600;color:#e8eaed}
.seg button.on{background:#565a60;color:#fff}
.scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:18px 16px 12px}
.big{width:100%;height:50px;border-radius:14px;display:flex;align-items:center;justify-content:center;gap:10px;font-size:.92rem;font-weight:700;color:#edeeef;background:rgba(22,26,29,.78);border:1px solid rgba(184,187,191,.28);margin-bottom:10px;transition:transform .15s}
.big:active{transform:scale(.98)}
.big.w{background:linear-gradient(135deg,#7f8388,#73777d);color:#fff;border-color:transparent;box-shadow:0 8px 20px rgba(115,119,125,.35)}
.big.dg{color:#ff8a80}
.card{display:flex;align-items:center;gap:13px;width:100%;padding:12px 14px;margin-bottom:10px;text-align:left;border-radius:18px;background:rgba(22,26,29,.78);border:1px solid rgba(184,187,191,.16);transition:transform .15s,border-color .15s}
.card:active{transform:scale(.985);border-color:rgba(184,187,191,.28)}
.card .cv{width:48px;height:48px;border-radius:14px;background:linear-gradient(145deg,rgba(158,162,167,.2),rgba(92,96,102,.22));border:1px solid rgba(184,187,191,.28)}
.card .go{flex:none;color:#767a7f}
.sbd-back{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(16,20,23,.62);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);animation:sbdFade .18s ease}
.sbd-card{width:100%;max-width:360px;border-radius:22px;padding:26px 22px 20px;text-align:center;color:#edeeef;background:linear-gradient(180deg,rgba(37,40,43,.98),rgba(23,27,30,.98));border:1px solid rgba(171,174,179,.28);box-shadow:0 24px 60px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.03) inset;animation:sbdPop .22s cubic-bezier(.2,.9,.3,1.2)}
.sbd-ico{width:58px;height:58px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;background:rgba(117,121,127,.15);color:#9b9fa4;box-shadow:0 0 0 6px rgba(117,121,127,.08)}
.sbd-title{font-size:1.05rem;font-weight:700;margin:0 0 6px}
.sbd-msg{font-size:.88rem;line-height:1.5;color:#a4a8ad;white-space:pre-wrap;overflow-wrap:anywhere}
.sbd-row{display:flex;gap:10px;margin-top:18px}
.sbd-btn{flex:1;border-radius:14px;padding:12px;font-weight:700;font-size:.92rem;color:#fff;background:linear-gradient(135deg,#7f8388,#73777d);box-shadow:0 8px 20px rgba(115,119,125,.35)}
.sbd-btn:active{transform:scale(.98)}
.sbd-btn.ghost{background:rgba(171,174,179,.12);box-shadow:none;border:1px solid rgba(171,174,179,.28)}
.sbd-btn.danger{background:linear-gradient(135deg,#777b81,#595c62);box-shadow:0 8px 20px rgba(89,92,98,.35)}
/* Tema "Community" (gambar 1): dipakai di ruangan yang sedang memutar lagu */
.panel{flex:1;min-height:0;display:flex;flex-direction:column}
.col.folded .panel{flex:none}
.col.rt{background:#030507 radial-gradient(rgba(255,255,255,.16) 1px,transparent 1.6px) 0 0/97px 89px}
.col.rt .hd{background:rgba(8,10,12,.92)!important;border-bottom:1px solid rgba(184,187,191,.16);padding-bottom:12px}
.col.rt .hd h1{text-align:left;font-size:20px;font-weight:800}
.col.rt .rb{background:rgba(22,26,29,.78);border-color:rgba(184,187,191,.28)}
.col.rt .top{background:none!important;border:0}
.col.rt .act i{background:rgba(22,26,29,.78);border-color:rgba(184,187,191,.28)}
.col.rt .panel{margin:6px 16px 0;border:1px solid rgba(184,187,191,.16);border-radius:28px;overflow:hidden;background:linear-gradient(180deg,rgba(255,255,255,.04),rgba(255,255,255,.012)),rgba(10,12,14,.88);box-shadow:0 14px 34px rgba(0,0,0,.4)}
.col.rt .chh{padding:14px 20px}
.col.rt .chat{padding:4px 14px 10px}
.col.rt .bub{background:rgba(255,255,255,.05);border-color:rgba(184,187,191,.16)}
.col.rt .me .bub{background:#4b4f55;border-color:#5d6167}
.col.rt .bar{margin:0;padding:12px;gap:10px;border:0;border-top:1px solid rgba(184,187,191,.16);border-radius:0;background:transparent}
.col.rt .bar input{height:46px;padding:0 18px;border-radius:99px;background:rgba(255,255,255,.05);border:1px solid rgba(184,187,191,.2)}
.col.rt .send{width:48px;height:48px;background:#8a8d92;color:#fff}
.col.rt .mini{background:linear-gradient(180deg,rgba(40,43,46,.96),rgba(18,20,22,.96));border-color:rgba(184,187,191,.28);padding:8px 12px 8px 8px}
.col.rt .mini button[data-a=pp]{width:46px;height:46px;border-radius:50%;background:#fff;color:#111}
/* Halaman pilih lagu: gaya gambar 2 (layar penuh) */
.veil.full{background:#0e1114;align-items:stretch;z-index:30}
.veil.full .sheet{max-height:none;height:100%;border-radius:0;border:0;background:#0e1114;padding-top:calc(env(safe-area-inset-top,0px) + 14px)}
/* mode ghost: layar penuh transparan, hanya lembar (Buka ruang / Gabung kode) yang tampil di atas halaman */
.app.ghost{background:transparent}
.app.ghost .col{max-width:none}
.app.ghost .col>*:not(.veil){display:none!important}
.app.ghost .veil{position:fixed;inset:0;justify-content:center}
.app.ghost .veil .sheet{max-width:520px}
.app.ghost .col>.sbd-back{display:flex!important;position:fixed;inset:0;z-index:40}
/* menu pesan (tekan-tahan) & daftar blokir */
.bub{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.onl{flex:none;padding:0 20px 6px;font-size:12px;color:#a7abb0}
.onl button{text-decoration:underline;color:inherit;padding:0 2px}
.col.folded .onl{display:none}
.gcm-back{position:fixed;inset:0;z-index:25;background:rgba(10,12,14,.5);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);animation:sbdFade .15s ease}
.gcm-msg{position:fixed;pointer-events:none}.gcm-msg .bub{max-width:none;width:100%}
.gcm-menu{position:fixed;width:232px;padding:6px;border-radius:18px;background:linear-gradient(180deg,rgba(37,40,43,.98),rgba(23,27,30,.98));border:1px solid rgba(171,174,179,.28);box-shadow:0 24px 60px rgba(0,0,0,.55);animation:sbdPop .18s cubic-bezier(.2,.9,.3,1.2)}
.gcm-menu button{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:13px 14px;border-radius:12px;font-size:14.5px;font-weight:600;text-align:left}
.gcm-menu button span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gcm-menu button:active{background:rgba(255,255,255,.08)}.gcm-menu button.red{color:#ff6b5e}
@keyframes sbdFade{from{opacity:0}to{opacity:1}}
@keyframes sbdPop{from{opacity:0;transform:translateY(14px) scale(.94)}to{opacity:1;transform:none}}
.lbl{font-size:13px;font-weight:600;color:#a7abb0;margin:20px 0 8px}
.row{display:flex;align-items:center;gap:13px;width:100%;padding:9px 0;text-align:left}
.cv{width:52px;height:52px;flex:none;border-radius:8px;background:#23272c center/cover;display:grid;place-items:center;color:#6d737a;overflow:hidden;position:relative}
.cv img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.tx{flex:1;min-width:0}
.tx b,.tx small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tx b{font-size:15px;font-weight:700}.tx small{font-size:13px;color:#a7abb0;margin-top:2px}
.empty{color:#8b9096;font-size:14px;text-align:center;padding:26px 10px;line-height:1.5}
.top{padding-bottom:10px;border-bottom:1px solid #22262b;transition:background .5s;max-height:62%;overflow-y:auto;flex:none}
.now{display:flex;gap:14px;padding:6px 16px 0;align-items:center}
.now .cv{width:84px;height:84px}.now>.tx{flex:1;min-width:0}.hl{display:flex;gap:10px}.hl .inf{flex:1 1 0;min-width:0}.hl .inf b,.hl .inf small{white-space:normal!important;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}.rly{flex:.85 1 0;min-width:0;height:74px;overflow:hidden;font-size:12px;line-height:1.35;text-align:right}.rly p{opacity:.45;margin-bottom:3px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}.rly p.on{opacity:1;font-weight:700;font-size:13.5px}.rly.plain{overflow-y:auto;white-space:pre-line;opacity:.8}
.now .tx b{font-size:18px}.now .tx small{font-size:14px}
.by{font-size:12px;color:#c3c7cc;margin-top:6px}
.sk{width:100%;height:16px;appearance:none;background:transparent;margin-top:6px;--p:0%}
.sk::-webkit-slider-runnable-track{height:3px;border-radius:3px;background:linear-gradient(90deg,#fff var(--p),rgba(255,255,255,.2) var(--p))}
.sk::-webkit-slider-thumb{appearance:none;width:11px;height:11px;border-radius:50%;background:#fff;margin-top:-4px}
.sk:disabled::-webkit-slider-thumb{opacity:0}
.sk::-moz-range-track{height:3px;background:rgba(255,255,255,.2)}.sk::-moz-range-progress{height:3px;background:#fff}
.times{display:flex;justify-content:space-between;font-size:12px;color:#a7abb0;font-variant-numeric:tabular-nums}
.people{display:flex;gap:4px;padding:10px 12px 0;justify-content:flex-start;overflow:hidden}
.person{width:52px;flex:none;text-align:center;font-size:11px;color:#c3c7cc;position:relative}
.person span.n{display:block;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.av{width:44px;height:44px;border-radius:50%;margin:0 auto;background:#2b3036 center/cover;display:grid;place-items:center;font-weight:700;font-size:15px;flex:none;border:1px solid rgba(255,255,255,.1)}
.av.s{width:28px;height:28px;font-size:11px;margin:0}
.crown{position:absolute;right:2px;top:-5px}
.acts{display:flex;justify-content:space-around;padding:14px 16px 0}
.act{display:flex;flex-direction:column;align-items:center;gap:7px;font-size:12px;font-weight:600;min-width:84px}
.act i{width:50px;height:50px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.11)}
.chh{display:flex;justify-content:space-between;align-items:center;padding:12px 18px;font-size:14px;font-weight:700;width:100%}
.chat{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:4px 12px 10px}
.col.folded .chat,.col.folded .bar{display:none}.col.folded .top{max-height:none;flex:1;border:0}
.col.folded .chh{margin-top:auto}
.col.typing .now,.col.typing .people,.col.typing .acts{display:none}.col.typing .mini{display:none}
.msg{display:flex;gap:9px;align-items:flex-end;margin-top:9px}
.msg.me{justify-content:flex-end}
.mb{max-width:78%;min-width:0}
.who{font-size:12px;font-weight:700;color:#a7abb0;margin:0 0 4px 12px}
.me .who{margin:0 12px 4px 0;width:fit-content;margin-left:auto}.msg>.rxf{flex:none}
.bub{display:block;text-align:left;background:#1c1f23;border:1px solid #2b2f35;border-radius:18px;padding:9px 14px;font-size:15px;line-height:1.35;overflow-wrap:anywhere;white-space:pre-wrap;width:fit-content;max-width:100%}
.me .bub{background:#33383f;border-color:#444a52;margin-left:auto}
.q{display:block;border-left:3px solid #e8eaed;background:rgba(255,255,255,.07);border-radius:9px;padding:5px 9px;margin:0 -4px 6px;font-size:13px;color:#a7abb0;white-space:normal}
.q b{display:block;color:#fff;font-size:12px}
.reply{display:flex;align-items:center;gap:8px;margin:0 14px;padding:6px 12px;background:#1c1f23;border-radius:12px;font-size:12px;color:#a7abb0}
.reply{border-left:3px solid #e8eaed;border-radius:8px 12px 12px 8px;animation:rpIn .18s ease}@keyframes rpIn{from{opacity:0;transform:translateY(6px)}}
.reply span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.reply b{display:block;color:#fff;font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis}
.reply small{display:block;font-size:12px;color:#a7abb0;overflow:hidden;text-overflow:ellipsis}
.bub{touch-action:pan-y}.mb{position:relative}
.swi{position:absolute;left:-40px;top:50%;width:30px;height:30px;border-radius:50%;background:#3a3f45;color:#e8eaed;display:grid;place-items:center;opacity:0;pointer-events:none;transform:translateY(-50%) scale(.6)}.swi.ok{background:#e8eaed;color:#111}
.who[data-copy-user]{cursor:pointer;width:fit-content}
*{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}input:not([readonly]):not([disabled]){-webkit-user-select:text;user-select:text}
.bar{display:flex;gap:8px;margin:6px 10px;padding:5px 6px 5px 16px;background:#1c1f23;border:1px solid #3a3f45;border-radius:99px;align-items:center}
.bar input{flex:1;min-width:0;font-size:16px;height:34px}
.send{width:34px;height:34px;border-radius:50%;background:#3a3f45;display:grid;place-items:center;flex:none}
.mini{display:flex;align-items:center;gap:6px;margin:4px 12px calc(env(safe-area-inset-bottom,0px) + 10px);padding:7px 10px 7px 8px;background:rgba(36,40,45,.96);border:1px solid #4a4e54;border-radius:99px;position:relative;overflow:hidden;flex:none}
.mini .cv{width:44px;height:44px;border-radius:10px;margin-left:4px}
.mini .tx b{font-size:14px}.mini .tx small{font-size:12px;display:flex;align-items:center}.mini .tx small>span{overflow:hidden;text-overflow:ellipsis;min-width:0}
.mini .tx small>.chip{flex:none;display:inline-flex;gap:4px;align-items:center;background:rgba(255,255,255,.1);border-radius:99px;padding:1px 8px;color:#fff;margin-right:6px;font-size:10.5px}
.mini .err{color:#ff6b5e}
.mini button{width:35px;height:40px;display:grid;place-items:center;flex:none}
.mini .pg{position:absolute;left:36px;right:36px;bottom:0;height:2px;background:rgba(255,255,255,.14)}.mini .pg i{display:block;height:100%;width:0;background:#fff}
.tap{margin:8px 16px 0;padding:10px;border-radius:99px;background:#fff;color:#111;font-weight:700;font-size:14px;width:calc(100% - 32px)}
.veil{position:absolute;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:flex-end;z-index:5}
.sheet{width:100%;max-height:86%;display:flex;flex-direction:column;background:#17191d;border-radius:24px 24px 0 0;border-top:1px solid #33373d;padding:14px 16px calc(env(safe-area-inset-bottom,0px) + 16px)}
.sheet h2{display:flex;justify-content:space-between;align-items:center;font-size:16px;margin-bottom:10px}
.sheet .body{overflow-y:auto;min-height:0}
.inp{width:100%;height:48px;border-radius:14px;background:#23272c;border:1px solid #3a3f45;padding:0 14px;font-size:16px;margin-bottom:10px}
.code{text-align:center;letter-spacing:.35em;font-weight:800;font-size:28px;padding:10px 0}
.qrbox{background:#fff;border-radius:16px;padding:12px;width:200px;margin:0 auto}.qrbox svg{display:block;width:100%;height:auto}
video{width:100%;border-radius:14px;max-height:260px;object-fit:cover;background:#000;margin-bottom:10px}
.tag{font-size:12px;border:1px solid #4a4e54;border-radius:99px;padding:6px 12px;flex:none;font-weight:600}
.toast{position:absolute;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 64px);background:#f1f2f4;color:#111;font-size:13px;font-weight:600;padding:9px 16px;border-radius:99px;max-width:88%;text-align:center;z-index:9}
.pill{position:fixed;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 168px);z-index:97000;display:flex;align-items:center;gap:8px;max-width:220px;padding:10px 15px;border-radius:99px;background:#24282d;border:1px solid #4a4e54;color:#fff;font-size:12px;font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,.45)}
.pill span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.invite{position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 12px);z-index:98500;max-width:480px;margin:0 auto;display:flex;gap:10px;align-items:center;padding:12px 14px;border-radius:18px;background:#f1f2f4;color:#111;box-shadow:0 12px 32px rgba(0,0,0,.5);font-size:13px}
.invite .tx small{color:#555}.invite .tag{background:#111;color:#fff;border-color:#111}
/* skeleton (shimmer) — selaras dengan css/rx-skeleton.css; custom property --rxk-* diwarisi dari halaman */
.rx-skel-wrap{opacity:0;animation:rxkIn .24s ease .09s forwards;pointer-events:none;-webkit-user-select:none;user-select:none}
.rx-skel{position:relative;overflow:hidden;display:block;border-radius:12px;background:var(--rxk-base,rgba(255,255,255,.07));contain:paint;transform:translateZ(0)}
.rx-skel::after{content:"";position:absolute;top:0;bottom:0;left:0;width:100%;background:linear-gradient(90deg,transparent 0,var(--rxk-hi,rgba(255,255,255,.16)) 50%,transparent 100%);transform:translate3d(-100%,0,0);animation:rxkSweep var(--rxk-dur,2.1s) cubic-bezier(.45,0,.35,1) infinite}
.rx-skel>*{visibility:hidden}
.rx-skel-ln{display:block}.rx-skel-t{display:inline-block;height:.74em;border-radius:6px;vertical-align:middle;max-width:100%}
.rx-skel-c{border-radius:50%;flex:none}.rx-skel-p{border-radius:999px;flex:none}.rx-skel-b{border-radius:12px}
.rx-skel-ghost{position:absolute!important;left:0;top:0;width:100%;z-index:5;overflow:hidden;animation:rxkOut .22s ease forwards!important;pointer-events:none!important}
.rx-skel-in>*:not(.rx-skel-ghost){animation:rxkFade .26s ease both}
@keyframes rxkIn{to{opacity:1}}@keyframes rxkOut{to{opacity:0}}@keyframes rxkFade{from{opacity:0}to{opacity:1}}
@keyframes rxkSweep{0%{transform:translate3d(-100%,0,0)}70%,100%{transform:translate3d(100%,0,0)}}
@media (prefers-reduced-motion:reduce){.rx-skel::after{animation:none}.rx-skel-wrap{animation-duration:.01ms;animation-delay:0s}}
`;

  /* ---------------- status ---------------- */
  let user = null, me = null;            // sesi Supabase + profil tampilan
  let room = null, members = [], queue = [], messages = [], rooms = null;
  let isOpen = false, offset = 0, roomCh = null, invCh = null;
  let timers = [], reply = null, sheetClean = null, sheetKind = '', lobbyErr = '', busy = false, unread = 0;
  let host, root, app, pill, invBox;
  let togHidden = false, miniOwned = false, blockedUsers = new Set(), lpT = 0, lpAt = 0, lpPt = null;
  const profiles = new Map();
  const amHost = () => !!(room && user && room.host_id === user.id);
  const serverNow = () => Date.now() + offset;

  async function rpc(name, args) {
    const t0 = Date.now(), r = await sb().rpc(name, args || {});
    if (r.error) throw r.error;
    const d = r.data;
    if (d && d.server_ms) { const t1 = Date.now(); if (t1 - t0 < 2500 || !offset) offset = d.server_ms - (t0 + t1) / 2; }
    return d;
  }

  /* ---------------- pemutar & sinkronisasi ---------------- */
  const audio = new Audio(); audio.preload = 'auto';
  let loadedId = '', loadedSeq = -1, objUrl = '', localPause = false, blocked = false, audioErr = '', retries = 0, retryT = 0;
  let lastPos = -1, lastMove = 0, lastSeek = 0, askedNext = 0, sentDur = -1;
  const pre = { id: '', blob: null, ac: null };

  const expected = () => {
    if (!room || !room.track) return 0;
    return Math.max(0, (room.position_ms + (room.playing ? serverNow() - room.anchor_ms : 0)) / 1000);
  };
  const duration = () => (isFinite(audio.duration) && audio.duration > 0) ? audio.duration : (room ? room.duration_ms / 1000 : 0);

  function stopAudio() {
    clearTimeout(retryT); audio.pause(); audio.removeAttribute('src'); audio.load();
    if (objUrl) URL.revokeObjectURL(objUrl); objUrl = ''; loadedId = ''; loadedSeq = -1; audioErr = ''; blocked = false; localPause = false;
    if (pre.ac) pre.ac.abort(); pre.id = ''; pre.blob = null; pre.ac = null;
  }
  function loadTrack() {
    const id = room.track.id;
    clearTimeout(retryT); audio.pause();
    if (objUrl) URL.revokeObjectURL(objUrl); objUrl = '';
    if (pre.id === id && pre.blob) objUrl = URL.createObjectURL(pre.blob);
    loadedId = id; loadedSeq = room.seq; sentDur = -1; audioErr = ''; lastPos = -1; lastMove = Date.now(); lastSeek = Date.now();
    audio.playbackRate = 1; audio.src = objUrl || streamUrl(id); audio.load();
  }
  function reload() { loadedSeq = -1; sync(); }
  function play() {
    const p = audio.play();
    if (p) p.then(() => { if (blocked) { blocked = false; paint(); } }).catch(e => { if (e && e.name === 'NotAllowedError' && !blocked) { blocked = true; paint(); } });
  }
  /* Host melaporkan durasi; boleh dikoreksi NAIK (durasi awal mp3 streaming sering terlalu pendek) */
  function reportDur() {
    if (!room || !room.track || !amHost() || audio.readyState < 1) return;
    const d = audio.duration; if (!isFinite(d) || d < 1) return;
    const ms = Math.round(d * 1000);
    if (ms > room.duration_ms + 1500 && ms > sentDur) {
      sentDur = ms; room.duration_ms = ms;
      rpc('together_duration', { p_room: room.id, p_seq: room.seq, p_ms: ms }).catch(() => { });
    }
  }
  function seekTo(s) { try { audio.currentTime = s; lastSeek = Date.now(); } catch (e) { /* metadata belum siap */ } }
  function sync() {
    if (!room || !room.track) { if (loadedId) stopAudio(); return; }
    if (room.seq !== loadedSeq || room.track.id !== loadedId) loadTrack();
    const want = expected(), d = duration();
    reportDur();
    if (!room.playing || localPause) {
      if (!audio.paused) audio.pause();
      audio.playbackRate = 1;
      if (!room.playing && audio.readyState >= 1 && Math.abs(audio.currentTime - want) > .5) seekTo(want);
      return;
    }
    /* Pindah lagu HANYA saat audio benar-benar selesai (event "ended") atau posisi ruangan jauh melewati durasi.
       Dulu pindah di durasi-0,25 dtk memakai audio.duration yang bisa meleset (mp3 VBR) sehingga lagu terpotong. */
    if (audio.ended || (d && room.duration_ms && want >= room.duration_ms / 1000 + 3 && audio.readyState >= 1 && audio.paused)) { advance(false); return; }
    if (audio.readyState < 1) return;
    const drift = audio.currentTime - want, since = Date.now() - lastSeek;
    if (audio.paused) { if (audio.ended) return; if (Math.abs(drift) > .4) seekTo(want); if (!blocked) play(); return; }
    /* selisih besar: lompat (jeda 6 dtk agar jaringan lambat tidak terus-menerus lompat); selisih kecil: atur kecepatan halus */
    if (Math.abs(drift) > 1.5 && since > 6000 && !audio.seeking) seekTo(want + .2);
    else audio.playbackRate = Math.abs(drift) > .2 && Math.abs(drift) <= 1.5 ? 1 - Math.max(-.04, Math.min(.04, drift * .08)) : 1;
  }
  function watch() {
    if (!room || !room.playing || localPause || blocked || audio.paused || audio.ended) { lastMove = Date.now(); return; }
    if (audio.currentTime !== lastPos) { lastPos = audio.currentTime; lastMove = Date.now(); retries = audio.readyState >= 3 ? 0 : retries; return; }
    if (Date.now() - lastMove > 10000 && navigator.onLine !== false) reload(); // macet: sambung ulang di posisi ruangan
  }
  /* Unduh utuh lagu berikutnya (per potongan Range) supaya pergantian lagu mulus walau sinyal turun */
  async function prefetch() {
    const nx = queue[0] && queue[0].track.id, c = navigator.connection || {};
    if (!nx || pre.id === nx || c.saveData || /2g/.test(c.effectiveType || '') || audio.currentTime < 8) return;
    if (pre.ac) pre.ac.abort();
    const ac = new AbortController(); pre.id = nx; pre.blob = null; pre.ac = ac;
    try {
      const parts = []; let from = 0, total = 0, type = 'audio/mpeg';
      do {
        const r = await fetch(streamUrl(nx), { headers: { Range: 'bytes=' + from + '-' + (from + 2097151) }, signal: ac.signal });
        const m = /bytes (\d+)-(\d+)\/(\d+)/.exec(r.headers.get('content-range') || '');
        if (r.status !== 206 || !m || +m[1] !== from || +m[3] > 30 * 1048576) return;
        total = +m[3]; type = r.headers.get('content-type') || type; parts.push(await r.arrayBuffer()); from = +m[2] + 1;
      } while (from < total);
      if (pre.ac === ac) pre.blob = new Blob(parts, { type });
    } catch (e) { if (pre.ac === ac) pre.id = ''; }
  }
  audio.addEventListener('loadedmetadata', () => { if (room && room.track) { seekTo(expected()); sync(); } });
  audio.addEventListener('playing', () => { audioErr = ''; blocked = false; paintPlayer(); });
  audio.addEventListener('pause', () => paintPlayer());
  audio.addEventListener('durationchange', reportDur);
  audio.addEventListener('ended', () => { if (room && amHost() && audio.currentTime > 1) { const ms = Math.round(audio.currentTime * 1000); if (ms > room.duration_ms) { room.duration_ms = ms; rpc('together_duration', { p_room: room.id, p_seq: room.seq, p_ms: ms }).catch(() => { }); } } advance(false); });
  audio.addEventListener('error', () => {
    if (!room || !audio.getAttribute('src')) return;
    if (retries >= 5) { audioErr = 'Tidak bisa diputar'; paintPlayer(); return; }
    retries++; clearTimeout(retryT);
    if (objUrl) { pre.blob = null; }
    retryT = setTimeout(reload, 800 * retries * retries);
  });
  window.addEventListener('online', () => { if (room) { retries = 0; audioErr = ''; if (audio.error) reload(); subscribeRoom(); refresh(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && room) { heartbeat(); refresh(); } });

  async function advance(manual, qid) {
    if (!room || !room.track) return;
    const h = amHost();
    if (!h && (manual || expected() < room.duration_ms / 1000 + 10)) return;
    if (manual && !qid && !queue.length) { toast('Antrean kosong. Tambahkan lagu dulu.'); return; }
    if (Date.now() - askedNext < 2500) return; askedNext = Date.now();
    const id = room.id, seq = room.seq;
    try {
      apply(await rpc('together_next', { p_room: id, p_seq: seq, p_qid: qid || null, p_fallback: null }));
    } catch (e) { if (manual) toast(errText(e)); }
  }
  async function control(playing, posSec) {
    if (!amHost()) return;
    Object.assign(room, { playing, position_ms: Math.round(posSec * 1000), anchor_ms: serverNow() });
    lastSeek = 0; if (audio.readyState >= 1) seekTo(posSec);
    sync(); paint();
    try { apply(await rpc('together_control', { p_room: room.id, p_playing: playing, p_position_ms: Math.round(posSec * 1000) })); }
    catch (e) { toast(errText(e)); refresh(); }
  }
  /* host: putar/jeda untuk semua. anggota: jeda hanya di perangkat sendiri, lalu ikut lagi di posisi ruangan */
  function toggle() {
    if (!room || !room.track) return;
    if (blocked || audio.error) { blocked = false; localPause = false; retries = 0; if (audio.error) reload(); else { seekTo(expected()); play(); } return; }
    if (localPause) { pauseRM(); localPause = false; lastSeek = 0; seekTo(expected()); if (room.playing) play(); sync(); paint(); return; }
    if (amHost()) control(!room.playing, expected());
    else { localPause = true; sync(); paint(); }
  }
  /* Rixalys Music & Together tidak berbunyi bersamaan */
  let rmHooked = false;
  function pauseRM() { try { if (typeof RM !== 'undefined' && RM._audio && !RM._audio.paused) RM.ctl.toggle(); } catch (e) { /* abaikan */ } }
  function hookMusic(keep) {
    try {
      if (typeof RM === 'undefined' || !RM._audio) return;
      if (!keep) pauseRM();
      if (rmHooked) return; rmHooked = true;
      RM._audio.addEventListener('play', () => { if (room) { localPause = true; audio.pause(); paint(); } });
    } catch (e) { /* Rixalys Music belum dimuat */ }
  }

  /* ---------------- data ruangan ---------------- */
  function apply(st) {
    if (!st || !st.room) return;
    if (room && room.id !== st.room.id) return;
    if (room && st.room.rev < room.rev) return;
    if (!room) return;
    room = st.room; members = st.members || []; queue = st.queue || [];
    members.forEach(m => profiles.set(m.user_id, m));
    sync(); paint();
  }
  let refreshing = null, again = false;
  function refresh() {
    if (!room) return Promise.resolve();
    if (refreshing) { again = true; return refreshing; }
    const id = room.id;
    refreshing = rpc('together_state', { p_room: id }).then(apply)
      .catch(e => { if (/NOT_MEMBER/.test(e.message || '')) dropped(); })
      .finally(() => { refreshing = null; if (again) { again = false; refresh(); } });
    return refreshing;
  }
  async function heartbeat() {
    if (!room) return;
    try {
      const r = await rpc('together_ping', { p_room: room.id });
      if (!r.member) return dropped();
      if (r.rev !== room.rev) refresh();
    } catch (e) { /* coba lagi di putaran berikutnya */ }
  }
  async function loadMessages(roomId) {
    let q = sb().from('together_messages').select('*');
    q = roomId ? q.eq('room_id', roomId) : q.is('room_id', null);
    const r = await q.order('id', { ascending: false }).limit(60);
    if (r.error) return null;
    const list = (r.data || []).reverse();
    await loadProfiles(list.map(m => m.user_id));
    return list;
  }
  /* kosmetik Toko tiap pengguna: bingkai, warna nama, gelar, badge, efek chat */
  const looks = new Map();
  async function loadLooks(ids) {
    const need = [...new Set(ids)].filter(i => i && !looks.has(i));
    if (!need.length) return false;
    need.forEach(i => looks.set(i, {}));
    try { const r = await sb().from('user_style').select('*').in('user_id', need); if (r.error) throw r.error; (r.data || []).forEach(s => looks.set(s.user_id, s)); }
    catch (e) { need.forEach(i => looks.delete(i)); return false; }
    return true;
  }
  async function loadProfiles(ids) {
    const need = [...new Set(ids)].filter(i => i && !profiles.has(i));
    if (!need.length) return;
    const r = await sb().from('together_profiles').select('user_id,name,username,avatar').in('user_id', need);
    (r.data || []).forEach(p => profiles.set(p.user_id, p));
  }
  function mergeMsgs(into, list) {
    const seen = new Set(into.map(m => m.id));
    list.forEach(m => { if (!seen.has(m.id)) into.push(m); });
    into.sort((a, b) => a.id - b.id); if (into.length > 150) into.splice(0, into.length - 150);
  }
  async function pullChat() {
    const id = room && room.id;
    if (id) { const l = await loadMessages(id); if (l && room && room.id === id) { const n = messages.length && messages[messages.length - 1].id; mergeMsgs(messages, l); if ((messages.length && messages[messages.length - 1].id) !== n) paintChat(); } }
  }
  function unsubscribeRoom() { if (roomCh) { sb().removeChannel(roomCh); roomCh = null; } }
  function subscribeRoom() {
    unsubscribeRoom(); if (!room) return;
    const id = room.id;
    roomCh = sb().channel('together-' + id)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'together_rooms', filter: 'id=eq.' + id }, () => refresh())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'together_messages', filter: 'room_id=eq.' + id }, async p => {
        await loadProfiles([p.new.user_id]); if (!room || room.id !== id) return; mergeMsgs(messages, [p.new]); if (!isOpen) unread++; paintChat(); paintPill();
      })
      .subscribe(s => { if (s === 'SUBSCRIBED') { refresh(); pullChat(); } });
  }
  async function enter(st, quiet, paused) {
    stopAudio(); closeSheet(true);
    room = st.room; members = st.members || []; queue = st.queue || []; messages = []; reply = null; retries = 0; unread = 0; togHidden = false;
    members.forEach(m => profiles.set(m.user_id, m));
    localPause = !!(quiet || paused); hookMusic(localPause); clearTimers();
    timers = [setInterval(() => { sync(); watch(); prefetch(); paintTime(); paintMini(); }, 1000), setInterval(heartbeat, 20000), setInterval(() => { refresh(); pullChat(); }, 7000)]; // cadangan bila Realtime putus
    subscribeRoom(); if (!quiet) ensureRoomView(); render(); sync(); pullChat();
    try { window.dispatchEvent(new CustomEvent('rx-room-entered', { detail: { code: room.code } })); } catch (e) { /* abaikan */ }
  }
  function clearTimers() { timers.forEach(clearInterval); timers = []; }
  function resumeInMusic(h) {
    try {
      const c = coverUrl(h.t.id) ? location.origin + coverUrl(h.t.id) : '';
      RM.ctl.playList([{ id: h.t.id, src: 's3', title: h.t.title, artist: h.t.artist, album: 'Koleksi Rixalys', cover: c, coverLg: c }], 0, null, false, true);
      RM.ctl.load(RM._S.idx, h.pos);
    } catch (e) { /* Rixalys Music belum dimuat */ }
  }
  /* dipakai dock navigasi (rx-dock.js) */
  function dock() {
    if (!room || !room.track) return null;
    if (localPause && typeof RM !== 'undefined' && RM._audio && !RM._audio.paused) return null;
    const t = room.track;
    return { title: t.title, artist: t.artist, count: members.length, pct: duration() ? Math.min(100, audio.currentTime / duration() * 100) : 0, cover: coverUrl(t.id), playing: room.playing && !localPause && !blocked,
      liked: !!(typeof RM !== 'undefined' && RM._L && RM._L.liked(t.id)), canNext: amHost() };
  }
  function act(k) {
    if (k === 'open') openNowPlaying();
    else if (k === 'pp') toggle();
    else if (k === 'next') advance(true);
    else if (k === 'heart') onClick({ target: { closest: () => ({ dataset: { a: 'like' } }) } });
  }
  function reset(keep) { const h = keep && room && room.track && !audio.paused ? { t: room.track, pos: audio.currentTime } : null; clearTimers(); unsubscribeRoom(); room = null; members = []; queue = []; messages = []; stopAudio(); hideNp(); closeSheet(true); render(); paintPill(); if (h) resumeInMusic(h); }
  function exitToPage() { if (emb && emb.el.isConnected && isOpen && !ghost) close(); }
  function dropped() { if (!room) return; reset(true); exitToPage(); toastOut('Kamu sudah keluar dari ruangan.'); loadRooms(); }
  function confirmBox(title, msg, okText, icon) {
    return new Promise(res => {
      if (!app) return res(false);
      app.querySelectorAll('.sbd-back').forEach(n => n.remove());
      const back = document.createElement('div'); back.className = 'sbd-back'; back.setAttribute('role', 'alertdialog'); back.setAttribute('aria-modal', 'true');
      back.innerHTML = '<div class="sbd-card"><div class="sbd-ico">' + svg(icon, 26) + '</div><h3 class="sbd-title">' + esc(title) + '</h3><p class="sbd-msg">' + esc(msg) + '</p><div class="sbd-row"><button type="button" class="sbd-btn ghost" data-d="no">Batal</button><button type="button" class="sbd-btn danger" data-d="yes">' + esc(okText) + '</button></div></div>';
      back.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b || e.target === back) { e.stopPropagation(); back.remove(); res(!!b && b.dataset.d === 'yes'); } });
      app.firstElementChild.appendChild(back); back.querySelector('[data-d="no"]').focus();
    });
  }
  const closeMsgMenu = () => { app && app.querySelectorAll('.gcm-back').forEach(n => n.remove()); };
  function showReply(m) {
    reply = m; const r = app.querySelector('.reply'); if (!r) return; r.hidden = false;
    const p = profiles.get(m.user_id) || {}, un = p.username || p.name || 'pengguna';
    r.firstChild.innerHTML = '<b>Membalas @' + esc(un) + '</b><small>' + esc(cz(m.body)) + '</small>';
    r.style.animation = 'none'; void r.offsetWidth; r.style.animation = '';
    app.querySelector('.bar input').focus();
  }
  function setReplyTo(m) { showReply(m); }
  function msgMenu(el) {
    if (!el.isConnected || !room) return;
    const m = messages.find(x => x.id === +el.dataset.v); if (!m) return;
    closeMsgMenu(); lpAt = Date.now();
    try { navigator.vibrate && navigator.vibrate(18); } catch (e) { /* abaikan */ }
    const mine = user && m.user_id === user.id, p = profiles.get(m.user_id) || {}, uname = p.username || p.name || 'pengguna';
    const act = [['reply', 'Balas', 'reply']];
    if (!mine) { act.push(['report', 'Laporkan', 'warn']); act.push(['block', 'Blokir @' + uname, 'eye', 'red']); }
    const col = app.firstElementChild, r = el.getBoundingClientRect();
    const back = document.createElement('div'); back.className = 'gcm-back';
    const wrap = document.createElement('div'); wrap.className = 'gcm-msg' + (mine ? ' me' : '');
    wrap.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px';
    const clone = el.cloneNode(true); clone.removeAttribute('data-v'); wrap.appendChild(clone);
    const menu = document.createElement('div'); menu.className = 'gcm-menu'; menu.setAttribute('role', 'menu');
    menu.innerHTML = act.map(a => '<button type="button" role="menuitem" data-k="' + a[0] + '"' + (a[3] ? ' class="red"' : '') + '><span>' + esc(a[1]) + '</span>' + svg(a[2], 18) + '</button>').join('');
    back.append(wrap, menu); col.appendChild(back);
    const mh = menu.offsetHeight, vh = innerHeight, vw = innerWidth; let top = r.top; const over = top + r.height + 8 + mh - (vh - 16);
    if (over > 0) top = Math.max(16, top - over);
    wrap.style.top = top + 'px'; menu.style.top = Math.min(top + r.height + 8, vh - mh - 12) + 'px';
    menu.style.left = Math.max(12, Math.min(mine ? r.right - 232 : r.left, vw - 244)) + 'px';
    back.addEventListener('click', async e => {
      const b = e.target.closest('[data-k]'); if (!b) { if (e.target === back) closeMsgMenu(); return; }
      const k = b.dataset.k; closeMsgMenu();
      try {
        if (k === 'reply') setReplyTo(m);
        else if (k === 'report') {
          if (!(await confirmBox('Laporkan pesan?', 'Pesan dari @' + uname + ' akan dikirim ke admin untuk ditinjau.', 'Laporkan', 'warn'))) return;
          const r2 = await sb().from('community_reports').insert({ reporter_id: user.id, reported_id: m.user_id, message_id: 'together:' + m.id, content: String(m.body || '').slice(0, 300), reason: 'laporan pengguna (Together)' });
          toast(r2.error ? 'Laporan gagal dikirim. Jalankan SQL-GLOBAL-CHAT-ACTIONS.sql.' : 'Laporan terkirim. Terima kasih.');
        } else if (k === 'block') {
          if (!(await confirmBox('Blokir @' + uname + '?', 'Pesan dari akun ini tidak akan tampil lagi untukmu, di Together maupun Global Chat. Kamu bisa membuka blokir lewat tombol "Diblokir" di atas chat.', 'Blokir', 'eye'))) return;
          const r2 = await sb().from('community_blocks').insert({ blocker_id: user.id, blocked_id: m.user_id });
          if (r2.error && !/duplicate|23505/i.test((r2.error.message || '') + (r2.error.code || ''))) return toast('Gagal memblokir. Jalankan SQL-GLOBAL-CHAT-ACTIONS.sql.');
          blockedUsers.add(m.user_id); paintChat(); paintOnl(); toast('@' + uname + ' diblokir');
        }
      } catch (x) { toast(errText(x)); }
    });
  }
  async function blockedSheet() {
    const v = sheet('blocked', 'Akun diblokir', window.RxSkel ? RxSkel.html('rows', 3, { h: 52 }) : '<p class="empty">Memuat…</p>'), ids = [...blockedUsers];
    let names = []; try { if (ids.length) names = (await sb().from('profiles').select('id,username,display_name').in('id', ids)).data || []; } catch (e) { /* abaikan */ }
    const draw = () => {
      const el = v.querySelector('.body'); if (!el) return;
      el.innerHTML = blockedUsers.size ? [...blockedUsers].map(id => { const n = names.find(x => x.id === id) || {}; return '<div class="row"><div class="tx"><b>' + esc(n.display_name || n.username || 'Pengguna') + '</b><small>' + (n.username ? '@' + esc(n.username) : '') + '</small></div><button type="button" class="tag" data-ub="' + esc(id) + '">Buka blokir</button></div>'; }).join('') : '<p class="empty">Tidak ada akun yang diblokir.</p>';
    };
    draw();
    v.addEventListener('click', async e => {
      const b = e.target.closest('[data-ub]'); if (!b) return; b.disabled = true;
      const r = await sb().from('community_blocks').delete().eq('blocker_id', user.id).eq('blocked_id', b.dataset.ub);
      if (r.error) { b.disabled = false; return toast('Gagal membuka blokir'); }
      blockedUsers.delete(b.dataset.ub); draw(); paintChat(); paintOnl();
    });
  }
  function confirmLeave() {
    if (!app || app.querySelector('.sbd-back')) return;
    const back = document.createElement('div'); back.className = 'sbd-back'; back.setAttribute('role', 'alertdialog'); back.setAttribute('aria-modal', 'true');
    back.innerHTML = '<div class="sbd-card"><div class="sbd-ico">' + svg('out', 26) + '</div><h3 class="sbd-title">Keluar dari ruangan?</h3><p class="sbd-msg">Lagu tetap berjalan di Rixalys Music setelah kamu keluar dari "' + esc(room ? room.name : '') + '". Kamu bisa bergabung lagi lewat daftar ruang atau kode.</p><div class="sbd-row"><button type="button" class="sbd-btn ghost" data-d="no">Batal</button><button type="button" class="sbd-btn danger" data-d="yes">Keluar</button></div></div>';
    back.addEventListener('click', e => {
      const b = e.target.closest('[data-d]');
      if (b || e.target === back) { e.stopPropagation(); back.remove(); if (b && b.dataset.d === 'yes') leave(); }
    });
    app.firstElementChild.appendChild(back); back.querySelector('[data-d="no"]').focus();
  }
  async function leave() { try { await rpc('together_leave'); } catch (e) { toast(errText(e)); return; } reset(true); exitToPage(); loadRooms(); }
  async function join(args) {
    if (busy) return; busy = true;
    try {
      if (!(await ensureUser())) { render(); if (ghost && !room) close(); return; }
      const st = await rpc('together_join', args);
      if (room && room.id === st.room.id) { closeSheet(true); ensureRoomView(); apply(st); } else { if (room) reset(); await enter(st); }
    } catch (e) { toastOut(errText(e)); }
    finally { busy = false; }
  }

  /* ---------------- akun ---------------- */
  function localProfile() {
    try { const p = window.RT && RT.auth && RT.auth.me && RT.auth.me(); if (p) return p; } catch (e) { /* abaikan */ }
    return null;
  }
  const smallAvatar = src => new Promise(ok => {
    if (!src) return ok(''); if (/^https:\/\//.test(src)) return ok(src);
    if (!/^data:image\//.test(src)) return ok('');
    const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'), s = Math.min(im.width, im.height); c.width = c.height = 96; c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 96, 96); ok(c.toDataURL('image/jpeg', .7)); };
    im.onerror = () => ok(''); im.src = src;
  });
  let helloFor = '';
  async function ensureUser() {
    if (!sb()) return false;
    const s = (await sb().auth.getSession()).data.session;
    user = s ? s.user : null;
    if (!user) return false;
    if (helloFor !== user.id) {
      const p = localProfile() || {}, md = user.user_metadata || {};
      me = { name: p.displayName || md.display_name || md.full_name || (user.email || 'Pengguna').split('@')[0], username: p.username || md.username || '', avatar: await smallAvatar(p.avatar || md.avatar_url || '') };
      await rpc('together_hello', { p_name: me.name, p_username: me.username, p_avatar: me.avatar });
      helloFor = user.id; subscribeInvites(); loadBlocks();
    }
    return true;
  }
  async function loadBlocks() {
    try { const r = await sb().from('community_blocks').select('blocked_id').eq('blocker_id', user.id); blockedUsers = new Set((r.data || []).map(x => x.blocked_id)); paintChat(); paintOnl(); } catch (e) { /* tabel belum ada */ }
  }
  function subscribeInvites() {
    if (invCh) sb().removeChannel(invCh);
    invCh = sb().channel('together-inv-' + user.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'together_invites', filter: 'receiver_id=eq.' + user.id }, p => showInvite(p.new))
      .subscribe();
    sb().from('together_invites').select('*').eq('receiver_id', user.id).order('id', { ascending: false }).limit(1)
      .then(r => { const v = r.data && r.data[0]; if (v && Date.now() - Date.parse(v.created_at) < 10 * 60000) showInvite(v); });
  }
  function showInvite(v) {
    if (store.get('rxt-inv') === String(v.id) || (room && room.id === v.room_id)) return;
    invBox.innerHTML = '<div class="invite" role="alert"><div class="tx"><b>' + esc(v.sender_name) + ' mengundangmu</b><small>Dengar bareng di "' + esc(v.room_name) + '"</small></div><button type="button" class="tag" data-a="inv-ok">Gabung</button><button type="button" data-a="inv-no" aria-label="Tutup">' + svg('x', 20) + '</button></div>';
    invBox.dataset.id = v.id; invBox.dataset.code = v.code;
  }

  /* ---------------- tampilan ---------------- */
  const hue = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
  const avatar = (p, small) => {
    const n = (p && p.name) || '?', a = p && /^(https:\/\/|data:image\/)[^"')\s\\]+$/.test(p.avatar || '') ? p.avatar : '';
    return '<div class="av' + (small ? ' s' : '') + '" style="' + (a ? 'background-image:url(&quot;' + esc(a) + '&quot;)' : 'background-color:hsl(' + hue(n) + ',30%,32%)') + '">' + (a ? '' : esc(n.charAt(0).toUpperCase())) + '</div>';
  };
  const cover = id => '<div class="cv">' + svg('note', 22) + (coverUrl(id) ? '<img src="' + coverUrl(id) + '" alt="" loading="lazy">' : '') + '</div>';
  const header = (title, right) => '<div class="hd"><button type="button" class="rb" data-a="back" aria-label="Kembali">' + svg('back') + '</button><h1>' + esc(title) + '</h1>' + (right ? '<button type="button" class="rb" data-a="menu" aria-label="Opsi">' + svg('more') + '</button>' : '<span style="width:42px"></span>') + '</div>';
  const chatBar = () => '<div class="reply" hidden><span></span><button type="button" data-a="noreply" aria-label="Batal balas">' + svg('x', 16) + '</button></div>' +
    '<form class="bar"><input name="m" maxlength="500" placeholder="Tulis pesan" autocomplete="off" aria-label="Tulis pesan"><button type="submit" class="send" aria-label="Kirim">' + svg('up', 18) + '</button></form>';

  /* ---------------- lobi tertanam di halaman Community Center ---------------- */
  const EMB_CSS = `
:host{display:block}
.emb{color:#edeeef;border:1px solid rgba(184,187,191,.16);border-radius:22px;padding:16px;background:linear-gradient(180deg,rgba(255,255,255,.04),rgba(255,255,255,.012)),rgba(10,12,14,.5)}
.eh{margin:2px 2px 14px}
.eh b{display:block;font-size:1.02rem;font-weight:800;letter-spacing:-.01em}
.eh small{display:block;margin-top:4px;font-size:.8rem;line-height:1.45;color:#a7abb0}
.lrow{display:flex;align-items:center;justify-content:space-between;margin:18px 2px 8px}
.lrow .lbl{margin:0}
.rl{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:#a7abb0;padding:6px 10px;border-radius:99px;border:1px solid rgba(184,187,191,.2)}
.emb .card:last-child{margin-bottom:0}
`;
  let emb = null, embT = 0, ghost = false;
  const roomsHtml = () => {
    if (lobbyErr) return '<p class="empty">' + esc(lobbyErr) + '</p>';
    if (!rooms) return window.RxSkel ? RxSkel.html('rows', 3) : '<p class="empty">Memuat ruangan…</p>';
    if (!rooms.length) return '<p class="empty">Belum ada ruang publik yang aktif.<br>Jadilah yang pertama membuka ruang.</p>';
    return rooms.map(r => '<button type="button" class="card" data-a="join" data-v="' + esc(r.id) + '">' + cover(r.track_id) + '<div class="tx"><b>' + esc(r.name) + '</b><small>@' + esc(r.username || r.host_name) + ' · ' + (+r.listeners) + ' pendengar</small></div><span class="go">' + svg('go', 18) + '</span></button>').join('');
  };
  function paintEmbed() {
    if (!emb || !emb.box) return;
    if (!emb.el.isConnected) { unmountEmb(); return; }
    let h;
    if (!user) {
      h = '<div class="eh"><b>Dengar Bersama</b><small>Masuk ke akun RIXALYS untuk membuat atau bergabung ke ruangan.</small></div><button type="button" class="big w" data-a="login" style="margin-bottom:0">Masuk / Daftar</button>';
    } else if (room) {
      h = '<div class="eh"><b>Kamu sedang di ruangan</b><small>Ketuk untuk kembali dan lanjut mendengarkan bersama.</small></div>' +
        '<button type="button" class="card" data-a="resume">' + cover(room.track && room.track.id) + '<div class="tx"><b>' + esc(room.name) + '</b><small>' + members.length + ' orang di ruangan' + (room.track ? ' · ' + esc(room.track.title) : '') + '</small></div><span class="go">' + svg('go', 18) + '</span></button>';
    } else {
      h = '<div class="eh"><b>Dengar Bersama</b><small>Dengarkan lagu yang sama bareng teman, lengkap dengan obrolan ruangan.</small></div>' +
        '<button type="button" class="big w" data-a="create">' + svg('plus') + 'Buka ruang</button>' +
        '<button type="button" class="big" data-a="code">' + svg('qr') + 'Gabung dengan kode</button>' +
        '<div class="lrow"><div class="lbl">Ruang aktif</div><button type="button" class="rl" data-a="reload">Muat ulang</button></div><div id="rooms">' + roomsHtml() + '</div>';
    }
    if (emb.sig === h) return; emb.sig = h; emb.box.innerHTML = h;
  }
  function unmountEmb() { clearInterval(embT); embT = 0; if (emb) { try { emb.root.removeEventListener('click', onEmbClick); } catch (e) { /* abaikan */ } } emb = null; }
  async function mount(el) {
    if (!el) return;
    build(); unmountEmb();
    const r = el.shadowRoot || el.attachShadow({ mode: 'open' });
    r.innerHTML = '<style>' + CSS + EMB_CSS + '</style><div class="emb"></div>';
    const mine = { el, root: r, box: r.querySelector('.emb'), sig: '' };
    emb = mine; r.addEventListener('click', onEmbClick);
    paintEmbed();
    embT = setInterval(() => { if (!emb || !emb.el.isConnected) { unmountEmb(); return; } if (!room) loadRooms(); }, 8000);
    try {
      if (!sb()) for (let i = 0; i < 40 && !sb(); i++) await new Promise(ok => setTimeout(ok, 200));
      await ensureUser();
      if (emb !== mine) return;
      if (user && !room) { const m = await rpc('together_mine'); if (m && !room) await enter(m, true); }
    } catch (e) { lobbyErr = errText(e); }
    if (emb !== mine) return;
    paintEmbed();
    if (user && !room) loadRooms();
  }
  async function onEmbClick(e) {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, v = b.dataset.v;
    try {
      if (a === 'login') { if (window.RT && RT.authModal) { RT._authReturn = 'together'; RT.authModal('login'); } }
      else if (a === 'create') { openGhost(); createSheet(); }
      else if (a === 'code') { openGhost(); codeSheet(); }
      else if (a === 'join') { b.disabled = true; try { await join({ p_room: v }); } finally { b.disabled = false; } }
      else if (a === 'resume') open();
      else if (a === 'reload') { rooms = null; paintRooms(); loadRooms(); }
    } catch (x) { toastOut(x && x.message ? errText(x) : String(x)); }
  }
  /* lembar (buat ruang / kode) tampil di atas halaman tanpa membuka layar ruangan */
  function openGhost() {
    build();
    if (isOpen) return;
    ghost = true; app.classList.add('ghost'); app.firstElementChild.innerHTML = '';
    show(true); try { history.pushState({ rxt: 1 }, ''); } catch (e) { /* abaikan */ }
  }
  /* dari lembar/halaman menuju layar ruangan penuh */
  function ensureRoomView() {
    if (ghost) { ghost = false; app.classList.remove('ghost'); }
    else if (!isOpen) { show(true); try { history.pushState({ rxt: 1 }, ''); } catch (e) { /* abaikan */ } }
  }
  function toastOut(msg) {
    if (!room && (ghost || (emb && emb.el.isConnected))) {
      if (ghost) close();
      try { if (typeof Util !== 'undefined') { Util.toast(msg); return; } } catch (e) { /* abaikan */ }
    }
    toast(msg);
  }

  let view = '';
  function render() {
    if (!app) return;
    if (ghost && !room) return;
    const col = app.firstElementChild;
    view = !user ? 'login' : room ? 'room' : 'lobby';
    col.classList.remove('folded', 'typing');
    theme();
    let h = '';
    if (view === 'login') {
      h = header('Dengar Bersama') + '<div class="scroll"><p class="empty">Masuk ke akun RIXALYS untuk membuat atau bergabung ke ruangan.</p><button type="button" class="big w" data-a="login">Masuk / Daftar</button></div>';
    } else if (view === 'lobby') {
      h = header('Dengar Bersama', true) +
        '<div class="scroll"><button type="button" class="big w" data-a="create">' + svg('plus') + 'Buka ruang</button><button type="button" class="big" data-a="code">' + svg('qr') + 'Gabung dengan kode</button><div class="lbl">Ruang aktif</div><div id="rooms"></div></div>';
    } else {
      h = header(room.name, true) +
        '<div class="top"><div class="now"><div id="ncv"></div><div class="tx"><div class="hl"><div class="inf"><b id="nt"></b><small id="na"></small><div class="by" id="nb"></div></div><div class="rly" id="rly" aria-label="Lirik"></div></div><input type="range" class="sk" min="0" max="1000" value="0" aria-label="Posisi lagu"><div class="times"><span id="cu">0:00</span><span id="du">0:00</span></div></div></div>' +
        '<button type="button" class="tap" data-a="tap" hidden>Ketuk untuk mendengarkan</button><div class="people" id="people"></div>' +
        '<div class="acts"><button type="button" class="act" data-a="queue"><i>' + svg('list') + '</i>Berikutnya</button><button type="button" class="act" data-a="request"><i>' + svg('plus') + '</i>Minta lagu</button><button type="button" class="act" data-a="invite"><i>' + svg('share') + '</i>Undang</button></div></div>' +
        '<div class="panel"><button type="button" class="chh" data-a="fold" aria-expanded="true">Obrolan ruang' + svg('down', 20) + '</button><div class="onl" id="onl"></div><div class="chat"></div>' + chatBar() + '</div>';
    }
    col.innerHTML = h + '<div id="mini"></div>';
    paint(); paintChat(true); if (view === 'lobby') paintRooms();
    paintEmbed();
  }
  /* gaya gambar 1 hanya di ruangan yang sudah punya lagu; lobi & ruangan baru memakai gaya gambar 2 */
  function theme() { const c = app && app.firstElementChild; if (c) c.classList.remove('rt'); }
  function paintRooms() {
    const html = roomsHtml();
    [emb && emb.root && emb.root.querySelector('#rooms'), app && app.querySelector('#rooms')].forEach(el => { if (el) el.innerHTML = html; });
    if (emb) emb.sig = '';
  }
  async function loadRooms() {
    if (!user || room || !(isOpen || (emb && emb.el.isConnected))) return;
    try { rooms = await rpc('together_list'); lobbyErr = ''; } catch (e) { lobbyErr = errText(e); }
    paintRooms();
  }
  function paint() {
    if (!app || !isOpen) { paintPill(); return; }
    if ((view === 'room') !== !!room) return render();
    theme();
    if (room) {
      const t = room.track, q = s => app.querySelector(s);
      app.querySelector('.hd h1').textContent = room.name;
      const key = t ? t.id : '-';
      if (q('#ncv').dataset.k !== key) { q('#ncv').dataset.k = key; q('#ncv').innerHTML = cover(t && t.id); tint(t && t.id); }
      q('#nt').textContent = t ? t.title : 'Belum ada lagu';
      q('#na').textContent = t ? t.artist : 'Tekan "Minta lagu" untuk memulai';
      q('#nb').textContent = t ? 'Diminta ' + t.by : '';
      q('.tap').hidden = !blocked;
      const max = Math.max(3, Math.min(7, Math.floor((app.firstElementChild.clientWidth - 24) / 56)));
      const shown = members.length > max ? members.slice(0, max - 1) : members;
      const sig = JSON.stringify([room.host_id, members.length, shown.map(m => m.user_id)]);
      if (q('#people').dataset.k !== sig) {
        q('#people').dataset.k = sig;
        q('#people').innerHTML = shown.map(m => '<button type="button" class="person" data-a="members">' + (m.user_id === room.host_id ? '<span class="crown">' + svg('crown', 15) + '</span>' : '') + avatar(m) + '<span class="n">' + esc(m.name) + '</span></button>').join('') +
          (members.length > shown.length ? '<button type="button" class="person" data-a="members"><div class="av">+' + (members.length - shown.length) + '</div><span class="n">lainnya</span></button>' : '');
      }
    }
    if (sheetKind === 'queue' || sheetKind === 'members') paintSheetList();
    paintOnl(); paintPlayer(); paintTime();
  }
  function paintOnl() {
    const o = app && app.querySelector('#onl'); if (!o || !room) return;
    const k = members.length + '|' + blockedUsers.size; if (o.dataset.k === k) return; o.dataset.k = k;
    o.innerHTML = members.length + ' orang di ruangan' + (blockedUsers.size ? ' · <button type="button" data-a="blocked">Diblokir (' + blockedUsers.size + ')</button>' : '');
  }
  function paintPlayer() {
    paintPill();
    if (!app || !isOpen) return;
    const el = app.querySelector('#mini'); if (!el) return;
    if (!room || !room.track) { el.innerHTML = ''; return; }
    const t = room.track, on = room.playing && !localPause && !blocked, liked = !!(typeof RM !== 'undefined' && RM._L && RM._L.liked(t.id));
    const sig = [t.id, on, liked, members.length, audioErr, amHost()].join('|');
    if (el.dataset.k === sig && el.firstChild) return; el.dataset.k = sig;
    el.innerHTML = '<div class="mini">' + cover(t.id) + '<div class="tx"><b>' + esc(t.title) + '</b><small>' + (audioErr ? '<span class="err">' + esc(audioErr) + '</span>' : '<span class="chip">' + svg('live', 12) + 'Dengar Bersama · ' + members.length + '</span><span>' + esc(t.artist) + '</span>') + '</small></div>' +
      '<button type="button" data-a="like" aria-label="Suka" aria-pressed="' + liked + '" style="color:' + (liked ? '#ff5d73' : '#fff') + '">' + svg('heart') + '</button><button type="button" data-a="pp" aria-label="' + (on ? 'Jeda' : 'Putar') + '">' + svg(on ? 'pause' : 'play', 24) + '</button><button type="button" data-a="next" aria-label="Berikutnya"' + (amHost() ? '' : ' disabled') + '>' + svg('next', 24) + '</button><div class="pg"><i></i></div></div>';
    paintTime();
  }
  let dragging = false;
  const ly = { id: '', d: null, st: '' };
  function paintLyric(pos) {
    const box = app.querySelector('#rly'), t = room.track; if (!box) return;
    if (!t) { box.textContent = ''; box.dataset.k = ''; return; }
    if (ly.id !== t.id) {
      ly.id = t.id; ly.d = null; ly.st = 'Memuat lirik…';
      Promise.resolve().then(() => RM.ctl.lyricsFor(t.title, t.artist))
        .then(d => { if (ly.id === t.id) { ly.d = d; ly.st = d ? '' : 'Lirik belum tersedia'; } })
        .catch(() => { if (ly.id === t.id) ly.st = 'Lirik gagal dimuat'; });
    }
    const L = (ly.d && ly.d.lines) || [], plain = !L.length && ly.d ? ly.d.plain : '';
    let i = -1; while (i + 1 < L.length && L[i + 1].t <= pos + .25) i++;
    const k = [t.id, ly.st, i, !!ly.d].join('|'); if (box.dataset.k === k) return; box.dataset.k = k;
    box.classList.toggle('plain', !!plain);
    if (plain) box.textContent = plain;
    else box.innerHTML = L.length ? [i, i + 1, i + 2].map((n, x) => L[n] || (n < 0 && x === 0) ? '<p class="' + (x === 0 && i >= 0 ? 'on' : '') + '">' + esc((L[n] && L[n].x) || '♪') + '</p>' : '').join('') : '<p>' + esc(ly.st || 'Lirik belum tersedia') + '</p>';
  }
  function paintTime() {
    paintNp();
    if (!room) { paintMini(); return; }
    const d = duration(), p = room.track ? Math.min(d || Infinity, expected()) : 0, pc = d ? Math.min(100, p / d * 100) : 0;
    if (miniOwned) { const mb = document.getElementById('rx-mbar'); if (mb) mb.style.width = pc + '%'; paintMini(); }
    if (!app || !isOpen) return;
    const sk = app.querySelector('.sk'); if (sk) { sk.disabled = !amHost() || !d; if (!dragging) { sk.value = pc * 10; sk.style.setProperty('--p', pc + '%'); app.querySelector('#cu').textContent = fmt(p); } app.querySelector('#du').textContent = fmt(d); }
    paintLyric(p);
    const i = app.querySelector('.pg i'); if (i) i.style.width = pc + '%';
  }
  function paintChat(force) {
    paintPill();
    if (!app || !isOpen) return;
    const el = app.querySelector('.chat'); if (!el) return;
    /* lengkapi data yang belum ada, lalu gambar ulang sekali */
    const ids = messages.map(m => m.user_id), baru = ids.filter(i => i && !looks.has(i));
    if (baru.length) Promise.all([loadProfiles(baru), loadLooks(baru)]).then(r => { if (r[1]) paintChat(); }).catch(() => { });
    const list = messages.filter(m => !blockedUsers.has(m.user_id)), stick = force || el.scrollHeight - el.scrollTop - el.clientHeight < 90;
    const R = window.RXSHOP;
    el.innerHTML = list.length ? list.map((m, i) => {
      const mine = user && m.user_id === user.id, p = profiles.get(m.user_id) || (mine ? me : null), st = looks.get(m.user_id) || {};
      const lastOfRun = !list[i + 1] || list[i + 1].user_id !== m.user_id, first = !i || list[i - 1].user_id !== m.user_id;
      const name = p ? p.name : 'Pengguna', cls = R ? R.nameClass(st.color) : '', hex = /^#[0-9a-f]{3,8}$/i.test(st.color || '') ? st.color : '';
      const av = lastOfRun ? (R ? R.frame(avatar(p, true), st.frame, 28) : avatar(p, true)) : '<div style="width:28px;flex:none"></div>';
      const who = first ? '<div class="who"' + (!mine && p && (p.username || p.name) ? ' data-copy-user="' + esc(p.username || p.name) + '"' : '') + '><span' + (cls ? ' class="' + cls + '"' : '') + (hex ? ' style="color:' + hex + '"' : '') + '>' + esc(name) + '</span>' + (R ? R.title(st.title) + R.badge(st.badge) : '') + '</div>' : '';
      const fx = R ? R.bubbleClass(st.bubble) : '';
      return '<div class="msg' + (mine ? ' me' : '') + '">' + (mine ? '' : av) + '<div class="mb">' + who +
        '<button type="button" class="bub' + (fx ? ' rxbp' + fx : '') + '" data-v="' + m.id + '" title="Tekan lama untuk opsi">' + (m.reply_body ? '<span class="q"><b>' + esc(m.reply_name) + '</b>' + esc(cz(m.reply_body)) + '</span>' : '') + esc(cz(m.body)) + '</button></div>' + (mine ? av : '') + '</div>';
    }).join('') : '<p class="empty">Belum ada pesan. Sapa yang lain!</p>';
    if (stick) el.scrollTop = el.scrollHeight;
  }
  function tint(id) {
    const top = app.querySelector('.top'), hd = app.querySelector('.hd'); if (!top) return;
    top.style.background = hd.style.background = '';
    if (!coverUrl(id)) return;
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 8, 8);
        const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
        const col = 'rgb(' + [r, g, b].map(v => Math.round(v / 64 * .36)).join(',') + ')';
        if (room && room.track && room.track.id === id) { hd.style.background = col; top.style.background = 'linear-gradient(' + col + ',#0e1114)'; }
      } catch (e) { /* sampul tidak bisa dibaca */ }
    };
    im.src = coverUrl(id);
  }
  function paintPill() {
    paintNp();
    if (!pill) return;
    const show = !!room && !isOpen && (!room.track || togHidden);
    paintMini();
    pill.hidden = !show;
    if (show) pill.innerHTML = svg('live', 18) + '<span>' + esc(room.track ? room.track.title : room.name) + ' · ' + members.length + (unread ? ' · ' + unread + ' pesan' : '') + '</span>';
  }
  /* ---------------- layar "Sedang diputar" bergaya Rixalys Music (dibuka dari bar musik) ---------------- */
  let np = null, npDrag = false, npPrevOv = '';
  const NP_CSS = `
.np{position:fixed;left:0;right:0;top:0;height:100%;height:100dvh;z-index:98001;overflow-y:auto;overscroll-behavior:contain;color:#fff;background:linear-gradient(180deg,var(--dom,#2b2f34) 0,#121212 92vh);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;scrollbar-width:none;animation:npup .3s cubic-bezier(.22,1,.36,1)}
.np[hidden],.np [hidden]{display:none!important}
@keyframes npup{from{transform:translateY(40px);opacity:0}}
@media (prefers-reduced-motion:reduce){.np{animation:none}}
.np *{box-sizing:border-box}
.np button{appearance:none;border:0;background:none;color:inherit;font:inherit;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent;display:grid;place-items:center}
.np button:disabled{opacity:.3;cursor:default}
.np svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.np .in{max-width:520px;margin:0 auto;padding:0 20px calc(24px + env(safe-area-inset-bottom))}
.np .hero{min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;gap:14px;padding:calc(10px + env(safe-area-inset-top)) 0 18px}
.np .tp{display:grid;grid-template-columns:42px 1fr 42px;align-items:center;text-align:center}
.np .tp button{height:42px}
.np .tp small{display:block;font-size:12px;font-weight:600;opacity:.85}
.np .tp b{display:block;font-size:14px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.np .art{flex:1;display:grid;place-items:center;min-height:200px}
.np .art .cv{width:min(100%,46vh,400px);height:auto;aspect-ratio:1;border-radius:8px;overflow:hidden;position:relative;display:grid;place-items:center;background:#282828;box-shadow:0 20px 50px rgba(0,0,0,.45)}
.np .art .cv img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.np .mt{display:flex;align-items:center;gap:12px}
.np .mt div{flex:1;min-width:0}
.np .mt b,.np .mt span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.np .mt b{font-size:22px;font-weight:800}
.np .mt span{font-size:15px;color:rgba(255,255,255,.7)}
.np .mt button[aria-pressed=true]{color:#ff5d73}
.np .mt button[aria-pressed=true] svg{fill:currentColor}
.np input{width:100%;height:18px;margin:0;appearance:none;background:none}
.np input::-webkit-slider-runnable-track{height:4px;border-radius:4px;background:linear-gradient(90deg,#fff var(--p,0%),rgba(255,255,255,.25) var(--p,0%))}
.np input::-webkit-slider-thumb{appearance:none;width:12px;height:12px;margin-top:-4px;border-radius:50%;background:#fff}
.np input:disabled::-webkit-slider-thumb{opacity:0}
.np .tm{display:flex;justify-content:space-between;font-size:12px;color:rgba(255,255,255,.65);font-variant-numeric:tabular-nums}
.np .ct{display:flex;align-items:center;justify-content:space-between}
.np .ct button{width:48px;height:48px}
.np .ct .pv svg,.np .ct .nx svg{width:34px;height:34px;fill:currentColor}
.np .ct .pp{width:68px;height:68px;border-radius:50%;background:#fff;color:#121212}
.np .ct .pp svg{width:30px;height:30px;fill:currentColor;stroke:none}
.np .bt{display:flex;align-items:center;justify-content:space-between;gap:10px}
.np .bt span{font-size:13px;font-weight:700;color:rgba(255,255,255,.75)}
.np .bt button{display:flex;align-items:center;gap:8px;height:40px;padding:0 18px;border-radius:99px;background:#fff;color:#121212;font-size:14px;font-weight:800}
.np .bt svg{width:18px;height:18px}
.np .msg-np{margin:0;min-height:18px;text-align:center;font-size:13px;color:#ffd0d0}
.np .ly{border-radius:14px;padding:16px;background:rgba(255,255,255,.09)}
.np .ly h3{margin:0 0 10px;font-size:15px;font-weight:800}
.np .ly div{max-height:300px;overflow-y:auto;position:relative;scrollbar-width:none}
.np .ly p{margin:0 0 10px;text-align:var(--rx-ly-align,left);font-size:var(--rx-ly-size,20px);line-height:1.35;font-weight:800;color:rgba(255,255,255,.45);white-space:pre-line}
.np .ly p.on{color:#fff}
`;
  const NP_I = { down: '<path d="M6 9l6 6 6-6"/>', heart: '<path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0112 7a4.500 4.500 0 018 2.500C20 15.300 12 20 12 20z"/>', prev: '<path d="M6 5v14M19 5l-10 7 10 7z"/>', next: '<path d="M18 5v14M5 5l10 7-10 7z"/>',
    play: '<path d="M7 4.500l13 7.500-13 7.500z"/>', pause: '<path d="M6 4h4.500v16H6zM13.500 4H18v16h-4.500z"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>', plus: '<path d="M12 5v14M5 12h14"/>', room: '<path d="M16 20v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2M9.500 10a3.500 3.500 0 100-7 3.500 3.500 0 000 7M21 20v-2a4 4 0 00-3-3.850M16 3.150a3.500 3.500 0 010 6.700"/>' };
  const npSvg = n => '<svg viewBox="0 0 24 24" aria-hidden="true">' + NP_I[n] + '</svg>';
  const npBtn = (k, ic, label, cls) => '<button type="button" data-n="' + k + '" class="' + (cls || '') + '" aria-label="' + label + '">' + npSvg(ic) + '</button>';
  const npOpen = () => !!np && !np.hidden;
  function buildNp() {
    if (np) return;
    const st = document.createElement('style'); st.textContent = NP_CSS; root.appendChild(st);
    np = document.createElement('div'); np.className = 'np'; np.hidden = true; np.setAttribute('role', 'dialog'); np.setAttribute('aria-modal', 'true'); np.setAttribute('aria-label', 'Sedang diputar');
    np.innerHTML = '<div class="in"><div class="hero"><div class="tp">' + npBtn('close', 'down', 'Tutup') + '<div><small>Dengar Bersama</small><b class="rn"></b></div>' + npBtn('room', 'room', 'Buka ruang') + '</div>' +
      '<div class="art"></div><div class="mt"><div><b></b><span></span></div>' + npBtn('like', 'heart', 'Suka', 'lk') + '</div>' +
      '<div><input type="range" min="0" max="1000" value="0" aria-label="Posisi lagu"><div class="tm"><span class="cu">0:00</span><span class="du">0:00</span></div></div>' +
      '<div class="ct">' + npBtn('queue', 'list', 'Antrean') + npBtn('restart', 'prev', 'Ulang dari awal', 'pv') + '<button type="button" data-n="pp" class="pp"></button>' + npBtn('next', 'next', 'Berikutnya', 'nx') + npBtn('request', 'plus', 'Minta lagu') + '</div>' +
      '<div class="bt"><span class="ct2"></span><button type="button" data-n="room">' + npSvg('room') + 'Buka ruang</button></div><p class="msg-np" aria-live="polite"></p></div>' +
      '<section class="ly" aria-label="Lirik"><h3>Lirik</h3><div></div></section></div>';
    root.appendChild(np);
    np.addEventListener('click', e => {
      const b = e.target.closest('[data-n]'); if (!b || !room) return; const k = b.dataset.n;
      if (k === 'close') closeNowPlaying();
      else if (k === 'room') npToRoom();
      else if (k === 'queue' || k === 'request') npToRoom(k);
      else if (k === 'like') { act('heart'); paintNp(); }
      else if (k === 'pp') { toggle(); paintNp(); }
      else if (k === 'next') advance(true);
      else if (k === 'restart') control(room.playing, 0);
    });
    const sk = np.querySelector('input');
    sk.addEventListener('input', () => { npDrag = true; sk.style.setProperty('--p', sk.value / 10 + '%'); np.querySelector('.cu').textContent = fmt(sk.value / 1000 * duration()); });
    sk.addEventListener('change', () => { npDrag = false; if (room) control(room.playing, sk.value / 1000 * duration()); });
  }
  function openNowPlaying() {
    if (!room || !room.track) { open(); return; }
    build(); buildNp();
    if (!npOpen()) {
      np.hidden = false; np.scrollTop = 0; togHidden = false;
      npPrevOv = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
      try { history.pushState({ rxtnp: 1 }, ''); } catch (e) { /* abaikan */ }
    }
    paintNp();
  }
  function hideNp() { if (!npOpen()) return; np.hidden = true; document.documentElement.style.overflow = npPrevOv; }
  function closeNowPlaying() { if (history.state && history.state.rxtnp) history.back(); else hideNp(); }
  /* pindah ke ruangan hanya atas permintaan pengguna; entri riwayat layar ini dipakai ulang oleh ruangan */
  async function npToRoom(then) {
    hideNp();
    try { history.replaceState({ rxt: 1 }, ''); } catch (e) { /* abaikan */ }
    show(true); await open();
    const b = then && app.querySelector('.acts [data-a="' + then + '"]'); if (b) b.click();
  }
  window.addEventListener('popstate', hideNp);
  function paintNp() {
    if (!npOpen()) return;
    if (!room || !room.track) { closeNowPlaying(); return; }
    const t = room.track, q = s => np.querySelector(s), host_ = amHost(), on = room.playing && !localPause && !blocked;
    const d = duration(), p = Math.min(d || Infinity, expected()), pc = d ? Math.min(100, p / d * 100) : 0;
    if (np.dataset.id !== t.id) {
      np.dataset.id = t.id; q('.art').innerHTML = cover(t.id); q('.mt b').textContent = t.title; q('.mt span').textContent = t.artist;
      npDrag = false; npLyric(t); npTint(t.id);
    }
    q('.rn').textContent = room.name; q('.ct2').textContent = members.length + ' mendengarkan'; q('.msg-np').textContent = audioErr || (blocked ? 'Ketuk putar untuk mendengarkan' : '');
    q('.lk').setAttribute('aria-pressed', !!(typeof RM !== 'undefined' && RM._L && RM._L.liked(t.id)));
    const pp = q('.pp'); if (pp.dataset.on !== String(on)) { pp.dataset.on = String(on); pp.innerHTML = npSvg(on ? 'pause' : 'play'); pp.setAttribute('aria-label', on ? 'Jeda' : 'Putar'); }
    q('.pv').disabled = q('.nx').disabled = !host_;
    const sk = q('input'); sk.disabled = !host_ || !d;
    if (!npDrag) { sk.value = pc * 10; sk.style.setProperty('--p', pc + '%'); q('.cu').textContent = fmt(p); }
    q('.du').textContent = fmt(d);
    npLine(p);
  }
  let npLy = null;
  function npLyric(t) {
    const box = np.querySelector('.ly div'), say = x => { box.innerHTML = '<p>' + esc(x) + '</p>'; };
    npLy = null; say('Memuat lirik…');
    Promise.resolve().then(() => RM.ctl.lyricsFor(t.title, t.artist)).then(d => {
      if (np.dataset.id !== t.id) return;
      const L = (d && d.lines) || [];
      if (L.length) { npLy = L; box.innerHTML = L.map(l => '<p>' + esc(l.x || '♪') + '</p>').join(''); box.dataset.i = ''; }
      else say((d && d.plain) || 'Lirik belum tersedia');
    }).catch(() => { if (np.dataset.id === t.id) say('Lirik gagal dimuat'); });
  }
  function npLine(pos) {
    if (!npLy) return;
    const box = np.querySelector('.ly div'); let i = -1; while (i + 1 < npLy.length && npLy[i + 1].t <= pos + .25) i++;
    if (box.dataset.i === String(i)) return; box.dataset.i = String(i);
    [...box.children].forEach((el, n) => el.classList.toggle('on', n === i));
    const el = box.children[i]; if (el) box.scrollTop = el.offsetTop - box.clientHeight / 3;
  }
  function npTint(id) {
    np.style.removeProperty('--dom');
    if (!coverUrl(id)) return;
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 1, 1);
        const v = x.getImageData(0, 0, 1, 1).data;
        if (np.dataset.id === id) np.style.setProperty('--dom', 'rgb(' + [v[0], v[1], v[2]].map(n => Math.round(n * .55)).join(',') + ')');
      } catch (e) { /* sampul tidak bisa dibaca */ }
    };
    im.src = coverUrl(id);
  }

  /* Lagu Together tampil di bar musik bawah milik Rixalys Music (#rx-mini), bukan bar baru */
  function paintMini() {
    const mini = document.getElementById('rx-mini'); if (!mini) return;
    const t = room && room.track && !isOpen && !togHidden && room.track;
    if (!mini.dataset.rxt) { mini.dataset.rxt = '1'; mini.addEventListener('click', miniClick, true); }
    if (!t) {
      if (!miniOwned) return; miniOwned = false;
      ['rx-mprev', 'rx-mnext'].forEach(id => { const b = document.getElementById(id); if (b) { b.disabled = false; b.style.opacity = ''; } });
      try { if (typeof RM !== 'undefined' && RM._audio) RM._audio.dispatchEvent(new Event('pause')); else mini.classList.remove('on'); } catch (e) { mini.classList.remove('on'); }
      return;
    }
    miniOwned = true; mini.classList.add('on');
    const g = id => document.getElementById(id), on = room.playing && !localPause && !blocked;
    if (g('rx-mt')) g('rx-mt').textContent = t.title;
    if (g('rx-ma')) g('rx-ma').textContent = (audioErr || t.artist) + ' · Together ' + members.length;
    const cv = g('rx-mcv'); if (cv && cv.dataset.rxt !== t.id) { cv.dataset.rxt = t.id; cv.innerHTML = ''; cv.style.backgroundImage = coverUrl(t.id) ? 'url("' + coverUrl(t.id) + '")' : ''; }
    const ic = document.querySelector('#rx-mplay i'); if (ic) ic.className = 'fas ' + (on ? 'fa-pause' : 'fa-play');
    const nx = g('rx-mnext'), pv = g('rx-mprev');
    if (nx) { nx.disabled = !amHost(); nx.style.opacity = amHost() ? '' : '.35'; }
    if (pv) { pv.disabled = true; pv.style.opacity = '.35'; }
  }
  function miniClick(e) {
    if (!miniOwned) return;
    const b = e.target.closest('#rx-mcv,#rx-mt,#rx-mplay,#rx-mnext,#rx-mprev,#rx-mx'); if (!b) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (b.id === 'rx-mcv' || b.id === 'rx-mt') openNowPlaying();
    else if (b.id === 'rx-mplay') toggle();
    else if (b.id === 'rx-mnext') advance(true);
    else if (b.id === 'rx-mx') { togHidden = true; localPause = true; sync(); paint(); paintPill(); }
  }
  let toastT = 0;
  function toast(msg) {
    if (!isOpen) { try { if (typeof Util !== 'undefined') Util.toast(msg); } catch (e) { /* abaikan */ } return; }
    let t = app.querySelector('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); app.appendChild(t); }
    t.textContent = msg; clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 3200);
  }

  /* ---------------- lembar bawah ---------------- */
  function sheet(kind, title, body, after) {
    closeSheet(true); sheetKind = kind;
    const v = document.createElement('div'); v.className = 'veil';
    v.innerHTML = '<div class="sheet" role="dialog" aria-label="' + esc(title) + '"><h2>' + esc(title) + '<button type="button" data-a="close" aria-label="Tutup">' + svg('x') + '</button></h2><div class="body">' + body + '</div></div>';
    v.addEventListener('click', e => { if (e.target === v) closeSheet(); });
    app.firstElementChild.appendChild(v); if (after) after(v);
    return v;
  }
  function closeSheet(keep) { if (sheetClean) { sheetClean(); sheetClean = null; } sheetKind = ''; const v = app && app.querySelector('.veil'); if (v) v.remove(); if (!keep && ghost && !room) close(); }
  function paintSheetList() {
    const el = app.querySelector('.veil .body'); if (!el) return;
    if (sheetKind === 'queue') el.innerHTML = queue.length ? queue.map(x => '<div class="row">' + cover(x.track.id) + '<div class="tx"><b>' + esc(x.track.title) + '</b><small>' + esc(x.track.artist) + ' · ' + esc(x.track.by) + '</small></div>' +
      (amHost() ? '<button type="button" class="tag" data-a="jump" data-v="' + (+x.qid) + '">Putar</button>' : '') + (amHost() || x.track.by_id === user.id ? '<button type="button" data-a="unq" data-v="' + (+x.qid) + '" aria-label="Hapus">' + svg('x', 18) + '</button>' : '') + '</div>').join('') : '<p class="empty">Antrean kosong. Lagu acak dari koleksi akan diputar setelah lagu ini.</p>';
    else el.innerHTML = '<div class="lbl" style="margin-top:0">' + members.length + ' / 50 orang</div>' + members.map(m => '<div class="row">' + avatar(m) + '<div class="tx"><b>' + esc(m.name) + '</b><small>' + (m.user_id === room.host_id ? 'Host' : m.username ? '@' + esc(m.username) : 'Pendengar') + '</small></div>' + (amHost() && m.user_id !== user.id ? '<button type="button" class="tag" data-a="kick" data-v="' + esc(m.user_id) + '">Keluarkan</button>' : '') + '</div>').join('');
  }
  function createSheet() {
    sheet('create', 'Buka ruang', '<form><input class="inp" name="n" maxlength="50" placeholder="Nama ruang" aria-label="Nama ruang"><div class="seg" style="margin:0 0 12px"><button type="button" class="on" data-pub="1">Publik</button><button type="button" data-pub="0">Privat</button></div><p class="empty" style="padding:0 0 12px" id="hint">Tampil di daftar, siapa pun bisa bergabung.</p><button type="submit" class="big w">Buat ruangan</button></form>', v => {
      let pub = true;
      v.querySelectorAll('[data-pub]').forEach(b => b.onclick = () => { pub = b.dataset.pub === '1'; v.querySelectorAll('[data-pub]').forEach(x => x.classList.toggle('on', x === b)); v.querySelector('#hint').textContent = pub ? 'Tampil di daftar, siapa pun bisa bergabung.' : 'Tidak tampil di daftar, hanya lewat kode, QR, atau undangan.'; });
      v.querySelector('form').onsubmit = async e => {
        e.preventDefault(); if (busy) return; busy = true;
        try { await enter(await rpc('together_create', { p_name: e.target.n.value, p_public: pub })); } catch (x) { toast(errText(x)); }
        finally { busy = false; }
      };
    });
  }
  const parseCode = text => { const s = String(text || '').trim(), m = /[?&]together=([A-Za-z0-9]{6})\b/.exec(s) || /^([A-Za-z0-9]{6})$/.exec(s); return m ? m[1].toUpperCase() : ''; };
  function codeSheet() {
    sheet('code', 'Gabung dengan kode', '<form><input class="inp" name="c" placeholder="Kode 6 karakter" autocapitalize="characters" autocomplete="off" aria-label="Kode ruangan"><button type="submit" class="big w">Gabung</button></form><button type="button" class="big" id="scan">' + svg('qr') + 'Pindai QR</button><label class="big" style="cursor:pointer">Pilih gambar QR<input type="file" accept="image/*" hidden id="qrf"></label><video playsinline muted hidden></video>', v => {
      const found = text => { const c = parseCode(text); if (c) { closeSheet(true); join({ p_code: c }); } return !!c; };
      v.querySelector('form').onsubmit = e => { e.preventDefault(); if (!found(e.target.c.value)) toast('Kode harus 6 karakter.'); };
      const read = (src, w, h) => { if (!window.jsQR) return null; const s = Math.min(1, 800 / Math.max(w, h)), c = document.createElement('canvas'); c.width = w * s; c.height = h * s; const x = c.getContext('2d'); x.drawImage(src, 0, 0, c.width, c.height); const r = window.jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height); return r && r.data; };
      v.querySelector('#qrf').onchange = e => {
        const f = e.target.files[0]; if (!f) return; const u = URL.createObjectURL(f), im = new Image();
        im.onload = () => { URL.revokeObjectURL(u); if (!found(read(im, im.width, im.height))) toast('QR ruangan tidak terbaca.'); };
        im.onerror = () => toast('Gambar tidak bisa dibuka.'); im.src = u;
      };
      v.querySelector('#scan').onclick = async () => {
        const video = v.querySelector('video'); if (sheetClean) return;
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
          let t = 0; sheetClean = () => { clearInterval(t); stream.getTracks().forEach(x => x.stop()); };
          if (!v.isConnected) { sheetClean(); sheetClean = null; return; }
          video.srcObject = stream; video.hidden = false; await video.play();
          t = setInterval(() => { if (video.videoWidth) found(read(video, video.videoWidth, video.videoHeight)); }, 300);
        } catch (e) { toast('Kamera tidak bisa dibuka. Pilih gambar QR saja.'); }
      };
    });
  }
  /* ---- Bagikan undangan otomatis ke Global Chat (jeda 5 menit per orang, dicek ke server) ---- */
  const GS_CD = 5 * 60 * 1000;
  const mmss = ms => { const t = Math.ceil(ms / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  async function gsWait() {
    let last = +store.get('rxt-gs-at') || 0;
    try {
      const r = await sb().from('community_messages').select('created_at').eq('user_id', user.id).like('content', '[rxt]%').order('created_at', { ascending: false }).limit(1);
      if (!r.error && r.data && r.data[0]) last = Math.max(last, new Date(r.data[0].created_at).getTime());
    } catch (e) { /* pakai catatan lokal */ }
    return Math.max(0, last + GS_CD - Date.now());
  }
  let gsTimer = 0;
  function gsTick(btn, ms) {
    clearInterval(gsTimer); const end = Date.now() + ms, lbl = btn.querySelector('#gsl');
    const upd = () => { const left = end - Date.now(); if (!btn.isConnected || left <= 0) { clearInterval(gsTimer); if (btn.isConnected) { btn.disabled = false; if (lbl) lbl.textContent = 'Bagikan ke Global Chat'; } return; } btn.disabled = true; if (lbl) lbl.textContent = 'Bisa dibagikan lagi dalam ' + mmss(left); };
    upd(); gsTimer = setInterval(upd, 1000);
  }
  async function shareGlobal(btn) {
    if (!room || !user || btn.dataset.busy) return; btn.dataset.busy = '1';
    const lbl = btn.querySelector('#gsl'); btn.disabled = true; if (lbl) lbl.textContent = 'Mengirim…';
    try {
      const wait = await gsWait();
      if (wait > 0) { gsTick(btn, wait); toast('Tunggu ' + mmss(wait) + ' lagi sebelum membagikan lagi.'); return; }
      /* Kartu undangan di Global Chat: [rxt]kode|nama ruangan|judul lagu|artis|id lagu|@host|jumlah pendengar[/rxt] */
      const f = (t, n) => cz(String(t == null ? '' : t)).replace(/[|\[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
      const hostM = members.find(m => m.user_id === room.host_id) || {}, t = room.track || {};
      const content = '[rxt]' + [room.code, f(room.name || 'Ruang musik', 60), f(t.title, 80), f(t.artist, 60), /^s3:[\w.-]+$/.test(t.id || '') ? t.id : '', f(hostM.username || hostM.name, 30), members.length].join('|') + '[/rxt]';
      const r = await sb().from('community_messages').insert({ user_id: user.id, content });
      if (r.error) { btn.disabled = false; if (lbl) lbl.textContent = 'Bagikan ke Global Chat'; toast('Gagal dibagikan: ' + r.error.message); return; }
      store.set('rxt-gs-at', String(Date.now())); toast('Undangan dibagikan ke Global Chat'); gsTick(btn, GS_CD);
    } catch (e) { btn.disabled = false; if (lbl) lbl.textContent = 'Bagikan ke Global Chat'; toast(errText(e)); }
    finally { delete btn.dataset.busy; }
  }
  async function inviteSheet() {
    const link = location.origin + '/?together=' + room.code, rid = room.id;
    let qr = '';
    if (window.qrcode) { const q = window.qrcode(0, 'M'); q.addData(link); q.make(); qr = '<div class="qrbox">' + q.createSvgTag({ scalable: true, margin: 0 }) + '</div>'; }
    const v = sheet('invite', 'Undang teman', qr + '<div class="code">' + esc(room.code) + '</div><button type="button" class="big w" data-a="gshare">' + svg('share') + '<span id="gsl">Bagikan ke Global Chat</span></button><button type="button" class="big" data-a="copy">Salin tautan</button><div class="lbl">Teman kamu</div><div id="friends"><p class="empty">Memuat…</p></div>');
    v.dataset.link = link;
    gsWait().then(ms => { const gb = v.querySelector('[data-a="gshare"]'); if (ms > 0 && gb && v.isConnected) gsTick(gb, ms); }).catch(() => { });
    try {
      const r = await sb().from('community_friend_requests').select('sender_id,receiver_id').eq('status', 'accepted').or('sender_id.eq.' + user.id + ',receiver_id.eq.' + user.id);
      const ids = (r.data || []).map(f => f.sender_id === user.id ? f.receiver_id : f.sender_id).filter(i => !members.some(m => m.user_id === i));
      const names = ids.length ? (await sb().from('profiles').select('id,username,display_name').in('id', ids)).data || [] : [];
      await loadProfiles(ids);
      const el = v.querySelector('#friends'); if (!v.isConnected || !room || room.id !== rid) return;
      el.innerHTML = names.length ? names.map(n => { const p = profiles.get(n.id) || {}; const name = n.display_name || n.username || 'Teman'; return '<div class="row">' + avatar({ name, avatar: p.avatar }) + '<div class="tx"><b>' + esc(name) + '</b><small>@' + esc(n.username || '') + '</small></div><button type="button" class="tag" data-a="invf" data-v="' + esc(n.id) + '">Undang</button></div>'; }).join('') : '<p class="empty">Belum ada teman yang bisa diundang.</p>';
    } catch (e) { const el = v.querySelector('#friends'); if (el) el.innerHTML = '<p class="empty">Daftar teman tidak bisa dimuat.</p>'; }
  }
  function requestSheet() {
    let results = [], timer = 0, n = 0, total = 0, query = '';
    sheet('request', 'Minta lagu', '<input class="inp" type="search" placeholder="Cari lagu di Koleksi Rixalys" aria-label="Cari lagu"><div id="res">' + (window.RxSkel ? RxSkel.html('rows', 4, { h: 52 }) : '<p class="empty">Memuat…</p>') + '</div>', v => {
      v.classList.add('full');
      const el = v.querySelector('#res');
      const paint = (d) => {
        const rows = results.map((t, i) => '<div class="row">' + cover(t.id) + '<div class="tx"><b>' + esc(t.title) + '</b><small>' + esc(t.artist) + '</small></div><button type="button" class="tag" data-i="' + i + '">Tambah</button></div>').join('');
        const more = !query && results.length < total ? '<button type="button" class="big" data-more="1">Muat lebih banyak (' + results.length + ' / ' + total + ')</button>' : '';
        el.innerHTML = results.length ? rows + more
          : '<p class="empty">' + (d && (d.s3 === 'off' || (d.sources && d.sources.s3 !== 'ok')) ? 'Penyimpanan musik (S3) belum terhubung di server.' : 'Lagu tidak ditemukan di koleksi.') + '</p>';
      };
      /* Tanpa kata kunci: tampilkan SELURUH koleksi per halaman. Dengan kata kunci: cari di seluruh koleksi (maks. 300 hasil). */
      const search = async (q, more) => {
        const my = ++n; query = q;
        if (!more) { results = []; if (window.RxSkel) RxSkel.show(el, 'rows', 4, { h: 52 }); else el.innerHTML = '<p class="empty">Memuat…</p>'; }
        try {
          const url = q ? API + '?type=all&limit=300&q=' + encodeURIComponent(q) : API + '?list=1&limit=60&offset=' + (more ? results.length : 0);
          const r = await fetch(url), d = await r.json();
          if (my !== n) return;
          if (!r.ok) throw new Error('HTTP ' + r.status);
          const got = (d.results || []).filter(t => /^s3:/.test(t.id));
          results = more ? results.concat(got.filter(t => !results.some(x => x.id === t.id))) : got;
          total = q ? results.length : (+d.total || results.length);
          paint(d);
        } catch (e) { if (my === n) { query = null; el.innerHTML = '<p class="empty">Gagal memuat lagu. Ketuk kolom cari lalu coba lagi.</p>'; } }
      };
      /* Pencarian dipicu dari beberapa event sekaligus: sebagian keyboard Android (IME/prediksi teks) tidak selalu mengirim "input" biasa. */
      const inp = v.querySelector('input');
      const go = () => { clearTimeout(timer); timer = setTimeout(() => { const q = inp.value.trim(); if (q !== query) search(q); }, 300); };
      ['input', 'keyup', 'search', 'change', 'compositionend'].forEach(ev => inp.addEventListener(ev, go));
      el.onclick = async e => {
        const mb = e.target.closest('[data-more]');
        if (mb) { mb.disabled = true; mb.textContent = 'Memuat…'; search('', true); return; }
        const b = e.target.closest('[data-i]'); if (!b || !room) return; const t = results[+b.dataset.i]; b.disabled = true;
        try { apply(await rpc('together_add', { p_room: room.id, p_track: { id: t.id, title: t.title, artist: t.artist } })); b.textContent = 'Ditambahkan'; }
        catch (x) { b.disabled = false; toast(errText(x)); }
      };
      search('');
    });
  }
  function menuSheet() {
    if (!room) return sheet('menu', 'Dengar Bersama', '<button type="button" class="big" data-a="reload">Muat ulang daftar</button>');
    sheet('menu', room.name, '<button type="button" class="big" data-a="members">Daftar anggota (' + members.length + ')</button><button type="button" class="big" data-a="resync">Samakan ulang lagu</button><button type="button" class="big dg" data-a="leave">' + svg('out', 18) + 'Keluar dari ruangan</button>');
  }

  /* ---------------- aksi ---------------- */
  async function onClick(e) {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, v = b.dataset.v;
    try {
      if (a === 'back') close();
      else if (a === 'login') { close(); if (window.RT && RT.authModal) RT.authModal('login'); }
      else if (a === 'menu') menuSheet();
      else if (a === 'close') closeSheet();
      else if (a === 'create') createSheet();
      else if (a === 'code') codeSheet();
      else if (a === 'join') join({ p_room: v });
      else if (a === 'reload') { closeSheet(); loadRooms(); }
      else if (a === 'members') { sheet('members', 'Anggota', ''); paintSheetList(); }
      else if (a === 'queue') { sheet('queue', 'Berikutnya', ''); paintSheetList(); }
      else if (a === 'request') requestSheet();
      else if (a === 'invite') inviteSheet();
      else if (a === 'fold') { const f = app.firstElementChild.classList.toggle('folded'); b.setAttribute('aria-expanded', !f); }
      else if (a === 'pp') toggle();
      else if (a === 'tap') { blocked = false; localPause = false; seekTo(expected()); play(); paint(); }
      else if (a === 'next') advance(true);
      else if (a === 'jump') { askedNext = 0; advance(true, +v); }
      else if (a === 'unq') apply(await rpc('together_remove', { p_room: room.id, p_qid: +v }));
      else if (a === 'kick') apply(await rpc('together_kick', { p_room: room.id, p_user: v }));
      else if (a === 'leave') { closeSheet(); confirmLeave(); }
      else if (a === 'resync') { closeSheet(); localPause = false; retries = 0; await refresh(); reload(); }
      else if (a === 'like') { if (typeof RM !== 'undefined' && RM._L && room.track) { const t = room.track; RM._L.like({ id: t.id, src: 's3', title: t.title, artist: t.artist, album: 'Koleksi Rixalys', cover: location.origin + coverUrl(t.id), coverLg: location.origin + coverUrl(t.id), dl: true }); paintPlayer(); toast(RM._L.liked(t.id) ? 'Disimpan ke Lagu Disukai' : 'Dihapus dari Lagu Disukai'); } }
      else if (a === 'copy' || a === 'share') {
        const link = app.querySelector('.veil').dataset.link;
        if (a === 'share' && navigator.share) await navigator.share({ title: 'Rixalys Together', text: 'Dengar bareng di "' + room.name + '" (kode ' + room.code + ')', url: link }).catch(() => { });
        else { await navigator.clipboard.writeText(link); toast('Tautan disalin'); }
      }
      else if (a === 'gshare') { await shareGlobal(b); }
      else if (a === 'invf') { b.disabled = true; await rpc('together_invite', { p_room: room.id, p_user: v }); b.textContent = 'Terkirim'; }
      else if (a === 'blocked') blockedSheet();
      else if (a === 'reply') {
        const m = messages.find(x => x.id === +v); if (!m) return;
        showReply(m);
      }
      else if (a === 'noreply') { reply = null; app.querySelector('.reply').hidden = true; }
    } catch (x) { toast(errText(x)); }
  }
  let sending = false;
  async function onSubmit(e) {
    if (!e.target.classList.contains('bar')) return;
    e.preventDefault();
    const input = e.target.m, text = input.value.trim(); if (!text || sending) return;
    sending = true;
    try {
      if (!room) return; await rpc('together_send', { p_room: room.id, p_body: cz(text), p_reply: reply ? reply.id : null });
      input.value = ''; reply = null; app.querySelector('.reply').hidden = true; await pullChat(); paintChat(true);
    } catch (x) { toast(errText(x)); }
    finally { sending = false; }
  }

  /* ---------------- buka / tutup ---------------- */
  function build() {
    if (host) return;
    host = document.createElement('div'); host.id = 'rx-together';
    root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<link rel="stylesheet" href="css/rx-shop-fx.css?v=20261215-deco6"><style>' + CSS + '</style><div class="app" role="dialog" aria-modal="true" aria-label="Rixalys Together" hidden><div class="col"></div></div><button type="button" class="pill" hidden></button><div></div>';
    app = root.querySelector('.app'); pill = root.querySelector('.pill'); invBox = root.lastElementChild;
    /* jangan sampai tombol (mis. spasi saat mengetik) ditangkap pintasan Rixalys Music */
    ['keydown', 'keyup'].forEach(n => host.addEventListener(n, e => { if (n === 'keydown' && e.key === 'Escape') { const d = app.querySelector('.sbd-back') || app.querySelector('.gcm-back'); if (d) d.remove(); else if (app.querySelector('.veil')) closeSheet(); else close(); } e.stopPropagation(); }));
    app.addEventListener('click', onClick); app.addEventListener('submit', onSubmit);
    /* geser pesan ke kanan = balas: bar "Membalas @username" muncul di atas kolom ketik */
    let sw = null;
    const swEnd = (fire) => {
      if (!sw) return; const x = sw; sw = null; if (!x.on) return;
      lpAt = Date.now(); x.mb.style.transition = 'transform .22s cubic-bezier(.2,.9,.3,1.1)'; x.mb.style.transform = '';
      x.ic.style.transition = 'opacity .2s'; x.ic.style.opacity = '0'; setTimeout(() => x.ic.remove(), 240);
      if (fire) { const m = messages.find(v => v.id === +x.b.dataset.v); if (m) showReply(m); }
    };
    app.addEventListener('pointerdown', e => {
      const b = e.target.closest('.bub'); if (!b || b.closest('.gcm-back') || e.button > 0 || !room) return;
      sw = { b, mb: b.closest('.mb'), x: e.clientX, y: e.clientY, id: e.pointerId, on: false, hit: false, d: 0 };
    });
    app.addEventListener('pointermove', e => {
      if (!sw || e.pointerId !== sw.id) return;
      const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
      if (!sw.on) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
        if (!(dx > 12 && dx > Math.abs(dy) * 1.3) || !sw.mb) return;
        sw.on = true; lpCancel(); sw.mb.style.transition = 'none';
        sw.ic = document.createElement('span'); sw.ic.className = 'swi'; sw.ic.innerHTML = svg('reply', 17); sw.mb.appendChild(sw.ic);
        try { sw.b.setPointerCapture(e.pointerId); } catch (x) { /* abaikan */ }
      }
      const d = Math.max(0, Math.min(72, dx * .75)); sw.d = d;
      sw.mb.style.transform = 'translateX(' + d + 'px)';
      const pr = Math.min(1, d / 56); sw.ic.style.opacity = pr; sw.ic.style.transform = 'translateY(-50%) scale(' + (.6 + .4 * pr) + ')';
      if (d >= 56 && !sw.hit) { sw.hit = true; try { navigator.vibrate && navigator.vibrate(14); } catch (x) { /* abaikan */ } sw.ic.classList.add('ok'); }
      else if (d < 56 && sw.hit) { sw.hit = false; sw.ic.classList.remove('ok'); }
    });
    app.addEventListener('pointerup', () => swEnd(sw && sw.hit));
    app.addEventListener('pointercancel', () => swEnd(false));
    const lpCancel = () => { clearTimeout(lpT); lpT = 0; };
    app.addEventListener('pointerdown', e => { const b = e.target.closest('.bub'); if (!b || e.button > 0 || b.closest('.gcm-back')) return; lpPt = { x: e.clientX, y: e.clientY }; lpCancel(); lpT = setTimeout(() => { lpT = 0; msgMenu(b); }, 450); });
    app.addEventListener('pointermove', e => { if (lpT && lpPt && Math.hypot(e.clientX - lpPt.x, e.clientY - lpPt.y) > 10) lpCancel(); });
    ['pointerup', 'pointercancel', 'scroll'].forEach(n => app.addEventListener(n, lpCancel, true));
    app.addEventListener('contextmenu', e => { const b = e.target.closest('.bub'); if (b) { e.preventDefault(); lpCancel(); msgMenu(b); } });
    app.addEventListener('input', e => { if (e.target.classList.contains('sk')) { dragging = true; e.target.style.setProperty('--p', e.target.value / 10 + '%'); app.querySelector('#cu').textContent = fmt(e.target.value / 1000 * duration()); } });
    app.addEventListener('change', e => { if (e.target.classList.contains('sk')) { dragging = false; control(room.playing, e.target.value / 1000 * duration()); } });
    app.addEventListener('focusin', e => { if (room && e.target.name === 'm') app.firstElementChild.classList.add('typing'); });
    app.addEventListener('focusout', e => { if (e.target.name === 'm') setTimeout(() => { if (root.activeElement !== e.target) app.firstElementChild.classList.remove('typing'); }, 150); });
    app.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);
    pill.addEventListener('click', () => open());
    invBox.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      store.set('rxt-inv', invBox.dataset.id); const code = invBox.dataset.code; invBox.innerHTML = '';
      if (b.dataset.a === 'inv-ok') open().then(() => join({ p_code: code }));
    });
    if (window.visualViewport) { const fit = () => { app.style.height = isOpen ? visualViewport.height + 'px' : ''; app.style.top = isOpen ? visualViewport.offsetTop + 'px' : ''; }; visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); }
    document.body.appendChild(host);
  }
  let prevOverflow = '', lobbyT = 0;
  function show(on) {
    if (isOpen === on) return; isOpen = on; app.hidden = !on;
    const de = document.documentElement;
    if (on) { prevOverflow = de.style.overflow; de.style.overflow = 'hidden'; lobbyT = setInterval(() => { if (!room) loadRooms(); }, 8000); }
    else { de.style.overflow = prevOverflow; clearInterval(lobbyT); closeSheet(true); ghost = false; app.classList.remove('ghost'); app.style.height = app.style.top = ''; }
  }
  async function open() {
    build();
    if (!isOpen) { show(true); try { history.pushState({ rxt: 1 }, ''); } catch (e) { /* abaikan */ } }
    else if (ghost) { ghost = false; app.classList.remove('ghost'); }
    unread = 0; togHidden = false; paintPill();
    if (!sb()) { app.firstElementChild.innerHTML = header('Dengar Bersama') + '<p class="empty">Menghubungkan ke server…</p>'; for (let i = 0; i < 40 && !sb(); i++) await new Promise(ok => setTimeout(ok, 200)); }
    try {
      const ok = await ensureUser();
      render(); if (!ok) { if (!sb()) toast('Server belum bisa dihubungi. Periksa koneksi.'); return; }
      if (!room) { const mine = await rpc('together_mine'); if (mine && !room) await enter(mine, false, true); }
      if (!room) {
        loadRooms();
      } else { render(); sync(); }
    } catch (e) { lobbyErr = errText(e); render(); }
  }
  function close() {
    if (!isOpen) return;
    if (history.state && history.state.rxt) history.back(); else { show(false); paintPill(); }
  }
  window.addEventListener('popstate', () => { if (isOpen) { show(false); paintPill(); } });

  /* ---------------- tautan undangan & sesi ---------------- */
  build();
  let pending = '';
  try {
    const u = new URL(location.href), c = parseCode(u.searchParams.get('together'));
    if (u.searchParams.has('together')) { u.searchParams.delete('together'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
    pending = c || store.get('rxt-pending') || '';
    if (c) store.set('rxt-pending', c);
  } catch (e) { /* abaikan */ }
  async function onSession() {
    if (!(await ensureUser().catch(() => false))) return;
    if (pending) { const code = pending; pending = ''; store.set('rxt-pending', null); await open(); await join({ p_code: code }); }
    else if (isOpen && view === 'login') open();
  }
  let tries = 0;
  const boot = setInterval(() => {
    if (!sb()) { if (++tries > 100) clearInterval(boot); return; }
    clearInterval(boot);
    sb().auth.onAuthStateChange((ev, s) => setTimeout(() => {
      if (s) onSession();
      else if (ev === 'SIGNED_OUT') { user = null; helloFor = ''; if (invCh) { sb().removeChannel(invCh); invCh = null; } invBox.innerHTML = ''; if (room) reset(); else render(); }
    }, 0));
    onSession();
  }, 200);

  /* Gabung lewat kode (dipakai tombol "Gabung" di Global Chat) */
  async function joinCode(code, name) {
    const c = parseCode(code); if (!c) return;
    if (!(await ensureUser().catch(() => false))) { store.set('rxt-pending', c); await open(); return; }
    if (room && room.code === c) { await open(); return; } /* sudah di ruangan ini: cukup buka */
    /* Tanya dulu sebelum masuk. Bila Together belum terbuka, kotak tampil di atas halaman (mode ghost) tanpa membuka lobi. */
    const wasOpen = isOpen; if (!wasOpen) openGhost();
    const nm = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const msg = (room ? 'Kamu akan keluar dari ruangan "' + String(room.name || '').slice(0, 60) + '" dan pindah ke ruangan ini. ' : 'Kamu akan mendengarkan bersama orang-orang di ruangan ini. ') + 'Rixalys Music akan dijeda selama kamu mendengarkan bersama.';
    const ok = await confirmBox(nm ? 'Gabung ke "' + nm + '"?' : 'Gabung ke ruangan ini?', msg, 'Gabung', 'live');
    if (!ok) { if (!wasOpen && !room) close(); return; }
    await open(); await join({ p_code: c });
  }
  window.RyntaxTogether = { open, close, mount, joinCode, dock, act };
})();
