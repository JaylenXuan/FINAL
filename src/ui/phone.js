const PHONE_STYLES = `
#phone {
  box-sizing: border-box;
  width: 276px;
  height: min(556px, calc(100vh - 36px));
  right: 18px;
  bottom: 18px;
  padding: 7px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, .2);
  border-radius: 35px;
  background: linear-gradient(145deg, #30343d, #090b10 28%, #151922 72%, #424650);
  box-shadow: 0 28px 70px rgba(0, 0, 0, .58), inset 0 0 0 2px #05070a, inset 0 0 0 3px rgba(255, 255, 255, .09);
  color: #f6f7fb;
  font-family: Inter, "SF Pro Display", "PingFang SC", "Microsoft YaHei", sans-serif;
  image-rendering: auto;
  pointer-events: none;
  transition: transform .34s cubic-bezier(.2, .82, .2, 1);
}
#phone.up { transform: translateY(0); pointer-events: auto; }
#phone::before {
  content: '';
  position: absolute;
  z-index: 8;
  top: 12px;
  left: 50%;
  width: 76px;
  height: 20px;
  border: 1px solid rgba(255, 255, 255, .045);
  border-radius: 14px;
  background: #030407;
  box-shadow: inset 0 -1px 2px rgba(255, 255, 255, .05);
  transform: translateX(-50%);
  pointer-events: none;
}
#phone::after {
  content: '';
  position: absolute;
  z-index: 9;
  top: 19px;
  left: calc(50% + 20px);
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #263d63, #080d18 65%);
  pointer-events: none;
}
#phone *, #phone *::before, #phone *::after { box-sizing: border-box; }
#phone button {
  margin: 0;
  border: 0;
  color: inherit;
  font: inherit;
  appearance: none;
  -webkit-tap-highlight-color: transparent;
}
#phone button:focus-visible { outline: 2px solid #e7c76f; outline-offset: 2px; }
#phone .p-status {
  position: relative;
  z-index: 4;
  display: block;
  flex: 0 0 45px;
  padding: 8px 12px 0;
  color: #fff;
  font-family: Inter, "SF Pro Display", "PingFang SC", sans-serif;
  letter-spacing: 0;
}
#phone .p-status-main { display: flex; align-items: center; justify-content: space-between; height: 20px; }
#phone .p-clock { min-width: 43px; font-size: 10px; font-weight: 750; font-variant-numeric: tabular-nums; }
#phone .p-status-icons { display: flex; align-items: center; justify-content: flex-end; gap: 5px; min-width: 74px; font-size: 8px; font-weight: 700; }
#phone .p-signal { display: inline-flex; align-items: flex-end; gap: 1px; height: 9px; }
#phone .p-signal i { display: block; width: 2px; border-radius: 1px; background: #f7f8fb; }
#phone .p-signal i:nth-child(1) { height: 3px; }
#phone .p-signal i:nth-child(2) { height: 5px; }
#phone .p-signal i:nth-child(3) { height: 7px; }
#phone .p-signal i:nth-child(4) { height: 9px; }
#phone .p-status.is-offline .p-signal i:nth-child(n+2) { opacity: .2; }
#phone .p-battery { display: inline-flex; align-items: center; gap: 3px; font-variant-numeric: tabular-nums; }
#phone .p-battery > i { position: relative; display: block; width: 16px; height: 8px; padding: 1px; border: 1px solid rgba(255,255,255,.72); border-radius: 2px; }
#phone .p-battery > i::after { content: ''; position: absolute; right: -3px; top: 2px; width: 2px; height: 3px; border-radius: 0 1px 1px 0; background: rgba(255,255,255,.65); }
#phone .p-battery > i > b { display: block; width: 0; height: 100%; border-radius: 1px; background: #a9e884; transition: width .25s ease; }
#phone .p-substatus { display: flex; align-items: center; justify-content: space-between; margin-top: 5px; color: rgba(234,238,248,.46); font-size: 7px; font-weight: 650; letter-spacing: .13em; }
#phone .p-stars { color: rgba(255,255,255,.28); font-size: 10px; letter-spacing: 1px; line-height: 1; }
#phone .p-stars.is-wanted { color: #ffca45; text-shadow: 0 0 9px rgba(255,177,32,.65); }
#phone .p-screen {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, .09);
  border-radius: 26px;
  background: #0b0e15;
  box-shadow: inset 0 0 24px rgba(0,0,0,.34);
}
#phone .p-screen::after { content: none; }
#phone .p-view { position: relative; display: flex; flex-direction: column; height: 100%; overflow: hidden; }
#phone .p-content {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  padding: 10px 11px 14px;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(255,255,255,.2) transparent;
}
#phone .p-content::-webkit-scrollbar { width: 3px; }
#phone .p-content::-webkit-scrollbar-thumb { border-radius: 3px; background: rgba(255,255,255,.2); }
#phone .p-app-header {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 9px;
  flex: 0 0 59px;
  padding: 10px 12px 8px;
  border-bottom: 1px solid rgba(255,255,255,.08);
  background: rgba(10,13,20,.84);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
}
#phone .p-back {
  display: grid;
  place-items: center;
  flex: 0 0 29px;
  width: 29px;
  height: 29px;
  padding: 0 0 2px;
  border: 1px solid rgba(255,255,255,.12) !important;
  border-radius: 50%;
  background: rgba(255,255,255,.07);
  color: #f2d98c;
  font-family: Arial, sans-serif !important;
  font-size: 20px !important;
  line-height: 1;
  cursor: pointer;
}
#phone .p-back:hover { background: rgba(242,217,140,.14); color: #fff; }
#phone .p-heading { min-width: 0; }
#phone .p-title { margin: 0; color: #f8f9fc; font-family: inherit; font-size: 14px; font-weight: 750; letter-spacing: .01em; }
#phone .p-subtitle { margin-top: 2px; overflow: hidden; color: rgba(226,232,244,.46); font-size: 8px; letter-spacing: .06em; text-overflow: ellipsis; white-space: nowrap; }
#phone .p-homebar { position: relative; z-index: 3; display: grid; place-items: center; flex: 0 0 18px; background: rgba(8,11,17,.7); }
#phone .p-home-indicator { width: 86px; height: 4px; padding: 0; border-radius: 4px; background: rgba(255,255,255,.42); cursor: pointer; }
#phone .p-home { background: radial-gradient(circle at 80% 4%, rgba(117,77,163,.5), transparent 42%), radial-gradient(circle at 8% 45%, rgba(39,83,124,.48), transparent 48%), linear-gradient(155deg, #171326, #0a111c 62%, #121019); }
#phone .p-home::before { content: ''; position: absolute; inset: 0; background: linear-gradient(115deg, transparent 20%, rgba(255,255,255,.035) 45%, transparent 65%); pointer-events: none; }
#phone .p-home-hero { padding: 19px 17px 12px; }
#phone .p-home-kicker { color: #d9bc6d; font-size: 8px; font-weight: 750; letter-spacing: .18em; }
#phone .p-home-time { margin-top: 5px; font-size: 43px; font-weight: 250; letter-spacing: -.055em; line-height: 1; font-variant-numeric: tabular-nums; }
#phone .p-home-date { margin-top: 7px; color: rgba(238,241,249,.65); font-size: 10px; }
#phone .p-campus { margin-top: 15px; padding-top: 11px; border-top: 1px solid rgba(255,255,255,.1); }
#phone .p-campus strong { display: block; color: #fff; font-size: 12px; letter-spacing: .04em; }
#phone .p-campus span { display: block; margin-top: 4px; color: rgba(229,225,242,.48); font-size: 8px; letter-spacing: .11em; }
#phone .p-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 13px 10px; padding: 9px 13px 12px; }
#phone .p-app {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: center;
  cursor: pointer;
}
#phone .p-app:hover .p-ico { transform: translateY(-2px) scale(1.04); filter: brightness(1.12); }
#phone .p-app:active .p-ico { transform: scale(.94); }
#phone .p-ico {
  display: grid;
  place-items: center;
  width: 49px;
  height: 49px;
  margin: 0;
  border: 1px solid rgba(255,255,255,.2);
  border-radius: 14px;
  background: linear-gradient(145deg, color-mix(in srgb, var(--app) 88%, white), color-mix(in srgb, var(--app) 72%, black));
  box-shadow: inset 0 1px 0 rgba(255,255,255,.25), 0 7px 16px color-mix(in srgb, var(--app) 19%, transparent);
  color: #fff;
  transition: transform .16s ease, filter .16s ease;
}
#phone .p-ico svg { display: block; width: 25px; height: 25px; margin: 0; }
#phone .p-name { margin-top: 6px; color: rgba(248,249,252,.9); font-family: inherit; font-size: 9px; font-weight: 650; letter-spacing: .09em; }
#phone .p-badge {
  position: absolute;
  z-index: 2;
  top: -5px;
  right: 3px;
  display: grid;
  place-items: center;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border: 2px solid #171321;
  border-radius: 10px;
  background: #f04f5f;
  color: #fff;
  font-size: 8px;
  font-weight: 800;
}
#phone .p-home-foot { margin: auto 15px 2px; padding: 10px 0 1px; border-top: 1px solid rgba(255,255,255,.08); color: rgba(229,234,245,.4); font-size: 8px; line-height: 1.55; text-align: center; }
#phone .p-home-foot strong { color: rgba(242,215,143,.72); font-weight: 650; }
#phone .p-alert {
  position: relative;
  margin-bottom: 10px;
  padding: 11px 11px 10px;
  overflow: hidden;
  border: 1px solid rgba(104,212,157,.25);
  border-radius: 13px;
  background: linear-gradient(135deg, rgba(32,92,65,.25), rgba(13,28,26,.7));
}
#phone .p-alert.is-wanted { border-color: rgba(255,77,91,.55); background: linear-gradient(135deg, rgba(142,24,39,.54), rgba(46,12,22,.85)); box-shadow: 0 0 22px rgba(255,45,66,.12); }
#phone .p-alert-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
#phone .p-alert-title { color: #9ee7bc; font-size: 10px; font-weight: 800; letter-spacing: .04em; }
#phone .p-alert.is-wanted .p-alert-title { color: #ff8993; }
#phone .p-live { display: inline-flex; align-items: center; gap: 4px; color: rgba(238,242,249,.5); font-size: 7px; letter-spacing: .1em; }
#phone .p-live::before { content: ''; width: 5px; height: 5px; border-radius: 50%; background: currentColor; animation: ifruitPulse 1.5s ease infinite; }
#phone .p-alert-stars { margin-top: 7px; color: #ffca45; font-size: 17px; letter-spacing: 2px; }
#phone .p-alert-copy { margin-top: 6px; color: rgba(241,244,250,.78); font-size: 9px; line-height: 1.55; }
#phone .p-section-label { margin: 12px 2px 7px; color: rgba(222,228,240,.42); font-size: 8px; font-weight: 700; letter-spacing: .13em; }
#phone .p-thread {
  display: block;
  width: 100%;
  margin-bottom: 7px;
  padding: 10px;
  border: 1px solid rgba(255,255,255,.08) !important;
  border-radius: 12px;
  background: rgba(255,255,255,.045);
  text-align: left;
  cursor: pointer;
}
#phone .p-thread:hover { border-color: rgba(213,180,105,.32) !important; background: rgba(213,180,105,.07); }
#phone .p-thread-head { display: flex; justify-content: space-between; gap: 8px; color: #f3f5fa; font-size: 10px; font-weight: 700; }
#phone .p-thread-time { color: #c8a968; font-size: 8px; font-weight: 500; }
#phone .p-thread-preview { margin-top: 5px; color: rgba(224,230,241,.52); font-size: 9px; line-height: 1.45; }
#phone .p-message-meta { margin-bottom: 13px; color: rgba(222,228,240,.42); font-size: 8px; text-align: center; }
#phone .p-message-bubble { padding: 12px; border: 1px solid rgba(255,255,255,.1); border-radius: 5px 14px 14px 14px; background: linear-gradient(145deg, rgba(80,54,112,.4), rgba(28,30,43,.78)); color: rgba(248,249,252,.9); font-size: 10px; line-height: 1.7; white-space: pre-line; }
#phone .p-destination { margin-bottom: 9px; padding: 10px; border: 1px solid rgba(255,255,255,.09); border-radius: 13px; background: linear-gradient(135deg, rgba(255,255,255,.055), rgba(255,255,255,.025)); }
#phone .p-destination.is-bike { border-color: rgba(193,151,231,.24); background: linear-gradient(135deg, rgba(92,49,124,.25), rgba(21,23,34,.5)); }
#phone .p-destination-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
#phone .p-destination-name { color: #f7f8fb; font-size: 10px; font-weight: 700; line-height: 1.4; }
#phone .p-destination-index { flex: 0 0 auto; color: #d9b962; font: 700 8px/1.4 ui-monospace, monospace; }
#phone .p-destination-meta { margin-top: 4px; color: rgba(222,228,240,.45); font-size: 8px; line-height: 1.45; }
#phone .p-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-top: 9px; }
#phone .p-btn {
  min-height: 31px;
  padding: 7px 9px;
  border: 1px solid rgba(255,255,255,.12) !important;
  border-radius: 9px;
  background: rgba(255,255,255,.065);
  color: rgba(247,249,252,.88);
  font-size: 9px;
  font-weight: 700;
  line-height: 1.25;
  cursor: pointer;
  transition: background .15s ease, border-color .15s ease, transform .15s ease;
}
#phone .p-btn:hover { border-color: rgba(242,207,119,.42) !important; background: rgba(242,207,119,.11); transform: translateY(-1px); }
#phone .p-btn:active { transform: scale(.98); }
#phone .p-btn.is-gold { border-color: rgba(230,190,88,.3) !important; background: linear-gradient(135deg, rgba(161,116,32,.28), rgba(93,65,24,.2)); color: #f4d785; }
#phone .p-btn.is-purple { border-color: rgba(188,143,230,.3) !important; background: linear-gradient(135deg, rgba(113,63,151,.38), rgba(66,39,96,.25)); color: #ead8fa; }
#phone .p-btn.is-red { border-color: rgba(255,91,105,.28) !important; background: rgba(135,31,45,.25); color: #ff9ba5; }
#phone .p-big-btn { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-height: 48px; margin-top: 9px; padding: 11px 12px; text-align: left; }
#phone .p-big-btn span { display: block; }
#phone .p-big-btn small { display: block; margin-top: 3px; color: rgba(236,240,248,.44); font-size: 8px; font-weight: 500; }
#phone .p-big-btn b { color: #f0cf7b; font-size: 16px; font-weight: 400; }
#phone .p-progress-card { padding: 13px; border: 1px solid rgba(211,177,102,.2); border-radius: 14px; background: radial-gradient(circle at 90% 10%, rgba(119,74,156,.34), transparent 48%), rgba(255,255,255,.04); }
#phone .p-progress-line { display: flex; align-items: flex-end; justify-content: space-between; }
#phone .p-progress-number { color: #f6d786; font-size: 29px; font-weight: 300; letter-spacing: -.04em; }
#phone .p-progress-number small { color: rgba(239,233,245,.4); font-size: 13px; }
#phone .p-progress-copy { padding-bottom: 4px; color: rgba(235,239,247,.55); font-size: 8px; }
#phone .p-progress-track { height: 4px; margin-top: 10px; overflow: hidden; border-radius: 4px; background: rgba(255,255,255,.09); }
#phone .p-progress-track i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #8053aa, #e5bc5f); box-shadow: 0 0 8px rgba(229,188,95,.35); transition: width .3s ease; }
#phone .p-checkin-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-top: 9px; }
#phone .p-checkin-item { min-height: 68px; padding: 9px; border: 1px solid rgba(255,255,255,.08); border-radius: 11px; background: rgba(255,255,255,.035); }
#phone .p-checkin-item span { color: #bb9bd4; font: 700 7px/1 ui-monospace, monospace; letter-spacing: .08em; }
#phone .p-checkin-item strong { display: block; margin-top: 7px; color: rgba(247,248,252,.86); font-size: 9px; line-height: 1.45; }
#phone .p-station {
  --station: #9aa4b2;
  position: relative;
  display: block;
  width: 100%;
  min-height: 68px;
  margin-bottom: 8px;
  padding: 10px 10px 10px 13px;
  overflow: hidden;
  border: 1px solid rgba(255,255,255,.08) !important;
  border-radius: 13px;
  background: rgba(255,255,255,.035);
  text-align: left;
  cursor: pointer;
}
#phone .p-station::before { content: ''; position: absolute; inset: 0 auto 0 0; width: 3px; background: var(--station); opacity: .35; }
#phone .p-station:hover { background: rgba(255,255,255,.065); }
#phone .p-station.is-active { border-color: color-mix(in srgb, var(--station) 52%, transparent) !important; background: linear-gradient(120deg, color-mix(in srgb, var(--station) 17%, transparent), rgba(255,255,255,.035)); box-shadow: 0 7px 22px color-mix(in srgb, var(--station) 9%, transparent); }
#phone .p-station.is-active::before { opacity: 1; box-shadow: 0 0 10px var(--station); }
#phone .p-station-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
#phone .p-station-freq { color: var(--station); font: 750 10px/1.2 ui-monospace, monospace; }
#phone .p-station-name { margin-top: 6px; color: #f6f7fb; font-size: 11px; font-weight: 750; }
#phone .p-station-track { margin-top: 4px; color: rgba(224,230,241,.48); font-size: 8px; line-height: 1.4; }
#phone .p-onair { color: var(--station); font-size: 7px; font-weight: 800; letter-spacing: .1em; }
#phone .p-eq { display: inline-flex; align-items: flex-end; gap: 2px; height: 13px; }
#phone .p-eq i { width: 2px; height: 40%; border-radius: 2px; background: var(--station); animation: ifruitEq .62s ease-in-out infinite alternate; }
#phone .p-eq i:nth-child(2) { height: 90%; animation-delay: -.37s; }
#phone .p-eq i:nth-child(3) { height: 65%; animation-delay: -.19s; }
#phone .p-eq i:nth-child(4) { height: 100%; animation-delay: -.48s; }
#phone .p-radio-note { margin: 4px 2px 10px; color: rgba(222,228,240,.42); font-size: 8px; line-height: 1.55; }
#phone .p-sys-hero { padding: 12px; border: 1px solid rgba(255,255,255,.09); border-radius: 13px; background: linear-gradient(135deg, rgba(46,74,94,.26), rgba(30,22,48,.36)); }
#phone .p-sys-zone-label { color: rgba(222,228,240,.43); font-size: 8px; letter-spacing: .12em; }
#phone .p-sys-zone { margin-top: 5px; color: #f6d786; font-size: 15px; font-weight: 700; line-height: 1.35; }
#phone .p-sys-stars { margin-top: 8px; color: #ffca45; font-size: 17px; letter-spacing: 2px; }
#phone .p-metrics { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-top: 9px; }
#phone .p-metric { min-height: 66px; padding: 10px; border: 1px solid rgba(255,255,255,.08); border-radius: 11px; background: rgba(255,255,255,.035); }
#phone .p-metric span { display: block; color: rgba(222,228,240,.42); font-size: 8px; }
#phone .p-metric strong { display: block; margin-top: 7px; color: #f2f5fa; font-size: 12px; font-weight: 700; line-height: 1.35; }
#phone .p-metric small { display: block; margin-top: 3px; color: rgba(222,228,240,.4); font-size: 8px; }
#phone .p-note { margin: 10px 2px 0; color: rgba(222,228,240,.4); font-family: inherit; font-size: 8px; line-height: 1.55; }
#phone .p-toast { position: absolute; z-index: 6; right: 11px; bottom: 24px; left: 11px; padding: 9px 11px; border: 1px solid rgba(237,199,106,.42); border-radius: 10px; background: rgba(18,17,25,.94); box-shadow: 0 10px 28px rgba(0,0,0,.42); backdrop-filter: blur(12px); color: #f3d889; font-size: 9px; line-height: 1.45; text-align: center; pointer-events: none; animation: ifruitToast .2s ease-out; }
#phone .p-empty { padding: 16px 10px; border: 1px dashed rgba(255,255,255,.12); border-radius: 12px; color: rgba(222,228,240,.45); font-size: 9px; line-height: 1.6; text-align: center; }
@keyframes ifruitEq { from { transform: scaleY(.35); } to { transform: scaleY(1); } }
@keyframes ifruitPulse { 50% { opacity: .28; } }
@keyframes ifruitToast { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) {
  #phone { transition-duration: .01ms; }
  #phone .p-eq i, #phone .p-live::before { animation: none; }
}
`

