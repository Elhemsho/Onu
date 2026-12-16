import * as E from './engine.js';

// ================= KONFIG =================
const CFG = {
  // Läuft jetzt über das Supabase-Projekt von Wordle (nur Realtime, an Wordle ändert sich nichts).
  // Zurück zum eigenen ONU-Projekt: die zwei neuen Zeilen löschen und die zwei alten wieder einkommentieren.
  // ALT (eigenes ONU-Projekt):
  // url: 'https://dgheduchsrrrfivhuidx.supabase.co',
  // key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRnaGVkdWNoc3JycmZpdmh1aWR4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4NDczMDAsImV4cCI6MjExMjQyMzMwMH0.5XByaE6L1KpCbLbbrsIlnI7Ii3Bf0NZnaAiYoUfmv7o',
  url: 'https://nhlkpscafaevbemeqyzc.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5obGtwc2NhZmFldmJlbWVxeXpjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMyNTY1MTYsImV4cCI6MjA4ODgzMjUxNn0.ywXf2afjo9XN1eMEEZLmb10638VEhu8Dmdo5qF5ctnw',
};
const PARAMS = new URLSearchParams(location.search);
const LOCAL = PARAMS.has('local');

// ================= HELFER =================
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rnd = n => Math.floor(Math.random() * n);
const store = (st, pre) => ({
  get(k, d = null) { try { const v = st.getItem(pre + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { v == null ? st.removeItem(pre + k) : st.setItem(pre + k, JSON.stringify(v)); } catch {} },
});
const LS = store(localStorage, 'onu.');
const SS = store(sessionStorage, 'onu.');
const AVATARS = ['🦊', '🐼', '🐸', '🐙', '🦁', '🐧', '🐵', '🐔', '🐯', '🐨', '🐻', '🐰', '🐲', '🦉', '🐢', '🦖'];
const EMOTES = ['👍', '😂', '😱', '😡', '🔥', '🎉', '😭', '🤡'];
const THEMES = [['cartoon', 'Cartoon'], ['neon', 'Neon'], ['casino', 'Casino'], ['pixel', 'Pixel']];
const newId = () => 'p' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
const genCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[rnd(32)]).join('');

const me = { id: SS.get('id') || newId(), name: LS.get('name', ''), avatar: LS.get('avatar', AVATARS[rnd(AVATARS.length)]) };
SS.set('id', me.id);

// ================= SOUND =================
const Snd = (() => {
  let ctx = null, sfxG, musG, musT = null, nextT = 0, step = 0;
  let sfxOn = LS.get('sfx', true), musOn = LS.get('music', true);
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const m = ctx.createGain(); m.gain.value = .8; m.connect(ctx.destination);
    sfxG = ctx.createGain(); sfxG.gain.value = sfxOn ? .55 : 0; sfxG.connect(m);
    musG = ctx.createGain(); musG.gain.value = musOn ? .1 : 0; musG.connect(m);
    startMusic();
  }
  function tone(f, t, d, type = 'sine', v = .3, dest = sfxG, to) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + .05);
  }
  function noise(t, d, v = .2, f = 2000, dest = sfxG) {
    const b = ctx.createBuffer(1, Math.max(1, ctx.sampleRate * d | 0), ctx.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length);
    const s = ctx.createBufferSource(); s.buffer = b;
    const fl = ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f;
    const g = ctx.createGain(); g.gain.value = v;
    s.connect(fl); fl.connect(g); g.connect(dest); s.start(t);
  }
  const FX = {
    play() { const t = ctx.currentTime; noise(t, .07, .3, 1800); tone(520, t, .1, 'triangle', .15); },
    draw() { noise(ctx.currentTime, .14, .22, 900); },
    deal() { noise(ctx.currentTime, .05, .16, 2600); },
    tickRed() { const t = ctx.currentTime; tone(1500, t, .08, 'square', .1); },
    turn() { const t = ctx.currentTime; tone(660, t, .14, 'sine', .22); tone(990, t + .1, .22, 'sine', .22); },
    plus(n = 2) { const t = ctx.currentTime, b = 180 + Math.min(n, 30) * 22; tone(b, t, .16, 'sawtooth', .1); tone(b * 1.5, t + .08, .2, 'sawtooth', .1); if (n >= 6) tone(b * 2, t + .16, .3, 'sawtooth', .12); if (n >= 10) tone(b * 3, t + .26, .4, 'square', .08); },
    onu() { const t = ctx.currentTime; [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * .07, .22, 'triangle', .28)); },
    catch() { const t = ctx.currentTime; tone(440, t, .4, 'sawtooth', .16, sfxG, 110); },
    special() { const t = ctx.currentTime; [880, 1175, 1568].forEach((f, i) => tone(f, t + i * .05, .25, 'sine', .14)); },
    mirror() { const t = ctx.currentTime; tone(400, t, .2, 'sine', .2, sfxG, 1200); tone(1200, t + .18, .25, 'sine', .2, sfxG, 400); },
    shield() { const t = ctx.currentTime; tone(220, t, .3, 'triangle', .25); noise(t, .2, .2, 4000); },
    bomb() { const t = ctx.currentTime; noise(t, .6, .6, 250); tone(140, t, .55, 'sine', .45, sfxG, 35); },
    win() { const t = ctx.currentTime; [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, t + i * .12, .3, 'triangle', .25)); },
    error() { tone(160, ctx.currentTime, .14, 'square', .08); },
    pop() { tone(700, ctx.currentTime, .09, 'sine', .14, sfxG, 1150); },
  };
  const chords = [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]];
  function sched(i, t) {
    const ch = chords[Math.floor(i / 8) % 4], pos = i % 8;
    if (pos === 0) { ch.forEach(m => tone(mtof(m + 12), t, 2.2, 'sine', .05, musG)); tone(mtof(ch[0] - 12), t, .45, 'triangle', .3, musG); }
    if (pos === 4) tone(mtof(ch[0] - 12), t, .45, 'triangle', .25, musG);
    if (pos === 6) tone(mtof(ch[2] - 12), t, .3, 'triangle', .18, musG);
    const arp = [0, 1, 2, 1, 2, 0, 1, 2][pos];
    if (pos % 2 === 0 || Math.random() < .45) tone(mtof(ch[arp] + 24), t, .18, 'triangle', .07, musG);
    if (pos % 2 === 1) noise(t, .04, .12, 7000, musG);
  }
  function startMusic() {
    if (musT) return;
    nextT = ctx.currentTime + .1;
    musT = setInterval(() => { if (!musOn) return; while (nextT < ctx.currentTime + .6) { sched(step++, nextT); nextT += 60 / 100 / 2; } }, 150);
  }
  return {
    init,
    play(n, ...a) { if (!ctx || !sfxOn || document.hidden) return; try { FX[n]?.(...a); } catch {} },
    get sfx() { return sfxOn; }, get music() { return musOn; },
    toggleSfx() { sfxOn = !sfxOn; LS.set('sfx', sfxOn); if (sfxG) sfxG.gain.value = sfxOn ? .55 : 0; },
    toggleMusic() { musOn = !musOn; LS.set('music', musOn); if (musG) musG.gain.value = musOn ? .1 : 0; if (ctx) nextT = ctx.currentTime + .1; },
  };
})();
document.addEventListener('pointerdown', () => Snd.init(), { once: true });

// ================= ICONS & KARTEN =================
const I = {
  skip: '<circle cx="12" cy="12" r="8.5"/><path d="M6.5 17.5 17.5 6.5"/>',
  rev: '<path d="M5 9h12l-3.5-3.5"/><path d="M19 15H7l3.5 3.5"/>',
  mirror: '<path d="M12 3v18"/><path d="M8.5 7.5 4 12l4.5 4.5"/><path d="M15.5 7.5 20 12l-4.5 4.5"/>',
  shield: '<path d="M12 3 5 6v5.5c0 4.5 3 7.7 7 9.5 4-1.8 7-5 7-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  bomb: '<circle cx="11" cy="14" r="6.5"/><path d="m15.5 9.5 2-2"/><path d="M19 3v2M21 5h-2M17.6 3.6l1 1"/>',
  xray: '<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  swap: '<rect x="3" y="6" width="7" height="10" rx="1.5"/><rect x="14" y="8" width="7" height="10" rx="1.5"/><path d="M8 20h7l-2-2"/><path d="M16 4H9l2 2"/>',
  steal: '<rect x="4" y="2.5" width="6.5" height="9" rx="1.2"/><rect x="13.5" y="2.5" width="6.5" height="9" rx="1.2"/><path d="M12 13.5v5.5"/><path d="m9 16.5 3 3 3-3"/><path d="M4 17v4h16v-4"/>',
};
const svg = (p, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${p}</svg>`;
const UI = {
  palette: '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.3"/><circle cx="12" cy="7.5" r="1.3"/><circle cx="16" cy="10" r="1.3"/><path d="M12 21a2.5 2.5 0 0 1 0-5h2a3 3 0 0 0 3-3"/>',
  sound: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  door: '<path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><path d="M12 17.5v.01"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>',
};
const SPECIAL_T = new Set(Object.keys(E.SPECIALS).filter(k => k !== 'w10'));

function cardHTML(c, cls = '') {
  if (!c) return '';
  let sym, cn, lb = '';
  switch (c.t) {
    case 'num': sym = cn = String(c.v); break;
    case 'd2': sym = cn = '+2'; break;
    case 'w4': sym = cn = '+4'; break;
    case 'w10': sym = cn = '+10'; lb = 'Chaos'; break;
    case 'wild': sym = ''; cn = '★'; lb = 'Farbwahl'; break;
    default: sym = svg(I[c.t]); cn = svg(I[c.t]); if (SPECIAL_T.has(c.t)) lb = E.SPECIALS[c.t].name;
  }
  const ul = c.t === 'num' && (c.v === 6 || c.v === 9) ? ' ul' : '';
  const quad = !c.c && c.t !== 'shield' ? '<div class="quad"><i></i><i></i><i></i><i></i></div>' : '';
  const aria = cardName(c);
  return `<div class="card c-${c.c || (c.t === 'shield' ? 'k' : 'w')} t-${c.t}${ul} ${cls}" data-id="${c.i}" role="img" aria-label="${esc(aria)}"><span class="cn tl">${cn}</span><div class="mid">${quad}<span class="sym">${sym}</span></div>${lb ? `<span class="lb">${lb}</span>` : `<span class="cn br">${cn}</span>`}</div>`;
}
const backHTML = (cls = '') => `<div class="card back ${cls}"><span class="lbtxt">ONU</span></div>`;
function cardName(c) {
  const col = c.c ? E.COLOR_NAMES[c.c] + ' ' : '';
  const t = { num: String(c.v), skip: 'Aussetzen', rev: 'Richtungswechsel', d2: '+2', w4: '+4 Farbwahl', w10: '+10 Farbwahl', wild: 'Farbwahl' }[c.t] || E.SPECIALS[c.t]?.name;
  return col + t;
}
const ORDER = { r: 0, y: 1, g: 2, b: 3 };
const TORD = { num: 0, skip: 1, rev: 2, d2: 3, mirror: 4, shield: 5, bomb: 6, xray: 7, swap: 8, steal: 9, wild: 10, w4: 11, w10: 12 };
const sortHand = h => h.slice().sort((a, b) => (a.c ? ORDER[a.c] : 9) - (b.c ? ORDER[b.c] : 9) || TORD[a.t] - TORD[b.t] || (a.v ?? 0) - (b.v ?? 0));

// ================= UI-HELFER =================
function toast(msg, ms = 2400) {
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
  const box = $('#toasts'); box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, ms);
}
let modalResolve = null;
function openModal(html, kind = 'misc') {
  const m = $('#modal'); m.innerHTML = `<div class="panel" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; m.dataset.kind = kind;
  S.modalKind = kind;
}
function closeModal(val = null) {
  const m = $('#modal'); m.hidden = true; m.innerHTML = ''; S.modalKind = null;
  if (modalResolve) { const r = modalResolve; modalResolve = null; r(val); }
}
function ask(html, kind) { closeModal(); openModal(html, kind); return new Promise(r => { modalResolve = r; }); }
$('#modal').addEventListener('click', e => {
  const b = e.target.closest('[data-v]');
  if (b) { const v = b.dataset.v; closeModal(v === '' ? null : (isNaN(+v) || b.dataset.str ? v : +v)); return; }
  const a = e.target.closest('[data-a]');
  if (a) { onAction(a.dataset.a, a); return; }
  if (e.target.id === 'modal' && S.modalKind !== 'results') closeModal();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.modalKind && S.modalKind !== 'results') closeModal(); });
