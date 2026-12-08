/* EZIQ — Classic Arena: real-player battles with public/private lobbies, 2–4 players and 2v2 team mode.
 * Lobby directory: broadcast channel "LOBBIES" (hosts announce public lobbies). Room traffic: channel "A<code>".
 * Host is authoritative for the roster/start; every client scores itself and broadcasts progress. */
(function () {
  const { esc, ico, empty } = EZ; const V = EZ.views = EZ.views || {}; const L = (i) => String.fromCharCode(65 + i);
  const GUESS_T = 1.0; let A = null;
  const mkLocal = (name) => { const bc = new BroadcastChannel('eziq-' + name); const o = { onmessage: null, postMessage: (m) => bc.postMessage(m), close: () => bc.close() }; bc.onmessage = (e) => o.onmessage && o.onmessage(e); return o; };
  const chan = (name) => (EZ.cloud && EZ.netChannel) ? EZ.netChannel(name) : mkLocal(name);
  const code6 = () => { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; return Array.from({ length: 6 }, () => a[Math.floor(Math.random() * a.length)]).join(''); };
  const S = () => EZ.battleApi.setup, MODES = () => EZ.battleApi.MODES;
  const meP = () => { const u = EZ.me(); return { pid: u.id + ':' + A.tab, uid: u.id, name: u.name, color: u.color, rating: u.rating }; };
  const send = (m) => { if (A && A.ch) { m.from = A.tab; try { A.ch.postMessage(m); } catch (e) { } } };
  const teamOf = (t) => A.L.players.filter(p => p.team === t);
  const snapshot = () => A.L;

  /* ---------- directory (browse public lobbies) ---------- */
  function dirOpen(onChange) {
    const ch = chan('LOBBIES'); const map = {}; let dead = false;
    const emit = () => { if (dead) return; const now = Date.now(); Object.keys(map).forEach(k => { if (now - map[k].seen > 9000) delete map[k]; }); onChange(Object.values(map)); };
    ch.onmessage = (ev) => { const m = ev.data; if (!m) return; if (m.t === 'ann') { map[m.l.code] = { ...m.l, seen: Date.now() }; emit(); } else if (m.t === 'gone') { delete map[m.code]; emit(); } };
    const who = () => { try { ch.postMessage({ t: 'who' }); } catch (e) { } }; who(); const iv = setInterval(() => { who(); emit(); }, 4000);
    return { list: () => Object.values(map), close: () => { dead = true; clearInterval(iv); try { ch.close(); } catch (e) { } } };
  }
  function announce() {
    if (!A || !A.host || !A.dir) return; const l = A.L;
    if (l.vis !== 'public' || l.state !== 'open') return A.dir.postMessage({ t: 'gone', code: A.code });
    A.dir.postMessage({ t: 'ann', l: { code: A.code, host: l.players[0].name, color: l.players[0].color, max: l.max, n: l.players.length, team: l.team, mode: l.mode, count: l.count, minutes: l.minutes, topics: EZ.battleApi.topicLabel(l.topics), rating: l.players[0].rating } });
  }

  /* ---------- create / join ---------- */
  function cleanup() { if (!A) return; A.timers.forEach(c => { clearInterval(c); clearTimeout(c); }); A.timers = []; try { if (A.host && A.dir) A.dir.postMessage({ t: 'gone', code: A.code }); } catch (e) { } [A.ch, A.dir].forEach(c => { try { c && c.close(); } catch (e) { } }); }
  function create(o) {
    if (A || EZ.battleApi.busy()) return EZ.ui.toast('Finish your current battle first.');
    if (!EZ.cloud && typeof BroadcastChannel === 'undefined') return EZ.ui.toast('Your browser does not support live lobbies.', 'bad');
    const st = S(); const team = !!o.team; const max = team ? 4 : Math.min(4, Math.max(2, o.max || 2));
    A = { code: o.code || code6(), host: true, tab: EZ.uid('t'), phase: 'lobby', timers: [], P: {}, qs: [], quick: !!o.quick };
    A.ch = chan('A' + A.code); A.dir = chan('LOBBIES'); A.pid = meP().pid;
    const me = meP(); me.team = team ? 'A' : null;
    A.L = { vis: o.vis === 'private' ? 'private' : 'public', max, team, mode: st.mode, topics: st.topics.slice(), count: st.count, minutes: st.minutes, state: 'open', players: [me] };
    wire(); announce(); A.timers.push(setInterval(() => { announce(); send({ t: 'lobby', L: snapshot() }); }, 3000)); hb(); EZ.go('/arena-play'); return A.code;
  }
  function join(code) {
    code = (code || '').trim().toUpperCase(); if (code.length !== 6) return EZ.ui.toast('Enter the 6-character lobby code.', 'bad');
    if (A || EZ.battleApi.busy()) return EZ.ui.toast('Finish your current battle first.');
    A = { code, host: false, tab: EZ.uid('t'), phase: 'joining', timers: [], P: {}, qs: [], L: { players: [], max: 2, vis: 'private', mode: 'score', topics: [], count: 10, minutes: 5, state: 'open' } };
    A.ch = chan('A' + code); A.pid = meP().pid; wire(); const ask = () => send({ t: 'join', p: meP() }); ask(); hb();
    A.timers.push(setInterval(() => { if (A && A.phase === 'joining') ask(); }, 1500));
    A.timers.push(setTimeout(() => { if (A && A.phase === 'joining') { EZ.ui.toast('Lobby not found — it may have closed.', 'bad'); cleanup(); A = null; EZ.go('/battle'); } }, 12000));
    EZ.go('/arena-play');
  }
  function hb() { A.timers.push(setInterval(() => { if (!A) return; send({ t: 'hb', pid: A.pid }); const now = Date.now(); Object.keys(A.P).forEach(k => { if (k !== A.pid && A.P[k].hb && now - A.P[k].hb > 12000 && !A.P[k].left) dropPlayer(k, true); }); }, 2000)); }

  function quick() {
    if (A || EZ.battleApi.busy()) return EZ.ui.toast('Finish your current battle first.');
    const m = EZ.ui.modal(`<div class="center"><div class="typing"><i></i><i></i><i></i></div><h3 class="mt">Finding real players…</h3><p class="muted small">Joining an open public lobby, or opening one for you.</p><button class="btn btn-soft mt" data-act="mm-cancel">Cancel</button></div>`, { locked: true });
    let done = false; const fin = (fn) => { if (done) return; done = true; d.close(); m.close(); fn(); };
    const d = dirOpen((list) => { const l = list.find(x => x.n < x.max && !x.team); if (l) fin(() => join(l.code)); });
    EZ.on('mm-cancel', () => { done = true; d.close(); m.close(); });
    setTimeout(() => { if (!done) fin(() => create({ vis: 'public', max: 2, team: false, quick: true })); }, 3000);
  }

  /* ---------- messaging ---------- */
  function lobbyUpdate() { announce(); send({ t: 'lobby', L: snapshot() }); render(); }
  function assignTeams() { const pl = A.L.players; if (!A.L.team) { pl.forEach(p => p.team = null); return; } pl.forEach(p => { if (!p.team) p.team = teamOf('A').length <= teamOf('B').length ? 'A' : 'B'; }); }
  function wire() {
    A.ch.onmessage = (ev) => {
      const m = ev.data; if (!m || !A || m.from === A.tab) return; const now = Date.now();
      if (m.pid && A.P[m.pid]) A.P[m.pid].hb = now;
      if (m.t === 'join' && A.host) {
        const p = m.p; const ex = A.L.players.find(x => x.pid === p.pid);
        if (ex) return send({ t: 'lobby', L: snapshot() });
        if (A.phase !== 'lobby') return send({ t: 'deny', to: p.pid, why: 'That match has already started.' });
        if (A.L.players.length >= A.L.max) return send({ t: 'deny', to: p.pid, why: 'This lobby is full.' });
        A.L.players.push({ ...p, team: null }); assignTeams(); A.P[p.pid] = { hb: now }; EZ.ui.toast(p.name + ' joined the lobby', 'ok'); EZ.ui.beep('tick'); lobbyUpdate();
        if (A.quick && A.L.players.length >= A.L.max) A.timers.push(setTimeout(() => { if (A && A.phase === 'lobby') start(); }, 1500));
      }
      else if (m.t === 'lobby' && !A.host) { A.L = m.L; if (A.phase === 'joining') { A.phase = 'lobby'; A.L.players.forEach(p => A.P[p.pid] = { hb: now }); } render(); }
      else if (m.t === 'deny' && m.to === A.pid) { EZ.ui.toast(m.why, 'bad'); cleanup(); A = null; EZ.go('/battle'); }
      else if (m.t === 'team' && A.host && A.phase === 'lobby') { const p = A.L.players.find(x => x.pid === m.pid); if (p && A.L.team && m.team !== p.team && teamOf(m.team).length < 2) { p.team = m.team; lobbyUpdate(); } }
      else if (m.t === 'closed' && !A.host) { if (A.phase !== 'result') { EZ.ui.toast('The host closed the lobby.'); cleanup(); A = null; EZ.go('/battle'); } }
      else if (m.t === 'leave') { dropPlayer(m.pid, false); }
      else if (m.t === 'start' && !A.host) { A.L = m.L; A.qs = m.qs; initPlay(); countdown(m.d); }
      else if (m.t === 'prog') { const r = A.P[m.pid] = Object.assign(A.P[m.pid] || {}, { i: m.i, score: m.score, correct: m.correct, hb: now }); updBoard(); }
      else if (m.t === 'final') { Object.assign(A.P[m.pid] = A.P[m.pid] || {}, { score: m.score, correct: m.correct, at: m.at, valid: m.valid, done: true, i: A.qs.length, hb: now }); updBoard(); maybeResolve(); }
    };
  }
  function dropPlayer(pid, timeout) {
    if (!A) return; const p = A.L.players.find(x => x.pid === pid); if (!p) return;
    if (A.phase === 'lobby') {
      if (pid === A.L.players[0].pid) { if (!A.host) { EZ.ui.toast('The host left the lobby.'); cleanup(); A = null; EZ.go('/battle'); } return; }
      if (A.host) { A.L.players = A.L.players.filter(x => x.pid !== pid); delete A.P[pid]; assignTeams(); EZ.ui.toast(p.name + ' left the lobby'); lobbyUpdate(); } return;
    }
    if (A.phase === 'play' || A.phase === 'wait' || A.phase === 'count') { const r = A.P[pid] = A.P[pid] || {}; if (!r.left && !r.done) { r.left = true; r.done = true; EZ.ui.toast(p.name + (timeout ? ' disconnected.' : ' left the battle.')); updBoard(); maybeResolve(); } }
  }

  /* ---------- starting & playing ---------- */
  function ready() { const n = A.L.players.length; if (n < 2) return 'Need at least 2 players.'; if (A.L.team) { if (n !== 4) return 'Team mode needs 4 players (2 vs 2).'; if (teamOf('A').length !== 2 || teamOf('B').length !== 2) return 'Teams must be 2 and 2.'; } return ''; }
  function start() {
    const why = ready(); if (why) return EZ.ui.toast(why, 'bad'); const l = A.L; l.state = 'playing'; announce();
    A.qs = EZ.battleApi.pickQs({ topics: l.topics, count: l.count, seed: EZ.uid('q') }); if (!A.qs.length) { l.state = 'open'; return EZ.ui.toast('Not enough questions for this selection.', 'bad'); }
    send({ t: 'start', L: l, qs: A.qs, d: 3500 }); initPlay(); countdown(3500);
  }
  function initPlay() {
    A.phase = 'count'; A.i = 0; A.over = false; A.my = { score: 0, correct: 0, guesses: 0, done: false, at: 0 };
    A.P = {}; A.L.players.forEach(p => A.P[p.pid] = { score: 0, correct: 0, i: 0, done: false, hb: Date.now() });
  }
  function countdown(d) {
    EZ.ui.closeModals(); const at = Date.now() + d; const ov = document.createElement('div'); ov.className = 'countdown';
    ov.innerHTML = `<div><div class="muted" style="color:#9db8ee;font-weight:700;letter-spacing:.1em">GET READY</div><div class="num" id="cdn">3</div><div style="color:#cfe0ff;font-weight:600">${A.L.team ? '2 vs 2 team battle' : A.L.players.length + ' players'}</div></div>`; document.body.appendChild(ov);
    const iv = setInterval(() => { const s = Math.ceil((at - Date.now()) / 1000); const n = ov.querySelector('#cdn'); if (!A) { clearInterval(iv); ov.remove(); return; } if (s > 0) { if (n && n.textContent != s) { n.textContent = s; n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; EZ.ui.beep('tick'); } } else { clearInterval(iv); ov.remove(); EZ.ui.beep('go'); play(); } }, 100); A.timers.push(iv);
  }
  function play() {
    if (!A) return; A.phase = 'play'; A.startAt = Date.now(); A.qStart = Date.now(); A.i = 0; render();
    A.timers.push(setInterval(() => { if (!A || A.phase === 'result') return; const left = Math.max(0, A.L.minutes * 60 - (Date.now() - A.startAt) / 1000); const tm = EZ.$('#aTimer span'); if (tm) { tm.textContent = EZ.dur(left); tm.parentNode.classList.toggle('low', left < 30); } if (left <= 0 && A.phase === 'play') finishMine(); }, 250));
  }
  const bar = (p) => `<div class="bar"><i style="width:${p}%"></i></div>`;
  function pick(i) {
    if (!A || A.phase !== 'play' || A.locked) return; A.locked = true; const q = A.qs[A.i]; const dt = (Date.now() - A.qStart) / 1000; const ok = i === q.ans; let pts = 0;
    if (dt < GUESS_T) A.my.guesses++; else if (ok) pts = 100 + Math.round(Math.max(0, 12 - dt) / 12 * 40);
    if (ok) A.my.correct++; A.my.score += pts; EZ.recordAnswer(q, ok); EZ.ui.beep(ok ? 'ok' : 'bad');
    EZ.$$('.arena .opt').forEach((b, k) => { b.disabled = true; if (k === q.ans) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); });
    Object.assign(A.P[A.pid], { score: A.my.score, correct: A.my.correct, i: A.i + 1 }); updBoard();
    send({ t: 'prog', pid: A.pid, i: A.i + 1, score: A.my.score, correct: A.my.correct });
    setTimeout(() => { if (!A || A.phase !== 'play') return; A.i++; if (A.i >= A.qs.length) finishMine(); else drawQ(); }, 650);
  }
  const validMine = () => A.my.guesses <= Math.max(1, Math.floor(A.qs.length * .3));
  function finishMine() {
    if (!A || A.my.done) return; A.my.done = true; A.my.at = (Date.now() - A.startAt) / 1000;
    Object.assign(A.P[A.pid], { score: A.my.score, correct: A.my.correct, at: A.my.at, valid: validMine(), done: true, i: A.qs.length });
    send({ t: 'final', pid: A.pid, score: A.my.score, correct: A.my.correct, at: A.my.at, valid: validMine() }); A.phase = 'wait'; render();
    A.timers.push(setTimeout(() => { if (A && A.phase === 'wait') { A.L.players.forEach(p => { const r = A.P[p.pid]; if (!r.done) { r.done = true; r.left = true; r.at = A.L.minutes * 60; } }); resolve(); } }, 25000));
    maybeResolve();
  }
  const allDone = () => A.L.players.every(p => (A.P[p.pid] || {}).done);
  function maybeResolve() { if (A && A.phase === 'wait' && allDone()) resolve(); }

  /* ---------- results, rating ---------- */
  const rankCmp = (a, b) => (b.valid !== false) - (a.valid !== false) || b.score - a.score || (a.at || 1e9) - (b.at || 1e9);
  function resolve() {
    if (!A || A.over) return; A.over = true; const u = EZ.me(); const l = A.L; const n = l.players.length;
    const rows = l.players.map(p => ({ ...p, ...(A.P[p.pid] || {}), score: (A.P[p.pid] || {}).score || 0 })); rows.forEach(r => { if (r.left) { r.valid = false; r.score = r.score || 0; } });
    const sorted = rows.slice().sort((a, b) => (!!a.left - !!b.left) || rankCmp(a, b)); sorted.forEach((r, i) => r.rank = i);
    const mine = rows.find(r => r.pid === A.pid); let res, S1, oppAvg, team = null;
    if (l.team) {
      const tot = (t) => rows.filter(r => r.team === t && !r.left).reduce((s, r) => s + (r.valid === false ? 0 : r.score), 0); const mt = mine.team, ot = mt === 'A' ? 'B' : 'A';
      const a = tot(mt), b = tot(ot); team = { mine: a, other: b, mt, ot }; res = a > b ? 'win' : a < b ? 'loss' : 'draw';
      const oppLeft = rows.filter(r => r.team === ot).every(r => r.left); if (oppLeft) res = 'win'; S1 = res === 'win' ? 1 : res === 'draw' ? .5 : 0; const os = rows.filter(r => r.team === ot); oppAvg = os.reduce((s, r) => s + r.rating, 0) / os.length;
    } else {
      const others = rows.filter(r => r.pid !== A.pid); oppAvg = others.reduce((s, r) => s + r.rating, 0) / others.length;
      const alone = others.every(r => r.left); res = alone ? 'win' : mine.rank === 0 ? 'win' : (mine.rank === n - 1 ? 'loss' : 'draw'); if (n === 2 && res === 'draw') res = 'loss';
      S1 = alone ? 1 : (n - 1 - mine.rank) / (n - 1); if (mine.rank > 0 && mine.rank < n - 1) res = S1 >= .5 ? 'draw' : 'loss';
      if (n === 2 && !alone) { const o = others[0]; if (mine.score === o.score && (mine.at || 0) === (o.at || 0)) { res = 'draw'; S1 = .5; } }
    }
    const exp = 1 / (1 + Math.pow(10, (oppAvg - u.rating) / 400)); const delta = Math.round(24 * (S1 - exp)); u.rating = Math.max(100, u.rating + delta);
    const r = EZ.rules(); const xp = EZ.addXP('battle', res === 'win' ? r.battleWin : res === 'draw' ? Math.round(r.battleLoss * 1.5) : r.battleLoss, r.battleCap, u, true);
    u.battles.unshift({ id: EZ.uid('b'), ts: Date.now(), mode: l.mode, topic: EZ.battleApi.topicLabel(l.topics), opp: l.team ? '2v2 team match' : (n - 1) + (n === 2 ? ' player' : ' players'), me: mine.score, them: Math.max(...rows.filter(x => x.pid !== A.pid).map(x => x.score)), result: res, delta, xp }); u.battles.length = Math.min(u.battles.length, 30);
    EZ.touch(u); EZ.checkBadges(u); EZ.store.save(); A.result = { res, delta, xp, sorted, mine, team, guessFlag: !validMine() }; A.phase = 'result';
    if (res === 'win') { EZ.ui.confetti(); EZ.ui.beep('win'); } if (xp) EZ.ui.xpPop(xp); render();
  }
  function forfeitMe() { const u = EZ.me(); const d = -12; u.rating = Math.max(100, u.rating + d); u.battles.unshift({ id: EZ.uid('b'), ts: Date.now(), mode: A.L.mode, topic: EZ.battleApi.topicLabel(A.L.topics), opp: 'Lobby ' + A.code, me: A.my.score, them: 0, result: 'loss', delta: d, xp: 0 }); u.battles.length = Math.min(u.battles.length, 30); EZ.store.save(); }
  function exitArena() {
    if (!A) return; if (A.phase === 'play' || A.phase === 'wait' || A.phase === 'count') { send({ t: 'leave', pid: A.pid }); forfeitMe(); } else if (A.phase === 'lobby' || A.phase === 'joining') { if (A.host) send({ t: 'closed' }); else send({ t: 'leave', pid: A.pid }); } else send({ t: 'leave', pid: A.pid });
    cleanup(); A = null;
  }

  /* ---------- UI ---------- */
  const tcol = (t) => t === 'A' ? '#3b6cff' : '#ff8a3d';
  const tpill = (t) => t ? `<span class="pill" style="background:${tcol(t)}22;color:${tcol(t)};border:1px solid ${tcol(t)}55">Team ${t}</span>` : '';
  const shell = (inner, title) => `<div class="arena"><div class="arena-in"><div class="play-top"><button class="btn btn-soft btn-sm" data-act="a-exit">${ico('x', 16)} ${A.phase === 'result' ? 'Close' : 'Exit'}</button><div class="grow center"><b>${ico('swords', 18)} ${esc(title || 'Classic Battle')}</b></div><div class="timer" id="aTimer" style="visibility:${A.phase === 'play' ? 'visible' : 'hidden'}">${ico('clock', 16)}<span>${EZ.dur(A.L.minutes * 60)}</span></div></div>${inner}</div></div>`;
  function board() {
    const pl = A.L.players.slice(); return `<div class="card mb" id="aBoard" style="padding:12px 14px">${pl.map(p => { const r = A.P[p.pid] || {}; const you = p.pid === A.pid; return `<div class="row gap8" style="padding:6px 0" data-pid="${esc(p.pid)}">${EZ.avatar(p.name, p.color, 30)}<div class="grow" style="min-width:0"><div class="row gap8"><b class="small trunc">${esc(p.name)}${you ? ' (you)' : ''}</b>${A.L.team ? tpill(p.team) : ''}${r.left ? '<span class="xs muted">left</span>' : r.done ? '<span class="xs" style="color:var(--ok)">done</span>' : ''}</div><div class="bar"><i style="width:${((r.i || 0) / A.qs.length) * 100}%;${A.L.team ? 'background:' + tcol(p.team) : ''}"></i></div></div><b class="sc">${r.score || 0}</b></div>`; }).join('')}</div>`;
  }
  function updBoard() { const b = EZ.$('#aBoard'); if (b && A && (A.phase === 'play' || A.phase === 'wait')) { const t = document.createElement('div'); t.innerHTML = board(); b.replaceWith(t.firstElementChild); } }
  function drawQ() {
    const root = EZ.$('#view'), q = A.qs[A.i], t = EZ.topic(q.topic);
    root.innerHTML = shell(`${board()}<div class="card qcard"><div class="row between"><span class="pill violet">${esc(t ? t.name : '')}</span><span class="xs muted">Q ${A.i + 1}/${A.qs.length}</span></div><div class="qtext">${esc(q.q)}</div><div class="opts ${q.opts.every(o => String(o).length < 22) ? 'two' : ''}">${q.opts.map((o, i) => `<button class="opt" data-act="a-pick" data-i="${i}"><span class="lt">${L(i)}</span><span>${esc(o)}</span></button>`).join('')}</div><p class="xs muted mt">Faster correct answers earn a bonus — answers under 1s are treated as guesses.</p></div>`);
    A.qStart = Date.now(); A.locked = false;
  }
  function slot(p, i) {
    if (!p) return `<div class="row gap8" style="padding:10px;border:1px dashed var(--line2);border-radius:14px;opacity:.7"><span class="avatar" style="width:40px;height:40px;background:var(--line2)">?</span><div class="grow"><b class="small">Open slot</b><div class="typing"><i></i><i></i><i></i></div></div></div>`;
    const you = p.pid === A.pid; return `<div class="row gap8" style="padding:10px;border:1px solid var(--line);border-radius:14px">${EZ.avatar(p.name, p.color, 40)}<div class="grow" style="min-width:0"><b class="small trunc">${esc(p.name)}${you ? ' (you)' : ''}</b><div class="xs muted">${i === 0 ? '👑 Host · ' : ''}Rating ${EZ.fmt(p.rating)}</div></div></div>`;
  }
  function render() {
    const root = EZ.$('#view'); if (!A || !root) return;
    if (A.phase === 'joining') { root.innerHTML = shell(`<div class="card center"><div class="typing"><i></i><i></i><i></i></div><h3 class="mt">Joining lobby ${esc(A.code)}…</h3></div>`, 'Joining'); return; }
    if (A.phase === 'lobby') return drawLobby(root);
    if (A.phase === 'play') return drawQ();
    if (A.phase === 'wait') { root.innerHTML = shell(`${board()}<div class="card center"><div class="typing"><i></i><i></i><i></i></div><h3 class="mt">You finished! Waiting for the others…</h3></div>`); return; }
    if (A.phase === 'result') return drawResult(root);
  }
  function drawLobby(root) {
    const l = A.L, host = A.host; const err = ready(); const fr = EZ.cloud && EZ.online && EZ.online.sendInvite && (EZ.me().friends || []).length;
    const slots = (arr) => arr.map((p, i) => slot(p, l.players.indexOf(p))).join('');
    let ppl; if (l.team) { const mk = (t) => { const a = teamOf(t); const full = [...a, ...Array(Math.max(0, 2 - a.length)).fill(null)]; const mine = a.find(p => p.pid === A.pid); return `<div class="card" style="padding:12px;border-color:${tcol(t)}66"><div class="row between mb">${tpill(t)}${!mine && a.length < 2 ? `<button class="btn btn-soft btn-sm" data-act="a-team" data-t="${t}">Join team</button>` : ''}</div><div class="grid" style="gap:8px">${slots(full)}</div></div>`; }; ppl = `<div class="grid g2 mt2">${mk('A')}${mk('B')}</div>`; }
    else ppl = `<div class="grid ${l.max > 2 ? 'g2' : ''} mt2" style="gap:10px">${slots([...l.players, ...Array(Math.max(0, l.max - l.players.length)).fill(null)])}</div>`;
    root.innerHTML = shell(`<div class="card center"><div class="row wrap gap8" style="justify-content:center"><span class="pill">${l.vis === 'public' ? '🌍 Public lobby' : '🔒 Private lobby'}</span><span class="pill violet">${l.team ? '2 vs 2 team' : l.max + ' players max'}</span></div>
      <p class="muted mt small">${l.vis === 'private' ? 'Only people with this code or an invite can join.' : 'Anyone can find and join this lobby from the Battle page.'}</p><div class="room-code mt" aria-label="Lobby code">${esc(A.code)}</div>
      <div class="row wrap mt" style="justify-content:center"><button class="btn btn-soft btn-sm" data-act="a-copy">${ico('copy', 14)} Copy code</button><button class="btn btn-soft btn-sm" data-act="a-copylink">${ico('link', 14)} Copy link</button>${host && fr ? `<button class="btn btn-soft btn-sm" data-act="a-invite">${ico('users', 14)} Invite friends</button>` : ''}${host ? `<button class="btn btn-soft btn-sm" data-act="a-vis">${l.vis === 'public' ? '🔒 Make private' : '🌍 Make public'}</button>` : ''}</div>
      ${ppl}<div class="grid g3 mt2"><div class="stat"><b>${esc(MODES()[l.mode].name.split(' ')[0])}</b><small>Mode</small></div><div class="stat"><b>${l.count}</b><small>Questions</small></div><div class="stat"><b>${l.minutes} min</b><small>Time limit</small></div></div><p class="small muted mt center">${esc(EZ.battleApi.topicLabel(l.topics))}</p>
      ${host ? `<button class="btn btn-primary btn-lg full mt2" data-act="a-start" ${err ? 'disabled' : ''}>${err ? esc(err) : 'Start battle ⚔️'}</button>` : `<p class="muted mt2"><span class="typing"><i></i><i></i><i></i></span><br>Waiting for the host to start…</p>`}</div>`, 'Battle Lobby');
  }
  function drawResult(root) {
    const R = A.result, l = A.L; const medal = ['🥇', '🥈', '🥉', '4️⃣'];
    const teamBanner = R.team ? `<div class="row wrap gap8 mt" style="justify-content:center"><span class="pill" style="background:${tcol(R.team.mt)}22;color:${tcol(R.team.mt)}">Your team ${R.team.mine}</span><b>vs</b><span class="pill" style="background:${tcol(R.team.ot)}22;color:${tcol(R.team.ot)}">Other team ${R.team.other}</span></div>` : '';
    root.innerHTML = shell(`<div class="card result-hero"><div style="font-size:54px">${R.res === 'win' ? '🏆' : R.res === 'draw' ? '🤝' : '💪'}</div><h1 style="font-size:36px;margin:6px 0">${R.res === 'win' ? (l.team ? 'YOUR TEAM WINS!' : 'YOU WIN!') : R.res === 'draw' ? 'WELL PLAYED' : 'GOOD BATTLE!'}</h1>${teamBanner}
      <div class="mt2" style="text-align:left">${R.sorted.map(r => `<div class="row gap8" style="padding:8px 0;border-top:1px solid var(--line)"><span style="font-size:20px;width:28px">${r.left ? '🚪' : medal[r.rank] || ''}</span>${EZ.avatar(r.name, r.color, 34)}<div class="grow"><b class="small">${esc(r.name)}${r.pid === A.pid ? ' (you)' : ''}</b> ${l.team ? tpill(r.team) : ''}<div class="xs muted">${r.left ? 'Left the battle' : (r.correct || 0) + '/' + A.qs.length + ' correct' + (r.valid === false ? ' · invalid (guessing)' : '')}</div></div><b>${r.score}</b></div>`).join('')}</div>
      <div class="rg"><div><b>${A.my.correct}/${A.qs.length}</b><small>Correct</small></div><div><b>${Math.round(A.my.correct / A.qs.length * 100)}%</b><small>Accuracy</small></div><div><b>+${R.xp}</b><small>XP earned</small></div><div><b style="color:var(--${R.delta >= 0 ? 'ok' : 'bad'})">${R.delta >= 0 ? '+' : ''}${R.delta}</b><small>Rating (${EZ.fmt(EZ.me().rating)})</small></div></div>
      ${R.guessFlag ? `<div class="hint-box mt">⚠️ Fair-play: too many answers were faster than 1 second, so your score was marked invalid.</div>` : ''}
      <div class="row wrap mt2" style="justify-content:center"><button class="btn btn-primary" data-act="a-exit">Back to Battle</button></div></div>`, 'Battle Complete');
  }

  V['arena-play'] = function (root) {
    if (!A) { root.innerHTML = empty('swords', 'No active lobby', 'Create or join a lobby from the Battle page.', '<a class="btn btn-primary" href="#/battle">Open Battle</a>'); return; }
    EZ.on('a-start', () => A && A.host && start()); EZ.on('a-pick', (el) => pick(+el.dataset.i));
    EZ.on('a-exit', async () => { if (!A) return EZ.go('/battle'); if (['result', 'lobby', 'joining'].includes(A.phase) || await EZ.ui.confirm('Leave this battle?', 'Leaving counts as a forfeit and costs rating.', 'Leave', true)) { exitArena(); EZ.go('/battle'); } });
    EZ.on('a-copy', () => EZ.copy(A.code)); EZ.on('a-copylink', () => EZ.copy(location.origin + location.pathname + '#/arena?join=' + A.code));
    EZ.on('a-vis', () => { if (A.host && A.phase === 'lobby') { A.L.vis = A.L.vis === 'public' ? 'private' : 'public'; lobbyUpdate(); } });
    EZ.on('a-team', (el) => { if (!A || A.phase !== 'lobby') return; if (A.host) { const p = A.L.players.find(x => x.pid === A.pid); if (teamOf(el.dataset.t).length < 2) { p.team = el.dataset.t; lobbyUpdate(); } } else send({ t: 'team', pid: A.pid, team: el.dataset.t }); });
    EZ.on('a-invite', () => {
      const fr = (EZ.me().friends || []).map(id => EZ.students({ bots: false }).find(s => s.id === id) || (EZ.online && { id, name: 'Friend', color: '#9aa8c6' })).filter(Boolean);
      const m = EZ.ui.modal(`<div class="modal-h"><h3>Invite friends</h3><button class="icon-btn" data-close aria-label="Close">${ico('x', 18)}</button></div>${fr.map(s => `<div class="row" style="padding:8px 0;border-top:1px solid var(--line)">${EZ.avatarU(s.id, s.name, s.color, 36)}<b class="grow small">${esc(s.name)}</b><button class="btn btn-primary btn-sm" data-act="a-inv1" data-id="${s.id}">Invite</button></div>`).join('') || '<p class="muted">No friends yet.</p>'}`);
      EZ.on('a-inv1', (el) => { EZ.online.sendInvite(el.dataset.id, 'A' + A.code); el.textContent = 'Sent ✓'; el.disabled = true; });
    });
    render();
    window.__arenaKey = (e) => { if (A && A.phase === 'play' && !document.querySelector('.modal-bg')) { const i = '1234'.indexOf(e.key); const j = ['a', 'b', 'c', 'd'].indexOf(e.key.toLowerCase()); const k = i >= 0 ? i : j; if (k >= 0) { const b = EZ.$$('.arena .opt')[k]; if (b) b.click(); } } };
    document.addEventListener('keydown', window.__arenaKey);
    return () => { document.removeEventListener('keydown', window.__arenaKey); if (A && A.phase !== 'result') { if (A.phase === 'lobby' || A.phase === 'joining' || A.phase === 'play' || A.phase === 'wait' || A.phase === 'count') exitArena(); } else if (A) { cleanup(); A = null; } };
  };

  /* join links: #/arena?join=CODE */
  V.arena = function (root, args, q) { if (q && q.join) setTimeout(() => join(q.join), 50); root.innerHTML = empty('swords', 'Joining lobby…', 'One moment.', '<a class="btn btn-soft" href="#/battle">Back</a>'); };

  /* ---------- public lobby list widget (used by the Battle page) ---------- */
  function lobbyList(host) {
    const draw = (list) => {
      const el = host.querySelector('#lobbyList'); if (!el) return; list = list.filter(l => l.n < l.max).concat(list.filter(l => l.n >= l.max)); const MODE = MODES();
      el.innerHTML = list.length ? list.map(l => `<div class="row gap8" style="padding:12px 0;border-top:1px solid var(--line)">${EZ.avatar(l.host, l.color, 42)}<div class="grow" style="min-width:0"><b class="small trunc">${esc(l.host)}'s lobby</b><div class="xs muted">${MODE[l.mode] ? MODE[l.mode].name : ''} · ${l.count} Q · ${l.minutes} min · ${esc(l.topics)}</div><div class="row wrap gap8 mt"><span class="pill">${l.team ? '2v2 team' : 'Classic'}</span><span class="pill ${l.n >= l.max ? '' : 'green'}">${l.n}/${l.max} players</span></div></div><button class="btn btn-primary btn-sm" data-act="a-join" data-code="${l.code}" ${l.n >= l.max ? 'disabled' : ''}>${l.n >= l.max ? 'Full' : 'Join'}</button></div>`).join('') : `<p class="small muted" style="padding:12px 0">No public lobbies right now. Create one and others can join instantly.</p>`;
    };
    const d = dirOpen(draw); return d.close;
  }
  EZ.on('a-join', (el) => join(el.dataset.code));
  EZ.arena = { create, join, quick, lobbyList, busy: () => !!A };
})();
