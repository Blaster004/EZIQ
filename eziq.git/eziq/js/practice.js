/* EZIQ — Practice, Quick Practice, session player, Board Questions */
(function () {
  const { esc, ico, tile, ring, bar, empty, fmt, pct } = EZ; const V = EZ.views = EZ.views || {};
  const L = (i) => String.fromCharCode(65 + i);

  /* ---------- session engine ---------- */
  EZ.dailyInfo = function (u) {
    u = u || EZ.me(); const d = EZ.today(); const weak = EZ.weakTopics(u)[0];
    return { date: d, done: u.dailyDone.includes(d), count: 10, xp: EZ.rules().daily, weak: weak ? weak.t : null };
  };
  EZ.startSession = function (cfg) {
    const u = EZ.me(); if (!u) return;
    let pool;
    const rnd = cfg.seed ? EZ.rng(cfg.seed) : Math.random;
    if (cfg.qs) pool = cfg.qs.slice();
    else if (cfg.kind === 'mistakes') pool = u.wrongs.map(EZ.qById).filter(q => q && !EZ.db().custom.hidden.includes(q.id));
    else { const all = EZ.allQuestions(); pool = cfg.topics && cfg.topics.length ? all.filter(q => cfg.topics.includes(q.topic)) : all; }
    pool = EZ.shuffle(pool, rnd);
    if (!cfg.qs && !cfg.seed) pool.sort((a, b) => (u.done[a.id] === 1 ? 1 : 0) - (u.done[b.id] === 1 ? 1 : 0)); /* unmastered first */
    const count = Math.min(cfg.count || 10, pool.length);
    if (!count) { EZ.ui.toast(cfg.kind === 'mistakes' ? 'No saved mistakes — great job! 🎉' : 'No questions available for this selection yet.', 'bad'); return; }
    const qs = pool.slice(0, count).map(q => cfg.qs ? q : EZ.shuffleOpts(q, rnd));
    EZ.session = { id: EZ.uid('s'), kind: cfg.kind || 'practice', title: cfg.title || 'Practice', qs, i: 0, picks: [], hinted: [], times: [], t0: Date.now(), qStart: Date.now(), xp: 0, done: false, onFinish: cfg.onFinish || null, requested: cfg.count || 10, back: cfg.back || '/quick' };
    EZ.go('/play');
  };
  EZ.db = () => EZ.store.db;

  EZ.on('start-quick', () => {
    const sel = EZ.$$('#qpTopics .chip.on').map(c => c.dataset.id); const n = +(EZ.$('#qpCount .on') || {}).dataset?.n || 10;
    EZ.startSession({ kind: 'quick', topics: sel.includes('all') || !sel.length ? null : sel, count: n, title: 'Quick Practice' });
  });
  EZ.on('start-daily', () => { const u = EZ.me(), d = EZ.today(); const info = EZ.dailyInfo(u); EZ.startSession({ kind: 'daily', seed: 'daily-' + d, count: info.count, title: 'Daily Challenge' }); });
  EZ.on('start-topic', (el) => { const t = EZ.topic(el.dataset.id); EZ.startSession({ kind: 'practice', topics: [el.dataset.id], count: +el.dataset.n || 10, title: t.name, back: '/practice/' + el.dataset.id }); });
  EZ.on('start-mistakes', () => EZ.startSession({ kind: 'mistakes', count: 15, title: 'Review Mistakes', back: '/practice' }));
  EZ.on('qp-count', (el) => { EZ.$$('#qpCount button').forEach(b => b.classList.toggle('on', b === el)); });
  EZ.on('qp-topic', (el) => {
    const box = EZ.$('#qpTopics'); if (el.dataset.id === 'all') { EZ.$$('.chip', box).forEach(c => c.classList.toggle('on', c === el)); } else { EZ.$('[data-id=all]', box).classList.remove('on'); el.classList.toggle('on'); if (!EZ.$('.chip.on', box)) EZ.$('[data-id=all]', box).classList.add('on'); }
    const sel = EZ.$$('.chip.on', box).map(c => c.dataset.id); const n = sel.includes('all') ? EZ.allQuestions().length : EZ.allQuestions().filter(q => sel.includes(q.topic)).length; EZ.$('#qpAvail').textContent = n + ' questions available';
  });

  /* ---------- Practice (topic list) ---------- */
  V.practice = function (root, args, q) {
    const u = EZ.me();
    if (args[0]) return topicDetail(root, args[0], q);
    let filter = 'all';
    const draw = () => {
      let list = EZ.topics().map(t => ({ t, p: EZ.topicProgress(t.id, u) }));
      if (filter === 'weak') list = list.filter(x => x.p.acc !== null && x.p.acc < .75);
      if (filter === 'done') list = list.filter(x => x.p.total && x.p.mastered === x.p.total);
      if (filter === 'new') list = list.filter(x => !x.p.solved);
      EZ.$('#topicGrid').innerHTML = list.length ? list.map(({ t, p }) => `
        <div class="card topic-card hover">
          <div class="row">${tile(t.icon, t.tone, 'lg')}<div class="grow"><h3>${esc(t.name)}</h3><div class="xs muted">${p.total} questions${t.custom ? ' · custom' : ''}</div></div>${ring(p.pct, 56, p.pct + '%', '', 6)}</div>
          <div>${bar(p.pct)}</div>
          <div class="meta"><span>${p.mastered}/${p.total} mastered</span><span>${p.acc === null ? 'Not started' : 'Accuracy ' + pct(p.acc)}</span></div>
          <div class="acts"><a class="btn btn-soft btn-sm" href="#/practice/${t.id}">Learn</a><button class="btn btn-primary btn-sm" data-act="start-topic" data-id="${t.id}" data-n="10">Practice →</button></div>
        </div>`).join('') : empty('layers', 'Nothing here yet', filter === 'weak' ? 'No weak topics — keep it up!' : 'No topics match this filter.');
    };
    const wrongN = u.wrongs.length; const di = EZ.dailyInfo(u);
    root.innerHTML = `
      <div class="page-h"><div><span class="pill">📘 Learn & Practice</span><h1>${EZ.t('Grammar Practice')}</h1><p>Pick a topic, read the lesson, then practise with instant explanations.</p></div></div>
      <div class="grid g2 mb">
        <div class="card row" style="background:linear-gradient(110deg,var(--t-violetbg),var(--t-bluebg))">${tile('target', 'violet', 'lg')}<div class="grow"><h3>Daily Challenge</h3><div class="small muted">${di.done ? 'Completed today — come back tomorrow!' : '10 mixed questions · +' + di.xp + ' XP'}</div></div><button class="btn ${di.done ? 'btn-soft' : 'btn-primary'} btn-sm" data-act="start-daily">${di.done ? 'Replay' : 'Start'}</button></div>
        <div class="card row" style="background:linear-gradient(110deg,var(--t-pinkbg),var(--t-orangebg))">${tile('rotate', 'pink', 'lg')}<div class="grow"><h3>Mistakes Notebook</h3><div class="small muted">${wrongN ? wrongN + ' question' + (wrongN > 1 ? 's' : '') + ' to review' : 'No mistakes saved yet'}</div></div><button class="btn btn-soft btn-sm" data-act="start-mistakes" ${wrongN ? '' : 'disabled'}>Review</button></div>
      </div>
      <div class="chips mb" id="topicFilter">${[['all', 'All topics'], ['weak', 'Weak areas'], ['done', 'Completed'], ['new', 'Not started']].map(([k, l]) => `<button class="chip ${k === 'all' ? 'on' : ''}" data-act="tf" data-k="${k}">${l}</button>`).join('')}</div>
      <div class="grid auto" id="topicGrid"></div>`;
    EZ.on('tf', (el) => { filter = el.dataset.k; EZ.$$('#topicFilter .chip').forEach(c => c.classList.toggle('on', c === el)); draw(); });
    draw();
  };

  function topicDetail(root, id, q) {
    const u = EZ.me(), t = EZ.topic(id); if (!t) { root.innerHTML = empty('layers', 'Topic not found', 'This topic does not exist.', '<a class="btn btn-primary" href="#/practice">Back to topics</a>'); return; }
    const p = EZ.topicProgress(id, u); const qs = EZ.questionsOf(id); let lang = EZ.lang() === 'bn' ? 'bn' : 'en';
    const body = () => `<h3 class="mb" style="font-size:18px">Lesson</h3><p class="${lang === 'bn' ? 'bn' : ''}" style="font-size:16px;line-height:1.75;color:var(--text2)">${esc(lang === 'bn' ? t.bn : t.en)}</p><div class="hint-box mt">💡 <b>Tip:</b> ${esc(t.tip)}</div>`;
    root.innerHTML = `
      <a class="crumb" href="#/practice">${ico('arrowL', 16)} All topics</a>
      <div class="page-h"><div class="row">${tile(t.icon, t.tone, 'lg')}<div><h1 style="margin:0">${esc(t.name)}</h1><p>${p.total} practice questions</p></div></div>
        <div class="row wrap"><button class="btn btn-soft" data-act="start-topic" data-id="${id}" data-n="5">5 questions</button><button class="btn btn-primary" data-act="start-topic" data-id="${id}" data-n="10">Practice 10 →</button></div></div>
      <div class="split">
        <div class="grid">
          <div class="card"><div class="row between mb"><span class="pill">📖 Learn</span><div class="seg" id="lessonLang"><button class="${lang === 'en' ? 'on' : ''}" data-act="lesson-lang" data-l="en">English</button><button class="${lang === 'bn' ? 'on' : ''}" data-act="lesson-lang" data-l="bn">বাংলা</button></div></div><div id="lessonBody">${body()}</div>
            <div class="row wrap mt"><button class="btn btn-soft btn-sm" data-act="ask-topic" data-id="${id}">${ico('bot', 16)} Ask EZIQ AI about this</button></div></div>
          <div class="card"><div class="card-h"><div><h2>Worked examples</h2><div class="sub">Tap a question to reveal the answer and the reason.</div></div></div>
            <div class="rev">${qs.slice(0, 4).map((x, i) => `<details class="rev-item"><summary style="cursor:pointer;font-weight:600">${i + 1}. ${esc(x.q)}</summary><div class="mt small"><div class="chips mb">${x.opts.map((o, k) => `<span class="pill ${k === x.ans ? 'ok' : 'gray'}">${L(k)}. ${esc(o)}</span>`).join('')}</div><p class="muted">${esc(x.exp)}</p></div></details>`).join('') || '<p class="muted">No questions yet.</p>'}</div></div>
        </div>
        <div class="grid">
          <div class="card center">${ring(p.pct, 120, p.pct + '%', 'mastered', 10)}<div class="stat-grid mt"><div class="stat"><b>${p.solved}</b><small>Attempts</small></div><div class="stat"><b>${p.acc === null ? '—' : pct(p.acc)}</b><small>Accuracy</small></div><div class="stat"><b>${p.mastered}/${p.total}</b><small>Mastered</small></div></div>
            <p class="small muted mt">${p.last ? 'Last practised ' + EZ.ago(p.last) : 'You haven’t practised this topic yet.'}</p></div>
        </div>
      </div>`;
    EZ.on('lesson-lang', (el) => { lang = el.dataset.l; EZ.$$('#lessonLang button').forEach(b => b.classList.toggle('on', b === el)); EZ.$('#lessonBody').innerHTML = body(); });
    EZ.on('ask-topic', (el) => EZ.go('/ai?q=' + encodeURIComponent('Explain ' + t.name)));
  }

  /* ---------- Quick Practice ---------- */
  V.quick = function (root) {
    const u = EZ.me(); const di = EZ.dailyInfo(u); const total = EZ.allQuestions().length;
    const recent = u.sessions.slice(0, 5);
    root.innerHTML = `
      <div class="page-h"><div><span class="pill">⚡ Fast Practice</span><h1>${EZ.t('Quick Practice')}</h1><p>Short sessions with instant feedback and a performance report.</p></div></div>
      <div class="split">
        <div class="grid">
          <div class="card">
            <div class="card-h"><div><h2>1 · Choose topics</h2><div class="sub">Select one or more, or practise everything mixed.</div></div></div>
            <div class="chips" id="qpTopics"><button class="chip on" data-act="qp-topic" data-id="all">All topics (mixed)</button>${EZ.topics().map(t => `<button class="chip" data-act="qp-topic" data-id="${t.id}">${esc(t.name)}</button>`).join('')}</div>
            <p class="small muted mt" id="qpAvail">${total} questions available</p>
            <hr class="sep"><div class="card-h"><div><h2>2 · How many questions?</h2></div></div>
            <div class="row wrap gap8" id="qpCount">${[5, 10, 20, 30].map(n => `<button class="opt-btn ${n === 10 ? 'on' : ''}" data-act="qp-count" data-n="${n}">${n}</button>`).join('')}</div>
            <p class="small muted mt">Unmastered questions come first. If a topic has fewer questions than you ask for, you’ll get all that are available.</p>
            <button class="btn btn-primary btn-lg full mt2" data-act="start-quick">Start practice ${ico('arrowR', 18)}</button>
          </div>
        </div>
        <div class="grid">
          <div class="card" style="background:linear-gradient(140deg,var(--t-violetbg),var(--t-bluebg))"><div class="row">${tile('target', 'violet', 'lg')}<div><h3>Daily Challenge</h3><div class="small muted">10 mixed questions · +${di.xp} XP</div></div></div><button class="btn ${di.done ? 'btn-soft' : 'btn-primary'} full mt" data-act="start-daily">${di.done ? '✓ Done today — replay' : 'Start challenge →'}</button></div>
          <div class="card"><div class="card-h"><h2>Recent sessions</h2></div>${recent.length ? recent.map(s => `<div class="row" style="padding:10px 0;border-top:1px solid var(--line)"><div class="grow"><b class="small">${esc(s.title)}</b><div class="xs muted">${EZ.ago(s.ts)} · ${EZ.dur(s.time)}</div></div><span class="pill ${s.correct / s.total >= .7 ? 'ok' : 'warn'}">${s.correct}/${s.total}</span></div>`).join('') : `<p class="muted small">No sessions yet — your results will show up here.</p>`}</div>
        </div>
      </div>`;
  };

  /* ---------- Session player ---------- */
  V.play = function (root) {
    const S = EZ.session; const u = EZ.me();
    if (!S) { root.innerHTML = empty('bolt', 'No active session', 'Start a practice session to see questions here.', '<a class="btn btn-primary" href="#/quick">Go to Quick Practice</a>'); return; }
    let tick, answered = false, hinted = false;
    const elapsed = () => Math.round((Date.now() - S.t0) / 1000);
    const cleanup = () => { clearInterval(tick); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => {
      if (S.done || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.querySelector('.modal-bg')) return;
      const k = e.key.toLowerCase(); const idx = '1234'.includes(k) && k ? +k - 1 : ['a', 'b', 'c', 'd'].indexOf(k);
      if (idx >= 0 && !answered) { const b = EZ.$$('.opt')[idx]; if (b) b.click(); } else if ((e.key === 'Enter' || e.key === 'ArrowRight') && answered) { const n = EZ.$('#nextBtn'); if (n) n.click(); }
    };
    document.addEventListener('keydown', onKey);

    function drawQ() {
      answered = false; hinted = false; const q = S.qs[S.i]; S.qStart = Date.now(); const t = EZ.topic(q.topic);
      const two = q.opts.every(o => String(o).length < 22);
      root.innerHTML = `
        <div class="play">
          <div class="play-top"><button class="btn btn-soft btn-sm" data-act="play-exit">${ico('x', 16)} Exit</button><div class="grow center"><b>${esc(S.title)}</b></div><div class="timer">${ico('clock', 16)}<span id="pt">${EZ.dur(elapsed())}</span></div></div>
          <div class="row small muted" style="margin-bottom:8px"><b>Question ${S.i + 1} of ${S.qs.length}</b><span class="grow"></span><span>${S.picks.filter((p, i) => p === S.qs[i].ans).length} correct</span></div>
          ${bar((S.i) / S.qs.length * 100)}
          <div class="card qcard mt">
            <div class="row between"><span class="pill violet">${esc(t ? t.name : 'Community quiz')}</span><button class="act ${u.savedQ.includes(q.id) ? 'on save' : ''}" data-act="save-q" data-id="${esc(q.id || '')}" aria-label="Bookmark question">${ico('bookmark', 18)}</button></div>
            <div class="qtext">${esc(q.q)}</div>
            <div class="opts ${two ? 'two' : ''}" id="opts">${q.opts.map((o, i) => `<button class="opt" data-act="pick" data-i="${i}"><span class="lt">${L(i)}</span><span>${esc(o)}</span></button>`).join('')}</div>
            <div id="fb"></div>
            <div class="row between mt2 wrap" id="qActs"><div class="row wrap gap8"><button class="btn btn-soft btn-sm" data-act="hint">${ico('bulb', 16)} Hint</button></div><span class="xs muted hide-m">Keys: 1–4 to answer · Enter for next</span></div>
          </div>
        </div>`;
    }
    function pick(i) {
      if (answered) return; answered = true; const q = S.qs[S.i]; const ok = i === q.ans; const dt = (Date.now() - S.qStart) / 1000;
      S.picks[S.i] = i; S.times[S.i] = dt; S.hinted[S.i] = hinted;
      if (S.kind !== 'quiz') EZ.recordAnswer(q, ok);
      EZ.ui.beep(ok ? 'ok' : 'bad');
      const bs = EZ.$$('.opt'); bs.forEach((b, k) => { b.disabled = true; b.classList.remove('sel'); if (k === q.ans) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); });
      const t = EZ.topic(q.topic); EZ.aiCtx = { q, picked: i, topic: q.topic };
      EZ.$('#fb').innerHTML = `<div class="explain ${ok ? 'ok' : 'bad'}"><h4>${ok ? '✅ Correct!' : '❌ Not quite'} ${ok ? '' : `<span class="muted small" style="font-weight:500">Answer: ${esc(q.opts[q.ans])}</span>`}</h4><p>${esc(q.exp || 'Review the lesson for this topic to understand the rule.')}</p>${t && S.kind !== 'quiz' ? `<details class="mt small"><summary style="cursor:pointer;font-weight:600">বাংলায় ব্যাখ্যা</summary><p class="bn mt">${esc(t.bn)}</p></details>` : ''}</div>`;
      EZ.$('#qActs').innerHTML = `<div class="row wrap gap8"><button class="btn btn-soft btn-sm" data-act="ask-ai-q">${ico('bot', 16)} Ask EZIQ AI</button></div><button class="btn btn-primary" id="nextBtn" data-act="next-q">${S.i + 1 >= S.qs.length ? 'See results' : 'Next'} ${ico('arrowR', 16)}</button>`;
      const nb = EZ.$('#nextBtn'); if (nb && innerWidth > 760) nb.focus({ preventScroll: true }); nb && nb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function hint() {
      if (answered || hinted) return; hinted = true; const q = S.qs[S.i], t = EZ.topic(q.topic);
      const drop = EZ.shuffle(q.opts.map((_, i) => i).filter(i => i !== q.ans)).slice(0, 2); const bs = EZ.$$('.opt'); drop.forEach(i => { bs[i].disabled = true; bs[i].style.opacity = .35; bs[i].style.textDecoration = 'line-through'; });
      EZ.$('#fb').innerHTML = `<div class="hint-box">💡 <b>Hint:</b> ${esc(t ? t.tip : 'Read the whole sentence and look for the clue word.')} <span class="muted">(Two wrong options removed — a hinted answer earns half XP.)</span></div>`;
    }
    function finish() {
      S.done = true; clearInterval(tick); const r = EZ.rules(); const total = S.qs.length; const correct = S.picks.filter((p, i) => p === S.qs[i].ans).length; const time = elapsed();
      let xp = 0;
      if (S.kind !== 'quiz') {
        let base = 0; S.qs.forEach((q, i) => { if (S.picks[i] === q.ans) base += S.hinted[i] ? Math.round(r.correct / 2) : r.correct; });
        xp += EZ.addXP('practice', base, r.practiceCap, u, true);
        if (S.kind !== 'mistakes' && total >= 5) { xp += EZ.addXP('finish', r.finish + (correct / total >= .8 ? r.finishGood : 0), 60, u, true); }
        if (S.kind === 'daily' && !u.dailyDone.includes(EZ.today())) { u.dailyDone.push(EZ.today()); xp += EZ.addXP('daily', r.daily, r.daily, u, true); EZ.notify('🎯 Daily challenge completed! +' + r.daily + ' XP', u); }
      } else if (S.onFinish) xp += S.onFinish({ correct, total, time }) || 0;
      S.xp = xp; EZ.touch(u);
      const topics = {}; S.qs.forEach((q, i) => { const k = q.topic; (topics[k] = topics[k] || { t: 0, c: 0 }); topics[k].t++; if (S.picks[i] === q.ans) topics[k].c++; });
      u.sessions.unshift({ id: S.id, title: S.title, kind: S.kind, ts: Date.now(), total, correct, time, xp }); u.sessions.length = Math.min(u.sessions.length, 20);
      EZ.checkBadges(u); EZ.store.save(); if (xp) EZ.ui.xpPop(xp); if (correct / total >= .8) EZ.ui.confetti(); EZ.ui.beep('win'); S.topics = topics; drawResult();
    }
    function drawResult() {
      const total = S.qs.length, correct = S.picks.filter((p, i) => p === S.qs[i].ans).length, acc = correct / total, time = elapsed();
      const wrong = S.qs.map((q, i) => ({ q, i })).filter(x => S.picks[x.i] !== x.q.ans);
      root.innerHTML = `<div class="play">
        <div class="card result-hero"><div class="pill ${acc >= .7 ? 'ok' : 'warn'}">${acc >= .9 ? '🏆 Outstanding!' : acc >= .7 ? '🎉 Great job!' : acc >= .5 ? '👍 Good effort' : '💪 Keep practising'}</div>
          <div class="score mt">${correct}/${total}</div><p class="muted">${esc(S.title)} complete</p>
          <div class="rg"><div><b>${pct(acc)}</b><small>Accuracy</small></div><div><b>${EZ.dur(time)}</b><small>Time</small></div><div><b>${(time / total).toFixed(1)}s</b><small>Avg / question</small></div><div><b>+${S.xp}</b><small>XP earned</small></div></div>
          <div class="row wrap mt2" style="justify-content:center"><button class="btn btn-primary" data-act="play-again">${ico('rotate', 16)} Try again</button>${wrong.length ? `<button class="btn btn-soft" data-act="ask-ai-mistakes">${ico('bot', 16)} Ask EZIQ AI</button>` : ''}<a class="btn btn-soft" href="#${S.back}">Back</a></div></div>
        ${Object.keys(S.topics || {}).length > 1 ? `<div class="card mt"><div class="card-h"><h2>By topic</h2></div>${Object.keys(S.topics).map(k => { const x = S.topics[k], t = EZ.topic(k); return `<div style="margin-bottom:12px"><div class="row between small"><b>${esc(t ? t.name : k)}</b><span>${x.c}/${x.t}</span></div>${bar(x.c / x.t * 100, x.c / x.t >= .7 ? 'ok' : x.c / x.t >= .5 ? 'warn' : 'bad')}</div>`; }).join('')}</div>` : ''}
        <div class="card mt"><div class="card-h"><div><h2>Review answers</h2><div class="sub">${wrong.length ? wrong.length + ' to learn from' : 'Perfect — nothing to fix!'}</div></div></div><div class="rev">${S.qs.map((q, i) => { const ok = S.picks[i] === q.ans; return `<div class="rev-item ${ok ? 'ok' : 'bad'}"><b>${i + 1}. ${esc(q.q)}</b><div class="small mt">${ok ? '✅' : '❌'} Your answer: <b>${S.picks[i] == null ? '—' : esc(q.opts[S.picks[i]])}</b>${ok ? '' : ` · Correct: <b>${esc(q.opts[q.ans])}</b>`}</div><p class="small muted mt">${esc(q.exp || '')}</p></div>`; }).join('')}</div></div></div>`;
      window.scrollTo({ top: 0 });
    }
    EZ.on('pick', (el) => pick(+el.dataset.i));
    EZ.on('hint', hint);
    EZ.on('next-q', () => { if (S.i + 1 >= S.qs.length) finish(); else { S.i++; drawQ(); window.scrollTo({ top: 0 }); } });
    EZ.on('play-again', () => { if (S.kind === 'daily') EZ.startSession({ kind: 'daily', seed: 'daily-' + EZ.today() + '-r' + Date.now(), count: S.requested, title: S.title }); else EZ.startSession({ kind: S.kind, qs: S.kind === 'quiz' ? S.qs : null, topics: [...new Set(S.qs.map(q => q.topic))], count: S.requested, title: S.title, onFinish: S.onFinish, back: S.back }); });
    EZ.on('play-exit', async () => { if (S.done || await EZ.ui.confirm('Leave this session?', 'Your answers so far are saved, but the session results will not be recorded.', 'Leave', true)) { S.done = true; EZ.go(S.back || '/quick'); } });
    EZ.on('ask-ai-q', () => EZ.go('/ai?ctx=1&q=' + encodeURIComponent('Explain this')));
    EZ.on('ask-ai-mistakes', () => { const w = S.qs.find((q, i) => S.picks[i] !== q.ans); EZ.aiCtx = { q: w, picked: S.picks[S.qs.indexOf(w)], topic: w.topic }; EZ.go('/ai?ctx=1&q=' + encodeURIComponent('Explain this')); });
    EZ.on('save-q', (el) => { const id = el.dataset.id; if (!id) return; const i = u.savedQ.indexOf(id); if (i >= 0) u.savedQ.splice(i, 1); else u.savedQ.push(id); el.classList.toggle('on', i < 0); el.classList.toggle('save', i < 0); EZ.store.saveSoon(); EZ.ui.toast(i < 0 ? 'Question bookmarked' : 'Bookmark removed'); });

    if (S.done) drawResult(); else { drawQ(); tick = setInterval(() => { const e = EZ.$('#pt'); if (e) e.textContent = EZ.dur(elapsed()); }, 1000); }
    return cleanup;
  };

  /* ---------- Board Questions ---------- */
  V.board = function (root) {
    const u = EZ.me(); let tab = 'official', shown = 20; const F = { s: '', board: '', year: '', topic: '', type: '' }; const answered = {};
    const years = []; for (let y = new Date().getFullYear(); y >= 2012; y--) years.push(y);
    const list = () => {
      let qs = tab === 'official' ? EZ.allQuestions().filter(q => q.official) : EZ.allQuestions().filter(q => !q.official);
      if (F.s) qs = qs.filter(q => (q.q + ' ' + q.opts.join(' ')).toLowerCase().includes(F.s.toLowerCase()));
      if (F.topic) qs = qs.filter(q => q.topic === F.topic); if (F.type) qs = qs.filter(q => (q.type || 'MCQ') === F.type);
      if (tab === 'official') { if (F.board) qs = qs.filter(q => q.board === F.board); if (F.year) qs = qs.filter(q => String(q.year) === F.year); }
      return qs;
    };
    const card = (q) => { const t = EZ.topic(q.topic); const a = answered[q.id];
      return `<div class="card post" data-qid="${esc(q.id)}"><div class="row wrap gap8">${q.official ? `<span class="pill ok">✔ Official · Verified</span><span class="pill gray">${esc(q.board || '—')} · ${esc(q.year || '—')}</span>` : `<span class="pill gray">Practice question · not an official board question</span>`}<span class="pill violet">${esc(t ? t.name : q.topic)}</span><span class="pill gray">${esc(q.type || 'MCQ')}</span><span class="grow"></span><button class="act ${u.savedQ.includes(q.id) ? 'on save' : ''}" data-act="save-q" data-id="${esc(q.id)}" aria-label="Bookmark">${ico('bookmark', 18)}</button></div>
        <div style="font-weight:700;font-size:16.5px">${esc(q.q)}</div>
        <div class="opts two">${q.opts.map((o, i) => `<button class="opt ${a != null ? (i === q.ans ? 'ok' : i === a ? 'bad' : '') : ''}" ${a != null ? 'disabled' : ''} data-act="bq-pick" data-id="${esc(q.id)}" data-i="${i}"><span class="lt">${L(i)}</span><span>${esc(o)}</span></button>`).join('')}</div>
        ${a != null ? `<div class="explain ${a === q.ans ? 'ok' : 'bad'}"><h4>${a === q.ans ? '✅ Correct' : '❌ Answer: ' + esc(q.opts[q.ans])}</h4><p>${esc(q.exp || '')}</p>${q.source ? `<p class="xs muted mt">Source: ${esc(q.source)}</p>` : ''}</div>` : ''}</div>`; };
    const draw = () => {
      const qs = list();
      EZ.$('#bqList').innerHTML = qs.length ? qs.slice(0, shown).map(card).join('') + (qs.length > shown ? `<button class="btn btn-soft full" data-act="bq-more">Show more (${qs.length - shown} left)</button>` : '') : (tab === 'official' ? empty('book', 'No verified board questions yet', 'EZIQ only labels a question “Official” after an admin verifies it against the original board paper. Until then, use the practice questions tab — they follow the board pattern but are clearly marked as practice questions.', `<button class="btn btn-primary" data-act="bq-tab" data-t="style">Open practice questions</button>${u.role === 'admin' ? ' <a class="btn btn-soft" href="#/admin">Add verified questions</a>' : ''}`) : empty('search', 'No questions match', 'Try clearing a filter.'));
      EZ.$('#bqCount').textContent = qs.length + ' question' + (qs.length === 1 ? '' : 's');
    };
    root.innerHTML = `
      <div class="page-h"><div><span class="pill">🏫 SSC Board</span><h1>${EZ.t('Board Questions')}</h1><p>Filter by board, year, topic and type. Only admin-verified questions are labelled official.</p></div><button class="btn btn-primary" data-act="bq-practice">${ico('bolt', 16)} Practise these</button></div>
      <div class="seg mb" id="bqTabs"><button class="on" data-act="bq-tab" data-t="official">Official (verified)</button><button data-act="bq-tab" data-t="style">Practice questions</button></div>
      <div class="card flat mb"><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">
        <input type="search" placeholder="Search questions…" data-input="bq-f" data-k="s" aria-label="Search">
        <select data-change="bq-f" data-k="board" id="bqBoard"><option value="">All boards</option>${EZ.BOARDS.map(b => `<option>${b}</option>`).join('')}</select>
        <select data-change="bq-f" data-k="year" id="bqYear"><option value="">All years</option>${years.map(y => `<option>${y}</option>`).join('')}</select>
        <select data-change="bq-f" data-k="topic"><option value="">All topics</option>${EZ.topics().map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select>
        <select data-change="bq-f" data-k="type"><option value="">All types</option><option>MCQ</option><option>Fill in the blank</option><option>Short answer</option></select></div></div>
      <p class="small muted mb" id="bqCount"></p><div class="feed" id="bqList"></div>`;
    EZ.on('bq-f', (el) => { F[el.dataset.k] = el.value; shown = 20; draw(); });
    EZ.on('bq-more', () => { shown += 20; draw(); });
    EZ.on('bq-tab', (el) => { tab = el.dataset.t; shown = 20; EZ.$$('#bqTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab)); EZ.$('#bqBoard').disabled = EZ.$('#bqYear').disabled = tab !== 'official'; draw(); });
    EZ.on('bq-pick', (el) => { const q = EZ.qById(el.dataset.id); if (!q || answered[q.id] != null) return; const i = +el.dataset.i; answered[q.id] = i; EZ.recordAnswer(q, i === q.ans); EZ.addXP('practice', i === q.ans ? EZ.rules().correct : 0, EZ.rules().practiceCap); EZ.ui.beep(i === q.ans ? 'ok' : 'bad'); const y = scrollY; draw(); scrollTo(0, y); });
    EZ.on('bq-practice', () => { const qs = list(); if (!qs.length) return EZ.ui.toast('No questions in this view to practise.', 'bad'); EZ.startSession({ kind: 'practice', qs: qs.map(q => EZ.shuffleOpts(q)), count: Math.min(20, qs.length), title: tab === 'official' ? 'Board Questions' : 'Board-style Practice', back: '/board' }); });
    draw();
  };
})();