function show(id) { for (const s of ['menu', 'lobby', 'game']) $('#' + s).hidden = s !== id; document.body.classList.toggle('ingame', id === 'game'); }
function joinLink() { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('l', S.code); if (LOCAL) u.searchParams.set('local', ''); return u.toString(); }
async function copyLink() {
  const l = joinLink();
  try { await navigator.clipboard.writeText(l); toast('Einladungslink kopiert!'); }
  catch { window.prompt('Link kopieren:', l); }
}

// ================= THEME =================
function setTheme(t) {
  if (!THEMES.some(x => x[0] === t)) t = 'cartoon';
  document.body.dataset.theme = t; LS.set('theme', t);
  $('meta[name=theme-color]').content = getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#6c4cff';
  renderThemePick();
  if (S.state) render();
}
function themeButtons() { const cur = document.body.dataset.theme; return THEMES.map(([k, n]) => `<button class="th-btn th-${k} ${cur === k ? 'sel' : ''}" data-theme-pick="${k}" aria-label="Design ${n}" aria-pressed="${cur === k}"><i></i><i></i><i></i><span>${n}</span></button>`).join(''); }
function renderThemePick() { $('#themePick').innerHTML = themeButtons(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-theme-pick]'); if (b) { setTheme(b.dataset.themePick); if (S.modalKind === 'theme') openThemeModal(); } });
function openThemeModal() { openModal(`<h2>Design wählen</h2><p class="set-note">Gilt nur auf deinem Gerät.</p><div class="themes" style="margin:14px 0">${themeButtons()}</div><button class="btn" data-v="">Fertig</button>`, 'theme'); }

// ================= MENÜ =================
function renderAvatars(el, sel) { el.innerHTML = AVATARS.map(a => `<button class="av-btn ${a === sel ? 'sel' : ''}" data-av="${a}" aria-label="Avatar ${a}" aria-pressed="${a === sel}">${a}</button>`).join(''); }
function initMenu() {
  const ni = $('#nameInput'); ni.value = me.name;
  ni.addEventListener('input', () => { me.name = ni.value; LS.set('name', me.name); });
  renderAvatars($('#avatarPick'), me.avatar);
  $('#avatarPick').addEventListener('click', e => { const b = e.target.closest('[data-av]'); if (!b) return; me.avatar = b.dataset.av; LS.set('avatar', me.avatar); renderAvatars($('#avatarPick'), me.avatar); Snd.play('pop'); });
  $('#btnCreate').onclick = () => { if (needName()) connect(genCode(), true); };
  $('#btnQuick').onclick = () => quickMatch();
  const jc = $('#joinCode');
  jc.addEventListener('input', () => { jc.value = jc.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  jc.addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnJoin').click(); });
  $('#btnJoin').onclick = () => {
    const c = jc.value.trim().toUpperCase();
    if (c.length !== 5) { toast('Der Code hat 5 Zeichen'); jc.classList.add('shake'); setTimeout(() => jc.classList.remove('shake'), 300); return; }
    if (needName()) connect(c, false);
  };
  const last = LS.get('last');
  const rj = $('#btnRejoin');
  if (last && Date.now() - last.ts < 3 * 3600e3) {
    rj.hidden = false; rj.textContent = `Zurück ins Spiel (${last.code})`;
    rj.onclick = () => { if (!needName()) return; me.id = last.id; SS.set('id', me.id); connect(last.code, false); };
  }
  // schwebende Karten
  const fl = $('#menuFloat'); const demo = [];
  const types = [['r', 'num', 7], ['b', 'skip'], ['g', 'd2'], [null, 'w4'], ['y', 'num', 3], ['r', 'rev'], [null, 'wild'], ['b', 'num', 9]];
  types.forEach(([c, t, v], i) => {
    const left = i % 2 ? 78 + rnd(14) : 2 + rnd(12), top = 6 + (i * 12) % 84;
    demo.push(`<div style="position:absolute;left:${left}%;top:${top}%;transform:rotate(${rnd(50) - 25}deg)">${cardHTML({ i: -1 - i, c, t, v }, '').replace('class="card', `style="--cw:${60 + rnd(30)}px;animation-delay:-${rnd(9)}s" class="card`)}</div>`);
  });
  fl.innerHTML = demo.join('');
  renderThemePick();
  // Link-Beitritt
  const code = (PARAMS.get('l') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  if (code) {
    jc.value = code;
    if (last && last.code === code && Date.now() - last.ts < 3 * 3600e3) { me.id = last.id; SS.set('id', me.id); }
    if (me.name.trim()) connect(code, false);
    else { toast('Gib deinen Namen ein und tippe auf Beitreten'); ni.focus(); }
  }
}
function needName() {
  if ((me.name || '').trim()) return true;
  const ni = $('#nameInput'); toast('Gib erst deinen Namen ein'); ni.focus(); ni.classList.add('shake'); setTimeout(() => ni.classList.remove('shake'), 300); Snd.play('error');
  return false;
}

// ================= NETZ =================
let SB = null;
async function getSB() {
  if (SB) return SB;
  const { createClient } = await import('./vendor/supabase.js');
  SB = createClient(CFG.url, CFG.key, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { params: { eventsPerSecond: 30 } } });
  return SB;
}
async function makeNet(code, onMsg, quiet = false) {
  if (!LOCAL) {
    try {
      const sb = await getSB();
      const ch = sb.channel('onu-' + code, { config: { broadcast: { self: false } } });
      ch.on('broadcast', { event: 'm' }, ({ payload }) => onMsg(payload));
      await new Promise((res, rej) => {
        const to = setTimeout(() => rej(new Error('timeout')), 9000);
        ch.subscribe(st => {
          if (st === 'SUBSCRIBED') { clearTimeout(to); res(); }
          else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { clearTimeout(to); rej(new Error(st)); }
        });
      });
      return { kind: 'online', send(m) { ch.send({ type: 'broadcast', event: 'm', payload: m }).catch(() => {}); }, close() { sb.removeChannel(ch); } };
    } catch (e) {
      console.warn('Online nicht erreichbar, lokaler Modus', e);
      if (!quiet) toast('Online-Server nicht erreichbar – lokaler Testmodus', 4000);
    }
  }
  const bc = new BroadcastChannel('onu-' + code);
  bc.onmessage = e => onMsg(e.data);
  return { kind: 'local', send(m) { bc.postMessage(m); }, close() { bc.close(); } };
}

// ================= SESSION =================
const S = {
  net: null, code: null, state: null, isHost: false, offset: 0, lastSeq: -1, seen: {}, lastHostMsg: 0,
  tickT: null, pingT: null, helloT: null, lastBroadcast: 0, botPlan: null, catchPlan: {}, knownIds: new Set(),
  modalKind: null, flyFrom: null, fx: [], emoteAt: 0, emoteOpen: false, catchKey: '', lastTickSec: 0, resultsFor: null, lastV: -1,
};
const getMe = () => S.state?.players.find(p => p.id === me.id);
const pl = id => S.state?.players.find(p => p.id === id);
const pname = id => pl(id)?.name ?? '?';
const hostNow = () => Date.now() + S.offset;

async function connect(code, create, opts = {}) {
  Snd.init();
  show('lobby');
  $('#lobby').innerHTML = `<div class="connecting"><div class="spinner"></div>Verbinde mit Lobby ${esc(code)}…</div>`;
  Object.assign(S, { leaving: false, code, state: null, isHost: false, lastSeq: -1, seen: {}, offset: 0, lastHostMsg: Date.now(), resultsFor: null, lastV: -1, knownIds: new Set() });
  Chat.list = LS.get('chat.' + code, []); Chat.open = false; Chat.unread = 0;
  try { S.net = await makeNet(code, onMsg); }
  catch { toast('Verbindung fehlgeschlagen'); return leave(true); }
  if (S.code !== code) return;
  LS.set('last', { code, id: me.id, ts: Date.now() });
  const u = new URL(location.href); u.search = ''; u.searchParams.set('l', code); if (LOCAL) u.searchParams.set('local', ''); history.replaceState(null, '', u);
  clearInterval(S.pingT);
  S.pingT = setInterval(() => { S.net?.send({ k: 'ping', id: me.id }); checkHost(); LS.set('last', { code, id: me.id, ts: Date.now() }); }, 2000);
  if (create) {
    S.state = E.newLobby(code, me); S.lastSeq = S.state.ev.seq;
    if (opts.public) S.state.settings.public = true;
  if (create) { const seen = LS.get('qmSeen', {}); seen[code] = Date.now(); LS.set('qmSeen', seen); }
    becomeHost();
  } else {
    const t0 = Date.now();
    const tryHello = () => {
      if (S.state || !S.net || S.code !== code) return;
      if (Date.now() - t0 > 4500) {
        const saved = LS.get('state.' + code);
        if (saved && saved.players?.some(p => p.id === me.id) && Date.now() - (saved._ts || 0) < 3 * 3600e3) {
          S.state = saved; S.lastSeq = saved.ev.seq; resetClock(saved);
          toast('Lobby wiederhergestellt – du bist jetzt Host'); becomeHost(); return;
        }
        toast(`Lobby ${code} nicht gefunden`); return leave(true);
      }
      hello(); S.helloT = setTimeout(tryHello, 1000);
    };
    tryHello();
  }
}
function hello() { S.net?.send({ k: 'hello', id: me.id, name: me.name, avatar: me.avatar }); }

function leave(silent) {
  if (!silent && S.state && S.net) { S.leaving = true; act({ type: 'leave' }); }
  const net = S.net;
  clearInterval(S.tickT); clearInterval(S.pingT); clearTimeout(S.helloT);
  Object.assign(S, { net: null, state: null, isHost: false, code: null, tickT: null, pingT: null });
  if (net) setTimeout(() => net.close(), 400);
  if (S.pub) { S.pub.close(); S.pub = null; }
  mountChat(null); Chat.list = [];
  const u = new URL(location.href); u.search = ''; if (LOCAL) u.searchParams.set('local', ''); history.replaceState(null, '', u);
  closeModal(); show('menu');
  $('#nameInput').value = me.name; renderAvatars($('#avatarPick'), me.avatar);
  const last = LS.get('last'); const rj = $('#btnRejoin');
  rj.hidden = !(last && Date.now() - last.ts < 3 * 3600e3);
  if (!rj.hidden) rj.textContent = `Zurück ins Spiel (${last.code})`;
}

function act(a) {
  if (!S.state) return;
  if (S.isHost) hostAct(me.id, a);
  else S.net?.send({ k: 'act', id: me.id, a });
}

function onMsg(m) {
  if (!m || typeof m !== 'object') return;
  if (m.id) S.seen[m.id] = Date.now();
  switch (m.k) {
    case 'hello': if (S.isHost) hostHello(m); break;
    case 'ping': if (S.state && m.id === S.state.hostId) S.lastHostMsg = Date.now(); break;
    case 'act': if (S.isHost) hostAct(m.id, m.a); break;
    case 'state': onState(m.s, m.t); break;
    case 'emote': if (EMOTES.includes(m.e)) showBubble(m.id, m.e); break;
    case 'chat': if (typeof m.t === 'string' && S.state?.settings.chat) addChat(m); break;
    case 'chatHist': if (m.to === me.id && Array.isArray(m.list)) { m.list.forEach(x => addChat(x, true)); Chat.list.sort((a, b) => a.ts - b.ts); renderChat(); } break;
    case 'err': if (m.to === me.id) { toast(m.msg); Snd.play('error'); if (!S.state && /gekickt|läuft|voll/.test(m.msg)) leave(true); } break;
  }
}

function onState(s, t) {
  if (!s || s.code !== S.code) return;
  if (S.isHost) {
    if (s.hostId === me.id) return;
    if (s.v > S.state.v || (s.v === S.state.v && s.hostId < me.id)) stopHost();
    else { broadcast(); return; }
  }
  if (S.state && s.hostId === S.state.hostId && s.v < S.state.v) return;
  S.offset = (t || Date.now()) - Date.now();
  S.lastHostMsg = Date.now();
  clearTimeout(S.helloT); S.helloT = null;
  S.state = s;
  if (s.hostId === me.id) { toTimes(s, -S.offset); S.offset = 0; becomeHost(); return; }
  afterState();
}
function toTimes(s, d) {
  if (s.turnEndsAt) s.turnEndsAt += d;
  if (s.dealUntil) s.dealUntil += d;
  for (const p of s.players) if (p.oneAt) p.oneAt += d;
}
function resetClock(s) {
  const now = Date.now(); S.offset = 0;
  if (s.phase === 'playing') s.turnEndsAt = now + s.settings.timer * 1000;
  if (s.phase === 'dealing') s.dealUntil = now + 800;
  for (const p of s.players) if (p.oneAt) p.oneAt = now;
}

function afterState() {
  const s = S.state;
  try { LS.set('state.' + s.code, { ...s, _ts: Date.now() }); } catch {}
  if (!s.players.some(p => p.id === me.id)) {
    if (!S.leaving) toast(s.banned?.includes(me.id) ? 'Du wurdest aus der Lobby gekickt' : 'Du bist nicht mehr in der Lobby', 3500);
    LS.set('last', null); return leave(true);
  }
  if (s.v === S.lastV) return;
  S.lastV = s.v;
  const fx = [];
  if (s.ev && s.ev.seq !== S.lastSeq) { if (S.lastSeq >= 0) fx.push(...s.ev.items); S.lastSeq = s.ev.seq; }
  render(fx);
}

// ---------- Host ----------
function becomeHost() {
  S.isHost = true; S.state.hostId = me.id;
  const mp = getMe(); if (mp) mp.conn = true;
  clearInterval(S.tickT); S.tickT = setInterval(hostTick, 200);
  commit();
}
function stopHost() { S.isHost = false; clearInterval(S.tickT); S.tickT = null; syncPublic(); }
function commit() { S.state.v++; broadcast(); afterState(); }
function broadcast() { S.lastBroadcast = Date.now(); S.net?.send({ k: 'state', s: S.state, t: Date.now() }); }
function hostHello(m) {
  const s = S.state; let p = s.players.find(x => x.id === m.id);
  const err = msg => S.net.send({ k: 'err', to: m.id, msg });
  if (!p && s.banned.includes(m.id)) return err('Du wurdest aus dieser Lobby gekickt');
  if (!p && s.phase !== 'lobby') {
    const q = s.players.find(x => !x.bot && !x.conn && x.name === E.clean(m.name));
    if (q) { q.id = m.id; p = q; if (s.pendFrom === q.id) s.pendFrom = m.id; }
  }
  if (!p) {
    if (s.phase !== 'lobby') { const e = E.joinGame(s, m, Date.now()); if (e) return err(e); p = pl(m.id); }
    else {
      if (s.players.length >= E.MAX_PLAYERS) return err('Die Lobby ist voll (8/8)');
      p = E.mkPlayer(m); s.players.push(p);
    }
  }
  S.seen[m.id] = Date.now();
  E.setConn(s, p.id, true, Date.now());
  if (Chat.list.length) S.net.send({ k: 'chatHist', to: m.id, list: Chat.list.slice(-40) });
  commit();
}
function hostAct(from, a) {
  if (!S.state) return;
  const err = E.apply(S.state, from, a, Date.now());
  if (err) {
    if (from === me.id) { toast(err); Snd.play('error'); }
    else S.net?.send({ k: 'err', to: from, msg: err });
    return;
  }
  commit();
}
function hostTick() {
  const s = S.state; if (!s || !S.isHost) return;
  syncPublic(); if (S.pub && Date.now() - (S.pubAt || 0) > 5000) announce();
  const now = Date.now(); let ch = false;
  for (const p of s.players) {
    if (p.bot || p.id === me.id) continue;
    const c = now - (S.seen[p.id] || 0) < 6500;
    if (E.setConn(s, p.id, c, now)) ch = true;
  }
  if (E.tick(s, now)) ch = true;
  if (ch) commit(); else if (now - S.lastBroadcast > 4000) broadcast();
  runBots(now);
}
function runBots(now) {
  const s = S.state; if (s.phase !== 'playing') return;
  const cur = E.current(s);
  const key = s.turnId + ':' + s.hasDrawn + ':' + cur.hand.length;
  if (cur.bot && !s.autoDraw && S.botPlan !== key) {
    S.botPlan = key;
    setTimeout(() => {
      const t = S.state;
      if (!S.isHost || !t || t.phase !== 'playing' || t.autoDraw || t.turnId + ':' + t.hasDrawn + ':' + E.current(t).hand.length !== key) return;
      const b = E.current(t);
      for (const a of E.botActions(t, b)) { if (E.apply(t, b.id, a, Date.now())) break; }
      commit();
    }, 750 + rnd(900));
  }
  const bots = s.players.filter(p => p.bot);
  if (!bots.length) return;
  for (const p of s.players) {
    if (!E.catchable(s, p, now)) continue;
    const k = p.id + ':' + p.oneAt;
    if (!S.catchPlan[k]) S.catchPlan[k] = p.oneAt + 2200 + rnd(2500);
    if (now >= S.catchPlan[k]) {
      S.catchPlan[k] = Infinity;
      const c = bots.filter(b => b !== p);
      if (c.length) { if (!E.apply(s, c[rnd(c.length)].id, { type: 'catch', target: p.id }, now)) commit(); }
    }
  }
}
function checkHost() {
  const s = S.state;
  if (!s || S.isHost || Date.now() - S.lastHostMsg < 7000) return;
  const now = Date.now();
  const cand = s.players.find(p => !p.bot && p.id !== s.hostId && (p.id === me.id || now - (S.seen[p.id] || 0) < 5000));
  if (cand?.id !== me.id) return;
  const old = pl(s.hostId); if (old) old.conn = false;
  toTimes(s, -S.offset); S.offset = 0;
  toast('Der Host ist weg – du bist jetzt Host', 3500);
  becomeHost();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.net && !S.isHost) hello(); });

// ================= RENDER =================
function render(fx = []) {
  const s = S.state; if (!s) return;
  const chatFocus = document.activeElement?.id === 'chatInput';
  if (s.phase === 'lobby') {
    if (S.modalKind === 'results' || S.modalKind === 'xray') closeModal();
    show('lobby'); renderLobby(); mountChat(s.settings.chat ? 'dock' : null);
  } else {
    show('game'); renderGame(); renderResults(); mountChat(s.settings.chat ? 'float' : null);
  }
  if (chatFocus) $('#chatInput')?.focus();
  runFx(fx);
}

// ---------- Lobby ----------
function renderLobby() {
  const s = S.state, st = s.settings, host = s.hostId === me.id, dis = host ? '' : 'disabled';
  const focus = document.activeElement?.id;
  const typed = focus === 'lobbyName' ? document.activeElement.value : null;
  const mp = getMe();
  const freeSlots = E.MAX_PLAYERS - s.players.length;
  const botPrev = Math.min(st.bots, freeSlots);
  const players = s.players.map(p => `
    <div class="pitem ${p.id === me.id ? 'me' : ''} ${p.conn ? '' : 'off'}">
      <div class="av">${esc(p.avatar)}</div>
      <div style="flex:1;min-width:0"><div class="nm">${esc(p.name)}</div>
      <div class="tag">${p.id === s.hostId ? '<span class="crown">Host</span> ' : ''}${p.id === me.id ? 'Du' : (p.conn ? 'bereit' : 'getrennt…')}</div></div>
      ${host && p.id !== me.id ? `<button class="kick" data-kick="${esc(p.id)}" aria-label="${esc(p.name)} kicken">${svg(UI.x)}</button>` : ''}
    </div>`).join('')
    + Array.from({ length: botPrev }, (_, i) => `<div class="pitem"><div class="av">🤖</div><div style="flex:1"><div class="nm">Bot ${i + 1}</div><div class="tag">kommt beim Start dazu</div></div></div>`).join('')
    + (s.players.length + botPrev < E.MAX_PLAYERS ? `<div class="pitem empty-slot">Freier Platz – lade Leute ein!</div>` : '');

  const row = (b, sm, ctl) => `<div class="row"><div class="rl"><b>${b}</b>${sm ? `<small>${sm}</small>` : ''}</div>${ctl}</div>`;
  const tgl = (k, b, sm) => row(b, sm, `<label class="tgl"><input type="checkbox" data-set="${k}" ${st[k] ? 'checked' : ''} ${dis} aria-label="${esc(b)}"><span></span></label>`);
  const segS = (k, vals, b, sm) => row(b, sm, `<div class="seg" role="group" aria-label="${esc(b)}">${vals.map(([v, l]) => `<button data-seg="${k}" data-val="${v}" data-str="1" class="${st[k] === v ? 'on' : ''}" ${dis} aria-pressed="${st[k] === v}">${l}</button>`).join('')}</div>`);
  const seg = (k, vals, b, sm) => row(b, sm, `<div class="seg" role="group" aria-label="${esc(b)}">${vals.map(v => `<button data-seg="${k}" data-val="${v}" class="${st[k] === v ? 'on' : ''}" ${dis} aria-pressed="${st[k] === v}">${v}</button>`).join('')}</div>`);
  const specials = st.specials ? `<div class="sub">${Object.entries(E.SPECIALS).map(([k, v]) => {
    const demo = k === 'w10' || k === 'shield' ? { i: 0, c: null, t: k } : { i: 0, c: 'b', t: k };
    return `<div class="row">${cardHTML(demo, 'mini')}<div class="rl"><b>${v.name}</b><small>${v.desc}</small></div><label class="tgl"><input type="checkbox" data-sp="${k}" ${st.special[k] ? 'checked' : ''} ${dis} aria-label="${esc(v.name)}"><span></span></label></div>`;
  }).join('')}</div>` : '';
  const total = s.players.length + botPrev;

  $('#lobby').innerHTML = `
  <div class="lobby-top">
    <h1 class="lobby-logo">ONU</h1>
    <div style="display:flex;gap:8px;align-items:center">
      <button class="icon-btn" data-a="theme" aria-label="Design wählen">${svg(UI.palette)}</button>
      <button class="icon-btn ${Snd.sfx ? '' : 'off'}" data-a="sfx" aria-label="Soundeffekte an/aus">${svg(UI.sound)}</button>
      <button class="icon-btn ${Snd.music ? '' : 'off'}" data-a="music" aria-label="Musik an/aus">${svg(UI.music)}</button>
      <button class="btn btn-sm btn-alt" data-a="leave">Verlassen</button>
    </div>
  </div>
  <div class="lobby-grid">
    <div class="lobby-left">
      <div class="panel invite">
        <div class="qr" id="qr" aria-label="QR-Code zum Beitreten"></div>
        <div class="invite-info">
          <span class="lbl-sm">Lobby-Code</span>
          <div class="invite-code">${esc(s.code)}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-sm" data-a="copy">Link kopieren</button>
            ${navigator.share ? '<button class="btn btn-sm btn-alt" data-a="share">Teilen</button>' : ''}
          </div>
          <span class="pub-tag ${st.public ? 'on' : ''}">${st.public ? 'Öffentlich – über „Schnelles Spiel“ findbar' : 'Privat – nur mit Code/Link'}</span>
          ${S.net?.kind === 'local' ? '<p class="set-note">Lokaler Testmodus: nur Tabs in diesem Browser können beitreten.</p>' : ''}
        </div>
      </div>
      <div class="panel">
        <h2>Spieler ${s.players.length}/${E.MAX_PLAYERS}</h2>
        <div class="plist">${players}</div>
      </div>
      <div class="panel"><h2>Chat</h2>${st.chat ? '<div id="chatSlot"></div>' : '<p class="set-note">Der Chat ist in dieser Lobby ausgeschaltet.</p>'}</div>
      <div class="panel me-edit">
        <h2>Dein Profil</h2>
        <label class="lbl-sm" for="lobbyName">Name</label>
        <input id="lobbyName" class="inp" maxlength="16" value="${esc(mp?.name || me.name)}">
        <span class="lbl-sm">Avatar</span>
        <div class="avatars" id="lobbyAv"></div>
      </div>
    </div>
    <aside class="panel settings" aria-label="Spieleinstellungen">
      <h2>Einstellungen</h2>
      <p class="set-note">${host ? 'Du bist Host – du legst die Regeln fest.' : 'Nur der Host kann die Regeln ändern.'}</p>
      ${tgl('public', 'Öffentliche Lobby', 'Fremde können über „Schnelles Spiel“ beitreten')}
      ${tgl('chat', 'Chat', 'Lobby- und Spielchat für alle an/aus')}
      ${row('Zugzeit', 'Sekunden pro Zug', `<div class="range-wrap"><input type="range" min="5" max="60" step="1" value="${st.timer}" data-range="timer" ${dis} aria-label="Zugzeit in Sekunden"><output id="timerOut">${st.timer}s</output></div>`)}
      ${seg('startCards', [5, 7, 10, 15], 'Startkarten', 'Mehr Karten = mehr Chaos')}
      ${seg('rounds', [1, 3, 5, 10], 'Runden', 'Punkte werden zusammengezählt')}
      ${segS('scoring', [['minus', 'Minus'], ['classic', 'Klassisch']], 'Punkte', st.scoring === 'classic' ? 'Sieger bekommt die Restkarten der anderen – meiste Punkte gewinnt' : 'Jeder bekommt seine Restkarten als Strafpunkte – wenigste Punkte gewinnt')}
      ${tgl('stackMix', '+2 und +4 mischen', '+2 auf +4 und +4 auf +2 erlaubt (gleiche geht immer)')}
      ${tgl('sevenZero', '7-0 Regel', '7 = Hand tauschen, 0 = alle Hände weitergeben')}
      ${tgl('jumpIn', 'Jump-In', 'Exakt gleiche Karte jederzeit reinwerfen')}
      ${tgl('drawUntil', 'Ziehen bis spielbar', 'So lange ziehen, bis eine Karte passt')}
      ${tgl('specials', 'Chaos-Karten', 'Neue Spezialkarten – einzeln wählbar')}
      ${specials}
      ${row('Bots', 'Füllen freie Plätze auf', `<div class="stepper"><button data-step="-1" ${dis} aria-label="Weniger Bots">−</button><output>${st.bots}</output><button data-step="1" ${dis} aria-label="Mehr Bots">+</button></div>`)}
      <div class="start-wrap">
        ${host ? `<button class="btn btn-big" data-a="start" ${total < 2 ? 'disabled' : ''}>Spiel starten</button>${total < 2 ? '<p class="wait-note">Lade Leute ein oder füge Bots hinzu.</p>' : ''}`
      : '<p class="wait-note">Warte, bis der Host startet…</p>'}
      </div>
    </aside>
  </div>`;
  renderAvatars($('#lobbyAv'), mp?.avatar || me.avatar);
  const qrEl = $('#qr');
  if (window.qrcode) {
    try { const q = window.qrcode(0, 'M'); q.addData(joinLink()); q.make(); qrEl.innerHTML = q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }); } catch { qrEl.hidden = true; }
  } else qrEl.hidden = true;
  if (typed != null) $('#lobbyName').value = typed;
  if (focus) { const f = document.getElementById(focus); if (f) { f.focus(); if (f.setSelectionRange && f.type === 'text') { const l = f.value.length; f.setSelectionRange(l, l); } } }
}

