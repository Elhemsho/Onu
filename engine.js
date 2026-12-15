// ONU – Spiellogik (rein, kein DOM). Läuft beim Host; Clients nutzen nur Helfer.
export const COLORS = ['r', 'y', 'g', 'b'];
export const COLOR_NAMES = { r: 'Rot', y: 'Gelb', g: 'Grün', b: 'Blau' };
export const MAX_PLAYERS = 8;

export const SPECIALS = {
  mirror: { name: 'Spiegel', desc: 'Nur in passender Farbe. Schickt eine Zieh-Strafe (+2/+4/+10) an den Absender zurück.' },
  shield: { name: 'Schild', desc: 'Schwarz: immer legbar. Blockt eine Zieh-Strafe, die Farbe bleibt wie vorher.' },
  bomb:   { name: 'Bombe', desc: 'Alle anderen ziehen 1 Karte.' },
  xray:   { name: 'Röntgen', desc: 'Wähle einen Gegner und sieh 3 Sek. seine Hand.' },
  swap:   { name: 'Tausch', desc: 'Gib eine deiner Karten ab und nimm eine zufällige vom Gegner.' },
  steal:  { name: 'Gier', desc: 'Du musst 2 zufällige Karten von einem Gegner nehmen – meist schlecht für dich, gut für ihn.' },
  w10:    { name: '+10', desc: 'Nur 1× im Deck. Farbe wählen, der Nächste zieht 10.' },
};

export const DEFAULT_SETTINGS = {
  timer: 15, startCards: 7, rounds: 1,
  stackMix: false, sevenZero: false, jumpIn: false, drawUntil: false,
  specials: false,
  special: { mirror: true, shield: true, bomb: true, xray: true, swap: true, steal: true, w10: true },
  bots: 0, scoring: 'minus', preChaos: null, public: false, chat: true,
};

const DRAW_N = { d2: 2, w4: 4, w10: 10 };
const TARGET_T = new Set(['xray', 'swap', 'steal']);
const BOT_NAMES = ['Kalle', 'Mia', 'Otto', 'Lotte', 'Ede', 'Frieda', 'Paul'];
const BOT_AVATARS = ['🤖', '👾', '🦾', '🛸', '🎲', '🧩', '🪐'];

// ---------- Wortfilter (Chat + Namen) ----------
const BAD_LONG = ['arschloch', 'wichser', 'wixxer', 'hurensohn', 'fotze', 'schlampe', 'missgeburt', 'schwuchtel', 'kanake',
  'neger', 'motherfucker', 'fuck', 'bitch', 'cunt', 'nigger', 'nigga', 'faggot', 'retard', 'asshole', 'whore', 'slut',
  'pussy', 'ficken', 'fick', 'verpiss', 'bastard', 'mongo'];