const ICON = {
  msg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5h16v11H9l-5 4v-15Z"/><path d="M8 10h8M8 13h5"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m3 6 5-2 8 2 5-2v14l-5 2-8-2-5 2V6Z"/><path d="M8 4v14M16 6v14"/></svg>',
  cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h4l1.5-2h5L16 7h4v12H4V7Z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  mus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17V5l10-2v12"/><circle cx="6" cy="17" r="3"/><circle cx="16" cy="15" r="3"/></svg>',
  sys: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>'
}

const APPS = [
  { id: 'msg', name: 'MSG', svg: ICON.msg, color: '#397fc4' },
  { id: 'map', name: 'MAP', svg: ICON.map, color: '#b18a38' },
  { id: 'cam', name: 'CAM', svg: ICON.cam, color: '#77529c' },
  { id: 'music', name: 'MUS', svg: ICON.mus, color: '#b34f73' },
  { id: 'sys', name: 'SYS', svg: ICON.sys, color: '#3f8378' }
]

const THREADS = [
  {
    id: 'roommate',
    from: 'ROOMMATE',
    time: '16:41',
    preview: '帮我带份饭，食堂 17:00 关。',
    body: '帮我带份饭，食堂 17:00 关门。\n\n- 你室友\n16:41'
  },
  {
    id: 'library',
    from: 'LIBRARY',
    time: '16:12',
    preview: '你借的书今天到期。',
    body: '你借的书今天到期。\n逾期一天，借阅权限停一周。\n\n- 图书馆\n16:12'
  },
  {
    id: 'club',
    from: 'CLUB',
    time: '15:58',
    preview: '18:00 报名截止，过期不候。',
    body: '社团招新 18:00 截止，过期不候。\n地点：大草坪。\n\n- 社团联合会\n15:58'
  }
]