function setSetting(patch) {
  const ns = structuredClone(S.state.settings);
  Object.assign(ns, patch);
  act({ type: 'settings', settings: ns });
}
$('#lobby').addEventListener('click', e => {
  const t = e.target;
  const seg = t.closest('[data-seg]'); if (seg) { setSetting({ [seg.dataset.seg]: seg.dataset.str ? seg.dataset.val : +seg.dataset.val }); Snd.play('pop'); return; }
  const stp = t.closest('[data-step]'); if (stp) { const b = Math.max(0, Math.min(7, S.state.settings.bots + +stp.dataset.step)); setSetting({ bots: b }); Snd.play('pop'); return; }
  const k = t.closest('[data-kick]'); if (k) { const p = pl(k.dataset.kick); if (p && confirm(`${p.name} aus der Lobby kicken?`)) act({ type: 'kick', id: p.id }); return; }
  const av = t.closest('[data-av]'); if (av) { me.avatar = av.dataset.av; LS.set('avatar', me.avatar); act({ type: 'profile', name: me.name || getMe()?.name, avatar: me.avatar }); Snd.play('pop'); return; }
  const a = t.closest('[data-a]'); if (a) onAction(a.dataset.a, a);
});
$('#lobby').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.set) {
    const patch = { [t.dataset.set]: t.checked };
    // Chaos an -> 7-0, Jump-In, Ziehen bis spielbar automatisch mit an
    const keys = ['stackMix', 'sevenZero', 'jumpIn', 'drawUntil'], st = S.state.settings;
    if (t.dataset.set === 'specials' && t.checked) { patch.preChaos = Object.fromEntries(keys.map(k => [k, st[k]])); keys.forEach(k => { patch[k] = true; }); }
    else if (t.dataset.set === 'specials' && st.preChaos) { Object.assign(patch, st.preChaos); patch.preChaos = null; }
    setSetting(patch); Snd.play('pop');
  }
  else if (t.dataset.sp) { const sp = { ...S.state.settings.special, [t.dataset.sp]: t.checked }; setSetting({ special: sp }); Snd.play('pop'); }
  else if (t.dataset.range) setSetting({ [t.dataset.range]: +t.value });
  else if (t.id === 'lobbyName') { const n = E.clean(t.value); me.name = n; LS.set('name', n); act({ type: 'profile', name: n, avatar: me.avatar }); }
});
$('#lobby').addEventListener('input', e => { if (e.target.dataset.range) $('#timerOut').textContent = e.target.value + 's'; });
$('#lobby').addEventListener('keydown', e => { if (e.target.id === 'lobbyName' && e.key === 'Enter') e.target.blur(); });

