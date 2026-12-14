/* RYNTAX PUBLIC USER PROFILE
   Tampilan profil pengguna lain di Community Center (dark glassmorphism).
   Semua data orang lain dibaca lewat RPC rx_public_profile (privasi ditegakkan di server).
   Backend: SQL-PUBLIC-PROFILE.sql. Dibuka dari index.html lewat RxPublicProfile.open(). */
(function () {
  'use strict';
  if (window.RxPublicProfile) return;

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var SAFE_IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/, SAFE_URL = /^https:\/\/[^\s"'<>`\\]+$/, UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var safeImg = function (a) { a = a || ''; return (SAFE_IMG.test(a) || SAFE_URL.test(a)) ? a : ''; };
  var safeUrl = function (a) { a = a || ''; return SAFE_URL.test(a) ? a : ''; };
  var CTX = {}, ME = null, el = null, stack = [], cur = null, pollT = 0, chat = null, dmCh = null, dmWatchCh = null, watchUid = '', ext = null, listen = { on: false, key: '', t: 0 };
  var sb = function () { return CTX.sb || window.RYNTAX_SUPABASE || null; };
  var cz = function (s) { return window.RxCensor ? window.RxCensor(s) : s; };
  var ICONS = { star: 'fa-star', trophy: 'fa-trophy', gamepad: 'fa-gamepad', music: 'fa-music', code: 'fa-code', palette: 'fa-palette', camera: 'fa-camera', rocket: 'fa-rocket', heart: 'fa-heart', bolt: 'fa-bolt', crown: 'fa-crown', book: 'fa-book-open' };
  var PRESETS = ['linear-gradient(135deg,#2b2f36,#14161a 55%,#3a3f47)', 'linear-gradient(135deg,#1f2a44,#0f1320 60%,#34456e)', 'linear-gradient(135deg,#2e1f44,#120f1c 60%,#5a3a82)', 'linear-gradient(135deg,#123a3a,#0c1616 60%,#2f7a72)', 'linear-gradient(135deg,#442020,#1a0f0f 60%,#8a3a3a)', 'linear-gradient(135deg,#3b3320,#17130c 60%,#8a7436)', 'linear-gradient(135deg,#1c3b2a,#0d1711 60%,#3f8a5c)', 'linear-gradient(135deg,#40283d,#170f16 60%,#8a4a82)'];
  var REASONS = [['spam', 'Spam atau promosi'], ['harass', 'Pelecehan atau perundungan'], ['inappropriate', 'Konten tidak pantas'], ['impersonate', 'Menyamar sebagai orang lain / penipuan'], ['other', 'Lainnya']];
  var $ = function (s, r) { return (r || el || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || el || document).querySelectorAll(s)); };

  /* ---------------- CSS ---------------- */
  function css() {
    if (document.getElementById('pp-css')) return;
    var st = document.createElement('style'); st.id = 'pp-css';
    st.textContent = [
      '.pp-lock{overflow:hidden!important}',
      '.pp-back{position:fixed;inset:0;z-index:99990;display:flex;align-items:flex-end;justify-content:center;background:rgba(6,7,9,.66);backdrop-filter:blur(10px) saturate(120%);-webkit-backdrop-filter:blur(10px) saturate(120%);animation:ppFade .22s ease}',
      '.pp-back.out{animation:ppFadeOut .18s ease forwards}.pp-back.out .pp-sheet{animation:ppDown .18s ease forwards}',
      '.pp-sheet{position:relative;width:100%;max-width:640px;max-height:94vh;max-height:94dvh;overflow:hidden;display:flex;flex-direction:column;color:#f2f3f4;background:linear-gradient(180deg,rgba(30,32,37,.9),rgba(17,18,21,.94));border:1px solid rgba(255,255,255,.12);border-bottom:0;border-radius:28px 28px 0 0;box-shadow:0 -20px 70px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.08);backdrop-filter:blur(26px) saturate(150%);-webkit-backdrop-filter:blur(26px) saturate(150%);animation:ppUp .32s cubic-bezier(.2,.9,.25,1);font-family:inherit}',
      '@media(min-width:768px){.pp-back{align-items:center;padding:24px}.pp-sheet{max-width:680px;max-height:90vh;border-radius:28px;border-bottom:1px solid rgba(255,255,255,.12);animation:ppPop .3s cubic-bezier(.2,.9,.25,1)}}',
      '.pp-sheet *{box-sizing:border-box}',
      '.pp-scroll{overflow-y:auto;overscroll-behavior:contain;flex:1;min-height:0;padding-bottom:calc(22px + env(safe-area-inset-bottom,0px));scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.2) transparent}',
      '.pp-sheet>.rxfx.pp-fx{inset:0;z-index:4}',
      '.pp-sheet>.pp-fx~.pp-scroll{position:relative;z-index:1}',
      '.pp-top{position:absolute;z-index:5;top:12px;left:12px;right:12px;display:flex;justify-content:space-between;pointer-events:none}',
      '.pp-top button{pointer-events:auto;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:rgba(10,11,13,.55);color:#fff;cursor:pointer;display:grid;place-items:center;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);transition:transform .15s,background .15s}',
      '.pp-top button:hover{background:rgba(10,11,13,.8)}.pp-top button:active{transform:scale(.92)}.pp-top button[hidden]{visibility:hidden;display:grid}',
      '.pp-cover{position:relative;height:150px;overflow:hidden;background:#1c1e23}',
      '.pp-cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:ppZoom 1.2s ease both}',
      '.pp-cover:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.18),rgba(17,18,21,.0) 40%,rgba(17,18,21,.85))}',
      '.pp-head{position:relative;padding:0 20px;margin-top:-52px;display:flex;flex-direction:column;align-items:flex-start;gap:6px}',
      '.pp-av{display:block;position:relative;width:104px;height:104px;border-radius:50%;padding:4px;background:linear-gradient(145deg,rgba(255,255,255,.35),rgba(255,255,255,.06));box-shadow:0 10px 30px rgba(0,0,0,.5);animation:ppAv .5s cubic-bezier(.2,.9,.3,1.2) both}',
      '.pp-av>.pp-avin{display:block;width:100%;height:100%;border-radius:50%;overflow:hidden;background:#111}',
      '.pp-av img,.pp-av .pp-ph{width:100%;height:100%;border-radius:50%;object-fit:cover;display:grid;place-items:center;font-weight:800;font-size:2.4rem;color:#fff;background:linear-gradient(145deg,#9ea2a7,#6f7378)}',
      '.pp-dot{position:absolute;right:6px;bottom:6px;width:20px;height:20px;border-radius:50%;border:3px solid #17181b;background:#6f7379;transition:background .3s,box-shadow .3s}',
      '.pp-dot.on{background:#22c55e;box-shadow:0 0 12px rgba(34,197,94,.7)}',
      '.pp-name{font-size:1.45rem;line-height:1.2;font-weight:800;letter-spacing:-.02em;margin:6px 0 0;word-break:break-word;display:flex;flex-wrap:wrap;align-items:center;gap:6px}',
      '.pp-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:.84rem;color:#a9acb1}',
      '.pp-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);font-size:.74rem;font-weight:600;color:#d6d8da;cursor:default;line-height:1.2}',
      'button.pp-chip{cursor:pointer;font-family:inherit}button.pp-chip:active{transform:scale(.96)}',
      '.pp-chip.on{color:#4ade80;border-color:rgba(34,197,94,.4);background:rgba(34,197,94,.12)}',
      '.pp-bio{margin:10px 0 0;font-size:.92rem;line-height:1.55;color:#d6d8da;white-space:pre-wrap;word-break:break-word}',
      '.pp-acts{display:flex;flex-wrap:wrap;gap:8px;padding:16px 20px 4px}',
      '.pp-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);color:#f2f3f4;border-radius:999px;padding:10px 16px;font:inherit;font-size:.84rem;font-weight:700;cursor:pointer;transition:transform .15s,background .2s,opacity .2s;position:relative;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}',
      '.pp-btn:hover{background:rgba(255,255,255,.13)}.pp-btn:active{transform:scale(.96)}.pp-btn:disabled{opacity:.5;cursor:default}',
      '.pp-btn.pri{background:#f2f3f4;color:#111;border-color:transparent;box-shadow:0 8px 22px rgba(255,255,255,.12)}.pp-btn.pri:hover{background:#fff}',
      '.pp-btn.dng{color:#ff7b6e;border-color:rgba(255,107,94,.3)}.pp-btn.dng:hover{background:rgba(255,107,94,.12)}',
      '.pp-btn.grow{flex:1 1 140px}.pp-btn .pp-n{position:absolute;top:-6px;right:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:#ef4444;color:#fff;font-size:.68rem;display:grid;place-items:center;font-weight:800;border:2px solid #17181b}',
      '.pp-sec{margin:18px 20px 0;animation:ppRise .45s ease both;animation-delay:calc(var(--i,0)*60ms)}',
      '.pp-sec h4{margin:0 0 10px;font-size:.74rem;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:#8d9197;display:flex;align-items:center;gap:8px}',
      '.pp-card{border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.045);border-radius:20px;padding:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}',
      '.pp-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}@media(min-width:560px){.pp-stats{grid-template-columns:repeat(4,minmax(0,1fr))}}',
      '.pp-stat{padding:12px 8px;border-radius:16px;text-align:center;border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.045);transition:transform .2s,border-color .2s}.pp-stat:hover{transform:translateY(-2px);border-color:rgba(255,255,255,.22)}',
      '.pp-stat b{display:block;font-size:1.2rem;font-weight:800}.pp-stat span{display:block;margin-top:2px;font-size:.7rem;color:#a2a6ab}',
      '.pp-lvl{margin-top:12px}.pp-lvl div{display:flex;justify-content:space-between;font-size:.74rem;color:#a2a6ab;margin-bottom:6px}',
      '.pp-bar{height:8px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden}.pp-bar i{display:block;height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#9ea2a7,#f2f3f4);transition:width 1s cubic-bezier(.2,.9,.3,1)}',
      '.pp-badges{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
      '.pp-bd{display:inline-flex;align-items:center;gap:7px;padding:7px 12px;border-radius:999px;font-size:.78rem;font-weight:700;border:1px solid rgba(255,255,255,.14);background:linear-gradient(180deg,rgba(255,255,255,.1),rgba(255,255,255,.03))}',
      '.pp-bd i{color:#e5c76b}.pp-bd.t2 i{color:#9ec5ff}.pp-bd.t3 i{color:#ff9a6b}.pp-bd.t4 i{color:#8be0a4}',
      '.pp-ach{display:grid;gap:8px}.pp-a{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:16px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.04)}',
      '.pp-a .ic{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;flex:none;background:rgba(255,255,255,.08);color:#e5c76b}.pp-a.medium .ic{color:#9ec5ff}.pp-a.hard .ic{color:#ff9a6b}',
      '.pp-a b{display:block;font-size:.88rem}.pp-a small{display:block;font-size:.74rem;color:#a2a6ab;margin-top:1px}',
      '.pp-people{display:flex;flex-wrap:wrap;gap:10px}',
      '.pp-p{display:flex;flex-direction:column;align-items:center;gap:6px;width:64px;border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0;transition:transform .15s}.pp-p:hover{transform:translateY(-2px)}.pp-p:active{transform:scale(.95)}',
      '.pp-p span.n{max-width:100%;font-size:.72rem;color:#d6d8da;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.pp-mini{width:46px;height:46px;border-radius:50%;object-fit:cover;display:grid;place-items:center;font-weight:800;color:#fff;background:linear-gradient(145deg,#9ea2a7,#6f7378);border:2px solid rgba(255,255,255,.18)}',
      '.pp-rooms{display:grid;gap:8px}.pp-r{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:16px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.04)}',
      '.pp-r .ic{width:36px;height:36px;border-radius:12px;display:grid;place-items:center;background:rgba(255,255,255,.08)}.pp-r b{font-size:.88rem;display:block}.pp-r small{color:#a2a6ab;font-size:.74rem}',
      '.pp-live{margin-left:auto;font-size:.68rem;font-weight:800;color:#4ade80;background:rgba(34,197,94,.14);border:1px solid rgba(34,197,94,.35);border-radius:99px;padding:3px 9px}',
      '.pp-show{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}',
      '.pp-sc{display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:18px;color:inherit;text-decoration:none;border:1px solid rgba(255,255,255,.1);background:linear-gradient(145deg,rgba(255,255,255,.08),rgba(255,255,255,.025));transition:transform .2s,border-color .2s;min-width:0}',
      'a.pp-sc:hover{transform:translateY(-3px);border-color:rgba(255,255,255,.28)}.pp-sc .ic{width:36px;height:36px;border-radius:12px;display:grid;place-items:center;background:rgba(255,255,255,.1)}.pp-sc b{font-size:.9rem;word-break:break-word}.pp-sc small{font-size:.76rem;color:#a2a6ab;word-break:break-word}',
      '.pp-tl{position:relative;margin:0;padding:0 0 0 22px;list-style:none}.pp-tl:before{content:"";position:absolute;left:6px;top:6px;bottom:6px;width:2px;background:linear-gradient(180deg,rgba(255,255,255,.25),rgba(255,255,255,.04))}',
      '.pp-tl li{position:relative;padding:0 0 14px;font-size:.86rem}.pp-tl li:last-child{padding-bottom:0}.pp-tl li:before{content:"";position:absolute;left:-21px;top:5px;width:10px;height:10px;border-radius:50%;background:#f2f3f4;box-shadow:0 0 0 4px rgba(255,255,255,.1)}',
      '.pp-tl small{display:block;color:#8d9197;font-size:.74rem;margin-top:2px}',
      '.pp-listen{display:flex;align-items:center;gap:14px;padding:14px;border-radius:20px;border:1px solid rgba(34,197,94,.3);background:linear-gradient(135deg,rgba(34,197,94,.14),rgba(255,255,255,.035));position:relative;overflow:hidden}',
      '.pp-cov{width:56px;height:56px;border-radius:14px;object-fit:cover;flex:none;display:grid;place-items:center;background:rgba(255,255,255,.1);font-size:1.3rem}',
      '.pp-listen b{display:block;font-size:.94rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pp-listen small{display:block;color:#b6bac0;font-size:.78rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.pp-listen .lbl{font-size:.66rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#4ade80;margin-bottom:3px}',
      '.pp-eq{margin-left:auto;display:flex;align-items:flex-end;gap:3px;height:22px;flex:none}.pp-eq i{width:4px;border-radius:2px;background:#4ade80;animation:ppEq 1s ease-in-out infinite}.pp-eq i:nth-child(2){animation-delay:.2s}.pp-eq i:nth-child(3){animation-delay:.4s}.pp-eq i:nth-child(4){animation-delay:.1s}',
      '.pp-note{margin:18px 20px 0;font-size:.76rem;color:#8d9197;display:flex;gap:8px;align-items:flex-start;line-height:1.5}',
      '.pp-empty{text-align:center;padding:60px 28px;color:#a9acb1}.pp-empty i{font-size:2.2rem;margin-bottom:14px;color:#6f7379}.pp-empty b{display:block;color:#f2f3f4;font-size:1.05rem;margin-bottom:6px}',
      '.pp-sk{border-radius:16px;background:linear-gradient(90deg,rgba(255,255,255,.05),rgba(255,255,255,.12),rgba(255,255,255,.05));background-size:200% 100%;animation:ppShim 1.3s linear infinite}',
      '.pp-in{animation:ppSwap .32s ease both}',
      /* sub-panel (chat / pengaturan / laporan) */
      '.pp-panel{position:absolute;inset:0;z-index:8;display:flex;flex-direction:column;background:linear-gradient(180deg,#191a1e,#0e0f11);animation:ppSlide .28s cubic-bezier(.2,.9,.25,1)}.pp-panel.out{animation:ppSlideOut .2s ease forwards}',
      '.pp-phd{display:flex;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid rgba(255,255,255,.09)}.pp-phd h3{margin:0;font-size:1rem;font-weight:800;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.pp-x{width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.07);color:#fff;cursor:pointer;display:grid;place-items:center;flex:none}',
      '.pp-msgs{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:14px 14px 6px;display:flex;flex-direction:column;gap:6px}',
      '.pp-m{max-width:80%;padding:8px 12px;border-radius:18px 18px 18px 5px;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.08);font-size:.9rem;line-height:1.45;word-break:break-word;white-space:pre-wrap;animation:ppRise .25s ease both}.pp-m.me{align-self:flex-end;border-radius:18px 18px 5px 18px;background:#f2f3f4;color:#111;border-color:transparent}.pp-m small{display:block;text-align:right;font-size:.62rem;opacity:.6;margin-top:3px}',
      '.pp-in-bar{display:flex;gap:8px;align-items:flex-end;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid rgba(255,255,255,.09)}',
      '.pp-ta,.pp-inp,.pp-sel{width:100%;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#f2f3f4;border-radius:16px;padding:11px 14px;font:inherit;font-size:.9rem;outline:0;transition:border-color .2s}.pp-ta:focus,.pp-inp:focus,.pp-sel:focus{border-color:rgba(255,255,255,.4)}.pp-ta{resize:none;max-height:120px;min-height:42px}.pp-sel option{background:#1b1c20;color:#f2f3f4}',
      '.pp-send{width:44px;height:44px;border-radius:50%;border:0;flex:none;background:#f2f3f4;color:#111;cursor:pointer;display:grid;place-items:center;font-size:1rem;transition:transform .15s}.pp-send:active{transform:scale(.92)}.pp-send:disabled{opacity:.5}',
      '.pp-form{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:16px 18px calc(20px + env(safe-area-inset-bottom,0px))}',
      '.pp-f{margin-bottom:18px}.pp-f>label,.pp-f>.l{display:block;font-size:.8rem;font-weight:700;color:#c3c6cb;margin-bottom:8px}',
      '.pp-tg{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid rgba(255,255,255,.07)}.pp-tg:last-child{border-bottom:0}.pp-tg div{flex:1;min-width:0}.pp-tg b{display:block;font-size:.88rem}.pp-tg small{display:block;font-size:.74rem;color:#8d9197;margin-top:2px;line-height:1.4}',
      '.pp-sw{position:relative;width:46px;height:28px;flex:none}.pp-sw input{position:absolute;inset:0;opacity:0;cursor:pointer;margin:0;z-index:2}.pp-sw span{position:absolute;inset:0;border-radius:99px;background:rgba(255,255,255,.14);transition:background .2s}.pp-sw span:after{content:"";position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .2s}.pp-sw input:checked+span{background:#22c55e}.pp-sw input:checked+span:after{transform:translateX(18px)}',
      '.pp-presets{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.pp-ps{height:38px;border-radius:12px;border:2px solid transparent;cursor:pointer;padding:0}.pp-ps.on{border-color:#fff}',
      '.pp-cprev{height:96px;border-radius:16px;overflow:hidden;position:relative;margin-bottom:10px;border:1px solid rgba(255,255,255,.12)}.pp-cprev img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}',
      '.pp-sci{display:grid;grid-template-columns:92px 1fr;gap:8px;margin-bottom:10px;padding:10px;border-radius:16px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.035)}.pp-sci .full{grid-column:1/-1}',
      '.pp-rs{display:grid;gap:8px}.pp-ro{display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:14px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);cursor:pointer;font-size:.88rem}.pp-ro input{accent-color:#f2f3f4}',
      '.pp-cf{position:absolute;inset:0;z-index:12;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(6,7,9,.6);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);animation:ppFade .15s ease}',
      '.pp-cfc{width:100%;max-width:340px;border-radius:24px;padding:24px 20px 18px;text-align:center;background:linear-gradient(180deg,rgba(37,40,43,.98),rgba(23,27,30,.98));border:1px solid rgba(171,174,179,.28);box-shadow:0 24px 60px rgba(0,0,0,.55);animation:ppPop .22s cubic-bezier(.2,.9,.3,1.2)}.pp-cfc h3{margin:0 0 6px;font-size:1.05rem}.pp-cfc p{margin:0 0 16px;color:#a9acb1;font-size:.86rem;line-height:1.5}.pp-cfc div{display:flex;gap:10px}.pp-cfc .pp-btn{flex:1}',
      '.pp-toast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:100001;max-width:min(92vw,420px);padding:12px 16px;border-radius:16px;background:rgba(28,30,34,.96);border:1px solid rgba(255,255,255,.18);color:#f2f3f4;font-size:.86rem;box-shadow:0 14px 40px rgba(0,0,0,.5);display:flex;align-items:center;gap:12px;animation:ppToast .3s cubic-bezier(.2,.9,.3,1.2)}.pp-toast button{border:0;background:#f2f3f4;color:#111;border-radius:99px;padding:6px 12px;font:inherit;font-size:.78rem;font-weight:800;cursor:pointer}',
      '@keyframes ppFade{from{opacity:0}}@keyframes ppFadeOut{to{opacity:0}}@keyframes ppUp{from{transform:translateY(40px);opacity:0}}@keyframes ppDown{to{transform:translateY(40px);opacity:0}}@keyframes ppPop{from{transform:translateY(18px) scale(.95);opacity:0}}',
      '@keyframes ppRise{from{transform:translateY(12px);opacity:0}}@keyframes ppZoom{from{transform:scale(1.12);opacity:.4}}@keyframes ppAv{from{transform:scale(.7);opacity:0}}@keyframes ppSwap{from{opacity:0;transform:translateX(14px)}}',
      '@keyframes ppShim{to{background-position:-200% 0}}@keyframes ppEq{0%,100%{height:5px}50%{height:22px}}@keyframes ppSlide{from{transform:translateX(26px);opacity:0}}@keyframes ppSlideOut{to{transform:translateX(26px);opacity:0}}@keyframes ppToast{from{transform:translate(-50%,16px);opacity:0}}',
      '@media(prefers-reduced-motion:reduce){.pp-back,.pp-sheet,.pp-sec,.pp-av,.pp-cover img,.pp-in,.pp-panel,.pp-m,.pp-eq i,.pp-bar i{animation:none!important;transition:none!important}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------------- util ---------------- */
  var fmtDate = function (v) { try { return new Date(v).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; } };
  var fmtTime = function (v) { try { return new Date(v).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  function ago(v) {
    var s = (Date.now() - new Date(v).getTime()) / 1000;
    if (!(s >= 0)) return fmtDate(v);
    if (s < 60) return 'Baru saja'; if (s < 3600) return Math.floor(s / 60) + ' menit lalu'; if (s < 86400) return Math.floor(s / 3600) + ' jam lalu';
    if (s < 86400 * 30) return Math.floor(s / 86400) + ' hari lalu'; return fmtDate(v);
  }
  function toast(msg, action) {
    document.querySelectorAll('.pp-toast').forEach(function (n) { n.remove(); });
    var t = document.createElement('div'); t.className = 'pp-toast'; t.setAttribute('role', 'status');
    t.innerHTML = '<span>' + esc(msg) + '</span>' + (action ? '<button type="button">' + esc(action.label) + '</button>' : '');
    document.body.appendChild(t);
    var done = function () { t.remove(); };
    if (action) t.querySelector('button').onclick = function () { done(); action.fn(); };
    setTimeout(done, action ? 7000 : 3200);
  }
  function errText(e) {
    var m = String((e && e.message) || e || '');
    if (/NOT_ALLOWED/.test(m)) return 'Pengguna ini tidak menerima pesan dari kamu.';
    if (/BLOCKED/.test(m)) return 'Pesan tidak bisa dikirim karena salah satu pihak memblokir.';
    if (/RATE/.test(m)) return 'Terlalu cepat. Tunggu sebentar lalu coba lagi.';
    if (/BAD_COVER/.test(m)) return 'Gambar cover tidak valid atau terlalu besar.';
    if (/LOGIN/.test(m)) return 'Masuk dulu lewat Profil.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Koneksi bermasalah. Periksa internet lalu coba lagi.';
    return m || 'Terjadi kendala.';
  }
  var missingFn = function (e) { return !!e && /does not exist|schema cache|Could not find the function|relation .* does not exist|PGRST20[2-9]/i.test(String(e.message || '') + ' ' + String(e.code || '')); };
  async function meId() {
    var s = sb(); if (!s) return null;
    try { var r = await s.auth.getUser(); ME = r && r.data && r.data.user ? r.data.user.id : null; } catch (e) { ME = null; }
    return ME;
  }
  function levelOf(xp) {
    try { if (window.RT && RT.xp && RT.xp.levelOf) return RT.xp.levelOf(xp); } catch (e) { }
    return { level: 1, into: 0, need: 80 };
  }
  function avatarHtml(src, name, size, frame) {
    var inner = src ? '<img src="' + esc(src) + '" alt="" draggable="false">' : '<span class="pp-ph" style="font-size:' + Math.round(size * .42) + 'px">' + esc(String(name || '?').trim().charAt(0).toUpperCase()) + '</span>';
    return inner;
  }
  function miniAv(src, name) {
    return src ? '<img class="pp-mini" src="' + esc(src) + '" alt="">' : '<span class="pp-mini">' + esc(String(name || '?').trim().charAt(0).toUpperCase()) + '</span>';
  }
  function lock(on) { document.documentElement.classList.toggle('pp-lock', !!on); }

  /* ---------------- shell ---------------- */
  function shell() {
    css();
    if (el) return;
    var back = document.createElement('div'); back.className = 'pp-back';
    back.innerHTML = '<div class="pp-sheet" role="dialog" aria-modal="true" aria-label="Profil pengguna">' +
      '<div class="pp-top"><button type="button" data-a="back" aria-label="Kembali" hidden><i class="fas fa-arrow-left"></i></button><button type="button" data-a="close" aria-label="Tutup"><i class="fas fa-xmark"></i></button></div>' +
      '<div class="pp-scroll" id="pp-scroll"></div></div>';
    back.addEventListener('click', function (e) {
      if (e.target === back) return close();
      var a = e.target.closest('[data-a="close"]'); if (a) return close();
      if (e.target.closest('[data-a="back"]')) { stack.pop(); var p = stack.pop(); if (p) go(p); }
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(back); lock(true); el = back;
    window.addEventListener('rt:presence', paintPresence);
    setTimeout(function () { var c = $('[data-a="close"]'); if (c) c.focus({ preventScroll: true }); }, 60);
  }
  function onKey(e) {
    if (!el) return;
    if (e.key === 'Escape') { var p = $('.pp-panel'); if (p) closePanel(p); else close(); }
  }
  function close() {
    if (!el) return;
    var b = el; el = null; clearInterval(pollT); closeChatSub();
    document.removeEventListener('keydown', onKey); window.removeEventListener('rt:presence', paintPresence);
    b.classList.add('out'); setTimeout(function () { b.remove(); lock(false); }, 190);
    stack = []; cur = null;
  }
  function closePanel(p) { if (!p) return; if (p.dataset.kind === 'chat') closeChatSub(); p.classList.add('out'); setTimeout(function () { p.remove(); }, 190); }
  function confirmBox(title, msg, ok, danger) {
    return new Promise(function (res) {
      if (!el) return res(window.confirm(msg));
      var c = document.createElement('div'); c.className = 'pp-cf'; c.setAttribute('role', 'alertdialog');
      c.innerHTML = '<div class="pp-cfc"><h3>' + esc(title) + '</h3><p>' + esc(msg) + '</p><div><button type="button" class="pp-btn" data-v="0">Batal</button><button type="button" class="pp-btn ' + (danger ? 'dng' : 'pri') + '" data-v="1">' + esc(ok) + '</button></div></div>';
      c.addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (b || e.target === c) { c.remove(); res(!!b && b.dataset.v === '1'); } });
      $('.pp-sheet').appendChild(c); c.querySelector('[data-v="0"]').focus();
    });
  }

  /* ---------------- open / load ---------------- */
  async function open(ctx, target) {
    CTX = Object.assign(CTX, ctx || {});
    if (!target || !UUID.test(target.id || '')) return;
    var uid = await meId();
    if (!uid) { (CTX.notice || toast)('Masuk lewat Profil dulu untuk melihat profil pengguna.'); return; }
    if (!sb()) return legacy(target);
    shell(); stack = []; go(target);
  }
  function legacy(t) { if (CTX.legacy) CTX.legacy(t.id, t.name, t.username); }
  async function go(t) {
    if (!el) return;
    clearInterval(pollT);
    stack.push(t); cur = { t: t, data: null };
    var bk = $('[data-a="back"]'); if (bk) bk.hidden = stack.length < 2;
    var sc = $('#pp-scroll'); if (!sc) return;
    sc.innerHTML = '<div class="pp-cover"><div class="pp-sk" style="position:absolute;inset:0;border-radius:0"></div></div><div class="pp-head"><div class="pp-sk" style="width:104px;height:104px;border-radius:50%"></div><div class="pp-sk" style="width:180px;height:24px;margin-top:8px"></div><div class="pp-sk" style="width:120px;height:16px"></div></div><div class="pp-sec"><div class="pp-sk" style="height:46px"></div></div><div class="pp-sec"><div class="pp-sk" style="height:110px"></div></div>';
    sc.scrollTop = 0;
    var mine = t.id === ME;
    try {
      var rs = await Promise.all([
        sb().rpc('rx_public_profile', { p_uid: t.id }),
        fetchStyle(t.id), fetchAvatar(t.id),
        sb().rpc('rx_dm_unread', { p_other: t.id }).then(function (r) { return r.error ? 0 : (r.data || 0); }, function () { return 0; })
      ]);
      if (!el || cur.t !== t) return;
      var r = rs[0];
      if (r.error) {
        if (missingFn(r.error)) {
          close();
          if (!sessionStorage.getItem('pp-sql-warn')) { sessionStorage.setItem('pp-sql-warn', '1'); setTimeout(function () { (CTX.notice || toast)('Profil publik baru belum aktif di server. Jalankan SQL-PUBLIC-PROFILE.sql di Supabase > SQL Editor (sekali saja).'); }, 250); }
          return legacy(t);
        }
        throw r.error;
      }
      var d = r.data || {};
      d._avatar = mine ? (safeImg((CTX.localMe && CTX.localMe() || {}).avatar) || rs[2]) : rs[2];
      d._unread = rs[3]; d._style = rs[1]; cur.data = d;
      render(d, t);
      pollT = setInterval(function () { poll(t); }, 45000);
    } catch (e) {
      if (!el) return;
      sc.innerHTML = '<div class="pp-empty"><i class="fas fa-triangle-exclamation"></i><b>Profil gagal dimuat</b>' + esc(errText(e)) + '<br><br><button type="button" class="pp-btn" id="pp-retry">Coba lagi</button></div>';
      var rb = $('#pp-retry'); if (rb) rb.onclick = function () { stack.pop(); go(t); };
    }
  }
  async function fetchStyle(id) {
    try {
      if (!CTX.fetchStyles) return null;
      var rows = await CTX.fetchStyles(function (q) { return q.eq('user_id', id); });
      var s = rows && rows[0] || null;
      if (s && CTX.styles) { var m = CTX.styles(); if (m) m[id] = s; }
      return s;
    } catch (e) { return null; }
  }
  async function fetchAvatar(id) {
    try { var r = await sb().from('user_avatars').select('user_id,avatar').eq('user_id', id).maybeSingle(); return safeImg(r.data && r.data.avatar); } catch (e) { return ''; }
  }
  async function fetchAvatars(ids) {
    var map = {}; if (!ids.length) return map;
    try { var r = await sb().from('user_avatars').select('user_id,avatar').in('user_id', ids); (r.data || []).forEach(function (x) { map[x.user_id] = safeImg(x.avatar); }); } catch (e) { }
    return map;
  }
  async function poll(t) {
    if (!el || !cur || cur.t !== t || $('.pp-panel')) return;
    try {
      var r = await sb().rpc('rx_public_profile', { p_uid: t.id }); if (r.error || !r.data || !r.data.ok || !cur || cur.t !== t) return;
      var d = r.data, o = cur.data || {};
      if (d.relation !== o.relation || d.can_message !== o.can_message) { d._avatar = o._avatar; d._style = o._style; d._unread = o._unread; cur.data = d; render(d, t, true); return; }
      o.listening = d.listening; paintListening(o);
    } catch (e) { }
  }

  /* ---------------- render ---------------- */
  function badgesFor(d, lv) {
    var b = [];
    if (d.xp != null) b.push(lv >= 10 ? ['fa-crown', 'Veteran Komunitas', 't1'] : lv >= 5 ? ['fa-seedling', 'Anggota Aktif', 't4'] : ['fa-leaf', 'Anggota Baru', 't4']);
    if ((d.best_streak || 0) >= 30) b.push(['fa-fire', 'Legenda Streak', 't3']); else if ((d.best_streak || 0) >= 7) b.push(['fa-fire', 'Konsisten', 't3']);
    if ((d.achievements || []).length >= 5) b.push(['fa-medal', 'Kolektor Prestasi', 't1']);
    if ((d.friends_count || 0) >= 10) b.push(['fa-user-group', 'Sosialita', 't2']);
    if ((d.wins || 0) >= 5) b.push(['fa-trophy', 'Juara Arena', 't1']);
    return b;
  }
  function render(d, t, soft) {
    var sc = $('#pp-scroll'); if (!sc) return;
    var rel = d.relation || 'none', self = rel === 'self', name = d.display_name || t.name || d.username || 'Pengguna';
    var s = d._style || {}, RX = window.RXSHOP;
    var online = CTX.isOnline ? CTX.isOnline(d.id) : false, showOn = d.show_online !== false && !self ? true : self;
    var xp = d.xp; if (self) { try { xp = Number(RT.xp.data.xp || 0); } catch (e) { } }
    var lvObj = xp != null ? levelOf(xp) : null, lv = lvObj ? lvObj.level : 0;
    var cover = safeImg(d.cover), coverHtml = cover ? '<img src="' + esc(cover) + '" alt="">' : '<div style="position:absolute;inset:0;background:' + PRESETS[(d.cover_preset | 0) % 8] + '"></div>';
    var av = avatarHtml(d._avatar, name, 96);
    var avBox = '<span class="pp-avin">' + av + '</span>';
    var frameKey = s.frame && RX && RX.isKey(s.frame) ? s.frame : '';
    var avWrap = frameKey && RX ? RX.frame('<span class="pp-av" style="padding:0;background:none;box-shadow:none;width:96px;height:96px">' + avBox + '</span>', frameKey, 104) : '<span class="pp-av">' + avBox + '</span>';
    var nameHtml = CTX.styledName ? CTX.styledName(d.id, name) : esc(name);
    var h = '';
    h += '<div class="pp-cover">' + coverHtml + '</div>';
    h += '<div class="pp-head"><div style="position:relative">' + avWrap + (showOn ? '<span class="pp-dot' + (online ? ' on' : '') + '" id="pp-dot" title="' + (online ? 'Online' : 'Offline') + '"></span>' : '') + '</div>';
    h += '<h2 class="pp-name">' + nameHtml + '</h2>';
    h += '<div class="pp-meta"><span>@' + esc(d.username || '') + '</span>' +
      (showOn ? '<span class="pp-chip' + (online ? ' on' : '') + '" id="pp-stat"><i class="fas fa-circle" style="font-size:.5rem"></i>' + (online ? 'Online' : 'Offline') + '</span>' : '') +
      '<button type="button" class="pp-chip" id="pp-uid" title="Salin User ID"><i class="far fa-id-card"></i>ID ' + esc(String(d.id).slice(0, 8).toUpperCase()) + '</button>' +
      (self ? '<span class="pp-chip"><i class="fas fa-eye"></i>Tampilan publik</span>' : '') + '</div>';
    if (d.bio) h += '<p class="pp-bio">' + esc(d.bio) + '</p>';
    h += '</div>';

    if (rel === 'blocked_by_me') {
      h += actionsHtml(d, rel);
      h += '<div class="pp-note"><i class="fas fa-ban"></i><span>Kamu memblokir pengguna ini. Profil lengkap disembunyikan sampai kamu membuka blokir.</span></div>';
      sc.innerHTML = h; wire(d, t); return;
    }
    h += actionsHtml(d, rel);
    var i = 0, sec = function (title, icon, body) { return '<section class="pp-sec" style="--i:' + (i++) + '"><h4><i class="fas ' + icon + '"></i>' + title + '</h4>' + body + '</section>'; };

    h += '<div id="pp-listen-host"></div>';

    var chips = '';
    if (s.title && RX) chips += RX.title(s.title);
    if (s.badge && RX) chips += RX.badge(s.badge, '34px');
    var bds = badgesFor(d, lv).map(function (b) { return '<span class="pp-bd ' + b[2] + '"><i class="fas ' + b[0] + '"></i>' + esc(b[1]) + '</span>'; }).join('');
    if (chips || bds) h += sec('Badge', 'fa-certificate', '<div class="pp-badges">' + chips + bds + '</div>');

    if (xp != null) {
      var st = [['' + lv, 'Level'], [Number(xp).toLocaleString('id-ID'), 'Total XP']];
      if (d.friends_count != null) st.push(['' + d.friends_count, 'Teman']);
      if (d.streak != null) st.push(['<i class="fas fa-fire" style="color:#ff9a6b;font-size:.9rem"></i> ' + d.streak, 'Streak']);
      if (d.best_streak != null) st.push(['' + d.best_streak, 'Streak Terbaik']);
      if (d.achievements) st.push(['' + d.achievements.length, 'Achievements']);
      if (d.wins != null) st.push(['' + d.wins, 'Kemenangan']);
      if (d.games != null) st.push(['' + d.games, 'Game Dimainkan']);
      if (d.tools != null) st.push(['' + d.tools, 'Tools Dibuka']);
      if (d.checkin_days != null) st.push(['' + d.checkin_days, 'Hari Check-in']);
      var lvl = lvObj && lvObj.need ? '<div class="pp-lvl"><div><span>Level ' + lv + '</span><span>' + (lvObj.into | 0) + ' / ' + (lvObj.need | 0) + ' XP</span></div><div class="pp-bar"><i data-w="' + Math.min(100, (lvObj.into / lvObj.need) * 100) + '"></i></div></div>' : '';
      h += sec('Statistik Komunitas', 'fa-chart-simple', '<div class="pp-card"><div class="pp-stats">' + st.map(function (x) { return '<div class="pp-stat"><b>' + x[0] + '</b><span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div>' + lvl + '</div>');
    } else if (d.friends_count != null) {
      h += sec('Statistik Komunitas', 'fa-chart-simple', '<div class="pp-card"><div class="pp-stats"><div class="pp-stat"><b>' + d.friends_count + '</b><span>Teman</span></div></div></div>');
    }

    if (d.achievements && d.achievements.length) {
      var ic = { easy: 'fa-award', medium: 'fa-medal', hard: 'fa-trophy' };
      h += sec('Achievements', 'fa-trophy', '<div class="pp-ach">' + d.achievements.slice(0, 6).map(function (a) {
        return '<div class="pp-a ' + esc(a.tier) + '"><span class="ic"><i class="fas ' + (ic[a.tier] || 'fa-award') + '"></i></span><div style="min-width:0"><b>' + esc(a.title) + '</b><small>' + esc(a.descr) + ' · ' + esc(ago(a.at)) + '</small></div></div>';
      }).join('') + (d.achievements.length > 6 ? '<small style="color:#8d9197;text-align:center">+' + (d.achievements.length - 6) + ' achievement lainnya</small>' : '') + '</div>');
    }
    if (!self && d.mutual_friends) {
      h += sec('Mutual Friends · ' + d.mutual_friends.length, 'fa-user-group', d.mutual_friends.length ?
        '<div class="pp-people" id="pp-mf">' + d.mutual_friends.map(function (f) { return '<button type="button" class="pp-p" data-id="' + esc(f.id) + '" data-n="' + esc(f.name) + '" data-u="' + esc(f.username) + '"><span class="pp-mfav" data-id="' + esc(f.id) + '">' + miniAv('', f.name) + '</span><span class="n">' + esc(f.name) + '</span></button>'; }).join('') + '</div>' :
        '<p style="margin:0;color:#8d9197;font-size:.84rem">Belum ada teman yang sama.</p>');
    }
    if (!self && d.mutual_rooms) {
      h += sec('Mutual Rooms · ' + d.mutual_rooms.length, 'fa-headphones', d.mutual_rooms.length ?
        '<div class="pp-rooms">' + d.mutual_rooms.map(function (r) { return '<div class="pp-r"><span class="ic"><i class="fas fa-headphones"></i></span><div style="min-width:0"><b>' + esc(r.name) + '</b><small>Ryntax Together · ' + esc(ago(r.at)) + '</small></div>' + (r.live ? '<span class="pp-live">LIVE</span>' : '') + '</div>'; }).join('') + '</div>' :
        '<p style="margin:0;color:#8d9197;font-size:.84rem">Belum pernah mendengarkan bareng di ruang yang sama.</p>');
    }
    var sh = (d.showcase || []).filter(function (x) { return x && x.title; });
    if (sh.length) {
      h += sec('Profile Showcase', 'fa-gem', '<div class="pp-show">' + sh.map(function (x) {
        var url = safeUrl(x.url), tag = url ? 'a' : 'div', at = url ? ' href="' + esc(url) + '" target="_blank" rel="noopener noreferrer nofollow"' : '';
        return '<' + tag + ' class="pp-sc"' + at + '><span class="ic"><i class="fas ' + (ICONS[x.icon] || 'fa-star') + '"></i></span><b>' + esc(x.title) + '</b>' + (x.sub ? '<small>' + esc(x.sub) + '</small>' : '') + (url ? '<small><i class="fas fa-arrow-up-right-from-square"></i> Buka tautan</small>' : '') + '</' + tag + '>';
      }).join('') + '</div>');
    } else if (self) {
      h += sec('Profile Showcase', 'fa-gem', '<div class="pp-card" style="text-align:center;color:#a2a6ab;font-size:.86rem">Belum ada showcase. Pilih <b>Edit Tampilan</b> untuk menampilkan karya, proyek, atau pencapaianmu.</div>');
    }
    if (d.timeline && d.timeline.length) {
      var tic = { join: 'fa-door-open', ach: 'fa-trophy', streak: 'fa-fire', friend: 'fa-user-plus', room: 'fa-headphones' };
      h += sec('Activity Timeline', 'fa-timeline', '<ul class="pp-tl">' + d.timeline.map(function (x) { return '<li><i class="fas ' + (tic[x.k] || 'fa-circle') + '" style="margin-right:8px;color:#a9acb1"></i>' + esc(x.t) + '<small>' + esc(ago(x.at)) + '</small></li>'; }).join('') + '</ul>');
    }
    if (d.joined_at) h += '<div class="pp-note"><i class="far fa-calendar"></i><span>Bergabung sejak ' + esc(fmtDate(d.joined_at)) + '</span></div>';
    if (!self && (d.xp == null || d.achievements == null)) h += '<div class="pp-note"><i class="fas fa-shield-halved"></i><span>Sebagian informasi disembunyikan sesuai pengaturan privasi pengguna ini.</span></div>';
    /* Efek Profil (Toko): lapisan animasi di bagian atas sheet; hanya dipasang ulang bila kunci efeknya berubah */
    try {
      var sheet = $('.pp-sheet'), fxk = (s.fx && RX && RX.isKey(s.fx)) ? s.fx : '', fxo = sheet && sheet.querySelector(':scope > .rxfx');
      if (sheet && (fxo ? fxo.dataset.k : '') !== fxk) {
        if (fxo) fxo.remove();
        var fxh = fxk ? RX.fx(fxk) : '';
        if (fxh) { sheet.insertAdjacentHTML('afterbegin', fxh); var fxe = sheet.firstElementChild; fxe.classList.add('pp-fx'); fxe.dataset.k = fxk; }
      }
    } catch (e) { /* efek hanya hiasan */ }
    /* Efek Profil RyntaxTools (Toko): dekorasi tepi sheet; dipasang ulang hanya bila kuncinya berubah */
    try {
      var sh2 = $('.pp-sheet'), dk = (s.deco && window.RXDECO && window.RXDECO.has(s.deco)) ? s.deco : '', dold = sh2 && sh2.querySelector(':scope > .rxdc');
      if (sh2 && (dold ? dold.getAttribute('data-deco') : '') !== dk) {
        if (dold) dold.remove();
        if (dk) { sh2.insertAdjacentHTML('beforeend', window.RXDECO.html(dk)); window.RXDECO.scan(sh2); }
      }
    } catch (e) { /* dekorasi hanya hiasan */ }
    sc.innerHTML = h;
    if (!soft) sc.classList.remove('pp-in'), void sc.offsetWidth, sc.classList.add('pp-in');
    paintListening(d); wire(d, t);
    requestAnimationFrame(function () { $$('.pp-bar i').forEach(function (b) { b.style.width = (b.dataset.w || 0) + '%'; }); });
    if (d.mutual_friends && d.mutual_friends.length) fetchAvatars(d.mutual_friends.map(function (f) { return f.id; })).then(function (m) {
      $$('.pp-mfav').forEach(function (n) { var f = d.mutual_friends.filter(function (x) { return x.id === n.dataset.id; })[0]; if (f && m[f.id]) n.innerHTML = miniAv(m[f.id], f.name); });
    });
  }
  function actionsHtml(d, rel) {
    var b = '';
    var msg = '<button type="button" class="pp-btn ' + (rel === 'friends' ? 'pri' : '') + ' grow" data-a="msg"><i class="fas fa-message"></i>Message' + (d._unread ? '<span class="pp-n">' + (d._unread > 9 ? '9+' : d._unread) + '</span>' : '') + '</button>';
    var share = '<button type="button" class="pp-btn" data-a="share"><i class="fas fa-share-nodes"></i>Share Profile</button>';
    var rep = '<button type="button" class="pp-btn" data-a="report"><i class="fas fa-flag"></i>Report</button>';
    var blk = '<button type="button" class="pp-btn dng" data-a="block"><i class="fas fa-ban"></i>Block</button>';
    if (rel === 'self') b = '<button type="button" class="pp-btn pri grow" data-a="edit"><i class="fas fa-pen"></i>Edit Tampilan</button><button type="button" class="pp-btn grow" data-a="privacy"><i class="fas fa-lock"></i>Privasi</button>' + share;
    else if (rel === 'blocked_by_me') b = '<button type="button" class="pp-btn pri grow" data-a="unblock"><i class="fas fa-lock-open"></i>Buka Blokir</button>' + rep;
    else {
      if (rel === 'friends') b = (d.can_message ? msg : '') + '<button type="button" class="pp-btn" data-a="unfriend"><i class="fas fa-user-minus"></i>Remove Friend</button>';
      else if (rel === 'pending_out') b = '<button type="button" class="pp-btn pri grow" data-a="cancel"><i class="fas fa-clock"></i>Permintaan Terkirim · Batalkan</button>' + (d.can_message ? msg : '');
      else if (rel === 'pending_in') b = '<button type="button" class="pp-btn pri grow" data-a="accept"><i class="fas fa-user-check"></i>Terima Teman</button><button type="button" class="pp-btn" data-a="reject"><i class="fas fa-user-xmark"></i>Tolak</button>' + (d.can_message ? msg : '');
      else b = '<button type="button" class="pp-btn pri grow" data-a="add"><i class="fas fa-user-plus"></i>Add Friend</button>' + (d.can_message ? msg : '');
      b += share + rep + blk;
    }
    return '<div class="pp-acts">' + b + '</div>';
  }
  function paintListening(d) {
    var host = $('#pp-listen-host'); if (!host) return;
    var l = d.listening;
    if (!l) { host.innerHTML = ''; return; }
    var cv = safeUrl(l.cover);
    host.innerHTML = '<section class="pp-sec" style="--i:0"><h4><i class="fas fa-headphones"></i>Currently Listening</h4><div class="pp-listen">' +
      (cv ? '<img class="pp-cov" src="' + esc(cv) + '" alt="" referrerpolicy="no-referrer">' : '<span class="pp-cov"><i class="fas fa-music"></i></span>') +
      '<div style="min-width:0"><div class="lbl">Ryntax Music · Live</div><b>' + esc(l.title) + '</b><small>' + esc(l.artist || 'Artis tidak diketahui') + '</small></div><span class="pp-eq"><i></i><i></i><i></i><i></i></span></div></section>';
  }
  function paintPresence() {
    if (!cur || !cur.data) return;
    var on = CTX.isOnline ? CTX.isOnline(cur.data.id) : false, dot = $('#pp-dot'), st = $('#pp-stat');
    if (dot) { dot.classList.toggle('on', on); dot.title = on ? 'Online' : 'Offline'; }
    if (st) { st.classList.toggle('on', on); st.innerHTML = '<i class="fas fa-circle" style="font-size:.5rem"></i>' + (on ? 'Online' : 'Offline'); }
  }

  /* ---------------- aksi ---------------- */
  function wire(d, t) {
    var sc = $('#pp-scroll');
    var U = $('#pp-uid'); if (U) U.onclick = function () { copy(d.id, 'User ID disalin.'); };
    $$('#pp-mf .pp-p').forEach(function (b) { b.onclick = function () { go({ id: b.dataset.id, name: b.dataset.n, username: b.dataset.u }); }; });
    sc.onclick = function (e) {
      var b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
      var a = b.dataset.a; if (!ACT[a]) return;
      ACT[a](d, t, b);
    };
  }
  async function copy(text, okMsg) {
    try { await navigator.clipboard.writeText(text); toast(okMsg); }
    catch (e) { var ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast(okMsg); } catch (x) { toast('Salin manual: ' + text); } ta.remove(); }
  }
  async function reload(t) { stack.pop(); await go(t); }
  var T = 'community_friend_requests';
  async function busy(b, fn) {
    b.disabled = true;
    try { await fn(); } catch (e) { toast(errText(e)); } finally { b.disabled = false; }
  }
  var ACT = {
    add: function (d, t, b) {
      busy(b, async function () {
        var r = await sb().from(T).insert({ sender_id: ME, receiver_id: d.id, status: 'pending' }).select('id');
        if (r.error) throw r.error;
        toast('Permintaan teman dikirim ke @' + d.username + '.'); await reload(t);
      });
    },
    cancel: function (d, t, b) { busy(b, async function () { var r = await sb().from(T).delete().eq('id', d.request_id).select('id'); if (r.error) throw r.error; toast('Permintaan dibatalkan.'); await reload(t); }); },
    accept: function (d, t, b) { busy(b, async function () { var r = await sb().from(T).update({ status: 'accepted' }).eq('id', d.request_id).select('id'); if (r.error || !r.data || !r.data.length) throw (r.error || new Error('Gagal menerima permintaan.')); toast('Kalian sekarang berteman.'); await reload(t); }); },
    reject: function (d, t, b) { busy(b, async function () { var r = await sb().from(T).delete().eq('id', d.request_id).select('id'); if (r.error) throw r.error; toast('Permintaan ditolak.'); await reload(t); }); },
    unfriend: async function (d, t, b) {
      if (!(await confirmBox('Hapus teman?', 'Hapus ' + (d.display_name || d.username) + ' dari daftar temanmu?', 'Hapus', true))) return;
      busy(b, async function () { var r = await sb().from(T).delete().eq('id', d.request_id).select('id'); if (r.error) throw r.error; if (!r.data || !r.data.length) throw new Error('Izin hapus belum aktif. Jalankan SQL-FRIENDS.sql.'); toast('Teman dihapus.'); await reload(t); });
    },
    block: async function (d, t, b) {
      if (!(await confirmBox('Blokir pengguna?', (d.display_name || d.username) + ' tidak akan muncul di chat-mu dan pertemanan akan diputus. Kamu bisa membuka blokir kapan saja.', 'Blokir', true))) return;
      busy(b, async function () {
        var r = await sb().from('community_blocks').insert({ blocker_id: ME, blocked_id: d.id });
        if (r.error && !/duplicate|23505/.test(r.error.message + (r.error.code || ''))) throw r.error;
        try { await sb().from(T).delete().or('and(sender_id.eq.' + ME + ',receiver_id.eq.' + d.id + '),and(sender_id.eq.' + d.id + ',receiver_id.eq.' + ME + ')'); } catch (e) { }
        if (CTX.setBlocked) CTX.setBlocked(d.id, true);
        toast('Pengguna diblokir.'); await reload(t);
      });
    },
    unblock: function (d, t, b) {
      busy(b, async function () {
        var r = await sb().from('community_blocks').delete().eq('blocker_id', ME).eq('blocked_id', d.id);
        if (r.error) throw r.error;
        if (CTX.setBlocked) CTX.setBlocked(d.id, false);
        toast('Blokir dibuka.'); await reload(t);
      });
    },
    share: async function (d) {
      var url = location.origin + '/?profile=' + encodeURIComponent(d.username || ''), name = d.display_name || d.username;
      if (navigator.share) { try { await navigator.share({ title: 'Profil ' + name + ' di RyntaxTools', text: 'Lihat profil @' + d.username + ' di RyntaxTools Community', url: url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      copy(url, 'Tautan profil disalin.');
    },
    report: function (d) { reportPanel(d); },
    msg: function (d) { chatPanel(d); },
    edit: function (d) { settingsPanel('edit'); },
    privacy: function (d) { settingsPanel('privacy'); }
  };

  /* ---------------- laporan ---------------- */
  function panel(kind, title, inner) {
    var p = document.createElement('div'); p.className = 'pp-panel'; p.dataset.kind = kind;
    p.innerHTML = '<div class="pp-phd"><button type="button" class="pp-x" data-x aria-label="Tutup panel"><i class="fas fa-arrow-left"></i></button><h3>' + title + '</h3></div>' + inner;
    p.querySelector('[data-x]').onclick = function () { closePanel(p); };
    $('.pp-sheet').appendChild(p); return p;
  }
  function reportPanel(d) {
    var key = 'pp-rep-' + d.id;
    var p = panel('report', 'Laporkan @' + esc(d.username),
      '<div class="pp-form"><p style="margin:0 0 14px;color:#a9acb1;font-size:.86rem;line-height:1.5">Pilih alasan laporan. Tim moderasi akan meninjau laporanmu. Pengguna yang dilaporkan tidak diberi tahu.</p>' +
      '<div class="pp-rs">' + REASONS.map(function (r, i) { return '<label class="pp-ro"><input type="radio" name="rr" value="' + r[0] + '"' + (i === 0 ? ' checked' : '') + '>' + esc(r[1]) + '</label>'; }).join('') + '</div>' +
      '<div class="pp-f" style="margin-top:14px"><label for="pp-rn">Catatan tambahan (opsional)</label><textarea class="pp-ta" id="pp-rn" rows="3" maxlength="200" placeholder="Jelaskan singkat…"></textarea></div>' +
      '<button type="button" class="pp-btn pri" style="width:100%" id="pp-rsend"><i class="fas fa-paper-plane"></i>Kirim Laporan</button></div>');
    p.querySelector('#pp-rsend').onclick = function () {
      var btn = this; if (sessionStorage.getItem(key)) { toast('Kamu sudah melaporkan pengguna ini.'); return closePanel(p); }
      var why = (p.querySelector('input[name="rr"]:checked') || {}).value || 'other', note = p.querySelector('#pp-rn').value.trim().slice(0, 200);
      busy(btn, async function () {
        var label = REASONS.filter(function (r) { return r[0] === why; })[0][1];
        var r = await sb().from('community_reports').insert({ reporter_id: ME, reported_id: d.id, message_id: null, content: ('Laporan profil @' + d.username + (note ? ' — ' + note : '')).slice(0, 300), reason: label });
        if (r.error) throw r.error;
        sessionStorage.setItem(key, '1'); toast('Laporan terkirim. Terima kasih.'); closePanel(p);
      });
    };
  }

  /* ---------------- pesan langsung ---------------- */
  function closeChatSub() { if (dmCh) { try { sb().removeChannel(dmCh); } catch (e) { } dmCh = null; } chat = null; }
  async function chatPanel(d) {
    var name = d.display_name || d.username;
    var p = panel('chat', esc(name), '<div class="pp-msgs" id="pp-msgs"><div class="pp-sk" style="height:40px;width:60%"></div><div class="pp-sk" style="height:40px;width:45%;align-self:flex-end"></div></div>' +
      '<div class="pp-in-bar"><textarea class="pp-ta" id="pp-dmin" rows="1" maxlength="1000" placeholder="Tulis pesan…" aria-label="Tulis pesan"></textarea><button type="button" class="pp-send" id="pp-dmsend" aria-label="Kirim"><i class="fas fa-paper-plane"></i></button></div>');
    chat = { id: d.id, seen: {} };
    var list = p.querySelector('#pp-msgs'), inp = p.querySelector('#pp-dmin'), send = p.querySelector('#pp-dmsend');
    var add = function (m) {
      if (!chat || chat.seen[m.id]) return; chat.seen[m.id] = 1;
      var n = document.createElement('div'); n.className = 'pp-m' + (m.sender_id === ME ? ' me' : '');
      n.innerHTML = esc(cz(m.body)) + '<small>' + esc(fmtTime(m.created_at)) + '</small>'; list.appendChild(n);
      list.scrollTop = list.scrollHeight;
    };
    try {
      var r = await sb().rpc('rx_dm_thread', { p_other: d.id, p_limit: 80 });
      if (r.error) throw r.error;
      list.innerHTML = ''; if (!(r.data || []).length) list.innerHTML = '<p style="margin:auto;text-align:center;color:#8d9197;font-size:.86rem;padding:20px">Belum ada pesan.<br>Mulai percakapan dengan ' + esc(name) + '.</p>';
      else (r.data || []).forEach(add);
      var mb = $('[data-a="msg"] .pp-n'); if (mb) mb.remove(); if (cur && cur.data) cur.data._unread = 0;
    } catch (e) { list.innerHTML = '<p style="margin:auto;text-align:center;color:#a9acb1;font-size:.86rem;padding:20px">' + (missingFn(e) ? 'Fitur pesan belum aktif di server. Jalankan SQL-PUBLIC-PROFILE.sql.' : esc(errText(e))) + '</p>'; }
    dmCh = sb().channel('pp-dm-' + ME + '-' + d.id + '-' + Date.now())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'rx_dm', filter: 'receiver_id=eq.' + ME }, function (pl) {
        var m = pl.new; if (m && chat && m.sender_id === d.id) { var e0 = list.querySelector('p'); if (e0) e0.remove(); add(m); sb().rpc('rx_dm_thread', { p_other: d.id, p_limit: 1 }).then(function () { }, function () { }); }
      }).subscribe();
    var doSend = function () {
      var text = cz(inp.value.trim()); if (!text) return;
      send.disabled = true;
      sb().rpc('rx_dm_send', { p_to: d.id, p_body: text }).then(function (r) {
        send.disabled = false;
        if (r.error) return toast(missingFn(r.error) ? 'Fitur pesan belum aktif di server (jalankan SQL-PUBLIC-PROFILE.sql).' : errText(r.error));
        var e0 = list.querySelector('p'); if (e0) e0.remove();
        inp.value = ''; inp.style.height = ''; add(r.data); inp.focus();
      }, function (e) { send.disabled = false; toast(errText(e)); });
    };
    send.onclick = doSend;
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); } });
    inp.addEventListener('input', function () { inp.style.height = 'auto'; inp.style.height = Math.min(120, inp.scrollHeight) + 'px'; });
    setTimeout(function () { inp.focus({ preventScroll: true }); }, 300);
  }

  /* ---------------- pengaturan tampilan & privasi ---------------- */
  var DEF = { cover: '', cover_preset: 0, showcase: [], show_online: true, show_bio: true, show_joined: true, show_stats: true, show_achievements: true, show_friends: true, show_rooms: true, show_activity: true, show_listening: false, listening_audience: 'friends', allow_messages: 'everyone' };
  async function loadExt() {
    try { var r = await sb().from('rx_profile_ext').select('*').eq('user_id', ME).maybeSingle(); ext = Object.assign({}, DEF, r.data || {}); } catch (e) { ext = Object.assign({}, DEF); }
    syncListening(); return ext;
  }
  function toggleRow(k, title, sub, v) { return '<div class="pp-tg"><div><b>' + title + '</b><small>' + sub + '</small></div><label class="pp-sw"><input type="checkbox" data-k="' + k + '"' + (v ? ' checked' : '') + '><span></span></label></div>'; }
  async function settingsPanel(tab) {
    var e = await loadExt(), cover = e.cover, preset = e.cover_preset | 0, sh = (e.showcase || []).slice(0, 4);
    while (sh.length < 3) sh.push({ title: '', sub: '', url: '', icon: 'star' });
    var edit = tab === 'edit';
    var body;
    if (edit) {
      body = '<div class="pp-form"><div class="pp-f"><span class="l">Cover profil</span><div class="pp-cprev" id="pp-cp"></div>' +
        '<div style="display:flex;gap:8px;margin-bottom:12px"><label class="pp-btn grow" for="pp-cfile" style="cursor:pointer"><i class="fas fa-image"></i>Unggah Cover</label><input type="file" id="pp-cfile" accept="image/*" hidden><button type="button" class="pp-btn" id="pp-cdel"><i class="fas fa-trash"></i>Hapus</button></div>' +
        '<div class="pp-presets">' + PRESETS.map(function (g, i) { return '<button type="button" class="pp-ps' + (i === preset ? ' on' : '') + '" data-ps="' + i + '" style="background:' + g + '" aria-label="Warna cover ' + (i + 1) + '"></button>'; }).join('') + '</div></div>' +
        '<div class="pp-f"><span class="l">Profile Showcase (maks. 4)</span>' + [0, 1, 2, 3].map(function (i) {
          var x = sh[i] || { title: '', sub: '', url: '', icon: 'star' };
          return '<div class="pp-sci" data-sc="' + i + '"><select class="pp-sel" data-f="icon" aria-label="Ikon">' + Object.keys(ICONS).map(function (k) { return '<option value="' + k + '"' + (x.icon === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select><input class="pp-inp" data-f="title" maxlength="40" placeholder="Judul (mis. Proyek Web)" value="' + esc(x.title) + '"><input class="pp-inp full" data-f="sub" maxlength="80" placeholder="Deskripsi singkat" value="' + esc(x.sub) + '"><input class="pp-inp full" data-f="url" maxlength="300" placeholder="Tautan https:// (opsional)" value="' + esc(x.url) + '"></div>';
        }).join('') + '</div>' +
        '<button type="button" class="pp-btn pri" style="width:100%" id="pp-save"><i class="fas fa-check"></i>Simpan Tampilan</button></div>';
    } else {
      body = '<div class="pp-form"><p style="margin:0 0 6px;color:#a9acb1;font-size:.84rem;line-height:1.5">Atur apa yang bisa dilihat orang lain di profil publikmu. Perubahan berlaku langsung dan ditegakkan di server.</p>' +
        toggleRow('show_online', 'Status online', 'Tampilkan apakah kamu sedang online.', e.show_online) +
        toggleRow('show_bio', 'Bio', 'Tampilkan bio di profil.', e.show_bio) +
        toggleRow('show_joined', 'Tanggal bergabung', 'Tampilkan sejak kapan kamu bergabung.', e.show_joined) +
        toggleRow('show_stats', 'Statistik komunitas', 'Level, XP, streak, kemenangan, dan aktivitas.', e.show_stats) +
        toggleRow('show_achievements', 'Achievements', 'Tampilkan achievement yang kamu raih.', e.show_achievements) +
        toggleRow('show_friends', 'Teman', 'Jumlah teman dan mutual friends (daftar temanmu tidak pernah ditampilkan penuh).', e.show_friends) +
        toggleRow('show_rooms', 'Ruang Together', 'Mutual rooms dan aktivitas Ryntax Together.', e.show_rooms) +
        toggleRow('show_activity', 'Activity timeline', 'Tampilkan riwayat aktivitas publik.', e.show_activity) +
        toggleRow('show_listening', 'Currently Listening', 'Bagikan lagu Ryntax Music yang sedang kamu putar. Mati secara bawaan.', e.show_listening) +
        '<div class="pp-f" style="margin-top:14px"><label for="pp-aud">Siapa yang bisa melihat lagu yang kamu dengarkan</label><select class="pp-sel" id="pp-aud"><option value="friends"' + (e.listening_audience === 'friends' ? ' selected' : '') + '>Hanya teman</option><option value="everyone"' + (e.listening_audience === 'everyone' ? ' selected' : '') + '>Semua pengguna</option></select></div>' +
        '<div class="pp-f"><label for="pp-msg">Siapa yang bisa mengirim pesan</label><select class="pp-sel" id="pp-msg"><option value="everyone"' + (e.allow_messages === 'everyone' ? ' selected' : '') + '>Semua pengguna</option><option value="friends"' + (e.allow_messages === 'friends' ? ' selected' : '') + '>Hanya teman</option><option value="nobody"' + (e.allow_messages === 'nobody' ? ' selected' : '') + '>Tidak ada</option></select></div>' +
        '<p style="margin:0 0 14px;color:#8d9197;font-size:.76rem;line-height:1.5">Email, nomor telepon, dan data akun pribadi tidak pernah ditampilkan di profil publik.</p>' +
        '<button type="button" class="pp-btn pri" style="width:100%" id="pp-save"><i class="fas fa-check"></i>Simpan Privasi</button></div>';
    }
    var p = panel('set', edit ? 'Edit Tampilan Profil' : 'Privasi Profil', body);
    var save = p.querySelector('#pp-save');
    if (edit) {
      var cp = p.querySelector('#pp-cp'), paintC = function () { cp.innerHTML = cover ? '<img src="' + esc(cover) + '" alt="">' : '<div style="position:absolute;inset:0;background:' + PRESETS[preset % 8] + '"></div>'; }; paintC();
      p.querySelector('#pp-cfile').onchange = function () {
        var f = this.files[0]; this.value = ''; if (!f) return;
        if (!/^image\//.test(f.type)) return toast('File harus berupa gambar.');
        shrink(f, function (d) { if (!d) return toast('Gambar tidak bisa diproses atau terlalu besar.'); cover = d; paintC(); });
      };
      p.querySelector('#pp-cdel').onclick = function () { cover = ''; paintC(); };
      p.querySelectorAll('[data-ps]').forEach(function (b) { b.onclick = function () { preset = +b.dataset.ps; p.querySelectorAll('.pp-ps').forEach(function (x) { x.classList.toggle('on', x === b); }); paintC(); }; });
      save.onclick = function () {
        var items = [].slice.call(p.querySelectorAll('.pp-sci')).map(function (r) { var g = function (f) { return r.querySelector('[data-f="' + f + '"]').value.trim(); }; return { icon: g('icon'), title: g('title'), sub: g('sub'), url: g('url') }; }).filter(function (x) { return x.title; });
        for (var i = 0; i < items.length; i++) if (items[i].url && !SAFE_URL.test(items[i].url)) return toast('Tautan showcase harus diawali https://');
        persist(save, { cover: cover, cover_preset: preset, showcase: items }, p);
      };
    } else {
      save.onclick = function () {
        var pl = {}; p.querySelectorAll('[data-k]').forEach(function (c) { pl[c.dataset.k] = c.checked; });
        pl.listening_audience = p.querySelector('#pp-aud').value; pl.allow_messages = p.querySelector('#pp-msg').value;
        persist(save, pl, p);
      };
    }
  }
  function persist(btn, payload, p) {
    busy(btn, async function () {
      var r = await sb().rpc('rx_profile_save', { p: payload });
      if (r.error) { if (missingFn(r.error)) throw new Error('Fitur belum aktif di server. Jalankan SQL-PUBLIC-PROFILE.sql.'); throw r.error; }
      ext = Object.assign({}, DEF, r.data || {}); syncListening();
      toast('Tersimpan.'); closePanel(p);
      if (cur) { var t = cur.t; await reload(t); }
    });
  }
  function shrink(file, cb) {
    var rd = new FileReader(); rd.onerror = function () { cb(''); };
    rd.onload = function () {
      var im = new Image(); im.onerror = function () { cb(''); };
      im.onload = function () {
        var W = 720, H = 240, c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d');
        var k = Math.max(W / im.width, H / im.height), w = im.width * k, h = im.height * k; x.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
        var q = .82, out = c.toDataURL('image/jpeg', q); while (out.length > 250000 && q > .3) { q -= .1; out = c.toDataURL('image/jpeg', q); }
        cb(out.length <= 280000 ? out : '');
      };
      im.src = rd.result;
    };
    rd.readAsDataURL(file);
  }

  /* ---------------- Currently Listening (publikasi dari Ryntax Music) ---------------- */
  var lastTrack = null;
  function syncListening() {
    var was = listen.on;
    listen.on = !!(ext && ext.show_listening);
    clearInterval(listen.t);
    if (!listen.on) { if (was) { listen.key = ''; sb() && sb().rpc('rx_clear_listening').then(function () { }, function () { }); } return; }
    pushListening(true); listen.t = setInterval(function () { pushListening(true); }, 90000);
  }
  function pushListening(force) {
    var s = sb(); if (!s || !listen.on) return;
    var t = lastTrack;
    if (!t || !t.playing) { if (listen.key) { listen.key = ''; s.rpc('rx_clear_listening').then(function () { }, function () { }); } return; }
    var key = t.title + '|' + t.artist;
    if (!force && key === listen.key) return;
    listen.key = key;
    s.rpc('rx_set_listening', { p_title: t.title, p_artist: t.artist, p_cover: t.cover || '' }).then(function () { }, function () { });
  }
  window.addEventListener('rx-listening', function (e) {
    var d = e.detail || null;
    lastTrack = d && d.title ? { title: String(d.title).slice(0, 120), artist: String(d.artist || '').slice(0, 100), cover: safeUrl(d.cover), playing: !!d.playing } : null;
    if (listen.on) pushListening(false);
  });
  window.addEventListener('rx-room-entered', function (e) {
    var c = e.detail && e.detail.code; if (!c || !sb()) return;
    meId().then(function (u) { if (u) sb().rpc('rx_note_room', { p_code: String(c) }).then(function () { }, function () { }); });
  });

  /* ---------------- notifikasi pesan baru & tautan profil ---------------- */
  function rewatch(uid) {
    if (uid === watchUid) return; watchUid = uid || '';
    if (dmWatchCh) { try { sb().removeChannel(dmWatchCh); } catch (e) { } dmWatchCh = null; }
    ext = null; listen.key = ''; clearInterval(listen.t); listen.on = false;
    if (!uid) return;
    ME = uid; loadExt();
    dmWatchCh = sb().channel('pp-dm-watch-' + uid)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'rx_dm', filter: 'receiver_id=eq.' + uid }, async function (pl) {
        var m = pl.new; if (!m) return;
        if (chat && chat.id === m.sender_id && el) return;
        var nm = 'Seseorang', un = '';
        try { var r = await sb().from('profiles').select('username,display_name').eq('id', m.sender_id).maybeSingle(); if (r.data) { nm = r.data.display_name || r.data.username || nm; un = r.data.username || ''; } } catch (e) { }
        if (CTX.blockedIds && CTX.blockedIds().has && CTX.blockedIds().has(m.sender_id)) return;
        toast('Pesan baru dari ' + nm, { label: 'Buka', fn: function () { open(CTX, { id: m.sender_id, name: nm, username: un }).then(function () { setTimeout(function () { var b = document.querySelector('[data-a="msg"]'); if (b) b.click(); }, 700); }); } });
      }).subscribe();
    deepLink();
  }
  async function deepLink() {
    try {
      var u = new URLSearchParams(location.search).get('profile'); if (!u || !/^[A-Za-z0-9_.-]{1,40}$/.test(u)) return;
      var r = await sb().from('profiles').select('id,username,display_name').ilike('username', u.replace(/[%_\\]/g, '')).limit(1).maybeSingle();
      var url = new URL(location.href); url.searchParams.delete('profile'); history.replaceState(null, '', url.pathname + (url.search || '') + url.hash);
      if (r.data) open(CTX, { id: r.data.id, name: r.data.display_name || r.data.username, username: r.data.username });
    } catch (e) { }
  }
  function boot(n) {
    var s = sb();
    if (!s) { if (n < 60) setTimeout(function () { boot(n + 1); }, 500); return; }
    try { s.auth.getSession().then(function (r) { rewatch(r.data && r.data.session ? r.data.session.user.id : ''); }); s.auth.onAuthStateChange(function (ev, ss) { setTimeout(function () { rewatch(ss && ss.user ? ss.user.id : ''); }, 0); }); } catch (e) { }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { boot(0); }); else boot(0);

  window.RxPublicProfile = { open: open, close: close, configure: function (c) { Object.assign(CTX, c || {}); }, version: '1.0' };
})();