const STATIONS = [
  { id: 'blonded', freq: '97.8', name: 'blonded CUHKSZ', artist: 'Frank Ocean', track: 'Pink + White', accent: '#e8a8d8' },
  { id: 'jazzhop', freq: '88.2', name: '8AM Jazz Hop', artist: 'Nujabes', track: 'Luv(sic.) Part 3', accent: '#f4c26b' },
  { id: 'vice', freq: '104.5', name: 'Longgang Vice', artist: 'M83', track: 'Midnight City', accent: '#7c8cff' },
  { id: 'off', freq: '101.0', name: 'RADIO OFF', artist: '', track: '校园环境声', accent: '#9aa4b2' }
]

const CHECKIN_FALLBACK = [
  { id: 'tb_plaque', title: '走路不看手机', subtitle: 'Teaching B 西门经典木牌' },
  { id: 'sign_2026', title: '2026 I♥CUHKSZ', subtitle: '百万大道主广场' },
  { id: 'library_top', title: '大学图书馆 45° 入口', subtitle: '十八级台阶与弧形橙窗' },
  { id: 'flag_welcome', title: '镜面水池与国旗走廊', subtitle: 'Welcome 紫幅与湖面倒影' }
]

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

function pad(value) {
  return String(value).padStart(2, '0')
}