// ---------- Spiel ----------
function ensureGameSkeleton() {
  if ($('#game .table')) return;
  $('#game').innerHTML = `
  <header class="topbar">
    <button class="code" data-a="copy" aria-label="Einladungslink kopieren"></button>
    <span class="rnd" id="rnd"></span>
    <button class="icon-btn" data-a="rules" aria-label="Regeln anzeigen">${svg(UI.help)}</button>
    <button class="icon-btn" data-a="theme" aria-label="Design wählen">${svg(UI.palette)}</button>
    <button class="icon-btn" data-a="sfx" id="gSfx" aria-label="Soundeffekte an/aus">${svg(UI.sound)}</button>
    <button class="icon-btn" data-a="music" id="gMus" aria-label="Musik an/aus">${svg(UI.music)}</button>
    <button class="icon-btn" data-a="leaveAsk" aria-label="Spiel verlassen">${svg(UI.door)}</button>
  </header>
  <div class="table" id="table"><div id="seats"></div><div class="center" id="center"></div></div>
  <div class="mezone" id="mezone"><div class="mebar" id="mebar"></div><div class="hand" id="hand"></div></div>`;
  $('#game').addEventListener('click', e => {
    const c = e.target.closest('#hand .card'); if (c) { onCardClick(+c.dataset.id, c); return; }
    const ct = e.target.closest('[data-catch]'); if (ct) { if (Date.now() - (S.catchAt || 0) < 1000) return; S.catchAt = Date.now(); act({ type: 'catch', target: ct.dataset.catch }); return; }
    const em = e.target.closest('[data-emote]'); if (em) { sendEmote(em.dataset.emote); return; }
    const a = e.target.closest('[data-a]'); if (a) onAction(a.dataset.a, a);
  });
  window.addEventListener('resize', () => { if (S.state && S.state.phase !== 'lobby') layoutHand(); });
}

