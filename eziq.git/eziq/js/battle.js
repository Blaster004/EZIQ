/* EZIQ — Battle: Score Battle & Speed Battle.
 * Opponents: (a) a friend/bot whose accuracy & speed come from that student's stats,
 *            (b) a private room joined with a code — live over BroadcastChannel (browser tabs on this device).
 * For real cross-device multiplayer, swap the channel for Supabase Realtime (see README).
 */
(function () {
  const { esc, ico, tile, bar, empty, pct } = EZ; const V = EZ.views = EZ.views || {}; const L = (i) => String.fromCharCode(65 + i);
  const MODES = { score: { name: 'Score Battle', icon: 'trophy', tone: 'violet', desc: 'Same questions, fixed time. Highest valid score wins.', how: 'Correct = 100 pts + up to 40 speed bonus' }, speed: { name: 'Speed Battle', icon: 'bolt', tone: 'orange', desc: 'Same questions. First to finish wins — if accuracy is 60%+.', how: 'Accuracy check blocks random guessing' } };
  let B = null; const setup = { mode: 'score', topics: [], count: 10, minutes: 5 };
  const GUESS_T = 1.0; /* answers faster than this earn nothing and count as a guess */

  function pickQs(cfg) {
    const rnd = EZ.rng(cfg.seed); let pool = EZ.allQuestions(); if (cfg.topics.length) pool = pool.filter(q => cfg.topics.includes(q.topic));
    return EZ.shuffle(pool, rnd).slice(0, Math.min(cfg.count, pool.length)).map(q => EZ.shuffleOpts(q, rnd));
  }
  const topicLabel = (t) => t && t.length ? t.map(id => (EZ.topic(id) || {}).name).filter(Boolean).slice(0, 2).join(', ') + (t.length > 2 ? ' +' + (t.length - 2) : '') : 'Mixed topics';

  function newBattle(cfg, opp, room) {
    const u = EZ.me(); const qs = cfg.qs || pickQs(cfg); if (!qs.length) { EZ.ui.toast('Not enough questions for this selection.', 'bad'); return null; }
    B = { id: EZ.uid('b'), mode: cfg.mode, topics: cfg.topics, count: qs.length, minutes: cfg.minutes, qs, opp, room: room || null, phase: 'lobby', i: 0, my: { score: 0, correct: 0, guesses: 0, times: [], done: false, at: 0 }, ot: { score: 0, correct: 0, i: 0, done: false, at: 0, valid: true, guesses: 0 }, startAt: 0, timers: [], over: false, lastHb: Date.now() };
    if (!room) { /* bot timeline */
      let t = 0; B.bot = qs.map(() => { t += Math.max(2.2, (opp.spd || 9) * (.7 + Math.random() * .7)); return { at: t, ok: Math.random() < (opp.acc || .7) }; });
    }
    return B;
  }
  const clearAll = () => { if (!B) return; B.timers.forEach(clearInterval); B.timers = []; if (B.room && B.room.ch) { try { B.room.ch.close(); } catch (e) { } } };

  /* ---------- battle page: AI mode & Classic (real players) ---------- */
  const DIFF = { easy: { name: 'Easy', acc: .5, spd: 13, rating: 800, tone: 'green', desc: 'Relaxed pace, makes mistakes' }, medium: { name: 'Medium', acc: .74, spd: 8.5, rating: 1100, tone: 'orange', desc: 'A solid, balanced rival' }, hard: { name: 'Hard', acc: .93, spd: 5, rating: 1500, tone: 'red', desc: 'Fast and rarely wrong' } };
  const lob = { vis: 'public', max: 2, team: false };
  let kind = 'ai', diff = 'medium', dirClose = null;
  V.battle = function (root, args, q) {
    const u = EZ.me(); const st = EZ.battleStats(u); const friends = u.friends.map(id => EZ.students({ bots: true }).find(s => s.id === id)).filter(Boolean);
    const draw = () => {
      EZ.$('#bModes').innerHTML = Object.keys(MODES).map(k => `<button class="mode ${setup.mode === k ? 'on' : ''}" data-act="b-mode" data-m="${k}">${tile(MODES[k].icon, MODES[k].tone)}<b>${MODES[k].name}</b><span>${MODES[k].desc}</span><span class="xs" style="color:var(--primary);font-weight:700">${MODES[k].how}</span></button>`).join('');
      EZ.$('#bTopics').innerHTML = `<button class="chip ${!setup.topics.length ? 'on' : ''}" data-act="b-topic" data-id="all">Mixed</button>` + EZ.topics().map(t => `<button class="chip ${setup.topics.includes(t.id) ? 'on' : ''}" data-act="b-topic" data-id="${t.id}">${esc(t.name)}</button>`).join('');
      EZ.$$('#bCount button').forEach(b => b.classList.toggle('on', +b.dataset.n === setup.count)); EZ.$$('#bTime button').forEach(b => b.classList.toggle('on', +b.dataset.n === setup.minutes));
      EZ.$$('#bKind button').forEach(b => b.classList.toggle('on', b.dataset.k === kind));
      const ds = EZ.$('#bDiff'); if (ds) ds.innerHTML = Object.keys(DIFF).map(k => `<button class="mode ${diff === k ? 'on' : ''}" data-act="b-diff" data-d="${k}" style="text-align:center"><b>${DIFF[k].name}</b><span>${DIFF[k].desc}</span></button>`).join('');
      const ls = EZ.$('#bLob'); if (ls) { EZ.$$('#bVis button').forEach(b => b.classList.toggle('on', b.dataset.v === lob.vis)); EZ.$$('#bMax button').forEach(b => { b.classList.toggle('on', !lob.team && +b.dataset.n === lob.max); b.disabled = lob.team; }); EZ.$$('#bTeam button').forEach(b => b.classList.toggle('on', (b.dataset.t === '1') === lob.team)); }
    };
    const friendRow = (s) => `<div class="row" style="padding:10px 0;border-top:1px solid var(--line)">${EZ.avatarU(s.id, s.name, s.color, 40)}<div class="grow"><b class="small">${esc(s.name)}</b><div class="xs muted">Rating ${EZ.fmt(s.rating)} · ${EZ.fmt(s.xp)} XP</div></div><button class="btn btn-primary btn-sm" data-act="b-challenge" data-id="${s.id}">Challenge</button><button class="icon-btn" style="width:34px;height:34px" data-act="b-unfriend" data-id="${s.id}" aria-label="Remove friend">${ico('x', 14)}</button></div>`;
    const setupCard = `<div class="card"><div class="card-h"><div><h2>Battle setup</h2><div class="sub">Everyone gets the same questions.</div></div></div><div class="grid g2" id="bModes"></div>
          <label class="field"><span>Topics</span></label><div class="chips" id="bTopics"></div>
          <label class="field"><span>Questions</span></label><div class="row wrap gap8" id="bCount">${[5, 10, 15, 20].map(n => `<button class="opt-btn" data-act="b-count" data-n="${n}">${n}</button>`).join('')}</div>
          <label class="field"><span>Time limit</span></label><div class="row wrap gap8" id="bTime">${[3, 5, 10, 15].map(n => `<button class="opt-btn" data-act="b-time" data-n="${n}">${n} min</button>`).join('')}</div></div>`;
    const aiCard = `<div class="card"><div class="card-h"><div><h2>${EZ.aiLogo(30, true)} Play vs EZIQ AI</h2><div class="sub">Practice against the computer — pick a difficulty.</div></div></div><div class="grid g3" id="bDiff"></div><button class="btn btn-primary btn-lg full mt2" data-act="b-ai">${ico('bolt', 18)} Start AI battle</button><p class="xs muted mt">AI battles are always clearly marked “EZIQ AI”. Rating changes are smaller than against real players.</p></div>`;
    const classicCard = `<div class="card" id="bLob"><div class="card-h"><div><h2>🌍 Classic — real players</h2><div class="sub">Battle other students live, anywhere in the world.</div></div></div>
          <label class="field" style="margin-top:0"><span>Lobby visibility</span></label><div class="row wrap gap8" id="bVis"><button class="opt-btn" data-act="b-vis" data-v="public">🌍 Public — anyone can join</button><button class="opt-btn" data-act="b-vis" data-v="private">🔒 Private — code / invite only</button></div>
          <label class="field"><span>Players (2–4)</span></label><div class="row wrap gap8" id="bMax">${[2, 3, 4].map(n => `<button class="opt-btn" data-act="b-max" data-n="${n}">${n} players</button>`).join('')}</div>
          <label class="field"><span>Team mode</span></label><div class="row wrap gap8" id="bTeam"><button class="opt-btn" data-act="b-team" data-t="0">Free for all</button><button class="opt-btn" data-act="b-team" data-t="1">2 vs 2 teams</button></div>
          <hr class="sep"><div class="grid g2"><button class="btn btn-primary btn-lg" data-act="b-create">${ico('plus', 18)} Create lobby</button><button class="btn btn-soft btn-lg" data-act="b-random">${ico('users', 18)} Quick match</button></div>
          <div class="row mt gap8"><input id="joinCode" placeholder="Have a code? e.g. K7P2QX" maxlength="6" style="text-transform:uppercase" aria-label="Lobby code"><button class="btn btn-soft" data-act="b-join">Join</button></div>
          <p class="xs muted mt">Quick match only pairs you with real players. No one around? Create a public lobby or play vs AI.</p></div>
        <div class="card"><div class="card-h"><div><h2>Public lobbies</h2><div class="sub">Live — tap Join to enter</div></div></div><div id="lobbyList"><p class="small muted">Looking for lobbies…</p></div></div>`;
    root.innerHTML = `
      <div class="page-h"><div><span class="pill">⚔️ Competitive Learning</span><h1>Battle Arena</h1><p>Play vs AI or battle real students in public & private lobbies.</p></div></div>
      <div class="battle-banner"><div class="row grow" style="min-width:220px"><span style="font-size:34px">⚔️</span><div><b style="font-size:17px">Ready to compete?</b><div class="small" style="color:#b9cdf5">Choose how you want to battle.</div></div></div><div class="bs"><b>${EZ.fmt(u.rating)}</b><small>Rating</small></div><div class="bs"><b>${st.wins}</b><small>Wins</small></div><div class="bs"><b>${st.total ? st.rate + '%' : '—'}</b><small>Win rate</small></div></div>
      <div class="grid g2 mb" id="bKind"><button class="mode" data-act="b-kind" data-k="ai"><span class="tile tone-violet">${ico('bolt', 22)}</span><b>🤖 vs AI</b><span>Easy, Medium or Hard computer opponent</span></button><button class="mode" data-act="b-kind" data-k="classic"><span class="tile tone-orange">${ico('users', 22)}</span><b>🌍 Classic — real players</b><span>Public/private lobbies, 2–4 players, 2v2 teams</span></button></div>
      <div class="split"><div class="grid">${kind === 'ai' ? aiCard : classicCard}${setupCard}
        <div class="card"><div class="card-h"><div><h2>Recent battles</h2><div class="sub">Your competitive history</div></div></div>${u.battles.length ? u.battles.slice(0, 6).map(b => `<div class="row" style="padding:10px 0;border-top:1px solid var(--line)"><span class="tile sm ${b.result === 'win' ? 'tone-green' : b.result === 'loss' ? 'tone-red' : 'tone-orange'}">${ico(b.result === 'win' ? 'trophy' : 'swords', 18)}</span><div class="grow"><b class="small">vs ${esc(b.opp)}</b><div class="xs muted">${(MODES[b.mode] || MODES.score).name} · ${esc(b.topic)} · ${EZ.ago(b.ts)}</div></div><div class="right"><b class="small" style="color:var(--${b.result === 'win' ? 'ok' : b.result === 'loss' ? 'bad' : 'warn'})">${b.result === 'win' ? 'Win' : b.result === 'loss' ? 'Loss' : 'Draw'}</b><div class="xs muted">${b.delta >= 0 ? '+' : ''}${b.delta}</div></div></div>`).join('') : '<p class="small muted">No battles yet — your first one is waiting.</p>'}</div>
      </div><div class="grid">
        ${kind === 'classic' ? `<div class="card"><div class="card-h"><div><h2>Friends</h2><div class="sub">Challenge someone you know</div></div></div>${friends.length ? friends.map(friendRow).join('') : '<p class="small muted">No friends yet — add some from the Friends page.</p>'}</div>` : `<div class="card"><div class="card-h"><div><h2>How AI battles work</h2></div></div><p class="small muted">Easy answers about half the questions correctly and takes its time. Medium is balanced. Hard is quick and accurate — beat it to prove your skills.</p></div>`}
      </div></div>`;
    draw(); if (dirClose) { dirClose(); dirClose = null; }
    if (kind === 'classic' && EZ.arena) dirClose = EZ.arena.lobbyList(root);
    EZ.on('b-kind', (el) => { kind = el.dataset.k; EZ.route(); });
    EZ.on('b-diff', (el) => { diff = el.dataset.d; draw(); });
    EZ.on('b-vis', (el) => { lob.vis = el.dataset.v; draw(); }); EZ.on('b-max', (el) => { lob.max = +el.dataset.n; draw(); });
    EZ.on('b-team', (el) => { lob.team = el.dataset.t === '1'; if (lob.team) lob.max = 4; draw(); });
    EZ.on('b-mode', (el) => { setup.mode = el.dataset.m; draw(); });
    EZ.on('b-topic', (el) => { const id = el.dataset.id; if (id === 'all') setup.topics = []; else { const i = setup.topics.indexOf(id); i >= 0 ? setup.topics.splice(i, 1) : setup.topics.push(id); } draw(); });
    EZ.on('b-count', (el) => { setup.count = +el.dataset.n; draw(); }); EZ.on('b-time', (el) => { setup.minutes = +el.dataset.n; draw(); });
    EZ.on('b-unfriend', (el) => { if (EZ.cloud) return EZ.friends.act(el.dataset.id, true); u.friends = u.friends.filter(x => x !== el.dataset.id); EZ.store.save(); EZ.route(); });
    EZ.on('b-challenge', (el) => { if (EZ.cloud && EZ.online.challenge(el.dataset.id)) return; const s = EZ.students({ bots: true }).find(x => x.id === el.dataset.id); if (s) startVsBot(s); });
    EZ.on('b-ai', () => startAI(diff));
    EZ.on('b-create', () => EZ.arena.create({ vis: lob.vis, max: lob.max, team: lob.team }));
    EZ.on('b-random', () => EZ.arena.quick());
    EZ.on('b-join', () => EZ.arena.join((EZ.$('#joinCode').value || '').trim()));
    if (q.join) setTimeout(() => EZ.arena.join(q.join), 200);
    return () => { if (dirClose) { dirClose(); dirClose = null; } };
  };
  function startAI(d) {
    const D = DIFF[d]; const cfg = { mode: setup.mode, topics: setup.topics.slice(), count: setup.count, minutes: setup.minutes, seed: EZ.uid('q') };
    const opp = { id: 'ai-' + d, name: 'EZIQ AI · ' + D.name, color: '#6d5dfc', rating: D.rating, acc: D.acc, spd: D.spd, bot: true, ai: true };
    if (!newBattle(cfg, opp)) return; B.phase = 'lobby'; B.auto = true; EZ.go('/battle-play');
  }

  /* ---------- starting a battle ---------- */
  function startVsBot(s) {
    const cfg = { mode: setup.mode, topics: setup.topics.slice(), count: setup.count, minutes: setup.minutes, seed: EZ.uid('q') };
    const opp = { id: s.id, name: s.real ? s.name : s.name + ' 🤖', color: s.color, rating: s.rating, acc: Math.min(.95, Math.max(.45, s.acc || .7)), spd: s.spd || 9, bot: true };
    if (!newBattle(cfg, opp)) return; B.phase = 'lobby'; B.auto = true; EZ.go('/battle-play');
  }
  function code6() { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; return Array.from({ length: 6 }, () => a[Math.floor(Math.random() * a.length)]).join(''); }
  function openChannel(code) { return (EZ.cloud && EZ.netChannel) ? EZ.netChannel(code) : new BroadcastChannel('eziq-battle-' + code); }
  const noLive = () => !EZ.cloud && typeof BroadcastChannel === 'undefined';
  const me = () => { const u = EZ.me(); return { id: u.id + ':' + B.room.tab, name: u.name, color: u.color, rating: u.rating }; };
  function createRoom(o) {
    o = o || {}; if (noLive()) return EZ.ui.toast('Your browser does not support live rooms.', 'bad');
    const cfg = { mode: setup.mode, topics: setup.topics.slice(), count: setup.count, minutes: setup.minutes, seed: EZ.uid('q') }; const code = o.code || code6();
    if (!newBattle(cfg, { name: 'Waiting for friend…', color: '#9aa8c6', rating: 1000 }, { code, host: true, auto: !!o.auto, tab: EZ.uid('t'), ch: openChannel(code) })) return;
    B.phase = 'lobby'; B.opp.empty = true; wireRoom(); EZ.go('/battle-play'); return code;
  }
  function joinRoom(code) {
    if (code.length !== 6) return EZ.ui.toast('Enter the 6-character room code.', 'bad'); if (noLive()) return EZ.ui.toast('Your browser does not support live rooms.', 'bad');
    const u = EZ.me(); B = { id: EZ.uid('b'), phase: 'joining', room: { code, host: false, tab: EZ.uid('t'), ch: openChannel(code) }, timers: [], opp: { name: 'Host', color: '#9aa8c6', rating: 1000 }, qs: [], i: 0, my: { score: 0, correct: 0, guesses: 0, times: [], done: false, at: 0 }, ot: { score: 0, correct: 0, i: 0, done: false, at: 0, valid: true, guesses: 0 } };
    wireRoom(); send({ t: 'join', p: me() }); EZ.go('/battle-play');
    B.timers.push(setInterval(() => { if (B && B.phase === 'joining') send({ t: 'join', p: me() }); }, 1500));
    B.timers.push(setTimeout(() => { if (B && B.phase === 'joining') { EZ.ui.toast('No room found with that code. Is the host still waiting?', 'bad'); clearAll(); B = null; EZ.go('/battle'); } }, 12000));
  }
  function send(m) { if (B && B.room && B.room.ch) { m.from = B.room.tab; try { B.room.ch.postMessage(m); } catch (e) { } } }
  function wireRoom() {
    const ch = B.room.ch;
    ch.onmessage = (ev) => {
      const m = ev.data; if (!m || m.from === B.room.tab || !B) return; B.lastHb = Date.now();
      if (m.t === 'join' && B.room.host && B.opp.empty) { B.opp = { ...m.p, name: m.p.name === EZ.me().name ? m.p.name + ' (2nd tab)' : m.p.name }; B.opp.empty = false; send({ t: 'welcome', p: me(), cfg: { mode: B.mode, topics: B.topics, minutes: B.minutes }, qs: B.qs }); render(); EZ.ui.toast(B.opp.name + ' joined the room!', 'ok'); if (B.room.auto) B.timers.push(setTimeout(() => { if (B && B.phase === 'lobby' && !B.opp.empty) { const at = Date.now() + 3500; send({ t: 'start', at, d: 3500 }); runCountdown(at); } }, 1200)); }
      else if (m.t === 'welcome' && B.phase === 'joining') { B.opp = { ...m.p, name: m.p.name === EZ.me().name ? m.p.name + ' (host tab)' : m.p.name }; Object.assign(B, { mode: m.cfg.mode, topics: m.cfg.topics, minutes: m.cfg.minutes, qs: m.qs, count: m.qs.length, phase: 'lobby' }); render(); }
      else if (m.t === 'start') { runCountdown(m.d != null ? Date.now() + m.d : m.at); }
      else if (m.t === 'prog') { Object.assign(B.ot, { i: m.i, score: m.score, correct: m.correct }); upd(); }
      else if (m.t === 'final') { Object.assign(B.ot, { score: m.score, correct: m.correct, done: true, at: m.at, valid: m.valid, guesses: m.guesses, i: B.count }); if (B.phase === 'wait' || B.my.done) resolve(); else upd(); }
      else if (m.t === 'leave') { if (!B.over) { B.ot.forfeit = true; EZ.ui.toast(B.opp.name + ' left the battle.'); if (B.phase !== 'result') finishAll(true); } }
      else if (m.t === 'rematch') { B.oppRematch = true; if (B.myRematch && B.room.host) hostRestart(); else render(); }
      else if (m.t === 'restart') { B.qs = m.qs; resetRound(); runCountdown(m.d != null ? Date.now() + m.d : m.at); }
    };
  }
  function hostRestart() { const cfg = { mode: B.mode, topics: B.topics, count: B.count, minutes: B.minutes, seed: EZ.uid('q') }; B.qs = pickQs(cfg); const at = Date.now() + 3500; send({ t: 'restart', qs: B.qs, at, d: 3500 }); resetRound(); runCountdown(at); }
  function resetRound() { B.timers.forEach(clearInterval); B.timers = []; Object.assign(B, { i: 0, over: false, myRematch: false, oppRematch: false, my: { score: 0, correct: 0, guesses: 0, times: [], done: false, at: 0 }, ot: { score: 0, correct: 0, i: 0, done: false, at: 0, valid: true, guesses: 0 } }); }

  /* ---------- the arena ---------- */
  V['battle-play'] = function (root) {
    if (!B) { root.innerHTML = empty('swords', 'No active battle', 'Create or join a battle from the Battle Arena.', '<a class="btn btn-primary" href="#/battle">Open Battle Arena</a>'); return; }
    EZ.on('b-start', () => { if (B.room) { if (B.opp.empty) return EZ.ui.toast('Waiting for a friend to join…'); const at = Date.now() + 3500; send({ t: 'start', at, d: 3500 }); runCountdown(at); } else runCountdown(Date.now() + 3500); });
    EZ.on('b-pick', (el) => pick(+el.dataset.i));
    EZ.on('b-exit', async () => { if (B.phase === 'result' || B.phase === 'lobby' || B.phase === 'joining' || await EZ.ui.confirm('Leave this battle?', 'Leaving counts as a forfeit and costs rating.', 'Leave', true)) { if (B.phase === 'play' || B.phase === 'wait') { send({ t: 'leave' }); forfeitMe(); } else send({ t: 'leave' }); const r = B.room; clearAll(); B = null; EZ.go('/battle'); } });
    EZ.on('b-rematch', () => { if (B.room) { B.myRematch = true; send({ t: 'rematch' }); if (B.oppRematch && B.room.host) hostRestart(); else render(); } else { const o = B.opp, cfg = { mode: B.mode, topics: B.topics, count: B.count, minutes: B.minutes, seed: EZ.uid('q') }; newBattle(cfg, o); B.auto = true; runCountdown(Date.now() + 3500); } });
    EZ.on('b-copy', () => EZ.copy(B.room.code)); EZ.on('b-copylink', () => EZ.copy(location.origin + location.pathname + '#/battle?join=' + B.room.code));
    render();
    window.__battleKey = (e) => { if (B && B.phase === 'play' && !document.querySelector('.modal-bg')) { const i = '1234'.indexOf(e.key); const j = ['a', 'b', 'c', 'd'].indexOf(e.key.toLowerCase()); const k = i >= 0 ? i : j; if (k >= 0) { const b = EZ.$$('.arena .opt')[k]; if (b) b.click(); } } };
    document.addEventListener('keydown', window.__battleKey);
    if (B.auto && B.phase === 'lobby' && !B.room) { B.timers.push(setTimeout(() => { if (B && B.phase === 'lobby') runCountdown(Date.now() + 3500); }, 2200)); }
    return () => { document.removeEventListener('keydown', window.__battleKey); if (B && B.phase !== 'result') { if (B.phase === 'play' || B.phase === 'wait') { send({ t: 'leave' }); forfeitMe(); } clearAll(); B = null; } else if (B) { clearAll(); } };
  };

  const side = (p, score, right, you) => `<div class="side ${right ? 'r' : ''}">${p.ai ? EZ.aiLogo(46, true) : EZ.avatar(p.name, p.color, 46)}<div class="grow"><b class="trunc">${esc(p.name)}${you ? ' <span class="xs muted">(you)</span>' : ''}</b><span class="xs muted">Rating ${EZ.fmt(p.rating)}</span></div><div class="sc">${score}</div></div>`;
  const shell = (inner, title) => `<div class="arena"><div class="arena-in"><div class="play-top"><button class="btn btn-soft btn-sm" data-act="b-exit">${ico('x', 16)} ${B.phase === 'result' ? 'Close' : 'Exit'}</button><div class="grow center"><b>${ico('swords', 18)} ${esc(title || MODES[B.mode || 'score'].name)}</b></div><div class="timer" id="bTimer" style="visibility:${B.phase === 'play' ? 'visible' : 'hidden'}">${ico('clock', 16)}<span>${EZ.dur(B.minutes * 60)}</span></div></div>${inner}</div></div>`;
  function render() {
    const root = EZ.$('#view'); if (!B || !root) return; const u = EZ.me(); const you = { name: u.name, color: u.color, rating: u.rating };
    if (B.phase === 'joining') { root.innerHTML = shell(`<div class="card center"><div class="typing"><i></i><i></i><i></i></div><h3 class="mt">Joining room ${esc(B.room.code)}…</h3></div>`, 'Joining'); return; }
    if (B.phase === 'lobby') {
      const info = `<div class="grid g3 mt"><div class="stat"><b>${MODES[B.mode].name.split(' ')[0]}</b><small>Mode</small></div><div class="stat"><b>${B.count}</b><small>Questions</small></div><div class="stat"><b>${B.minutes} min</b><small>Time limit</small></div></div><p class="small muted mt center">${esc(topicLabel(B.topics))}</p>`;
      if (B.room) {
        const host = B.room.host;
        root.innerHTML = shell(`<div class="card center"><span class="pill">🔒 Private room</span>${host ? `<p class="muted mt">Share this code with a friend</p><div class="room-code mt" aria-label="Room code">${esc(B.room.code)}</div><div class="row wrap mt" style="justify-content:center"><button class="btn btn-soft btn-sm" data-act="b-copy">${ico('copy', 14)} Copy code</button><button class="btn btn-soft btn-sm" data-act="b-copylink">${ico('link', 14)} Copy link</button></div>` : `<h3 class="mt">Joined room ${esc(B.room.code)}</h3>`}
          <div class="vs mt2">${side(you, '–', false, true)}<div class="mid">VS</div>${B.opp.empty ? `<div class="side r"><span class="avatar" style="width:46px;height:46px;background:var(--line2)">?</span><div class="grow"><b>Waiting…</b><div class="typing"><i></i><i></i><i></i></div></div></div>` : side(B.opp, '–', true)}</div>${info}
          ${host ? `<button class="btn btn-primary btn-lg full mt2" data-act="b-start" ${B.opp.empty ? 'disabled' : ''}>${B.opp.empty ? 'Waiting for opponent…' : 'Start battle ⚔️'}</button>` : `<p class="muted mt2"><span class="typing"><i></i><i></i><i></i></span><br>Waiting for the host to start…</p>`}</div>`, 'Battle Lobby'); return;
      }
      root.innerHTML = shell(`<div class="card center"><span class="pill">⚔️ Challenge accepted</span><h2 class="mt">${esc(B.opp.name)} is ready!</h2><div class="vs mt2">${side(you, '–', false, true)}<div class="mid">VS</div>${side(B.opp, '–', true)}</div>${info}<button class="btn btn-primary btn-lg full mt2" data-act="b-start">Start now</button><p class="xs muted mt">Starting automatically…</p></div>`, 'Battle Lobby'); return;
    }
    if (B.phase === 'play') { drawQ(); return; }
    if (B.phase === 'wait') { root.innerHTML = shell(`<div class="card center"><div class="typing"><i></i><i></i><i></i></div><h3 class="mt">You finished! Waiting for ${esc(B.opp.name)}…</h3><p class="muted">They have answered ${B.ot.i}/${B.count}.</p></div>`); return; }
    if (B.phase === 'result') { drawResult(); return; }
  }
  function runCountdown(at) {
    if (!B || B.phase === 'count' || B.phase === 'play') return; B.phase = 'count'; B.startAt = at; EZ.ui.closeModals();
    const ov = document.createElement('div'); ov.className = 'countdown'; ov.innerHTML = `<div><div class="muted" style="color:#9db8ee;font-weight:700;letter-spacing:.1em">GET READY</div><div class="num" id="cdn">3</div><div style="color:#cfe0ff;font-weight:600">${esc(B.opp.name)} vs You</div></div>`; document.body.appendChild(ov);
    const iv = setInterval(() => { const s = Math.ceil((at - Date.now()) / 1000); const n = ov.querySelector('#cdn'); if (s > 0) { if (n && n.textContent != s) { n.textContent = s; n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; EZ.ui.beep('tick'); } } else { clearInterval(iv); ov.remove(); EZ.ui.beep('go'); startPlay(); } }, 100); B.timers.push(iv);
  }
  function startPlay() {
    if (!B) return; B.phase = 'play'; B.startAt = Date.now(); B.qStart = Date.now(); B.i = 0; B.lastHb = Date.now(); render();
    const iv = setInterval(() => {
      if (!B || B.phase === 'result') return clearInterval(iv); const left = Math.max(0, B.minutes * 60 - (Date.now() - B.startAt) / 1000); const tm = EZ.$('#bTimer span'); if (tm) { tm.textContent = EZ.dur(left); tm.parentNode.classList.toggle('low', left < 30); }
      if (B.bot) { const el = (Date.now() - B.startAt) / 1000; let c = 0, sc = 0, n = 0; B.bot.forEach(x => { if (x.at <= el) { n++; if (x.ok) { c++; sc += 100 + Math.round(Math.max(0, 12 - x.at / (n) * 1) / 12 * 30); } } }); const done = n >= B.count; Object.assign(B.ot, { i: n, correct: c, score: sc, done, at: done ? B.bot[B.count - 1].at : 0 }); upd(); }
      if (B.room && B.phase !== 'result' && Date.now() - B.lastHb > 10000 && !B.over) { EZ.ui.toast(B.opp.name + ' disconnected — you win by forfeit.'); B.ot.forfeit = true; finishAll(true); }
      if (left <= 0 && B.phase === 'play') finishMine();
    }, 250); B.timers.push(iv);
    if (B.room) { B.timers.push(setInterval(() => send({ t: 'hb' }), 2000)); }
  }
  function drawQ() {
    const root = EZ.$('#view'), q = B.qs[B.i]; const u = EZ.me(); const t = EZ.topic(q.topic);
    root.innerHTML = shell(`<div class="vs">${side({ name: u.name, color: u.color, rating: u.rating }, `<span id="myS">${B.my.score}</span>`, false, true)}<div class="mid">Q ${B.i + 1}/${B.count}<div class="xs muted">VS</div></div>${side(B.opp, `<span id="opS">${B.ot.score}</span>`, true)}</div>
      <div class="row gap8 mb"><div class="grow"><div class="xs muted">You</div>${bar(B.i / B.count * 100)}</div><div class="grow"><div class="xs muted">${esc(B.opp.name)}</div><div class="bar bad"><i id="opBar" style="width:${B.ot.i / B.count * 100}%;background:linear-gradient(90deg,#ff8a3d,#f0508a)"></i></div></div></div>
      <div class="card qcard"><span class="pill violet">${esc(t ? t.name : '')}</span><div class="qtext">${esc(q.q)}</div><div class="opts ${q.opts.every(o => String(o).length < 22) ? 'two' : ''}">${q.opts.map((o, i) => `<button class="opt" data-act="b-pick" data-i="${i}"><span class="lt">${L(i)}</span><span>${esc(o)}</span></button>`).join('')}</div><p class="xs muted mt">${B.mode === 'speed' ? 'Finish first with 60%+ accuracy to win.' : 'Faster correct answers earn a bonus — answers under 1s are treated as guesses.'}</p></div>`);
    B.qStart = Date.now(); B.locked = false;
  }
  function upd() {
    if (!B || B.phase !== 'play') return; const o = EZ.$('#opS'); if (o) o.textContent = B.ot.score; const ob = EZ.$('#opBar'); if (ob) ob.style.width = (B.ot.i / B.count * 100) + '%';
  }
  function pick(i) {
    if (!B || B.phase !== 'play' || B.locked) return; B.locked = true; const q = B.qs[B.i]; const dt = (Date.now() - B.qStart) / 1000; const ok = i === q.ans;
    B.my.times.push(dt); let pts = 0; if (dt < GUESS_T) B.my.guesses++; else if (ok) pts = 100 + Math.round(Math.max(0, 12 - dt) / 12 * 40);
    if (ok) { B.my.correct++; } B.my.score += pts; EZ.recordAnswer(q, ok); EZ.ui.beep(ok ? 'ok' : 'bad');
    const bs = EZ.$$('.arena .opt'); bs.forEach((b, k) => { b.disabled = true; if (k === q.ans) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); }); const ms = EZ.$('#myS'); if (ms) ms.textContent = B.my.score;
    send({ t: 'prog', i: B.i + 1, score: B.my.score, correct: B.my.correct });
    setTimeout(() => { if (!B || B.phase !== 'play') return; B.i++; if (B.i >= B.count) finishMine(); else drawQ(); }, 650);
  }
  function validMine() { return B.my.guesses <= Math.max(1, Math.floor(B.count * .3)); }
  function finishMine() {
    if (!B || B.my.done) return; B.my.done = true; B.my.at = (Date.now() - B.startAt) / 1000; B.timers.forEach(clearInterval); B.timers = []; if (B.room) B.timers.push(setInterval(() => send({ t: 'hb' }), 2000));
    send({ t: 'final', score: B.my.score, correct: B.my.correct, at: B.my.at, valid: validMine(), guesses: B.my.guesses });
    if (B.bot) { const lim = B.minutes * 60; let c = 0, sc = 0, n = 0; B.bot.forEach(x => { if (x.at <= lim) { n++; if (x.ok) { c++; sc += 100 + Math.round(Math.max(0, 12 - x.at / n) / 12 * 30); } } }); Object.assign(B.ot, { i: n, correct: c, score: sc, done: true, at: n >= B.count ? B.bot[B.count - 1].at : lim }); /* in a speed battle the bot may already have been finished before I was */ resolve(); }
    else if (B.ot.done || B.ot.forfeit) resolve(); else { B.phase = 'wait'; render(); B.timers.push(setTimeout(() => { if (B && B.phase === 'wait') { B.ot.done = true; B.ot.at = B.minutes * 60; resolve(); } }, 20000)); }
  }
  function finishAll(forfeitOpp) { if (!B || B.over) return; B.my.done = true; if (!B.my.at) B.my.at = (Date.now() - (B.startAt || Date.now())) / 1000; B.ot.done = true; resolve(forfeitOpp); }
  function forfeitMe() { if (!B || B.over) return; B.over = true; const u = EZ.me(); const d = -12; u.rating = Math.max(100, u.rating + d); u.battles.unshift({ id: B.id, ts: Date.now(), mode: B.mode || 'score', topic: topicLabel(B.topics), opp: B.opp.name, me: B.my.score, them: B.ot.score, result: 'loss', delta: d, xp: 0 }); u.battles.length = Math.min(u.battles.length, 30); EZ.store.save(); }

  function resolve(oppForfeit) {
    if (!B || B.over) return; B.over = true; B.timers.forEach(clearInterval); B.timers = []; if (B.room) B.timers.push(setInterval(() => send({ t: 'hb' }), 2000));
    const u = EZ.me(); const total = B.count; const mine = { score: B.my.score, acc: B.my.correct / total, at: B.my.at, valid: validMine() }; const o = { score: B.ot.score, acc: B.ot.correct / total, at: B.ot.at, valid: B.ot.valid !== false };
    let res = 'draw';
    if (oppForfeit && B.ot.forfeit) res = 'win';
    else if (B.mode === 'score') { if (mine.valid !== o.valid) res = mine.valid ? 'win' : 'loss'; else if (mine.score !== o.score) res = mine.score > o.score ? 'win' : 'loss'; else if (mine.at !== o.at) res = mine.at < o.at ? 'win' : 'loss'; }
    else { const me2 = mine.valid && mine.acc >= .6, op2 = o.valid && o.acc >= .6; if (me2 && op2) res = mine.at === o.at ? 'draw' : mine.at < o.at ? 'win' : 'loss'; else if (me2 !== op2) res = me2 ? 'win' : 'loss'; else res = mine.acc === o.acc ? 'draw' : mine.acc > o.acc ? 'win' : 'loss'; }
    const exp = 1 / (1 + Math.pow(10, ((B.opp.rating || 1000) - u.rating) / 400)); let delta = Math.round(24 * ((res === 'win' ? 1 : res === 'draw' ? .5 : 0) - exp)); if (B.opp.ai) delta = Math.round(delta * .5); u.rating = Math.max(100, u.rating + delta);
    const r = EZ.rules(); const xp = EZ.addXP('battle', res === 'win' ? r.battleWin : res === 'draw' ? Math.round(r.battleLoss * 1.5) : r.battleLoss, r.battleCap, u, true);
    u.battles.unshift({ id: B.id, ts: Date.now(), mode: B.mode, topic: topicLabel(B.topics), opp: B.opp.name, me: mine.score, them: o.score, result: res, delta, xp }); u.battles.length = Math.min(u.battles.length, 30);
    EZ.touch(u); EZ.checkBadges(u); EZ.store.save(); B.result = { res, delta, xp, mine, o, forfeit: !!B.ot.forfeit, guessFlag: !mine.valid }; B.phase = 'result';
    if (res === 'win') { EZ.ui.confetti(); EZ.ui.beep('win'); } if (xp) EZ.ui.xpPop(xp); render();
  }
  function drawResult() {
    const root = EZ.$('#view'), R = B.result, u = EZ.me(); const total = B.count;
    root.innerHTML = shell(`<div class="card result-hero"><div style="font-size:54px">${R.res === 'win' ? '🏆' : R.res === 'draw' ? '🤝' : '💪'}</div><h1 style="font-size:36px;margin:6px 0" class="${R.res === 'win' ? '' : ''}">${R.res === 'win' ? 'YOU WIN!' : R.res === 'draw' ? 'DRAW' : 'GOOD BATTLE!'}</h1><p class="muted">${R.forfeit ? 'Your opponent left the battle.' : R.res === 'win' ? 'Brilliant — fair and square.' : R.res === 'draw' ? 'Perfectly matched.' : 'Review the explanations and challenge them again.'}</p>
      <div class="vs mt2">${side({ name: u.name, color: u.color, rating: u.rating }, R.mine.score, false, true)}<div class="mid">VS</div>${side(B.opp, R.o.score, true)}</div>
      <div class="rg"><div><b>${B.my.correct}/${total}</b><small>Correct</small></div><div><b>${pct(B.my.correct / total)}</b><small>Accuracy</small></div><div><b>+${R.xp}</b><small>XP earned</small></div><div><b style="color:var(--${R.delta >= 0 ? 'ok' : 'bad'})">${R.delta >= 0 ? '+' : ''}${R.delta}</b><small>Rating (${EZ.fmt(u.rating)})</small></div></div>
      ${R.guessFlag ? `<div class="hint-box mt">⚠️ Fair-play: too many answers were faster than 1 second, so this score was marked invalid.</div>` : ''}
      <div class="row wrap mt2" style="justify-content:center"><button class="btn btn-primary" data-act="b-rematch" ${B.myRematch ? 'disabled' : ''}>${ico('rotate', 16)} ${B.myRematch ? 'Waiting for opponent…' : B.oppRematch ? 'Accept rematch' : 'Rematch'}</button><button class="btn btn-soft" data-act="b-exit">Back to Battle</button></div></div>`, 'Battle Complete');
  }
  EZ.battleApi = EZ.battleApi || {}; Object.assign(EZ.battleApi, { createRoom, joinRoom, busy: () => !!B, setup, MODES, pickQs, topicLabel });
})();
