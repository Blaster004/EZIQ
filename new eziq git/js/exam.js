/* EZIQ — SSC Exam Mode (timed mock tests, navigation, review marks, results & analysis) */
(function () {
  const { esc, ico, tile, bar, empty, pct } = EZ; const V = EZ.views = EZ.views || {}; const L = (i) => String.fromCharCode(65 + i);

  EZ.examTemplates = () => {
    const base = [
      { id: 'model', title: 'SSC Model Test', q: 40, min: 40, icon: 'file', tone: 'violet', desc: 'Mixed grammar from all topics — closest to the real exam feel.' },
      { id: 'full', title: 'Full Grammar Test', q: 60, min: 60, icon: 'layers', tone: 'blue', desc: 'A long, comprehensive test across every topic.' },
      { id: 'mini', title: 'Mini Test', q: 20, min: 20, icon: 'bolt', tone: 'orange', desc: 'A quick checkpoint when you have 20 minutes.' },
      { id: 'topic', title: 'Topic Test', q: 10, min: 12, icon: 'target', tone: 'green', desc: 'Test yourself on a single grammar topic.', pick: true }
    ];
    return base.concat(EZ.db().custom.exams.map(e => ({ id: e.id, title: e.title, q: e.count, min: e.minutes, icon: 'trophy', tone: 'pink', desc: e.desc || 'Custom test by EZIQ.', topics: e.topics, custom: true })));
  };

  function buildExam(tpl, topicId) {
    const u = EZ.me(); let pool = EZ.allQuestions();
    const ts = topicId ? [topicId] : (tpl.topics && tpl.topics.length ? tpl.topics : null); if (ts) pool = pool.filter(q => ts.includes(q.topic));
    pool = EZ.shuffle(pool).sort((a, b) => (u.done[a.id] === 1 ? 1 : 0) - (u.done[b.id] === 1 ? 1 : 0) + (Math.random() - .5) * 0.0001);
    const n = Math.min(tpl.q, pool.length); if (!n) return null;
    const qs = EZ.shuffle(pool.slice(0, n)).map(q => EZ.shuffleOpts(q));
    const mins = n < tpl.q ? Math.max(5, Math.round(tpl.min * n / tpl.q)) : tpl.min;
    return { id: EZ.uid('x'), tpl: tpl.id, title: topicId ? (EZ.topic(topicId).name + ' Test') : tpl.title, qs, picks: {}, marks: {}, i: 0, start: Date.now(), dur: mins * 60 };
  }
  EZ.on('exam-start', (el) => {
    const u = EZ.me(); const tpl = EZ.examTemplates().find(t => t.id === el.dataset.id); if (!tpl) return;
    const go = async (topicId) => {
      if (u.activeExam && !(await EZ.ui.confirm('Replace unfinished exam?', 'You have an exam in progress. Starting a new one will discard it.', 'Start new', true))) return;
      const ex = buildExam(tpl, topicId); if (!ex) return EZ.ui.toast('Not enough questions for this test yet.', 'bad');
      u.activeExam = ex; EZ.store.save(); EZ.go('/exam');
    };
    if (tpl.pick) {
      const m = EZ.ui.modal(`<div class="modal-h"><h3>Choose a topic</h3><button class="icon-btn" data-close aria-label="Close">${ico('x', 18)}</button></div><div class="chips">${EZ.topics().map(t => `<button class="chip" data-t="${t.id}">${esc(t.name)}</button>`).join('')}</div>`);
      m.querySelectorAll('.chip').forEach(c => c.onclick = () => { m.close(); go(c.dataset.t); });
    } else go(null);
  });
  EZ.on('exam-resume', () => EZ.go('/exam'));

  V.exams = function (root) {
    const u = EZ.me(); const tpls = EZ.examTemplates(); const hist = u.exams.slice(0, 8); const ae = u.activeExam;
    root.innerHTML = `
      <div class="page-h"><div><span class="pill">📝 Test Mode</span><h1>${EZ.t('Exams')}</h1><p>Practise under real exam conditions — timer, question navigation, review marks and detailed analysis.</p></div></div>
      ${ae ? `<div class="banner mb"><span class="tile tone-orange">${ico('clock', 22)}</span><div class="grow"><b>Exam in progress: ${esc(ae.title)}</b><div class="small muted">${Object.keys(ae.picks).length}/${ae.qs.length} answered · ${EZ.dur(Math.max(0, ae.dur - (Date.now() - ae.start) / 1000))} left</div></div><button class="btn btn-primary btn-sm" data-act="exam-resume">Resume →</button></div>` : ''}
      <div class="grid auto mb">${tpls.map(t => `<div class="card hover col"><div class="row">${tile(t.icon, t.tone, 'lg')}<div><h3>${esc(t.title)}</h3><div class="small muted">${t.pick ? 'Pick a topic' : t.q + ' questions'} · ${t.min} min</div></div></div><p class="small muted grow">${esc(t.desc)}</p><button class="btn btn-primary" data-act="exam-start" data-id="${t.id}">Start exam ${ico('arrowR', 16)}</button></div>`).join('')}
        <div class="card hover col"><div class="row">${tile('book', 'cyan', 'lg')}<div><h3>Board Question Test</h3><div class="small muted">Verified board questions</div></div></div><p class="small muted grow">Practise official previous-year questions by board and year.</p><a class="btn btn-soft" href="#/board">Explore ${ico('arrowR', 16)}</a></div></div>
      <div class="card"><div class="card-h"><div><h2>Your exam history</h2><div class="sub">Tap an exam to review your answers.</div></div></div>
        ${hist.length ? `<div class="rev">${hist.map(h => `<a class="topic-row" href="#/exam-result/${h.id}"><span class="tile sm ${h.correct / h.total >= .7 ? 'tone-green' : h.correct / h.total >= .5 ? 'tone-orange' : 'tone-red'}">${ico('file', 18)}</span><div class="grow"><div class="nm">${esc(h.title)}</div><div class="sm">${new Date(h.ts).toLocaleDateString()} · ${EZ.dur(h.time)}</div></div><div class="score">${h.correct}/${h.total} · ${pct(h.correct / h.total)}</div></a>`).join('')}</div>` : EZ.empty('file', 'No exams yet', 'Take your first mock exam to see your marks and topic-wise analysis here.')}</div>`;
  };

  /* ---------- exam runner ---------- */
  V.exam = function (root) {
    const u = EZ.me(); let ex = u.activeExam; if (!ex) { root.innerHTML = empty('file', 'No exam in progress', 'Start a mock exam from the Exams page.', '<a class="btn btn-primary" href="#/exams">Go to Exams</a>'); return; }
    let tick; const left = () => Math.max(0, Math.round(ex.dur - (Date.now() - ex.start) / 1000));
    const cleanup = () => { clearInterval(tick); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.querySelector('.modal-bg')) return; const k = e.key.toLowerCase(); if ('abcd'.includes(k) && k.length === 1) { const b = EZ.$$('.opt')[k.charCodeAt(0) - 97]; if (b) b.click(); } else if (e.key === 'ArrowRight') go(ex.i + 1); else if (e.key === 'ArrowLeft') go(ex.i - 1); else if (k === 'm') EZ.acts['ex-mark'](); };
    document.addEventListener('keydown', onKey);
    const palette = () => `<div class="palette">${ex.qs.map((q, i) => `<button class="pal ${ex.picks[i] != null ? 'ans' : ''} ${ex.marks[i] ? 'mark' : ''} ${i === ex.i ? 'cur' : ''}" data-act="ex-go" data-i="${i}" aria-label="Question ${i + 1}">${i + 1}</button>`).join('')}</div><div class="legend"><span><i style="background:var(--t-bluebg);border-color:var(--primary)"></i>Answered</span><span><i style="background:var(--grad2);border-color:transparent"></i>Current</span><span><i style="background:var(--warn);border-radius:50%"></i>Marked</span><span><i></i>Unanswered</span></div>`;
    function draw() {
      const q = ex.qs[ex.i]; const t = EZ.topic(q.topic); const answered = Object.keys(ex.picks).length;
      root.innerHTML = `
        <div class="play" style="max-width:1100px"><div class="play-top"><button class="btn btn-soft btn-sm" data-act="ex-exit">${ico('arrowL', 16)} Pause</button><div class="grow center"><b>${esc(ex.title)}</b></div><div class="timer ${left() < 120 ? 'low' : ''}" id="exTimer">${ico('clock', 16)}<span>${EZ.dur(left())}</span></div></div>
        <div class="exam-wrap">
          <div class="card qcard"><div class="row between wrap"><span class="pill">Question ${ex.i + 1} / ${ex.qs.length}</span><span class="pill violet">${esc(t ? t.name : '')}</span></div>
            <div class="qtext">${esc(q.q)}</div>
            <div class="opts ${q.opts.every(o => String(o).length < 22) ? 'two' : ''}">${q.opts.map((o, i) => `<button class="opt ${ex.picks[ex.i] === i ? 'sel' : ''}" data-act="ex-pick" data-i="${i}"><span class="lt">${L(i)}</span><span>${esc(o)}</span></button>`).join('')}</div>
            <div class="row between mt2 wrap"><div class="row wrap gap8"><button class="btn btn-soft btn-sm" data-act="ex-go" data-i="${ex.i - 1}" ${ex.i === 0 ? 'disabled' : ''}>${ico('arrowL', 16)} Prev</button><button class="btn btn-soft btn-sm" data-act="ex-clear" ${ex.picks[ex.i] == null ? 'disabled' : ''}>Clear</button></div>
              <div class="row wrap gap8"><button class="btn btn-sm ${ex.marks[ex.i] ? 'btn-primary' : 'btn-soft'}" data-act="ex-mark">${ico('flag', 16)} ${ex.marks[ex.i] ? 'Marked' : 'Mark for review'}</button>${ex.i < ex.qs.length - 1 ? `<button class="btn btn-primary btn-sm" data-act="ex-go" data-i="${ex.i + 1}">Next ${ico('arrowR', 16)}</button>` : `<button class="btn btn-ok btn-sm" data-act="ex-submit">Submit ${ico('check', 16)}</button>`}</div></div>
            <p class="xs muted mt hide-m">Keys: A–D answer · ←/→ navigate · M mark</p></div>
          <div class="card pal-card"><div class="row between mb"><b>Questions</b><span class="small muted">${answered}/${ex.qs.length} answered</span></div>${bar(answered / ex.qs.length * 100)}
            <div class="only-wide mt">${palette()}</div><button class="btn btn-soft full mt only-narrow" data-act="ex-list">${ico('grid', 16)} Question list</button>
            <button class="btn btn-ok full mt2" data-act="ex-submit">Submit exam</button></div>
        </div></div>`;
    }
    function go(i) { if (i < 0 || i >= ex.qs.length) return; ex.i = i; u.activeExam = ex; EZ.store.saveSoon(); draw(); window.scrollTo({ top: 0 }); }
    function submit(auto) {
      clearInterval(tick); const total = ex.qs.length; let correct = 0, wrong = 0, skipped = 0; const topics = {};
      ex.qs.forEach((q, i) => { const k = q.topic; const o = topics[k] || (topics[k] = { t: 0, c: 0, w: 0, s: 0 }); o.t++; if (ex.picks[i] == null) { skipped++; o.s++; } else if (ex.picks[i] === q.ans) { correct++; o.c++; } else { wrong++; o.w++; } });
      const used = Math.min(ex.dur, Math.round((Date.now() - ex.start) / 1000)); const r = EZ.rules();
      ex.qs.forEach((q, i) => { if (ex.picks[i] != null) EZ.recordAnswer(q, ex.picks[i] === q.ans, u); });
      let xp = EZ.addXP('exam', correct * r.examCorrect + (correct / total >= .7 ? r.examBonus : 0), 300, u, true);
      u.exams.unshift({ id: ex.id, title: ex.title, ts: Date.now(), total, correct, wrong, skipped, time: used, dur: ex.dur, topics, xp });
      u.examDetail[ex.id] = { qs: ex.qs.map(q => ({ id: q.id, q: q.q, opts: q.opts, ans: q.ans, exp: q.exp, topic: q.topic })), picks: ex.picks };
      Object.keys(u.examDetail).slice(0, -6).forEach(k => delete u.examDetail[k]); u.exams.length = Math.min(u.exams.length, 30);
      u.activeExam = null; EZ.checkBadges(u); EZ.touch(u); EZ.store.save(); if (xp) EZ.ui.xpPop(xp); if (correct / total >= .7) EZ.ui.confetti();
      if (auto) EZ.ui.toast('⏰ Time is up — your exam was submitted.'); EZ.go('/exam-result/' + ex.id);
    }
    EZ.on('ex-go', (el) => go(+el.dataset.i)); EZ.on('ex-pick', (el) => { ex.picks[ex.i] = +el.dataset.i; u.activeExam = ex; EZ.store.saveSoon(); draw(); });
    EZ.on('ex-clear', () => { delete ex.picks[ex.i]; draw(); EZ.store.saveSoon(); }); EZ.on('ex-mark', () => { ex.marks[ex.i] = !ex.marks[ex.i]; EZ.store.saveSoon(); draw(); });
    EZ.on('ex-exit', () => { EZ.store.save(); EZ.ui.toast('Exam paused — the timer keeps running. Resume from Exams.'); EZ.go('/exams'); });
    EZ.on('ex-list', () => { const m = EZ.ui.modal(`<div class="modal-h"><h3>Question list</h3><button class="icon-btn" data-close aria-label="Close">${ico('x', 18)}</button></div>${palette()}`); m.querySelectorAll('.pal').forEach(b => b.addEventListener('click', () => m.close())); });
    EZ.on('ex-submit', async () => {
      const un = ex.qs.length - Object.keys(ex.picks).length, mk = Object.values(ex.marks).filter(Boolean).length;
      if (await EZ.ui.confirm('Submit your exam?', `${un ? un + ' question' + (un > 1 ? 's are' : ' is') + ' unanswered. ' : 'All questions answered. '}${mk ? mk + ' marked for review. ' : ''}You cannot change answers after submitting.`, 'Submit now')) submit(false);
    });
    draw(); tick = setInterval(() => { const l = left(); const el = EZ.$('#exTimer'); if (el) { el.querySelector('span').textContent = EZ.dur(l); el.classList.toggle('low', l < 120); } if (l <= 0) submit(true); }, 1000);
    if (left() <= 0) submit(true);
    return cleanup;
  };

  /* ---------- results ---------- */
  V['exam-result'] = function (root, args) {
    const u = EZ.me(); const h = u.exams.find(e => e.id === args[0]); if (!h) { root.innerHTML = empty('file', 'Result not found', 'This exam result is no longer available.', '<a class="btn btn-primary" href="#/exams">Back to Exams</a>'); return; }
    const det = u.examDetail[h.id]; let filter = 'all'; const acc = h.correct / h.total;
    const review = () => { if (!det) return '<p class="muted small">Detailed review is kept for your 6 most recent exams.</p>'; return det.qs.map((q, i) => ({ q, i, p: det.picks[i] })).filter(x => filter === 'all' || (filter === 'wrong' && x.p != null && x.p !== x.q.ans) || (filter === 'skip' && x.p == null)).map(({ q, i, p }) => { const st = p == null ? 'skip' : p === q.ans ? 'ok' : 'bad'; return `<div class="rev-item ${st}"><b>${i + 1}. ${esc(q.q)}</b><div class="small mt">${p == null ? '⚠️ Not answered' : (st === 'ok' ? '✅' : '❌') + ' Your answer: <b>' + esc(q.opts[p]) + '</b>'} ${st === 'ok' ? '' : '· Correct: <b>' + esc(q.opts[q.ans]) + '</b>'}</div><p class="small muted mt">${esc(q.exp || '')}</p></div>`; }).join('') || '<p class="muted small">Nothing in this filter.</p>'; };
    root.innerHTML = `<div class="play" style="max-width:960px"><a class="crumb" href="#/exams">${ico('arrowL', 16)} All exams</a>
      <div class="card result-hero"><div class="pill ${acc >= .7 ? 'ok' : acc >= .5 ? 'warn' : 'bad'}">${esc(h.title)}</div><div class="score mt">${h.correct}<span style="font-size:.5em">/${h.total}</span></div><p class="muted">${acc >= .8 ? 'Excellent — you are exam ready! 🏆' : acc >= .6 ? 'Good work — a bit more practice on weak topics will push you higher.' : 'Keep going — review the explanations below and retry.'}</p>
        <div class="rg"><div><b>${pct(acc)}</b><small>Accuracy</small></div><div><b style="color:var(--ok)">${h.correct}</b><small>Correct</small></div><div><b style="color:var(--bad)">${h.wrong}</b><small>Wrong</small></div><div><b style="color:var(--warn)">${h.skipped}</b><small>Unanswered</small></div></div>
        <div class="rg" style="grid-template-columns:repeat(2,1fr)"><div><b>${EZ.dur(h.time)}</b><small>Time used of ${EZ.dur(h.dur)}</small></div><div><b>+${h.xp || 0}</b><small>XP earned</small></div></div>
        <div class="row wrap mt2" style="justify-content:center"><a class="btn btn-primary" href="#/exams">${ico('rotate', 16)} Take another</a><button class="btn btn-soft" data-act="go-ai-plan">${ico('bot', 16)} Get a study plan</button></div></div>
      <div class="card mt"><div class="card-h"><div><h2>Topic-wise analysis</h2><div class="sub">Focus on the red bars first.</div></div></div>${Object.keys(h.topics).map(k => { const x = h.topics[k], t = EZ.topic(k), a = x.c / x.t; return `<div style="margin-bottom:14px"><div class="row between small"><b>${esc(t ? t.name : k)}</b><span>${x.c}/${x.t} correct${x.s ? ' · ' + x.s + ' skipped' : ''}</span></div>${bar(a * 100, a >= .7 ? 'ok' : a >= .5 ? 'warn' : 'bad')}</div>`; }).join('')}</div>
      <div class="card mt"><div class="card-h"><div><h2>Review answers</h2></div><div class="seg" id="rvf"><button class="on" data-act="rv-f" data-k="all">All</button><button data-act="rv-f" data-k="wrong">Wrong</button><button data-act="rv-f" data-k="skip">Unanswered</button></div></div><div class="rev" id="rvList">${review()}</div></div></div>`;
    EZ.on('rv-f', (el) => { filter = el.dataset.k; EZ.$$('#rvf button').forEach(b => b.classList.toggle('on', b === el)); EZ.$('#rvList').innerHTML = review(); });
    EZ.on('go-ai-plan', () => EZ.go('/ai?q=' + encodeURIComponent('What should I study?')));
  };
})();