function seatPos(k, m) {
  const th = Math.PI + (k + 1) * Math.PI / (m + 1);
  const wide = innerWidth > innerHeight;
  const rx = wide ? 42 : (innerWidth < 500 ? 37 : 40);
  return { x: 50 + rx * Math.cos(th), y: 50 + (wide ? 40 : 38) * Math.sin(th) };
}

function renderGame() {
  ensureGameSkeleton();
  const s = S.state, mp = getMe(); if (!mp) return;
  const n = s.players.length, myIdx = s.players.indexOf(mp), cur = E.current(s), now = hostNow();
  const playing = s.phase === 'playing', myTurn = playing && cur === mp;
  $('#game .code').textContent = s.code;
  $('#rnd').textContent = `Runde ${s.round}/${s.settings.rounds}` + (s.settings.rounds > 1 ? ` · ${mp.score} Pkt` : '');
  $('#rnd').dataset.short = `R${s.round}/${s.settings.rounds}`;
  $('#gSfx').classList.toggle('off', !Snd.sfx); $('#gMus').classList.toggle('off', !Snd.music);

  // Sitze
  const m = n - 1;
  const seats = [];
  for (let k = 0; k < m; k++) {
    const p = s.players[(myIdx + 1 + k) % n];
    const { x, y } = seatPos(k, m);
    const turn = playing && p === cur;
    const canCatch = E.catchable(s, p, now);
    seats.push(`<div class="seat ${turn ? 'turn' : ''} ${!p.conn && !p.bot ? 'off' : ''}" data-seat="${esc(p.id)}" style="left:${x}%;top:${y}%">
      <div class="av">${esc(p.avatar)}${turn ? '<svg class="ring" viewBox="0 0 60 60" aria-hidden="true"><circle class="bgc" cx="30" cy="30" r="27"/><circle class="fg" cx="30" cy="30" r="27" pathLength="100" stroke-dasharray="100" stroke-dashoffset="0"/></svg>' : ''}
        <span class="cnt" aria-label="${p.hand.length} Karten">${p.hand.length}</span>
        ${p.onu && p.hand.length === 1 ? '<span class="badge-onu">ONU!</span>' : ''}</div>
      <span class="nm">${esc(p.name)}${s.hostId === p.id ? ' ★' : ''}</span>
      <div class="mini-fan">${backHTML().repeat(Math.min(p.hand.length, 8))}</div>
      ${canCatch ? `<button class="btn btn-sm btn-danger catch-btn" data-catch="${esc(p.id)}">Erwischt!</button>` : ''}
    </div>`);
  }
  $('#seats').innerHTML = seats.join('');
  S.catchKey = catchKey();

  // Mitte
  const d = s.discard, top = d[d.length - 1];
  const canDraw = myTurn && !s.autoDraw && (s.pending > 0 || !s.hasDrawn);
  const dl = myTurn ? (s.autoDraw ? 'ziehe…' : s.pending ? `+${s.pending} ziehen` : (s.hasDrawn ? 'gezogen' : 'Ziehen')) : `${s.draw.length}`;
  $('#center').innerHTML = `
    <div class="dir ${s.dir < 0 ? 'ccw' : ''}" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/></svg></div>
    <button class="deck ${canDraw ? 'can' : ''}" data-a="draw" aria-label="Karte ziehen" ${canDraw ? '' : 'tabindex="-1"'}>${backHTML()}${backHTML()}${backHTML()}<span class="dlabel">${dl}</span></button>
    <div class="pile" id="pile" aria-label="Ablagestapel: ${top ? esc(cardName(top)) : ''}, Farbe ${E.COLOR_NAMES[s.color] || ''}">
      ${d.length > 2 ? cardHTML(d[d.length - 3], 'under2') : ''}${d.length > 1 ? cardHTML(d[d.length - 2], 'under1') : ''}${cardHTML(top, 'top')}
      ${s.color ? `<div class="color-ring" style="--cur:var(--${s.color})"></div>` : ''}
      ${s.pending > 0 ? `<div class="pending">+${s.pending}</div>` : ''}
    </div>`;

  // Ich
  const canOnu = E.canCallOnu(s, mp);
  const hint = myTurn ? (s.autoDraw ? 'Ziehe, bis eine passt…' : s.pending ? `+${s.pending}! Kontern oder ziehen` : (s.hasDrawn ? 'Karte legen oder passen' : s.afterPenalty ? 'Jetzt legen oder ziehen' : 'Du bist dran!')) : '';
  $('#mebar').innerHTML = `
    ${hint ? `<div class="myturn-hint">${hint}</div>` : ''}
    <div class="av">${esc(mp.avatar)}</div>
    <div class="info"><b>${esc(mp.name)} · ${mp.hand.length} ${mp.hand.length === 1 ? 'Karte' : 'Karten'}</b><div class="tbar"><i id="mytbar" style="width:0%"></i></div></div>
    ${myTurn && s.hasDrawn && !s.pending && !s.autoDraw ? '<button class="btn btn-sm btn-alt" data-a="pass">Passen</button>' : ''}
    <div style="position:relative"><button class="icon-btn" data-a="emote" aria-label="Emote senden" style="font-size:22px">😀</button>
      ${S.emoteOpen ? `<div class="emote-pop">${EMOTES.map(x => `<button data-emote="${x}" aria-label="Emote ${x}">${x}</button>`).join('')}</div>` : ''}</div>
    <button class="btn onu-btn ${canOnu ? 'hot' : ''} ${mp.onu && mp.hand.length <= 2 && mp.hand.length ? 'done' : ''}" data-a="onu" ${canOnu ? '' : 'disabled'}>${mp.onu && mp.hand.length <= 2 && mp.hand.length ? 'ONU ✓' : 'ONU!'}</button>`;

  const handEl = $('#hand');
  handEl.classList.toggle('myturn', myTurn);
  const dealing = s.phase === 'dealing';
  // Wie viele Karten passen nebeneinander (jede min. 45 % sichtbar)?
  const sorted = sortHand(mp.hand);
  const cw = Math.min(100, Math.max(58, innerWidth * .105));
  const fit = Math.max(4, Math.floor((handEl.clientWidth - 24 - cw) / (cw * .45)) + 1);
  const isOk = c => myTurn && E.canPlay(s, c);
  const isJump = c => !myTurn && playing && E.canJumpIn(s, c);
  let shown = sorted, hidden = 0;
  const tooMany = sorted.length > fit;
  if (tooMany && !S.showAll) {
    const slots = fit - 1;
    // zuerst alle legbaren Karten, Rest auffüllen
    const pick = new Set(sorted.filter(c => isOk(c) || isJump(c)).slice(0, slots).map(c => c.i));
    for (const c of sorted) { if (pick.size >= slots) break; pick.add(c.i); }
    shown = sorted.filter(c => pick.has(c.i));
    hidden = sorted.length - shown.length;
  }
  handEl.classList.toggle('expanded', tooMany && S.showAll);
  handEl.innerHTML = shown.map(c => {
    const nw = !dealing && !S.knownIds.has(c.i) ? 'new' : '';
    return cardHTML(c, `${isOk(c) ? 'ok' : ''} ${isJump(c) ? 'jump' : ''} ${nw}`);
  }).join('')
    + (hidden ? `<button class="more-btn" data-a="handAll" aria-label="Alle ${sorted.length} Karten anzeigen">+${hidden}<small>alle zeigen</small></button>` : '')
    + (tooMany && S.showAll ? `<button class="more-btn" data-a="handAll" aria-label="Weniger Karten anzeigen">−<small>weniger</small></button>` : '');
  S.knownIds = new Set(mp.hand.map(c => c.i));
  layoutHand();
  document.body.style.setProperty('--chat-b', ($('#mezone').offsetHeight + 12) + 'px');
}
function catchKey() { const s = S.state, now = hostNow(); return s.players.filter(p => E.catchable(s, p, now)).map(p => p.id).join(','); }
function layoutHand() {
  const h = $('#hand'); if (!h) return;
  if (h.classList.contains('expanded')) { h.style.setProperty('--ov', '0px'); h.style.justifyContent = 'center'; h.style.overflowX = 'hidden'; return; }
  const cards = h.children; const n = cards.length; if (!n) return;
  const cw = cards[0].offsetWidth, W = h.clientWidth - 24;
  let ov = n > 1 ? (W - n * cw) / (n - 1) : 0;
  ov = Math.max(-cw * .78, Math.min(6, ov));
  h.style.setProperty('--ov', ov + 'px');
  h.style.justifyContent = n * cw + (n - 1) * ov > W ? 'flex-start' : 'center';
  h.style.overflowX = n * cw + (n - 1) * ov > W ? 'auto' : 'visible';
}