const BAD_SHORT = ['fag', 'dick', 'hure', 'spast', 'spasti', 'wixer'];
const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' };
export function filterText(t) {
  let out = String(t || '');
  out = out.replace(/(https?:\/\/|www\.)\S+/gi, '[Link entfernt]')
    .replace(/\b[\w-]+\.(com|de|net|org|io|gg|ru|xyz|ly|me|tk|app|link|co)\b\S*/gi, '[Link entfernt]');
  const norm = out.toLowerCase().replace(/[013457@$!]/g, c => LEET[c]);
  const mask = new Array(out.length).fill(false);
  for (const w of BAD_LONG) { let i = norm.indexOf(w); while (i >= 0) { for (let k = 0; k < w.length; k++) mask[i + k] = true; i = norm.indexOf(w, i + 1); } }
  for (const w of BAD_SHORT) { const re = new RegExp('(^|[^a-zäöü])' + w + '(?=$|[^a-zäöü])', 'g'); let m; while ((m = re.exec(norm))) { const st = m.index + m[1].length; for (let k = 0; k < w.length; k++) mask[st + k] = true; } }
  return [...out].map((c, i) => mask[i] ? '*' : c).join('');
}
export const clean = n => filterText(String(n || '').replace(/[<>&"]/g, '').trim()).slice(0, 16) || 'Spieler';
export const needsTarget = (c, st) => TARGET_T.has(c.t) || (st.sevenZero && c.t === 'num' && c.v === 7);
export const points = c => c.t === 'num' ? c.v : c.t === 'w10' ? 100 : (c.c ? 20 : 50);
const rand = n => Math.floor(Math.random() * n);
const mod = (a, n) => ((a % n) + n) % n;
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function mkPlayer(p) {
  return { id: p.id, name: clean(p.name), avatar: String(p.avatar || '🦊').slice(0, 8), bot: !!p.bot,
    conn: true, hand: [], score: 0, onu: false, oneAt: 0 };
}

export function newLobby(code, host) {
  return { code, hostId: host.id, phase: 'lobby', settings: structuredClone(DEFAULT_SETTINGS),
    players: [mkPlayer(host)], banned: [], round: 0, nid: 1, v: 0, turnId: 0,
    draw: [], discard: [], color: null, dir: 1, turn: 0, pending: 0, pendType: null, pendFrom: null,
    hasDrawn: false, turnEndsAt: 0, dealUntil: 0, results: null, ev: { seq: 0, items: [] } };
}

function emit(s, item) {
  if (s.ev.open !== s.v) s.ev = { seq: s.ev.seq + 1, items: [], open: s.v };
  s.ev.items.push(item);
}

function sanitize(x) {
  const d = DEFAULT_SETTINGS, n = (v, lo, hi, def) => Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : def;
  const sp = {};
  for (const k of Object.keys(d.special)) sp[k] = x?.special ? !!x.special[k] : d.special[k];
  return {
    timer: n(x?.timer, 5, 60, d.timer), startCards: n(x?.startCards, 3, 20, d.startCards), rounds: n(x?.rounds, 1, 20, d.rounds),
    stackMix: !!x?.stackMix, sevenZero: !!x?.sevenZero, jumpIn: !!x?.jumpIn, drawUntil: !!x?.drawUntil,
    specials: !!x?.specials, special: sp, bots: n(x?.bots, 0, 7, 0), public: !!x?.public, chat: x?.chat !== false,
    scoring: x?.scoring === 'classic' ? 'classic' : 'minus',
    preChaos: x?.preChaos ? { stackMix: !!x.preChaos.stackMix, sevenZero: !!x.preChaos.sevenZero, jumpIn: !!x.preChaos.jumpIn, drawUntil: !!x.preChaos.drawUntil } : null,
  };
}

// ---------- Deck ----------
function buildDeck(s) {
  const st = s.settings, d = [];
  const mk = (c, t, v) => d.push({ i: s.nid++, c, t, v });
  const one = () => {
    for (const c of COLORS) {
      mk(c, 'num', 0);
      for (let v = 1; v <= 9; v++) { mk(c, 'num', v); mk(c, 'num', v); }
      for (const t of ['skip', 'rev', 'd2']) { mk(c, t); mk(c, t); }
    }
    for (let k = 0; k < 4; k++) { mk(null, 'wild'); mk(null, 'w4'); }
    if (st.specials) for (const t of ['mirror', 'shield', 'bomb', 'xray', 'swap', 'steal']) if (st.special[t]) for (const c of COLORS) {
      mk(t === 'shield' ? null : c, t); // Schild ist schwarz
      mk(COLORS[rand(4)], 'num', 1 + rand(9)); // pro Chaos-Karte eine Zahl extra
    }
  };
  one(); // offizielles Deck: 108 Karten (+ Chaos-Karten)
  // nur wenn zum Austeilen nicht genug Karten da sind: zweites komplettes Deck
  while (d.length < s.players.length * st.startCards + 20) one();
  if (st.specials && st.special.w10) { mk(null, 'w10'); mk(COLORS[rand(4)], 'num', 1 + rand(9)); } // genau 1×
  return shuffle(d);
}

// ---------- Regeln ----------
export function canPlay(s, c) {
  const top = s.discard[s.discard.length - 1];
  if (s.pending > 0) {
    if (c.t === 'shield') return true;
    if (c.t === 'mirror') return c.c === s.color || top.t === 'mirror';
    if (DRAW_N[c.t] === undefined) return false;
    // gleiche Strafe geht immer (+2 auf +2, +4 auf +4), gemischt nur mit Einstellung
    return c.t === s.pendType || s.settings.stackMix;
  }
  if (!c.c) return true;
  if (c.c === s.color) return true;
  if (c.t === 'num') return top.t === 'num' && top.v === c.v;
  return c.t === top.t;
}

export function canJumpIn(s, c) {
  const top = s.discard[s.discard.length - 1];
  // nur solange der Nächste noch keine Karte gelegt hat (Fenster = Zug direkt nach der Karte)
  return s.settings.jumpIn && s.phase === 'playing' && !s.pending && s.jumpTurn === s.turnId
    && c.c && top && c.c === top.c && c.t === top.t && c.v === top.v;
}

export const current = s => s.players[s.turn];

function refill(s) {
  if (s.draw.length || s.discard.length <= 1) return;
  const top = s.discard.pop();
  // +10 ist nach dem Ausspielen raus und kommt nicht zurück in den Stapel
  s.draw = shuffle(s.discard.filter(c => c.t !== 'w10')); s.discard = [top];
  emit(s, { type: 'reshuffle' });
}

function drawCards(s, p, n) {
  let k = 0;
  for (; k < n; k++) { refill(s); if (!s.draw.length) break; p.hand.push(s.draw.pop()); }
  if (k) p.onu = false;
  return k;
}

// Nur wer selbst auf 1 Karte gelegt hat, kann erwischt werden.
// Wer durch Tausch/7/0/... auf 1 Karte kommt, ist automatisch geschützt.
function syncOnu(s, now, byPlay = null) {
  for (const p of s.players) {
    if (p.hand.length === 1) {
      if (!p.oneAt) {
        p.oneAt = now;
        if (p.id === byPlay) p.oneTurn = s.turnId;
        else { p.oneTurn = -1; p.onu = true; }
      }
    }
    else { p.oneAt = 0; p.oneTurn = 0; if (p.hand.length >= 3 || !p.hand.length) p.onu = false; }
  }
}

function startTurn(s, idx, now) {
  s.turn = mod(idx, s.players.length);
  s.hasDrawn = false; s.turnId++; s.autoDraw = 0; s.autoCount = 0; s.afterPenalty = false;
  const p = s.players[s.turn];
  const secs = (p.conn || p.bot) ? s.settings.timer : Math.min(4, s.settings.timer);
  s.turnEndsAt = now + secs * 1000;
  emit(s, { type: 'turn', id: p.id });
}

function startRound(s, now) {
  s.round++;
  s.draw = buildDeck(s); s.discard = []; s.dir = 1;
  s.pending = 0; s.pendType = null; s.pendFrom = null; s.hasDrawn = false; s.results = null;
  for (const p of s.players) { p.hand = []; p.onu = false; p.oneAt = 0; }
  for (let k = 0; k < s.settings.startCards; k++) for (const p of s.players) p.hand.push(s.draw.pop());
  let idx = -1;
  for (let i = s.draw.length - 1; i >= 0; i--) if (s.draw[i].t === 'num') { idx = i; break; }
  const first = s.draw.splice(idx, 1)[0];
  s.discard.push(first); s.color = first.c;
  s.turn = rand(s.players.length); // zufälliger Startspieler
  s.phase = 'dealing'; s.jumpTurn = -1;
  s.dealUntil = now + Math.min(7000, s.settings.startCards * s.players.length * 70 + 1200);
  s.turnEndsAt = 0;
  emit(s, { type: 'deal' });
}

function startGame(s, now) {
  if (s.phase !== 'lobby' && s.phase !== 'gameEnd') return 'Spiel läuft schon';
  s.players = s.players.filter(p => !p.bot);
  const nb = Math.max(0, Math.min(s.settings.bots, MAX_PLAYERS - s.players.length));
  for (let k = 0; k < nb; k++) s.players.push(mkPlayer({ id: `bot${k}_${s.nid++}`, name: 'Bot ' + BOT_NAMES[k], avatar: BOT_AVATARS[k], bot: true }));
  if (s.players.length < 2) return 'Mindestens 2 Spieler (oder Bots) nötig';
  for (const p of s.players) p.score = 0;
  s.round = 0;
  startRound(s, now);
  return null;
}

function toLobby(s) {
  s.phase = 'lobby'; s.players = s.players.filter(p => !p.bot);
  for (const p of s.players) { p.hand = []; p.score = 0; p.onu = false; p.oneAt = 0; }
  s.results = null; s.round = 0; s.draw = []; s.discard = []; s.pending = 0; s.turnEndsAt = 0;
  emit(s, { type: 'lobby' });
}

function finishRound(s, w, now) {
  const list = s.players.map(p => ({ id: p.id, pts: p.hand.reduce((a, c) => a + points(c), 0), left: p.hand.length }));
  const gained = list.reduce((a, r) => a + r.pts, 0);
  if (s.settings.scoring === 'classic') w.score += gained;
  else for (const r of list) s.players.find(p => p.id === r.id).score += r.pts;
  s.phase = s.round >= s.settings.rounds ? 'gameEnd' : 'roundEnd';
  s.results = { winner: w.id, gained, list, mode: s.settings.scoring };
  s.turnEndsAt = 0; s.pending = 0; s.pendType = null; s.pendFrom = null;
  emit(s, { type: 'roundEnd', id: w.id, pts: gained, final: s.phase === 'gameEnd' });
}

function removePlayer(s, id, now) {
  const idx = s.players.findIndex(p => p.id === id);
  if (idx < 0) return;
  const [p] = s.players.splice(idx, 1);
  emit(s, { type: 'left', id, name: p.name });
  if (s.phase === 'lobby') return;
  if (s.players.length < 2 || !s.players.some(x => !x.bot)) { toLobby(s); return; }
  s.draw.unshift(...p.hand);
  if (s.phase !== 'playing' && s.phase !== 'dealing') { if (s.turn >= s.players.length) s.turn = 0; return; }
  if (idx < s.turn) s.turn--;
  else if (idx === s.turn) {
    if (s.phase === 'dealing') s.turn = mod(s.turn, s.players.length);
    else startTurn(s, s.dir === 1 ? idx : idx - 1, now);
  }
  s.turn = mod(s.turn, s.players.length);
}

export function setConn(s, id, conn, now) {
  const p = s.players.find(x => x.id === id);
  if (!p || p.conn === conn) return false;
  p.conn = conn;
  if (!conn && s.phase === 'playing' && current(s) === p) s.turnEndsAt = Math.min(s.turnEndsAt, now + 4000);
  return true;
}

// ---------- Aktionen ----------
function play(s, p, a, now) {
  if (s.phase !== 'playing' || !p) return 'Gerade nicht möglich';
  const ci = p.hand.findIndex(c => c.i === a.card);
  if (ci < 0) return 'Karte nicht gefunden';
  const card = p.hand[ci];
  let jump = false;
  if (current(s) !== p) {
    if (!canJumpIn(s, card)) return 'Nicht dein Zug';
    jump = true;
  } else if (!canPlay(s, card)) return 'Passt nicht';
  if (jump && a.top != null && a.top !== s.discard[s.discard.length - 1].i) return 'Zu spät für Jump-In';
  if (!card.c && card.t !== 'shield' && !COLORS.includes(a.color)) return 'Farbe wählen';
  const last = p.hand.length === 1;
  let target = null, give = null;
  if (needsTarget(card, s.settings) && !last) {
    target = s.players.find(x => x.id === a.target && x !== p);
    if (!target) return 'Ziel wählen';
  }
  if (card.t === 'swap' && !last) {
    give = p.hand.find(c => c.i === a.give && c !== card);
    if (!give) return 'Karte zum Tauschen wählen';
  }

  if (jump) { s.turn = s.players.indexOf(p); emit(s, { type: 'jump', id: p.id }); }
  p.hand.splice(ci, 1);
  s.discard.push(card);
  if (card.t !== 'shield') s.color = card.c || a.color; // Schild: Farbe bleibt
  s.hasDrawn = false;
  emit(s, { type: 'play', id: p.id, card, color: s.color, target: target?.id });
  if (!p.hand.length) { finishRound(s, p, now); return null; }
  const lenAfterPlay = p.hand.length;
  let handSwapped = false;

  const me = s.turn, n = s.players.length, next = () => startTurn(s, me + s.dir, now);
  switch (card.t) {
    case 'num':
      if (s.settings.sevenZero && card.v === 7 && target) {
        [p.hand, target.hand] = [target.hand, p.hand];
        p.onu = target.onu = false; p.oneAt = target.oneAt = 0; handSwapped = true;
        emit(s, { type: 'seven', id: p.id, target: target.id });
      } else if (s.settings.sevenZero && card.v === 0) {
        const hands = s.players.map(x => x.hand);
        s.players.forEach((x, i) => { x.hand = hands[mod(i - s.dir, n)]; x.onu = false; x.oneAt = 0; });
        handSwapped = true;
        emit(s, { type: 'zero', id: p.id });
      }
      next(); break;
    case 'skip':
      emit(s, { type: 'skipped', id: s.players[mod(me + s.dir, n)].id });
      startTurn(s, me + 2 * s.dir, now); break;
    case 'rev':
      s.dir *= -1; emit(s, { type: 'reverse', dir: s.dir });
      startTurn(s, n === 2 ? me : me + s.dir, now); break;
    case 'd2': case 'w4': case 'w10':
      s.pending += DRAW_N[card.t]; s.pendType = card.t; s.pendFrom = p.id;
      emit(s, { type: 'pending', n: s.pending });
      next(); break;
    case 'mirror': {
      const src = s.pending ? s.players.findIndex(x => x.id === s.pendFrom) : -1;
      if (src >= 0 && src !== me) {
        emit(s, { type: 'mirror', id: p.id, to: s.pendFrom, n: s.pending });
        s.pendFrom = p.id; startTurn(s, src, now);
      } else next();
      break;
    }
    case 'shield':
      if (s.pending) { emit(s, { type: 'shield', id: p.id, n: s.pending }); s.pending = 0; s.pendType = null; s.pendFrom = null; }
      next(); break;
    case 'bomb':
      for (const o of s.players) if (o !== p) drawCards(s, o, 1);
      emit(s, { type: 'bomb', id: p.id });
      next(); break;
    case 'xray':
      if (target) emit(s, { type: 'xray', id: p.id, target: target.id, hand: target.hand.map(c => ({ ...c })) });
      next(); break;
    case 'swap':
      if (target && give) {
        p.hand.splice(p.hand.indexOf(give), 1);
        const got = target.hand.length ? target.hand.splice(rand(target.hand.length), 1)[0] : null;
        if (got) p.hand.push(got);
        target.hand.push(give); target.onu = false;
        emit(s, { type: 'swap', id: p.id, target: target.id });
      }
      next(); break;
    case 'steal':
      if (target && target.hand.length) {
        let k = 0;
        for (; k < 2 && target.hand.length; k++) p.hand.push(target.hand.splice(rand(target.hand.length), 1)[0]);
        p.onu = false;
        emit(s, { type: 'steal', id: p.id, target: target.id, n: k });
      }
      next(); break;
    default: next();
  }
  s.jumpTurn = s.turnId; // Jump-In nur bis der Nächste gelegt hat
  syncOnu(s, now, lenAfterPlay === 1 && p.hand.length === 1 && !handSwapped ? p.id : null);
  return null;
}

// Strafe gezogen -> jetzt beginnt der eigentliche Zug (legen oder normal ziehen)
function penaltyDone(s, p, now) {
  s.hasDrawn = false; s.afterPenalty = true;
  s.turnEndsAt = now + ((p.conn || p.bot) ? s.settings.timer : Math.min(4, s.settings.timer)) * 1000;
  emit(s, { type: 'yourTurnNow', id: p.id });
}

// nach jedem Ziehen: passt etwas -> darf noch legen, sonst nächster
function afterDraw(s, p, now) {
  s.hasDrawn = true;
  if (p.hand.some(c => canPlay(s, c))) {
    s.turnEndsAt = Math.max(s.turnEndsAt, now + Math.min(10, s.settings.timer) * 1000);
    emit(s, { type: 'canPlayDrawn', id: p.id });
  } else startTurn(s, s.turn + s.dir, now);
}

function drawAct(s, p, now) {
  if (s.phase !== 'playing' || !p || current(s) !== p) return 'Nicht dein Zug';
  if (s.autoDraw) return 'Ziehe schon…';
  if (s.pending) {
    const n = drawCards(s, p, s.pending);
    emit(s, { type: 'draw', id: p.id, n, penalty: true });
    s.pending = 0; s.pendType = null; s.pendFrom = null;
    penaltyDone(s, p, now); syncOnu(s, now); return null;
  }
  if (s.hasDrawn) return 'Schon gezogen';
  const n = drawCards(s, p, 1);
  if (n) emit(s, { type: 'draw', id: p.id, n });
  if (n && s.settings.drawUntil && !p.hand.some(c => canPlay(s, c))) {
    // Ziehen bis spielbar: Karte für Karte über tick()
    s.hasDrawn = true; s.autoDraw = now + 450; s.autoCount = 1;
    s.turnEndsAt = Math.max(s.turnEndsAt, now + 5000);
  } else afterDraw(s, p, now);
  syncOnu(s, now);
  return null;
}

function autoDrawStep(s, now) {
  const p = current(s);
  const k = drawCards(s, p, 1);
  if (k) emit(s, { type: 'draw', id: p.id, n: 1 });
  if (!k || p.hand.some(c => canPlay(s, c)) || ++s.autoCount >= 40) { s.autoDraw = 0; s.autoCount = 0; afterDraw(s, p, now); }
  else { s.autoDraw = now + 450; s.turnEndsAt = Math.max(s.turnEndsAt, now + 5000); }
  syncOnu(s, now);
}

function timeout(s, now) {
  const p = current(s);
  emit(s, { type: 'timeout', id: p.id });
  if (s.pending) return drawAct(s, p, now);
  if (s.hasDrawn || p.hand.some(c => canPlay(s, c))) { startTurn(s, s.turn + s.dir, now); return; }
  // Zeit abgelaufen und nichts passt: statt 1 Karte gibt es 2
  const n = drawCards(s, p, 2);
  emit(s, { type: 'draw', id: p.id, n, penalty: true });
  if (n && s.settings.drawUntil && !p.hand.some(c => canPlay(s, c))) {
    // Ziehen bis spielbar: trotzdem weiterziehen, bis etwas passt
    s.hasDrawn = true; s.autoDraw = now + 450; s.autoCount = 1;
    s.turnEndsAt = Math.max(s.turnEndsAt, now + 5000);
  } else afterDraw(s, p, now);
  syncOnu(s, now);
}

// Mitspieler kommt in laufendes Spiel (z.B. nach Verlassen)
export function joinGame(s, m, now) {
  if (s.players.length >= MAX_PLAYERS) return 'Die Lobby ist voll (8/8)';
  const p = mkPlayer(m);
  if (s.phase === 'playing' || s.phase === 'dealing') drawCards(s, p, s.settings.startCards);
  if (s.settings.scoring !== 'classic') p.score = Math.max(0, ...s.players.map(x => x.score));
  s.players.push(p);
  emit(s, { type: 'joined', id: p.id, name: p.name });
  syncOnu(s, now);
  return null;
}

export function canCallOnu(s, p) {
  if (!p || s.phase !== 'playing' || p.onu) return false;
  return p.hand.length === 1 || (p.hand.length === 2 && current(s) === p);
}
// erwischbar: ab 1 Sek nach der vorletzten Karte, bis der Nächste seinen Zug beendet hat
export const catchable = (s, p, now) => s.phase === 'playing' && p.hand.length === 1 && !p.onu && p.oneAt && now - p.oneAt > 1000 && p.oneTurn === s.turnId;

export function apply(s, from, a, now) {
  const p = s.players.find(x => x.id === from);
  const host = from === s.hostId;
  switch (a?.type) {
    case 'profile':
      if (!p) return 'Unbekannt';
      p.name = clean(a.name); if (a.avatar) p.avatar = String(a.avatar).slice(0, 8);
      return null;
    case 'settings':
      if (!host) return 'Nur der Host darf das';
      if (s.phase !== 'lobby') return 'Nur in der Lobby';
      s.settings = sanitize(a.settings); return null;
    case 'start':
      if (!host) return 'Nur der Host darf starten';
      return startGame(s, now);
    case 'kick':
      if (!host || a.id === s.hostId) return 'Nicht erlaubt';
      s.banned.push(a.id); removePlayer(s, a.id, now); return null;
    case 'leave':
      if (!p) return null;
      if (from === s.hostId) {
        const nh = s.players.find(x => !x.bot && x.id !== from);
        if (nh) s.hostId = nh.id;
      }
      removePlayer(s, from, now); return null;
    case 'nextRound':
      if (!host || s.phase !== 'roundEnd') return 'Nicht erlaubt';
      startRound(s, now); return null;
    case 'toLobby':
      if (!host) return 'Nicht erlaubt';
      toLobby(s); return null;
    case 'play': return play(s, p, a, now);
    case 'draw': return drawAct(s, p, now);
    case 'pass':
      if (s.phase !== 'playing' || current(s) !== p || !s.hasDrawn || s.autoDraw) return 'Nicht möglich';
      startTurn(s, s.turn + s.dir, now); return null;
    case 'onu':
      if (!canCallOnu(s, p)) return 'Jetzt nicht';
      p.onu = true; emit(s, { type: 'onu', id: p.id }); return null;
    case 'catch': {
      const t = s.players.find(x => x.id === a.target);
      if (!p || !t || t === p) return 'Nicht möglich';
      if (now - (p.lastCatch || 0) < 1000) return 'Nicht so schnell!';
      p.lastCatch = now;
      if (!catchable(s, t, now)) return 'Zu spät';
      drawCards(s, t, 2); syncOnu(s, now);
      emit(s, { type: 'catch', id: p.id, target: t.id });
      return null;
    }
  }
  return 'Unbekannte Aktion';
}

export function tick(s, now) {
  if (s.phase === 'dealing' && now >= s.dealUntil) { s.phase = 'playing'; startTurn(s, s.turn, now); return true; }
  if (s.phase === 'playing' && s.autoDraw && now >= s.autoDraw) { autoDrawStep(s, now); return true; }
  if (s.phase === 'playing' && s.turnEndsAt && now >= s.turnEndsAt && !s.autoDraw) { timeout(s, now); return true; }
  return false;
}

// ---------- Bots ----------
export function botActions(s, bot) {
  const st = s.settings;
  const opts = bot.hand.filter(c => canPlay(s, c));
  if (!opts.length) return [{ type: s.hasDrawn ? 'pass' : 'draw' }];
  const n = s.players.length, nxt = s.players[mod(s.turn + s.dir, n)];
  const cnt = { r: 0, y: 0, g: 0, b: 0 };
  for (const c of bot.hand) if (c.c) cnt[c.c]++;
  const score = c => {
    if (s.pending) return c.t === 'mirror' ? 50 : c.t === 'shield' ? 40 : 30 + (DRAW_N[c.t] || 0);
    let v;
    if (c.t === 'num') v = 10 + c.v * 0.5;
    else if (c.t === 'skip' || c.t === 'rev' || c.t === 'd2') v = nxt.hand.length <= 2 ? 40 : 15;
    else if (c.t === 'wild') v = 2;
    else if (c.t === 'w4' || c.t === 'w10') v = nxt.hand.length <= 2 ? 45 : 3;
    else if (c.t === 'mirror' || c.t === 'shield') v = 1;
    else if (c.t === 'steal') v = 0;
    else v = 14;
    if (c.c) v += cnt[c.c] * 2;
    return v + Math.random() * 3;
  };
  opts.sort((a, b) => score(b) - score(a));
  const card = opts[0], acts = [];
  if (bot.hand.length === 2 && Math.random() < 0.85) acts.push({ type: 'onu' });
  const a = { type: 'play', card: card.i };
  if (!card.c) {
    const best = COLORS.slice().sort((x, y) => cnt[y] - cnt[x])[0];
    a.color = cnt[best] ? best : COLORS[rand(4)];
  }
  const others = s.players.filter(x => x !== bot);
  if (needsTarget(card, st) && bot.hand.length > 1) {
    const by = f => others.slice().sort((x, y) => f(x) - f(y))[0];
    if (card.t === 'steal') a.target = by(x => -x.hand.length).id;
    else if (card.t === 'num' || card.t === 'swap') a.target = by(x => x.hand.length).id;
    else a.target = others[rand(others.length)].id;
  }
  if (card.t === 'swap' && bot.hand.length > 1) {
    const rest = bot.hand.filter(c => c !== card).sort((x, y) => (y.t === 'num' ? y.v : -1) - (x.t === 'num' ? x.v : -1));
    a.give = rest[0].i;
  }
  acts.push(a);
  return acts;
}