export class PhoneUI {
  constructor({ onToggle = null, getStatus = null } = {}) {
    this.el = document.getElementById('phone')
    this.onToggle = onToggle
    this.getStatus = getStatus
    this.open = false
    this.app = null
    this.thread = null
    this.systems = {}
    this.notice = ''
    this.noticeUntil = 0
    this.markup = null
    this.battery = null

    if (!this.el) return
    const style = document.createElement('style')
    style.dataset.ifruitPhone = ''
    style.textContent = PHONE_STYLES
    document.head.appendChild(style)
    this.styleEl = style

    this.el.innerHTML = `
      <div class="p-status">
        <div class="p-status-main">
          <span class="p-clock" data-phone-time>--:--</span>
          <div class="p-status-icons">
            <span class="p-signal" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            <span data-phone-network>4G</span>
            <span class="p-battery"><i><b data-phone-battery-fill></b></i><span data-phone-battery>--%</span></span>
          </div>
        </div>
        <div class="p-substatus"><span>IFRUIT / CUHKSZ</span><span class="p-stars" data-phone-stars>☆☆☆</span></div>
      </div>
      <div class="p-screen"></div>
    `
    this.screen = this.el.querySelector('.p-screen')
    this.statusEl = this.el.querySelector('.p-status')
    this.timeEl = this.el.querySelector('[data-phone-time]')
    this.networkEl = this.el.querySelector('[data-phone-network]')
    this.batteryEl = this.el.querySelector('[data-phone-battery]')
    this.batteryFillEl = this.el.querySelector('[data-phone-battery-fill]')
    this.starsEl = this.el.querySelector('[data-phone-stars]')

    const stop = (event) => event.stopPropagation()
    for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click', 'wheel']) {
      this.el.addEventListener(type, stop, { passive: type === 'touchstart' || type === 'wheel' })
    }
    this.screen.addEventListener('click', (event) => this._onClick(event))
    window.addEventListener('keydown', (event) => {
      if (event.code === 'Escape' && this.open) this.toggle(false)
    })
    this._initBattery()
    this.timer = window.setInterval(() => {
      if (this.open) this.render()
    }, 500)
    this.render()
  }

  bindSystems(systems = {}) {
    this.systems = systems
    this.render()
  }

  toggle(force) {
    if (!this.el) return
    this.open = typeof force === 'boolean' ? force : !this.open
    this.el.classList.toggle('up', this.open)
    if (this.open && document.pointerLockElement) {
      try { document.exitPointerLock() } catch { /* 忽略浏览器指针锁释放异常 */ }
    }
    if (!this.open) {
      this.app = null
      this.thread = null
    }
    this.render()
    if (this.onToggle) this.onToggle(this.open)
  }

  close() {
    if (this.open) this.toggle(false)
  }

  _initBattery() {
    if (!navigator.getBattery) return
    navigator.getBattery().then((battery) => {
      this.battery = battery
      const sync = () => this._renderStatus()
      battery.addEventListener('levelchange', sync)
      battery.addEventListener('chargingchange', sync)
      sync()
    }).catch(() => {})
  }

  _clock() {
    const now = new Date()
    return `${pad(now.getHours())}:${pad(now.getMinutes())}`
  }

  _stars() {
    const value = this.systems.bits?.stars ?? this._status().stars ?? 0
    return Math.max(0, Math.min(3, Number(value) || 0))
  }

  _renderStatus() {
    if (!this.timeEl) return
    this.timeEl.textContent = this._clock()
    const online = navigator.onLine !== false
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection
    this.networkEl.textContent = online ? String(connection?.effectiveType || '4g').toUpperCase() : 'OFF'
    this.statusEl.classList.toggle('is-offline', !online)
    const stars = this._stars()
    this.starsEl.textContent = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`
    this.starsEl.classList.toggle('is-wanted', stars > 0)
    this.starsEl.setAttribute('aria-label', `当前通缉 ${stars} 星`)
    if (this.battery) {
      const level = Math.round(this.battery.level * 100)
      this.batteryEl.textContent = `${level}%${this.battery.charging ? ' CHG' : ''}`
      this.batteryFillEl.style.width = `${level}%`
      this.batteryFillEl.style.background = level <= 20 ? '#ff6c72' : '#a9e884'
    } else {
      this.batteryEl.textContent = '88%'
      this.batteryFillEl.style.width = '88%'
      this.batteryFillEl.style.background = '#a9e884'
    }
  }

  _status() {
    const status = this.getStatus ? this.getStatus() : null
    return status || { zone: 'outdoor', stars: 0 }
  }

  _setScreen(html) {
    this._renderStatus()
    if (html === this.markup) return
    const content = this.screen.querySelector('.p-content')
    const scrollTop = content?.scrollTop || 0
    this.screen.innerHTML = html
    this.markup = html
    const nextContent = this.screen.querySelector('.p-content')
    if (nextContent) nextContent.scrollTop = scrollTop
  }

  render() {
    if (!this.screen) return
    this._renderStatus()
    if (!this.open) {
      this.screen.innerHTML = ''
      this.markup = null
      return
    }
    if (this.notice && Date.now() >= this.noticeUntil) this.notice = ''
    let html
    if (!this.app) html = this._home()
    else if (this.app === 'msg') html = this._messages()
    else if (this.app === 'map') html = this._map()
    else if (this.app === 'cam') html = this._camera()
    else if (this.app === 'music') html = this._music()
    else html = this._system()
    this._setScreen(html)
  }

  _notice() {
    return this.notice ? `<div class="p-toast" role="status">${esc(this.notice)}</div>` : ''
  }

  _shell(title, subtitle, body) {
    return `
      <div class="p-view">
        <div class="p-app-header">
          <button type="button" class="p-back" data-back="1" aria-label="返回">‹</button>
          <div class="p-heading"><div class="p-title">${esc(title)}</div><div class="p-subtitle">${esc(subtitle)}</div></div>
        </div>
        <div class="p-content">${body}</div>
        <div class="p-homebar"><button type="button" class="p-home-indicator" data-home="1" aria-label="返回手机桌面"></button></div>
        ${this._notice()}
      </div>
    `
  }

  _home() {
    const stars = this._stars()
    const tiles = APPS.map((app) => {
      const badge = app.id === 'msg' ? `<span class="p-badge">${stars > 0 ? '!' : '3'}</span>` : ''
      return `
        <button type="button" class="p-app" data-app="${app.id}" style="--app:${app.color}">
          ${badge}<span class="p-ico">${app.svg}</span><span class="p-name">${app.name}</span>
        </button>
      `
    }).join('')
    const now = new Date()
    const date = now.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })
    const zone = this._zoneLabel()
    return `
      <div class="p-view p-home">
        <div class="p-content">
          <div class="p-home-hero">
            <div class="p-home-kicker">CAMPUS SMARTPHONE</div>
            <div class="p-home-time">${this._clock()}</div>
            <div class="p-home-date">${esc(date)}</div>
            <div class="p-campus"><strong>香港中文大学（深圳）</strong><span>IFRUIT CAMPUS OS / ${esc(zone)}</span></div>
          </div>
          <div class="p-grid">${tiles}</div>
          <div class="p-home-foot"><strong>TAB</strong> 收起手机 / <strong>ESC</strong> 关闭<br>走路与骑车看手机仍可能触发追捕</div>
        </div>
        <div class="p-homebar"><span class="p-home-indicator"></span></div>
        ${this._notice()}
      </div>
    `
  }

  _messages() {
    if (this.thread) {
      const thread = THREADS.find((item) => item.id === this.thread)
      if (!thread) {
        this.thread = null
        return this._messages()
      }
      const body = `
        <div class="p-message-meta">${esc(thread.from)} / ${esc(thread.time)}</div>
        <div class="p-message-bubble">${esc(thread.body)}</div>
      `
      return this._shell(thread.from, '校园短信', body)
    }
    const stars = this._stars()
    const alert = stars > 0
      ? `
        <div class="p-alert is-wanted">
          <div class="p-alert-top"><span class="p-alert-title">教务处实时通报</span><span class="p-live">LIVE</span></div>
          <div class="p-alert-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
          <div class="p-alert-copy">当前 ${stars} 星通缉，请立即停止违规。重点巡查：看手机 / 踩草坪 / 水池涉水 / 骑车看手机。</div>
        </div>
      `
      : `
        <div class="p-alert">
          <div class="p-alert-top"><span class="p-alert-title">教务处实时通报</span><span class="p-live">LIVE</span></div>
          <div class="p-alert-copy">当前信用良好，请文明逛校园。</div>
        </div>
      `
    const rows = THREADS.map((thread) => `
      <button type="button" class="p-thread" data-thread="${thread.id}">
        <div class="p-thread-head"><span>${esc(thread.from)}</span><span class="p-thread-time">${esc(thread.time)}</span></div>
        <div class="p-thread-preview">${esc(thread.preview)}</div>
      </button>
    `).join('')
    return this._shell('MSG', '校园消息 / 教务处推送', `${alert}<div class="p-section-label">CAMPUS MESSAGES / 3</div>${rows}`)
  }

  _nearestBike() {
    const bikes = this.systems.bicycle?.getBikes?.() || []
    const playerPos = this.systems.player?.pos
    let nearest = null
    let best = Infinity
    for (const bike of bikes) {
      if (!Number.isFinite(bike?.pos?.x) || !Number.isFinite(bike?.pos?.z)) continue
      const distance = playerPos ? Math.hypot(bike.pos.x - playerPos.x, bike.pos.z - playerPos.z) : 0
      if (distance < best) {
        best = distance
        nearest = bike
      }
    }
    return nearest ? { bike: nearest, distance: best } : null
  }

  _destinations() {
    const landmarks = this.systems.layout?.LANDMARKS || {}
    const checkins = landmarks.CHECKINS || CHECKIN_FALLBACK
    const teaching = checkins.find((spot) => spot.id === 'tb_plaque') || landmarks.TEACHING_B?.spawn
    const sign = landmarks.AVENUE?.sign2026 || checkins.find((spot) => spot.id === 'sign_2026')
    const library = landmarks.LIBRARY_GATE?.stepsFoot || this.systems.world?.anchors?.get('a_library')?.pos
    const flag = checkins.find((spot) => spot.id === 'flag_welcome') || landmarks.FLAG_CORRIDOR?.seg1?.start
    const studentCentre = this.systems.world?.anchors?.get('a_student_centre')?.pos || landmarks.STUDENT_CENTRE
    const destinations = [
      { id: 'teaching', label: 'Teaching B 西门', subtitle: '经典木牌与教学楼前坪', pos: teaching, anchorId: 'a_teach_entrance' },
      { id: 'student_centre', label: '学生中心广场', subtitle: '露天咖啡区与百团招新公告栏', pos: studentCentre, anchorId: 'a_student_centre' },
      { id: 'sign2026', label: '2026 I♥CUHKSZ 广场', subtitle: '百万大道回纹花岗岩主广场', pos: sign, anchorId: null },
      { id: 'library', label: '大学图书馆 45° 入口', subtitle: '东北入口台阶前广场', pos: library, anchorId: 'a_library' },
      { id: 'flag', label: '镜面水池与紫金皮划艇', subtitle: '国旗走廊倒影与水岸皮划艇打卡点', pos: flag, anchorId: 'a_mirror_pool' }
    ]
    const classroomAnchor = this.systems.world?.anchors?.get('a_classroom')
    if (classroomAnchor) {
      destinations.push({
        id: 'classroom',
        label: '01 班教室 (Room 01)',
        subtitle: '坐椅睡醒点名与同学彩蛋',
        pos: teaching || classroomAnchor.pos,
        anchorId: 'a_classroom',
        indoor: true
      })
    }
    const clubAnchor = this.systems.world?.anchors?.get('a_classroom_3')
    if (clubAnchor) {
      destinations.push({
        id: 'club_room',
        label: '03 社团活动室 (Room 03)',
        subtitle: '期末运势抽签 / 黑胶点歌台 / 社团据点',
        pos: teaching || clubAnchor.pos,
        anchorId: 'a_classroom_3',
        indoor: true
      })
    }
    const nearest = this._nearestBike()
    if (nearest) {
      destinations.push({
        id: 'bike',
        label: '离我最近的共享单车',
        subtitle: nearest.bike.label || '校园紫金单车',
        pos: nearest.bike.pos,
        anchorId: null,
        bike: true
      })
    }
    return destinations.map((destination) => ({
      ...destination,
      x: Number(destination.pos?.x),
      z: Number(destination.pos?.z)
    })).filter((destination) => Number.isFinite(destination.x) && Number.isFinite(destination.z))
  }

  _distance(destination) {
    const pos = this.systems.player?.pos
    if (!pos) return '校园快捷导航'
    const distance = Math.hypot(destination.x - pos.x, destination.z - pos.z)
    return distance < 1 ? '距离 1 m 以内' : `距离 ${Math.round(distance)} m`
  }

  _map() {
    const destinations = this._destinations()
    const cards = destinations.map((destination, index) => {
      const hasAnchor = !!(destination.anchorId && this.systems.world?.anchors?.get(destination.anchorId))
      const goLabel = hasAnchor ? '直达传送' : '光柱引导'
      return `
      <div class="p-destination${destination.bike ? ' is-bike' : ''}">
        <div class="p-destination-head">
          <div class="p-destination-name">${esc(destination.label)}</div>
          <span class="p-destination-index">${destination.bike ? 'BIKE' : destination.indoor ? 'ROOM' : pad(index + 1)}</span>
        </div>
        <div class="p-destination-meta">${esc(destination.subtitle)}<br>${destination.indoor ? '室内快捷锚点' : this._distance(destination)}</div>
        <div class="p-actions">
          <button type="button" class="p-btn is-gold" data-waypoint="${destination.id}">设光柱</button>
          <button type="button" class="p-btn" data-go="${destination.id}">${goLabel}</button>
        </div>
      </div>
    `
    }).join('')
    const empty = '<div class="p-empty">当前区域暂无可导航车辆。核心地标仍可使用光柱与传送。</div>'
    const body = `${cards || empty}<div class="p-note">设光柱会在校园内升起黄金导航柱。有安全锚点的地标可直接传送，其余地点会收起手机并启用步行引导。</div>`
    return this._shell('MAP', '校园导航 / 黄金光柱 / 快捷传送', body)
  }

  _progress() {
    const progress = this.systems.checkin?.getProgress?.()
    const total = progress?.total ?? (this.systems.layout?.LANDMARKS?.CHECKINS?.length || 4)
    const done = Math.max(0, Math.min(total, progress?.done ?? this.systems.checkin?.getCount?.() ?? 0))
    return { done, total, complete: total > 0 && done === total }
  }

  _camera() {
    const progress = this._progress()
    const spots = this.systems.layout?.LANDMARKS?.CHECKINS || CHECKIN_FALLBACK
    const percent = progress.total ? Math.round(progress.done / progress.total * 100) : 0
    const grid = spots.slice(0, 4).map((spot, index) => `
      <div class="p-checkin-item"><span>LANDMARK ${pad(index + 1)}</span><strong>${esc(spot.title || spot.label)}</strong></div>
    `).join('')
    const body = `
      <div class="p-progress-card">
        <div class="p-progress-line"><div class="p-progress-number">${progress.done}<small> / ${progress.total}</small></div><div class="p-progress-copy">${progress.complete ? '四景已全部收录' : `还需拍摄 ${progress.total - progress.done} 处`}</div></div>
        <div class="p-progress-track"><i style="width:${percent}%"></i></div>
      </div>
      <div class="p-checkin-grid">${grid}</div>
      <button type="button" class="p-btn is-gold p-big-btn" data-photo="free"><span>启动原神风自由拍<small>收起手机并进入自由运镜取景器</small></span><b>›</b></button>
      <button type="button" class="p-btn is-purple p-big-btn" data-photo="gallery"><span>打开 2×2 打卡纪念墙<small>查看全部已拍大片与纪念相框</small></span><b>›</b></button>
      <div class="p-note">地标附近也可按 E 定格打卡，室外按 P 自由拍，按 G 开关纪念墙。</div>
    `
    return this._shell('CAM', '校园摄影 / 四景打卡相册', body)
  }

  _music() {
    const current = this.systems.radio?.getCurrent?.() || STATIONS.find((station) => station.id === 'off')
    const rows = STATIONS.map((station) => {
      const active = current?.id === station.id
      const visual = active && station.id !== 'off'
        ? '<span class="p-eq" aria-label="正在播放"><i></i><i></i><i></i><i></i></span>'
        : `<span class="p-onair">${active ? 'OFF' : ''}</span>`
      return `
        <button type="button" class="p-station${active ? ' is-active' : ''}" data-station="${station.id}" style="--station:${station.accent}" aria-pressed="${active}">
          <div class="p-station-top"><span class="p-station-freq">FM ${station.freq}</span>${visual}</div>
          <div class="p-station-name">${esc(station.name)}</div>
          <div class="p-station-track">${esc(station.artist ? `${station.artist} - ${station.track}` : station.track)}</div>
        </button>
      `
    }).join('')
    const body = `<div class="p-radio-note">正在接收 / FM ${esc(current?.freq || '101.0')} ${esc(current?.name || 'RADIO OFF')}<br>手机与 M 键电台轮盘实时双向同步。</div>${rows}`
    return this._shell('MUS', '校园电台遥控器', body)
  }

  _zoneLabel() {
    const zone = this.systems.player?.zone || this._status().zone || 'outdoor'
    const labels = { outdoor: '校园室外', corridor: 'Teaching B 走廊', classroom: '01 班教室' }
    return this.systems.world?.zones?.[zone]?.label || labels[zone] || String(zone).toUpperCase()
  }

  _system() {
    const stars = this._stars()
    const riding = !!this.systems.bicycle?.isRiding?.()
    const speed = riding ? (this.systems.bicycle?.getSpeed?.() || 0) : (this.systems.player?.speed || 0)
    const progress = this._progress()
    const body = `
      <div class="p-sys-hero">
        <div class="p-sys-zone-label">CURRENT DISTRICT / 当前区域</div>
        <div class="p-sys-zone">${esc(this._zoneLabel())}</div>
        <div class="p-sys-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      </div>
      <div class="p-metrics">
        <div class="p-metric"><span>单车状态</span><strong>${riding ? '骑行中' : '未骑行'}</strong><small>${riding ? '校园紫金共享单车' : '步行探索中'}</small></div>
        <div class="p-metric"><span>实时速度</span><strong>${speed.toFixed(1)} m/s</strong><small>${(speed * 3.6).toFixed(1)} km/h</small></div>
        <div class="p-metric"><span>地标打卡</span><strong>${progress.done} / ${progress.total}</strong><small>${progress.complete ? '四景已全部收录' : '校园摄影进行中'}</small></div>
        <div class="p-metric"><span>通缉等级</span><strong>${stars} / 3</strong><small>${stars ? '教务处追捕已记录' : '当前信用良好'}</small></div>
      </div>
      <button type="button" class="p-btn is-red p-big-btn" data-system="clear"><span>清除通缉星级<small>星级归零并关闭校长与保安追捕</small></span><b>×</b></button>
      <button type="button" class="p-btn is-gold p-big-btn" data-system="reset"><span>一键回出生点<small>收起手机并返回当前世界出生锚点</small></span><b>›</b></button>
      <div class="p-note">演示救场工具直接操作真实游戏状态，不会改变拍照存档与电台频道。</div>
    `
    return this._shell('SYS', '校园状态仪 / 演示快捷工具', body)
  }

  _notify(message) {
    this.notice = message
    this.noticeUntil = Date.now() + 2600
    this.render()
  }

  _sound() {
    this.systems.audio?.select?.()
  }

  _setWaypoint(destination) {
    if (!this.systems.gtaJuice?.setWaypoint) {
      this._notify('当前模式未启用黄金导航光柱')
      return false
    }
    this.systems.gtaJuice.setWaypoint({ x: destination.x, z: destination.z }, destination.label)
    this._notify(`黄金光柱已设置 / ${destination.label}`)
    return true
  }

  _goTo(destination) {
    const anchor = destination.anchorId ? this.systems.world?.anchors?.get(destination.anchorId) : null
    if (anchor && this.systems.goTo) {
      this.close()
      this.systems.goTo(destination.anchorId)
      return
    }
    if (this.systems.gtaJuice?.setWaypoint) {
      this.systems.gtaJuice.setWaypoint({ x: destination.x, z: destination.z }, destination.label)
      this.close()
      return
    }
    this._notify('该地标暂无可用传送锚点')
  }

  _clearWanted() {
    this.systems.bits?.reset?.({ keepStars: false })
    if (this.systems.gtaJuice?.clearWanted) this.systems.gtaJuice.clearWanted()
    else this.systems.gtaJuice?.despawnGuard?.()
    if (this.systems.bits) this.systems.bits.stars = 0
    this._notify('通缉已清除 / 追捕已关闭')
  }

  _onClick(event) {
    const button = event.target.closest('button')
    if (!button || !this.screen.contains(button)) return
    event.preventDefault()

    if (button.hasAttribute('data-home')) {
      this._sound()
      this.app = null
      this.thread = null
      this.render()
      return
    }
    if (button.hasAttribute('data-back')) {
      this._sound()
      if (this.thread) this.thread = null
      else this.app = null
      this.render()
      return
    }
    if (button.dataset.app) {
      this._sound()
      this.app = button.dataset.app
      this.thread = null
      this.render()
      return
    }
    if (button.dataset.thread) {
      this._sound()
      this.thread = button.dataset.thread
      this.render()
      return
    }
    if (button.dataset.waypoint) {
      this._sound()
      const destination = this._destinations().find((item) => item.id === button.dataset.waypoint)
      if (destination) this._setWaypoint(destination)
      return
    }
    if (button.dataset.go) {
      this._sound()
      const destination = this._destinations().find((item) => item.id === button.dataset.go)
      if (destination) this._goTo(destination)
      return
    }
    if (button.dataset.photo) {
      this._sound()
      const action = button.dataset.photo
      if (action === 'free' && this.systems.player?.zone && this.systems.player.zone !== 'outdoor') {
        this._notify('请先走到校园室外再启动自由拍')
        return
      }
      this.close()
      if (action === 'free') this.systems.checkin?.openFreePhoto?.()
      else this.systems.checkin?.toggleGallery?.()
      return
    }
    if (button.dataset.station) {
      this.systems.radio?.selectStation?.(button.dataset.station)
      this.render()
      return
    }
    if (button.dataset.system === 'clear') {
      this._sound()
      this._clearWanted()
      return
    }
    if (button.dataset.system === 'reset') {
      this._sound()
      this.close()
      if (this.systems.resetAnchorId) this.systems.goTo?.(this.systems.resetAnchorId)
    }
  }
}