function renderResults() {
  const s = S.state;
  if (s.phase !== 'roundEnd' && s.phase !== 'gameEnd') {
    if (S.modalKind === 'results') closeModal();
    return;
  }
  if (S.modalKind && S.modalKind !== 'results') return;
  const key = s.round + s.phase + s.v;
  if (S.modalKind === 'results' && S.resultsFor === key) return;
  S.resultsFor = key;
  const r = s.results, host = s.hostId === me.id, fin = s.phase === 'gameEnd';
  const rw = pl(r.winner);
  const minus = r.mode !== 'classic';
  const ranked = s.players.slice().sort((a, b) => minus ? a.score - b.score : b.score - a.score);
  const champ = fin ? ranked[0] : rw;
  const got = id => r.list.find(x => x.id === id)?.pts ?? 0;
  const medal = ['1.', '2.', '3.'];
  openModal(`
    <div class="av big-av">${esc(champ?.avatar || '🏆')}</div>
    <p class="big-title">${fin ? `${esc(champ?.name)} gewinnt!` : `${esc(rw?.name)} gewinnt Runde ${s.round}!`}</p>
    <p class="set-note">${minus ? 'Restkarten = Strafpunkte. Wenigste Punkte gewinnt.' : `${esc(rw?.name)} bekommt +${r.gained} Punkte aus den Restkarten.`}</p>
    <ul class="results">${ranked.map((p, i) => `<li class="${p === champ ? 'win' : ''}"><span class="rk">${medal[i] || (i + 1) + '.'}</span><div class="av">${esc(p.avatar)}</div><span>${esc(p.name)}${p.id === me.id ? ' (Du)' : ''}${minus && got(p.id) ? ` <small>+${got(p.id)}</small>` : ''}</span><span class="pts">${p.score}</span></li>`).join('')}</ul>
    <div class="modal-actions">
      ${host ? (fin
        ? '<button class="btn btn-big" data-a="again">Nochmal spielen</button><button class="btn btn-alt" data-a="toLobby">Zur Lobby</button>'
        : '<button class="btn btn-big" data-a="nextRound">Nächste Runde</button><button class="btn btn-alt" data-a="toLobby">Spiel beenden</button>')
      : '<p class="wait-note">Warte auf den Host…</p><button class="btn btn-alt" data-a="leaveAsk">Verlassen</button>'}
    </div>`, 'results');
}

// ---------- Aktionen ----------
async function onAction(a, el) {
  Snd.init();
  switch (a) {
    case 'copy': copyLink(); break;
    case 'share': navigator.share?.({ title: 'ONU', text: `Komm in meine ONU-Lobby! Code: ${S.code}`, url: joinLink() }).catch(() => {}); break;
    case 'theme': openThemeModal(); break;
    case 'sfx': Snd.toggleSfx(); el.classList.toggle('off', !Snd.sfx); break;
    case 'music': Snd.toggleMusic(); el.classList.toggle('off', !Snd.music); break;
    case 'leave': leave(false); break;
    case 'leaveAsk': {
      const v = await ask(`<h2>Spiel verlassen?</h2><p class="set-note">Deine Karten gehen zurück ins Deck.</p><div class="modal-actions"><button class="btn btn-danger" data-v="1">Ja, verlassen</button><button class="btn btn-alt" data-v="">Weiterspielen</button></div>`, 'confirm');
      if (v) leave(false); else if (S.state) renderResults();
      break;
    }
    case 'start': act({ type: 'start' }); break;
    case 'again': act({ type: 'start' }); break;
    case 'nextRound': act({ type: 'nextRound' }); break;
    case 'toLobby': act({ type: 'toLobby' }); break;
    case 'draw': {
      const s = S.state, mp = getMe();
      if (s.phase !== 'playing' || E.current(s) !== mp) { toast('Warte, bis du dran bist'); Snd.play('error'); break; }
      if (s.autoDraw) break;
      act({ type: 'draw' }); break;
    }
    case 'pass': act({ type: 'pass' }); break;
    case 'onu': act({ type: 'onu' }); break;
    case 'emote': S.emoteOpen = !S.emoteOpen; renderGame(); break;
    case 'rules': openRules(); break;
    case 'handAll': S.showAll = !S.showAll; renderGame(); break;
  }
}

async function onCardClick(id, el) {
  Snd.init();
  const s = S.state, mp = getMe(); if (!s || !mp) return;
  const c = mp.hand.find(x => x.i === id); if (!c) return;
  const myTurn = s.phase === 'playing' && E.current(s) === mp;
  const jump = !myTurn && E.canJumpIn(s, c);
  if (!(myTurn && E.canPlay(s, c)) && !jump) {
    el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 300); Snd.play('error');
    if (!myTurn && s.phase === 'playing') toast('Warte, bis du dran bist');
    else if (s.pending) toast(`Nur Konter-Karten auf +${s.pending} – oder ziehen`);
    return;
  }
  const a = { type: 'play', card: id };
  const last = mp.hand.length === 1;
  const rect = el.getBoundingClientRect();
  if (jump) a.top = s.discard[s.discard.length - 1].i;
  if (!c.c && c.t !== 'shield') { a.color = await pickColor(); if (!a.color) return; }
  if (E.needsTarget(c, s.settings) && !last) { a.target = await pickTarget(c); if (!a.target) return; }
  if (c.t === 'swap' && !last) { a.give = await pickGive(c); if (a.give == null) return; }
  S.flyFrom = { id, rect };
  act(a);
}
function pickColor() {
  return ask(`<h2>Farbe wählen</h2><div class="color-pick">${E.COLORS.map(c => `<button data-v="${c}" data-str="1" style="background:var(--${c})">${E.COLOR_NAMES[c]}</button>`).join('')}</div><button class="btn btn-alt btn-sm" style="margin-top:14px" data-v="">Abbrechen</button>`, 'pick');
}
function pickTarget(c) {
  const s = S.state;
  const title = { xray: 'Wessen Hand röntgen?', swap: 'Mit wem eine Karte tauschen?', steal: 'Von wem musst du 2 Karten nehmen?' }[c.t] || 'Mit wem die Hand tauschen?';
  const opps = s.players.filter(p => p.id !== me.id);
  return ask(`<h2>${title}</h2><div class="target-pick">${opps.map(p => `<button data-v="${esc(p.id)}" data-str="1"><div class="av">${esc(p.avatar)}</div>${esc(p.name)}<small>${p.hand.length} Karten</small></button>`).join('')}</div><button class="btn btn-alt btn-sm" style="margin-top:14px" data-v="">Abbrechen</button>`, 'pick');
}
function pickGive(c) {
  const mp = getMe();
  const rest = sortHand(mp.hand.filter(x => x.i !== c.i));
  return ask(`<h2>Welche Karte gibst du ab?</h2><p class="set-note">Du bekommst dafür eine zufällige Karte zurück.</p><div class="card-pick">${rest.map(x => `<button data-v="${x.i}" aria-label="${esc(cardName(x))} abgeben">${cardHTML(x)}</button>`).join('')}</div><button class="btn btn-alt btn-sm" style="margin-top:14px" data-v="">Abbrechen</button>`, 'pick');
}
function openRules() {
  const st = S.state.settings;
  const on = [];
  on.push(`Zugzeit: ${st.timer} Sek. Läuft sie ab und du hättest legen können → du setzt aus.`);
  on.push('Nach dem Ziehen darfst du die gezogene Karte sofort legen, wenn sie passt.');
  on.push(`Bei 2 Karten auf deinem Zug (oder mit 1 Karte) ONU drücken – sonst können dich andere erwischen (+2).`);
  on.push(st.scoring === 'classic' ? 'Punkte: Sieger der Runde bekommt die Kartenwerte der anderen. Meiste Punkte gewinnt.' : 'Punkte: Jeder bekommt seine Restkarten als Strafpunkte. Wenigste Punkte gewinnt.');
  on.push('Kartenwerte: Zahl = Wert, Aktion/Chaos = 20, Farbwahl/+4 = 50, +10 = 100.');
  on.push(st.stackMix ? 'Stapeln: +2 und +4 dürfen gemischt gestapelt werden.' : 'Stapeln: +2 auf +2 und +4 auf +4. Gemischt geht nicht.');
  on.push('Erwischen geht ab 1 Sek nach der vorletzten Karte – bis der nächste Spieler seinen Zug beendet hat.');
  on.push('Nach einer Strafe (+2/+4/+10) beginnt dein Zug: legen, oder normal ziehen wenn nichts passt.');
  on.push(st.drawUntil ? 'Zeit abgelaufen und nichts passt: 2 Strafkarten – passt dann noch nichts, wird weitergezogen bis etwas passt.' : 'Zeit abgelaufen und nichts passt: 2 Karten statt 1 – passt eine, darfst du sie legen.');
  if (st.jumpIn) on.push('Jump-In geht nur, bis der nächste Spieler eine Karte gelegt hat.');
  if (st.sevenZero) on.push('7: Hand mit einem Spieler tauschen. 0: Alle Hände wandern in Spielrichtung weiter.');
  if (st.jumpIn) on.push('Jump-In: Exakt gleiche Karte (Farbe + Wert) jederzeit reinwerfen.');
  if (st.drawUntil) on.push('Ziehen bis spielbar ist an.');
  const sp = st.specials ? Object.entries(E.SPECIALS).filter(([k]) => st.special[k]).map(([k, v]) => `<li><b>${v.name}:</b> ${v.desc}</li>`).join('') : '';
  openModal(`<h2>Regeln dieser Runde</h2><ul class="rules-list">${on.map(x => `<li>${x}</li>`).join('')}${sp}</ul><button class="btn" data-v="">Alles klar</button>`, 'rules');
}
function sendEmote(e) {
  S.emoteOpen = false; renderGame();
  if (Date.now() - S.emoteAt < 900) return;
  S.emoteAt = Date.now();
  S.net?.send({ k: 'emote', id: me.id, e });
  showBubble(me.id, e);
}

// ================= ANIMATION / EFFEKTE =================
function anchorRect(id) {
  if (id === me.id) { const a = $('#mebar .av'); return a?.getBoundingClientRect(); }
  const a = $(`[data-seat="${CSS.escape(id)}"] .av`); return a?.getBoundingClientRect();
}
function showBubble(id, txt, cls = '') {
  const r = anchorRect(id); if (!r) return;
  const b = document.createElement('div'); b.className = 'bubble ' + cls; b.textContent = txt;
  b.style.left = (r.left + r.width / 2) + 'px'; b.style.top = (r.top - 10) + 'px';
  document.body.appendChild(b); setTimeout(() => b.remove(), 2000);
  if (!cls) Snd.play('pop');
}
function fly(from, to, html, { delay = 0, dur = 420, rot = -18, onEnd } = {}) {
  if (!from || !to) { onEnd?.(); return; }
  const el = document.createElement('div'); el.className = 'flyer'; el.innerHTML = html;
  Object.assign(el.style, { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: to.height + 'px' });
  el.style.setProperty('--cw', to.width + 'px');
  document.body.appendChild(el);
  const dx = (from.left + from.width / 2) - (to.left + to.width / 2), dy = (from.top + from.height / 2) - (to.top + to.height / 2);
  const sc = Math.max(.25, from.width / to.width);
  const an = el.animate([{ transform: `translate(${dx}px,${dy}px) scale(${sc}) rotate(${rot}deg)` }, { transform: 'none' }], { duration: dur, delay, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'both' });
  an.onfinish = () => { el.remove(); onEnd?.(); };
}
const seatCardRect = r => r && ({ left: r.left + r.width / 2 - 16, top: r.top + r.height / 2 - 23, width: 32, height: 46 });

function runFx(items) {
  const s = S.state;
  for (const it of items) {
    const nm = id => id === me.id ? 'Du' : pname(id);
    switch (it.type) {
      case 'deal': dealAnim(); break;
      case 'play': {
        const top = $('#pile .top');
        let from = null;
        if (it.id === me.id && S.flyFrom?.id === it.card.i) from = S.flyFrom.rect;
        else from = seatCardRect(anchorRect(it.id));
        if (top && from) { top.style.opacity = 0; fly(from, top.getBoundingClientRect(), cardHTML(it.card), { onEnd: () => { top.style.opacity = ''; } }); }
        S.flyFrom = null;
        if (it.card.t in { d2: 1, w4: 1, w10: 1 }) Snd.play('plus', s.pending || 2);
        else if (SPECIAL_T.has(it.card.t)) Snd.play('special');
        else Snd.play('play');
        if (!it.card.c && it.card.t !== 'w10' && it.card.t !== 'shield') toast(`${nm(it.id)} ${it.id === me.id ? 'wählst' : 'wählt'} ${E.COLOR_NAMES[it.color]}`, 1600);
        if (it.card.t === 'w10') toast(`💥 +10! ${nm(it.id)} ${it.id === me.id ? 'wählst' : 'wählt'} ${E.COLOR_NAMES[it.color]}`, 2200);
        break;
      }
      case 'draw': {
        const deck = $('#center .deck')?.getBoundingClientRect();
        const k = Math.min(it.n, 6);
        let to;
        if (it.id === me.id) { const h = $('#hand'); const lc = h?.lastElementChild; to = (lc || h)?.getBoundingClientRect(); }
        else to = seatCardRect(anchorRect(it.id));
        for (let i = 0; i < k; i++) fly(deck, to, backHTML(), { delay: i * 90, dur: 380, rot: 10 });
        Snd.play('draw');
        if (it.penalty && it.n >= 2) toast(`${nm(it.id)} ${it.id === me.id ? 'ziehst' : 'zieht'} ${it.n} Karten`, 2000);
        break;
      }
      case 'onu': Snd.play('onu'); showBubble(it.id, 'ONU!', 'onu'); break;
      case 'catch': Snd.play('catch'); toast(`${nm(it.id)} ${it.id === me.id ? 'hast' : 'hat'} ${it.target === me.id ? 'dich' : pname(it.target)} erwischt! +2`, 2600); break;
      case 'turn': if (it.id === me.id) { Snd.play('turn'); navigator.vibrate?.(50); } break;
      case 'skipped': toast(`${nm(it.id)} ${it.id === me.id ? 'setzt' : 'setzt'} aus`, 1500); break;
      case 'reverse': toast('Richtungswechsel!', 1500); break;
      case 'mirror': Snd.play('mirror'); toast(`🪞 ${nm(it.id)} ${it.id === me.id ? 'spiegelst' : 'spiegelt'} +${it.n} zurück zu ${it.to === me.id ? 'dir' : pname(it.to)}!`, 2600); break;
      case 'shield': Snd.play('shield'); toast(`🛡️ ${nm(it.id)} ${it.id === me.id ? 'blockst' : 'blockt'} +${it.n}!`, 2400); break;
      case 'bomb': Snd.play('bomb'); { const t = $('#table'); t.classList.remove('boom'); void t.offsetWidth; t.classList.add('boom'); } toast(`💣 Bombe von ${nm(it.id)}: alle anderen ziehen 1!`, 2400); break;
      case 'xray':
        if (it.id === me.id) showXray(it.target, it.hand);
        else toast(`👁️ ${nm(it.id)} röntgt ${it.target === me.id ? 'dich' : pname(it.target)}!`, 2200);
        break;
      case 'swap': toast(`🔄 ${nm(it.id)} ${it.id === me.id ? 'tauschst' : 'tauscht'} eine Karte mit ${it.target === me.id ? 'dir' : pname(it.target)}`, 2400); break;
      case 'steal': toast(`😬 Gier! ${nm(it.id)} ${it.id === me.id ? 'musst' : 'muss'} ${it.n || 2} Karten von ${it.target === me.id ? 'dir' : pname(it.target)} nehmen`, 2600); break;
      case 'joined': toast(`${it.name} ist dem Spiel beigetreten`, 2200); break;
      case 'seven': toast(`${nm(it.id)} ${it.id === me.id ? 'tauschst' : 'tauscht'} die Hand mit ${it.target === me.id ? 'dir' : pname(it.target)}!`, 2600); Snd.play('special'); break;
      case 'zero': toast('Alle Hände wandern weiter!', 2400); Snd.play('special'); break;
      case 'jump': toast(`⚡ Jump-In von ${nm(it.id)}!`, 1800); Snd.play('special'); break;
      case 'timeout': if (it.id === me.id) toast('Zeit abgelaufen!', 1800); break;
      case 'yourTurnNow': if (it.id === me.id) toast('Strafe gezogen – jetzt dein Zug: legen oder ziehen', 2600); break;
      case 'canPlayDrawn': if (it.id === me.id) toast('Du kannst noch eine Karte legen!', 2200); break;
      case 'reshuffle': toast('Ablagestapel wird neu gemischt', 1600); break;
      case 'roundEnd': Snd.play('win'); if (it.final || it.id === me.id) confetti(); break;
      case 'left': toast(`${it.name} hat das Spiel verlassen`, 2200); break;
    }
  }
}
function showXray(tid, hand) {
  const p = pl(tid);
  openModal(`<h2>👁️ Hand von ${esc(p?.name)}</h2><div class="xray-hand">${sortHand(hand).map(c => cardHTML(c)).join('')}</div><p class="set-note" id="xrayT">3</p>`, 'xray');
  let t = 3; const iv = setInterval(() => { t--; const el = $('#xrayT'); if (el) el.textContent = t; if (t <= 0) { clearInterval(iv); if (S.modalKind === 'xray') { closeModal(); renderResults(); } } }, 1000);
}
function dealAnim() {
  const s = S.state; const deck = $('#center .deck'); if (!deck) return;
  const from = deck.getBoundingClientRect();
  const n = s.players.length, sc = s.settings.startCards, total = sc * n;
  const step = Math.max(25, Math.min(90, (s.dealUntil - hostNow() - 600) / total));
  const handEls = $$('#hand .card');
  handEls.forEach(e => e.classList.add('dealhide'));
  Snd.play('deal');
  let k = 0;
  for (let r = 0; r < sc; r++) for (let j = 0; j < n; j++) {
    const p = s.players[(s.turn + j) % n], delay = (k++) * step;
    if (p.id === me.id) {
      const el = handEls[r];
      if (!el) continue;
      setTimeout(() => { fly(from, el.getBoundingClientRect(), backHTML(), { dur: 320, rot: 30, onEnd: () => el.classList.remove('dealhide') }); Snd.play('deal'); }, delay);
    } else {
      const to = seatCardRect(anchorRect(p.id));
      setTimeout(() => fly(from, to, backHTML(), { dur: 320, rot: -30 }), delay);
    }
  }
  setTimeout(() => handEls.forEach(e => e.classList.remove('dealhide')), k * step + 600);
}
function confetti() {
  const cols = ['var(--r)', 'var(--y)', 'var(--g)', 'var(--b)'];
  for (let i = 0; i < 70; i++) {
    const c = document.createElement('div'); c.className = 'confetti';
    c.style.left = rnd(100) + 'vw'; c.style.background = cols[i % 4];
    c.style.animationDuration = (1.8 + Math.random() * 1.8) + 's'; c.style.animationDelay = Math.random() * .6 + 's';
    document.body.appendChild(c); setTimeout(() => c.remove(), 4500);
  }
}

// ================= TIMER-SCHLEIFE =================
setInterval(() => {
  const s = S.state;
  if (!s || s.phase === 'lobby' || $('#game').hidden) return;
  if (catchKey() !== S.catchKey) renderGame();
  if (s.phase !== 'playing') return;
  const cur = E.current(s), rem = Math.max(0, s.turnEndsAt - hostNow());
  const total = (cur.conn || cur.bot ? s.settings.timer : Math.min(4, s.settings.timer)) * 1000;
  const frac = Math.max(0, Math.min(1, rem / total)), red = rem <= 3000;
  const fg = $('.seat.turn .fg');
  if (fg) { fg.setAttribute('stroke-dashoffset', String(100 * (1 - frac))); fg.classList.toggle('red', red); }
  const bar = $('#mytbar');
  const mine = cur.id === me.id;
  if (bar) { bar.style.width = mine ? (frac * 100) + '%' : '0%'; bar.classList.toggle('red', red); }
  if (mine) {
    const sec = Math.ceil(rem / 1000);
    if (sec !== S.lastTickSec) { S.lastTickSec = sec; if (sec <= 3 && sec > 0) Snd.play('tickRed'); }
  }
}, 100);

// ================= ÖFFENTLICHE LOBBYS =================
async function findPublic(ms) {
  const map = new Map();
  let net;
  try { net = await makeNet('public', m => { if (m?.k === 'ann' && typeof m.code === 'string') map.set(m.code, m); }, true); }
  catch { return []; }
  net.send({ k: 'who' }); setTimeout(() => net.send({ k: 'who' }), 700);
  await new Promise(r => setTimeout(r, ms));
  net.close();
  return [...map.values()].filter(l => Date.now() - (l.ts || 0) < 60000);
}
async function quickMatch() {
  if (!needName()) return;
  Snd.init();
  openModal(`<div class="spinner" style="margin:8px auto 14px"></div><h2>Suche offene Lobby…</h2><button class="btn btn-alt btn-sm" data-v="">Abbrechen</button>`, 'search');
  const found = await findPublic(2000);
  if (S.modalKind !== 'search') return; // abgebrochen
  closeModal();
  // schon besuchte Lobbys kommen erst wieder dran, wenn alle anderen durch sind
  const seen = LS.get('qmSeen', {});
  for (const k in seen) if (Date.now() - seen[k] > 3600e3) delete seen[k];
  const open = found.filter(l => l.n < E.MAX_PLAYERS)
    .sort((a, b) => (seen[a.code] || 0) - (seen[b.code] || 0)
      || (a.phase === 'lobby' ? 0 : 1) - (b.phase === 'lobby' ? 0 : 1) || b.n - a.n);
  if (open.length) {
    seen[open[0].code] = Date.now(); LS.set('qmSeen', seen);
    toast(`Lobby von ${open[0].host || '?'} gefunden`); return connect(open[0].code, false);
  }
  const v = await ask(`<h2>Keine offene Lobby gefunden</h2><p class="set-note">Erstell eine öffentliche Lobby – andere finden dich dann über „Schnelles Spiel“.</p><div class="modal-actions"><button class="btn btn-big" data-v="create" data-str="1">Öffentliche Lobby erstellen</button><button class="btn btn-alt" data-v="again" data-str="1">Nochmal suchen</button><button class="btn btn-alt btn-sm" data-v="">Abbrechen</button></div>`, 'confirm');
  if (v === 'create') connect(genCode(), true, { public: true });
  else if (v === 'again') quickMatch();
}
async function syncPublic() {
  const want = S.isHost && S.state?.settings.public;
  if (!want) { if (S.pub) { S.pub.close(); S.pub = null; } return; }
  if (S.pub || S.pubConnecting) return;
  S.pubConnecting = true;
  try { S.pub = await makeNet('public', m => { if (m?.k === 'who') announce(); }, true); } catch {}
  S.pubConnecting = false;
  if (!(S.isHost && S.state?.settings.public) && S.pub) { S.pub.close(); S.pub = null; return; }
  announce();
}
// Host 5 Min ohne Klick/Taste = AFK -> Lobby wird bei „Schnelles Spiel“ nicht angeboten
let lastInput = Date.now();
for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => { const was = Date.now() - lastInput > 300e3; lastInput = Date.now(); if (was) announce(); }, true);
function announce() {
  const s = S.state;
  if (!S.pub || !s || !S.isHost || !s.settings.public) return;
  if (Date.now() - lastInput > 300e3) return;
  S.pubAt = Date.now();
  S.pub.send({ k: 'ann', code: s.code, host: getMe()?.name || me.name, n: s.players.length, phase: s.phase, ts: Date.now() });
}

// ================= CHAT =================
const Chat = { el: null, list: [], open: false, unread: 0, peekT: null, muted: new Set(LS.get('muted', [])) };
function toggleMute(id) {
  if (Chat.muted.has(id)) Chat.muted.delete(id); else Chat.muted.add(id);
  LS.set('muted', [...Chat.muted]); renderChat();
}
function chatEl() {
  if (Chat.el) return Chat.el;
  const el = document.createElement('div');
  el.id = 'chat'; el.className = 'chat';
  el.innerHTML = `
    <button class="chat-fab" data-chat="toggle" aria-label="Chat öffnen">${svg(UI.chat)}<span class="chat-badge" hidden></span></button>
    <button class="chat-peek" data-chat="toggle" hidden></button>
    <div class="chat-panel">
      <div class="chat-head"><b>Chat</b><button class="chat-x" data-chat="close" aria-label="Chat schließen">${svg(UI.x)}</button></div>
      <div class="chat-log" aria-live="polite"></div>
      <form class="chat-form"><label class="sr" for="chatInput">Nachricht</label><input id="chatInput" class="inp" maxlength="200" placeholder="Nachricht schreiben…" autocomplete="off" enterkeyhint="send"><button class="btn btn-sm" type="submit">Senden</button></form>
    </div>`;
  el.addEventListener('click', e => {
    const mu = e.target.closest('[data-mute]'); if (mu) { toggleMute(mu.dataset.mute); return; }
    if (e.target.closest('[data-unmute-all]')) { const ids = new Set(Chat.list.map(m => m.id)); ids.forEach(id => Chat.muted.delete(id)); LS.set('muted', [...Chat.muted]); renderChat(); return; }
    const b = e.target.closest('[data-chat]'); if (!b) return;
    setChatOpen(b.dataset.chat === 'toggle' ? !Chat.open : false);
  });
  el.querySelector('form').addEventListener('submit', e => { e.preventDefault(); const i = el.querySelector('#chatInput'); if (sendChat(i.value)) i.value = ''; });
  Chat.el = el;
  return el;
}
function mountChat(mode) {
  const el = chatEl();
  if (!mode) { el.remove(); return; }
  el.classList.toggle('docked', mode === 'dock'); el.classList.toggle('floating', mode === 'float');
  if (mode === 'dock') { const slot = $('#chatSlot'); if (slot && el.parentNode !== slot) slot.appendChild(el); }
  else if (el.parentNode !== document.body) document.body.appendChild(el);
  renderChat();
}
function setChatOpen(o) {
  Chat.open = o; if (o) Chat.unread = 0;
  const p = Chat.el?.querySelector('.chat-peek'); if (p && o) p.hidden = true;
  renderChatChrome();
  if (o) { scrollChat(); if (innerWidth > 700) setTimeout(() => $('#chatInput')?.focus(), 30); }
}
function renderChatChrome() {
  const el = Chat.el; if (!el) return;
  el.classList.toggle('open', Chat.open);
  const b = el.querySelector('.chat-badge');
  b.hidden = !Chat.unread; b.textContent = Chat.unread > 9 ? '9+' : Chat.unread;
}
function scrollChat() { const l = Chat.el?.querySelector('.chat-log'); if (l) l.scrollTop = l.scrollHeight; }
function renderChat() {
  const el = Chat.el; if (!el) return;
  const vis = Chat.list.filter(m => !Chat.muted.has(m.id));
  const mutedHere = new Set(Chat.list.filter(m => Chat.muted.has(m.id)).map(m => m.id)).size;
  el.querySelector('.chat-log').innerHTML = (vis.length
    ? vis.map(m => `<div class="msg ${m.id === me.id ? 'mine' : ''}"><span class="who">${esc(m.av)} ${esc(m.name)}${m.id !== me.id ? ` <button class="mute" data-mute="${esc(m.id)}" aria-label="${esc(m.name)} stummschalten" title="Stummschalten">stumm</button>` : ''}</span><span class="txt">${esc(m.t)}</span></div>`).join('')
    : '<p class="chat-empty">Noch keine Nachrichten – sag Hallo!</p>')
    + (mutedHere ? `<button class="unmute" data-unmute-all>${mutedHere} stummgeschaltet · aufheben</button>` : '');
  scrollChat(); renderChatChrome();
}
function sendChat(t) {
  t = String(t || '').trim().slice(0, 200);
  if (!t || !S.net || !S.state?.settings.chat) return false;
  if (Date.now() - (S.chatAt || 0) < 700) { toast('Nicht so schnell'); return false; }
  S.chatAt = Date.now();
  const mp = getMe();
  const m = { k: 'chat', id: me.id, name: mp?.name || me.name, av: mp?.avatar || me.avatar, t, ts: Date.now() };
  S.net.send(m); addChat(m, true);
  return true;
}
function addChat(m, own = false) {
  if (!m || typeof m.t !== 'string') return;
  const key = m.id + ':' + m.ts;
  if (Chat.list.some(x => x.id + ':' + x.ts === key)) return;
  Chat.list.push({ id: String(m.id), name: E.clean(m.name), av: String(m.av || '').slice(0, 8), t: E.filterText(m.t.slice(0, 200)), ts: +m.ts || Date.now() });
  if (Chat.list.length > 60) Chat.list.shift();
  if (S.code) LS.set('chat.' + S.code, Chat.list);
  if (!own && !Chat.muted.has(String(m.id))) {
    Snd.play('pop');
    if (Chat.el?.classList.contains('floating') && !Chat.open) {
      Chat.unread++;
      const p = Chat.el.querySelector('.chat-peek');
      p.innerHTML = `<b>${esc(E.clean(m.name))}:</b> ${esc(E.filterText(m.t))}`; p.hidden = false;
      clearTimeout(Chat.peekT); Chat.peekT = setTimeout(() => { p.hidden = true; }, 4500);
    }
  }
  renderChat();
}

// ================= START =================
setTheme(LS.get('theme', 'cartoon'));
initMenu();
