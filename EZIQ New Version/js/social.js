/* EZIQ — Leaderboard, student cards, Community (posts, comments, reports) and community quizzes */
(function () {
  const { esc, ico, tile, bar, empty, fmt, pct } = EZ; const V = EZ.views = EZ.views || {};
  const CATS = ['Grammar Question', 'Study Tips', 'SSC Preparation', 'Discussion', 'Share'];
  const catTone = (c) => EZ.cats[c] || 'blue';

  /* ---------- Leaderboard ---------- */
  EZ.lbList = function (kind, u) {
    let list = EZ.students(); const key = { global: 'xp', week: 'week', month: 'month', battle: 'rating', friends: 'xp' }[kind] || 'xp';
    if (kind === 'friends') list = list.filter(s => s.id === u.id || u.friends.includes(s.id));
    list.sort((a, b) => b[key] - a[key] || b.xp - a.xp); return { list, key };
  };
  const goUser = (id) => { if (!id) return; const me = EZ.me(); if (me && id === me.id) return EZ.go('/profile'); if (/^[0-9a-f]{8}-/i.test(id) || EZ.store.users().some(x => x.id === id)) EZ.go('/user/' + id); else showStudent(id); };
  EZ.on('student', (el) => goUser(el.dataset.id));
  document.addEventListener('click', (e) => {
    const t = e.target; if (!t.closest || t.closest('a,button,input,textarea,select,label,[data-act],.modal-bg,#chipAvatar,.topbar')) return;
    let w = t.closest('.av-wrap[data-uid]'); if (!w) { const nm = t.closest('b,h3,.trunc,.byname'); const row = nm && nm.closest('.row'); w = row && row.querySelector(':scope > .av-wrap[data-uid]'); }
    if (w) goUser(w.dataset.uid);
  });
  V.user = function (root, args) {
    const me = EZ.me(), id = args[0]; if (id === me.id) { EZ.go('/profile'); return; }
    const o = EZ.store.users().find(x => x.id === id); if (!o && EZ.cloud && EZ.sync && !(window.__ut = window.__ut || {})[id]) { (window.__ut = window.__ut || {})[id] = 1; root.innerHTML = '<p class="muted center" style="padding:60px 0">Loading profile…</p>'; EZ.sync.loadUsers().then(() => EZ.route()); return; }
    if (!o) { root.innerHTML = empty('users', 'Profile not found', 'This user may have been removed.', '<a class="btn btn-primary" href="#/leaderboard">Back to leaderboard</a>'); return; }
    const lv = EZ.levelInfo(o.xp), st = EZ.battleStats(o), acc = o.solved ? o.correct / o.solved : 0, role = EZ.roleOf(id), isF = me.friends.includes(id), staff = me.role === 'admin' || role === 'admin' || role === 'super';
    root.innerHTML = `<div class="profile-hero">${EZ.avatarU(id, o.name, o.color, 92)}<div class="info"><span class="pill glass">Level ${lv.n} · ${lv.name}</span> ${EZ.roleChip(role)}<h1 style="margin-top:8px">${esc(o.name)}</h1><div style="color:#c4d6ff" class="small">${esc(o.cls || '')}${o.board ? ' · ' + esc(o.board) + ' Board' : ''}${o.school ? ' · ' + esc(o.school) : ''}</div><div class="xpbar"><i style="width:${lv.pct}%"></i></div><div class="xs" style="color:#a9c2f5;margin-top:6px">${fmt(o.xp)} XP</div></div></div>
      <div class="row wrap mt">${EZ.cloud ? `<button class="btn btn-soft" data-act="u-friend" data-id="${id}">${isF ? 'Remove friend' : ico('plus', 16) + ' Add friend'}</button>` : ''}${EZ.cloud && (isF || staff) ? `<a class="btn btn-soft" href="#/chat/${id}">${ico('message', 16)} Message</a>` : ''}<button class="btn btn-primary" data-act="u-challenge" data-id="${id}">${ico('swords', 16)} Challenge</button>${EZ.cloud && me.role === 'admin' ? `<button class="btn btn-dark" data-act="u-admsg" data-id="${id}">${ico('send', 16)} Message as Admin</button>` : ''}</div>
      <div class="grid g2 mt stack-m"><div class="card"><div class="card-h"><h2>Progress</h2></div><div class="stat-grid four"><div class="stat"><b>${fmt(o.solved)}</b><small>Solved</small></div><div class="stat"><b>${o.solved ? pct(acc) : '—'}</b><small>Accuracy</small></div><div class="stat"><b>${o.streak || 0}</b><small>Streak</small></div><div class="stat"><b>#${EZ.rankOf(o) || '–'}</b><small>Rank</small></div></div></div>
      <div class="card"><div class="card-h"><h2>Battle stats</h2></div><div class="stat-grid four"><div class="stat"><b>${fmt(o.rating)}</b><small>Rating</small></div><div class="stat"><b>${fmt(o.xp)}</b><small>XP</small></div></div></div></div>`;
    EZ.on('u-friend', () => { if (EZ.cloud) return EZ.friends.act(id, isF); });
    EZ.on('u-challenge', () => { if (EZ.cloud && EZ.online.challenge(id)) return; EZ.go('/battle'); });
    EZ.on('u-admsg', () => { const m = EZ.ui.modal(`<div class="modal-h"><h3>Message ${esc(o.name)}</h3><button class="icon-btn" data-close aria-label="Close">${ico('x', 18)}</button></div><p class="small muted">Sent as an official message from Admin. They also get a notification.</p><form id="amF"><textarea id="amT" rows="4" maxlength="1000" placeholder="Write your message…" required></textarea><p class="form-err" id="amE"></p><div class="modal-f"><button type="button" class="btn btn-soft" data-close>Cancel</button><button class="btn btn-primary" type="submit">${ico('send', 15)} Send</button></div></form>`);
      m.querySelector('#amF').onsubmit = async (e) => { e.preventDefault(); const t = m.querySelector('#amT').value.trim(); if (!t) return; const { error } = await EZ.sb.rpc('admin_message', { p_to: id, p_body: t }); if (error) { m.querySelector('#amE').textContent = error.message; return; } m.close(); EZ.ui.toast('Message sent ✅', 'ok'); }; });
  };
  function showStudent(id) {
    const u = EZ.me(); const s = EZ.students().find(x => x.id === id); if (!s) return; const lv = EZ.levelInfo(s.xp); const isMe = s.id === u.id, isF = u.friends.includes(s.id);
    const m = EZ.ui.modal(`<div class="modal-h"><h3>Student profile</h3><button class="icon-btn" data-close aria-label="Close">${ico('x', 18)}</button></div>
      <div class="center">${EZ.avatarU(s.id, s.name, s.color, 72)}<h2 class="mt">${esc(s.name)}</h2><p class="muted small">${esc(s.board || '')} Board · Level ${lv.n} ${lv.name}</p></div>
      <div class="stat-grid four mt"><div class="stat"><b>${fmt(s.xp)}</b><small>XP</small></div><div class="stat"><b>#${EZ.rankOf(s)}</b><small>Rank</small></div><div class="stat"><b>${s.streak || 0}</b><small>Streak</small></div><div class="stat"><b>${fmt(s.rating)}</b><small>Rating</small></div></div>
      <div class="mt small muted">Accuracy ${EZ.pct(s.acc)}</div>${bar(s.acc * 100)}
      ${isMe ? '' : `<div class="modal-f"><button class="btn btn-soft" data-act="lb-friend" data-id="${s.id}">${isF ? 'Remove friend' : ico('plus', 16) + ' Add friend'}</button><button class="btn btn-primary" data-act="lb-challenge" data-id="${s.id}">${ico('swords', 16)} Challenge</button></div>`}`);
    EZ.on('lb-friend', (el) => { if (EZ.cloud) { m.close(); return EZ.friends.act(el.dataset.id); } const i = u.friends.indexOf(el.dataset.id); if (i >= 0) u.friends.splice(i, 1); else u.friends.push(el.dataset.id); EZ.store.save(); m.close(); EZ.ui.toast(i >= 0 ? 'Removed from friends' : 'Friend added 🎉', 'ok'); EZ.route(); });
    EZ.on('lb-challenge', (el) => { if (EZ.cloud && EZ.online.challenge(el.dataset.id)) { m.close(); return; } if (!u.friends.includes(el.dataset.id)) u.friends.push(el.dataset.id); EZ.store.save(); m.close(); EZ.go('/battle'); EZ.ui.toast('Pick a mode, then tap Challenge on your friend.'); });
  }
  V.leaderboard = function (root) {
    const u = EZ.me(); let kind = 'global';
    const draw = () => {
      const { list, key } = EZ.lbList(kind, u); const myI = list.findIndex(s => s.id === u.id); const fmtV = (s) => key === 'rating' ? fmt(s[key]) + ' pts' : fmt(s[key]) + ' XP';
      const top = list.slice(0, 3); const pod = (s, i, cls) => s ? `<button class="pod ${cls}" data-act="student" data-id="${s.id}"><div class="medal">${['🥇', '🥈', '🥉'][i]}</div>${EZ.avatarU(s.id, s.name, s.color, cls === 'p1' ? 64 : 52)}<b class="trunc">${esc(s.name)}</b><small>Lv.${EZ.levelInfo(s.xp).n} · ${esc(s.board || '')}</small><div class="big">${fmtV(s)}</div></button>` : '<div></div>';
      EZ.$('#lbBody').innerHTML = list.length ? `
        ${list.length >= 3 ? `<div class="podium">${pod(top[1], 1, 'p2')}${pod(top[0], 0, 'p1')}${pod(top[2], 2, 'p3')}</div>` : ''}
        <div class="card" style="padding:10px">${list.slice(list.length >= 3 ? 3 : 0, 50).map((s, i) => { const r = i + (list.length >= 3 ? 4 : 1); return `<button class="lb-row ${s.id === u.id ? 'me' : ''}" style="width:100%;text-align:left" data-act="student" data-id="${s.id}"><span class="rk">${r}</span>${EZ.avatarU(s.id, s.name, s.color, 38)}<span class="nm trunc">${esc(s.name)}${s.id === u.id ? ' <span class="xs muted">(you)</span>' : ''}<small class="muted" style="display:block;font-weight:500;font-size:11.5px">${esc(s.board || '')} · 🔥${s.streak || 0}</small></span><span class="lv">Lv.${EZ.levelInfo(s.xp).n}</span><span class="xp">${fmtV(s)}</span></button>`; }).join('')}</div>` : empty('users', 'No one here yet', kind === 'friends' ? 'Add friends from the Battle page or by tapping a student on the leaderboard.' : 'Be the first!');
      EZ.$('#myRank').innerHTML = myI >= 0 ? `<div class="row">${tile('trophy', 'violet', 'lg')}<div class="grow"><div class="small muted">Your position</div><b style="font-size:22px">#${myI + 1}</b> <span class="muted small">of ${list.length}</span></div><div class="right"><b>${fmtV(list[myI])}</b><div class="xs muted">${myI > 0 ? fmt(list[myI - 1][key] - list[myI][key]) + ' to pass #' + myI : 'You are #1!'}</div></div></div>` : `<p class="small muted">${u.prefs.lb === false ? 'You are hidden from leaderboards (Settings → Privacy).' : 'Practise to appear here.'}</p>`;
    };
    root.innerHTML = `<div class="page-h"><div><span class="pill">👑 Rankings</span><h1>${EZ.t('Leaderboard')}</h1><p>Compete, improve and climb. XP is capped per activity each day to keep it fair.</p></div></div>
      <div class="seg mb" id="lbTabs">${[['global', 'Global'], ['week', 'Weekly'], ['month', 'Monthly'], ['friends', 'Friends'], ['battle', 'Battle rating']].map(([k, l]) => `<button class="${k === kind ? 'on' : ''}" data-act="lb-tab" data-k="${k}">${l}</button>`).join('')}</div>
      <div class="card mb" id="myRank"></div><div id="lbBody"></div>`;
    EZ.on('lb-tab', (el) => { kind = el.dataset.k; EZ.$$('#lbTabs button').forEach(b => b.classList.toggle('on', b === el)); draw(); }); draw();
  };

  /* ---------- Community ---------- */
  const userById = (id) => EZ.store.users().find(x => x.id === id);
  function postHtml(p, u) {
    const mine = p.by === u.id, liked = p.likes.includes(u.id), saved = p.saves.includes(u.id); const quiz = p.quizId && EZ.store.db.quizzes.find(q => q.id === p.quizId);
    return `<article class="card post" id="post-${p.id}"><div class="row">${EZ.avatarU(p.by, p.byName, p.byColor, 42)}<div class="grow"><b>${esc(p.byName)}</b><div class="xs muted">${EZ.ago(p.ts)}</div></div><span class="cat tone-${catTone(p.cat)}">${esc(p.cat)}</span></div>
      <h3>${esc(p.title)}</h3><div class="body">${esc(p.body)}</div>${mediaHtml(p)}
      ${quiz ? `<div class="row card flat" style="padding:12px;background:var(--card2)">${tile('bolt', 'cyan', 'sm')}<div class="grow"><b class="small">${esc(quiz.title)}</b><div class="xs muted">${quiz.qs.length} questions · ${quiz.plays || 0} plays</div></div><button class="btn btn-primary btn-sm" data-act="quiz-play" data-id="${quiz.id}">Play</button></div>` : ''}
      <div class="acts"><button class="act ${liked ? 'on' : ''}" data-act="p-like" data-id="${p.id}">${ico('heart', 17)} ${p.likes.length}</button><button class="act" data-act="p-cmt" data-id="${p.id}">${ico('message', 17)} ${p.comments.length}</button><button class="act save ${saved ? 'on' : ''}" data-act="p-save" data-id="${p.id}">${ico('bookmark', 17)} ${saved ? 'Saved' : 'Save'}</button><span class="grow"></span>${mine || u.role === 'admin' ? `<button class="act" data-act="p-del" data-id="${p.id}" aria-label="Delete post">${ico('trash', 17)}</button>` : `<button class="act" data-act="p-report" data-id="${p.id}" aria-label="Report post">${ico('flag', 17)}</button>`}</div>
      <div class="comments" id="cm-${p.id}" hidden></div></article>`;
  }
  const cmtHtml = (p, u) => `${p.comments.map(c => `<div class="cmt">${EZ.avatarU(c.by, c.byName, c.color, 32)}<div class="bub"><b>${esc(c.byName)}</b><small>${EZ.ago(c.ts)}</small><div>${esc(c.text)}</div></div>${c.by === u.id || u.role === 'admin' ? `<button class="act" data-act="c-del" data-id="${p.id}" data-c="${c.id}" aria-label="Delete comment">${ico('x', 14)}</button>` : `<button class="act" data-act="c-report" data-id="${p.id}" data-c="${c.id}" aria-label="Report comment">${ico('flag', 14)}</button>`}</div>`).join('') || '<p class="small muted">No comments yet — be the first to help!</p>'}
    <form class="row gap8" data-submit="c-add" data-id="${p.id}"><input placeholder="Write a helpful comment…" maxlength="500" aria-label="Comment" required><button class="btn btn-primary btn-sm" type="submit">${ico('send', 15)}</button></form>`;

  V.community = function (root, args, q) {
    const u = EZ.me(); const S = { tab: q.tab === 'quizzes' ? 'quizzes' : 'posts', cat: '', sort: 'latest', s: '', open: {} };
    const trendScore = (p) => p.likes.length * 2 + p.comments.length * 3 + p.saves.length - (Date.now() - p.ts) / 3600000 / 12;
    const draw = () => {
      EZ.$$('#cTabs button').forEach(b => b.classList.toggle('on', b.dataset.t === S.tab)); EZ.$('#postTools').hidden = S.tab !== 'posts';
      if (S.tab === 'quizzes') { drawQuizzes(); return; }
      let ps = EZ.store.db.posts.slice(); if (S.cat) ps = ps.filter(p => p.cat === S.cat); if (S.s) ps = ps.filter(p => (p.title + p.body).toLowerCase().includes(S.s.toLowerCase()));
      if (S.sort === 'saved') ps = ps.filter(p => p.saves.includes(u.id)); if (S.sort === 'mine') ps = ps.filter(p => p.by === u.id);
      ps.sort(S.sort === 'trending' ? (a, b) => trendScore(b) - trendScore(a) : (a, b) => b.ts - a.ts);
      EZ.$('#cBody').innerHTML = ps.length ? `<div class="feed">${ps.map(p => postHtml(p, u)).join('')}</div>` : empty('message', S.sort === 'saved' ? 'Nothing saved' : S.sort === 'mine' ? 'You haven’t posted yet' : 'No posts found', S.sort === 'saved' ? 'Tap “Save” on a post to keep it here.' : 'Ask a grammar question or share a study tip to get the conversation started.', `<button class="btn btn-primary" data-act="p-new">${ico('plus', 16)} Create post</button>`);
      Object.keys(S.open).forEach(id => { const el = EZ.$('#cm-' + id), p = EZ.store.db.posts.find(x => x.id === id); if (el && p && S.open[id]) { el.hidden = false; el.innerHTML = cmtHtml(p, u); } });
    };
    function drawQuizzes() {
      const qs = EZ.store.db.quizzes.slice().sort((a, b) => b.ts - a.ts);
      EZ.$('#cBody').innerHTML = `<div class="row between mb wrap"><div><h2>Community quizzes</h2><p class="small muted">Made by students. Not official board content.</p></div><button class="btn btn-primary" data-act="quiz-new">${ico('plus', 16)} Create quiz</button></div>` + (qs.length ? `<div class="grid auto">${qs.map(z => `<div class="card hover col"><div class="row">${tile('bolt', 'cyan')}<div class="grow"><h3 style="font-size:16px">${esc(z.title)}</h3><div class="xs muted">by ${esc(z.byName)} · ${EZ.ago(z.ts)}</div></div></div><p class="small muted grow">${esc(z.desc || '')}</p><div class="row gap8 wrap"><span class="pill gray">${z.qs.length} questions</span><span class="pill gray">${z.plays || 0} plays</span>${z.best != null ? `<span class="pill ok">Best ${z.best}%</span>` : ''}</div><div class="row gap8"><button class="btn btn-primary grow" data-act="quiz-play" data-id="${z.id}">Play</button>${z.by === u.id || u.role === 'admin' ? `<button class="icon-btn" data-act="quiz-del" data-id="${z.id}" aria-label="Delete quiz">${ico('trash', 16)}</button>` : `<button class="icon-btn" data-act="quiz-report" data-id="${z.id}" aria-label="Report quiz">${ico('flag', 16)}</button>`}</div></div>`).join('')}</div>` : empty('bolt', 'No community quizzes yet', 'Create the first quiz and challenge your classmates!'));
    }
    const trending = EZ.store.db.posts.slice().sort((a, b) => trendScore(b) - trendScore(a)).slice(0, 3);
    const contributors = {}; EZ.store.db.posts.forEach(p => { contributors[p.byName] = (contributors[p.byName] || 0) + 1 + p.comments.length * .2; });
    root.innerHTML = `
      <div class="page-h"><div><span class="pill">💬 Social Learning</span><h1>${EZ.t('Community')}</h1><p>Ask questions, share tips and learn together. Be kind and helpful.</p></div><button class="btn btn-primary" data-act="p-new">${ico('plus', 16)} Create post</button></div>
      <div class="split"><div>
        <div class="row between wrap mb"><div class="seg" id="cTabs"><button data-act="c-tab" data-t="posts">Posts</button><button data-act="c-tab" data-t="quizzes">Quizzes</button></div></div>
        <div id="postTools"><div class="search mb" style="max-width:none;box-shadow:none">${ico('search', 18)}<input type="search" placeholder="Search posts…" data-input="c-search" aria-label="Search posts"></div>
          <div class="chips mb" id="cCats"><button class="chip on" data-act="c-cat" data-c="">All</button>${CATS.map(c => `<button class="chip" data-act="c-cat" data-c="${c}">${c}</button>`).join('')}</div>
          <div class="seg mb" id="cSort">${[['latest', 'Latest'], ['trending', 'Trending'], ['saved', 'Saved'], ['mine', 'My posts']].map(([k, l]) => `<button class="${k === 'latest' ? 'on' : ''}" data-act="c-sort" data-k="${k}">${l}</button>`).join('')}</div></div>
        <div id="cBody"></div></div>
      <div class="grid hide-m"><div class="card"><div class="card-h"><h2>🔥 Trending</h2></div>${trending.map(p => `<a class="dd-item" href="#/community" data-act="p-jump" data-id="${p.id}" style="display:block;padding:8px 0"><b class="small">${esc(p.title)}</b><small>${p.likes.length} likes · ${p.comments.length} comments</small></a>`).join('') || '<p class="small muted">Nothing trending yet.</p>'}</div>
        <div class="card"><div class="card-h"><h2>⭐ Top contributors</h2></div>${Object.entries(contributors).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n]) => `<div class="row" style="padding:6px 0">${EZ.avatar(n, EZ.COLORS[n.length % EZ.COLORS.length], 32)}<b class="small">${esc(n)}</b></div>`).join('')}</div>
        <div class="card"><h3 class="mb">Community rules</h3><ul class="small muted" style="margin:0;padding-left:18px;display:grid;gap:6px"><li>Be respectful and kind</li><li>No spam or self-promotion</li><li>Share real, helpful content</li><li>Report anything inappropriate</li></ul></div></div></div>`;
    EZ.on('c-tab', (el) => { S.tab = el.dataset.t; draw(); });
    EZ.on('c-cat', (el) => { S.cat = el.dataset.c; EZ.$$('#cCats .chip').forEach(c => c.classList.toggle('on', c === el)); draw(); });
    EZ.on('c-sort', (el) => { S.sort = el.dataset.k; EZ.$$('#cSort button').forEach(c => c.classList.toggle('on', c === el)); draw(); });
    EZ.on('c-search', (el) => { S.s = el.value; clearTimeout(S.t); S.t = setTimeout(draw, 180); });
    EZ.on('p-jump', (el) => { S.tab = 'posts'; S.cat = ''; S.s = ''; draw(); setTimeout(() => { const n = document.getElementById('post-' + el.dataset.id); if (n) n.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50); });
    EZ.on('p-like', (el) => { const p = EZ.store.db.posts.find(x => x.id === el.dataset.id); if (!p) return; const i = p.likes.indexOf(u.id); i >= 0 ? p.likes.splice(i, 1) : p.likes.push(u.id); EZ.store.saveSoon(); el.classList.toggle('on', i < 0); el.innerHTML = ico('heart', 17) + ' ' + p.likes.length; });
    EZ.on('p-save', (el) => { const p = EZ.store.db.posts.find(x => x.id === el.dataset.id); if (!p) return; const i = p.saves.indexOf(u.id); i >= 0 ? p.saves.splice(i, 1) : p.saves.push(u.id); EZ.store.saveSoon(); el.classList.toggle('on', i < 0); el.innerHTML = ico('bookmark', 17) + (i < 0 ? ' Saved' : ' Save'); EZ.ui.toast(i < 0 ? 'Saved to your list' : 'Removed from saved'); });
    EZ.on('p-cmt', (el) => { const id = el.dataset.id, p = EZ.store.db.posts.find(x => x.id === id), box = EZ.$('#cm-' + id); S.open[id] = !S.open[id]; box.hidden = !S.open[id]; if (S.open[id]) { box.innerHTML = cmtHtml(p, u); const i = EZ.$('input', box); if (i && innerWidth > 760) i.focus(); } });
    EZ.on('c-add', (form) => {
      const id = form.dataset.id, p = EZ.store.db.posts.find(x => x.id === id), inp = form.querySelector('input'), text = inp.value.trim(); if (!text || !p) return;
      p.comments.push({ id: EZ.uid('c'), by: u.id, byName: u.name, color: u.color, text, ts: Date.now() }); const g = EZ.addXP('comment', EZ.rules().comment, EZ.rules().commentCap, u, true); EZ.store.save();
      const owner = userById(p.by); if (owner && owner.id !== u.id) EZ.notify('💬 ' + u.name + ' commented on “' + p.title.slice(0, 40) + '”', owner);
      EZ.$('#cm-' + id).innerHTML = cmtHtml(p, u); const ct = EZ.$('[data-act=p-cmt][data-id="' + id + '"]'); if (ct) ct.innerHTML = ico('message', 17) + ' ' + p.comments.length; if (g) EZ.ui.toast('+' + g + ' XP for helping', 'ok');
    });
    EZ.on('c-del', (el) => { const p = EZ.store.db.posts.find(x => x.id === el.dataset.id); p.comments = p.comments.filter(c => c.id !== el.dataset.c); EZ.store.save(); draw(); });
    EZ.on('p-del', async (el) => { if (await EZ.ui.confirm('Delete this post?', 'This cannot be undone.', 'Delete', true)) { const pp = EZ.store.db.posts.find(x => x.id === el.dataset.id); if (pp && pp.by === EZ.me().id) EZ.media.remove(pp.media); EZ.store.db.posts = EZ.store.db.posts.filter(x => x.id !== el.dataset.id); EZ.store.save(); draw(); EZ.ui.toast('Post deleted'); } });
    EZ.on('p-report', (el) => report('post', el.dataset.id, el.dataset.id)); EZ.on('c-report', (el) => report('comment', el.dataset.c, el.dataset.id)); EZ.on('quiz-report', (el) => report('quiz', el.dataset.id, el.dataset.id));
    EZ.on('p-new', () => newPost(draw));
    EZ.on('quiz-new', () => newQuiz(draw));
    EZ.on('quiz-del', async (el) => { if (await EZ.ui.confirm('Delete this quiz?', 'It will be removed for everyone.', 'Delete', true)) { EZ.store.db.quizzes = EZ.store.db.quizzes.filter(x => x.id !== el.dataset.id); EZ.store.save(); draw(); } });
    EZ.on('quiz-play', (el) => playQuiz(el.dataset.id));
    draw();
  };
  EZ.on('p-new', () => { EZ.go('/community'); setTimeout(() => EZ.acts['p-new'] && 0, 0); });

  function report(type, ref, postId) {
    const u = EZ.me(); const m = EZ.ui.modal(`<div class="modal-h"><h3>Report ${type}</h3><button class="icon-btn" data-close aria-label="Close">${ico('x', 18)}</button></div><p class="small muted">Tell us what is wrong. Admins review every report.</p>
      <label class="field"><span>Reason</span><select id="rpReason"><option>Spam or advertising</option><option>Inappropriate or offensive</option><option>Wrong or misleading information</option><option>Harassment or bullying</option><option>Other</option></select></label><label class="field"><span>Details <i class="optl">(optional)</i></span><textarea id="rpNote" maxlength="300"></textarea></label>
      <div class="modal-f"><button class="btn btn-soft" data-close>Cancel</button><button class="btn btn-primary" id="rpGo">Submit report</button></div>`);
    m.querySelector('#rpGo').onclick = () => { EZ.store.db.reports.push({ id: EZ.uid('r'), type, ref, postId, by: u.id, byName: u.name, reason: m.querySelector('#rpReason').value, note: m.querySelector('#rpNote').value.trim(), ts: Date.now(), status: 'open' }); EZ.store.save(); m.close(); EZ.ui.toast('Thanks — an admin will review this.', 'ok'); };
  }
  const mediaHtml = (p) => { const m = p.media || []; if (!m.length) return ''; const v = m.find(x => x.t === 'vid'); if (v) return `<div class="pmedia"><video src="${esc(v.u)}" controls preload="metadata" playsinline></video></div>`; return `<div class="pmedia n${m.length}">${m.map(x => `<img src="${esc(x.u)}" loading="lazy" alt="Post photo" data-act="img-zoom" data-src="${esc(x.u)}">`).join('')}</div>`; };
  EZ.on('img-zoom', (el) => EZ.ui.modal(`<img src="${esc(el.dataset.src)}" alt="" style="width:100%;border-radius:14px;display:block">`, { wide: true }));
  function newPost(after) {
    const u = EZ.me(); const mine = EZ.store.db.quizzes.filter(q => q.by === u.id);
    const m = EZ.ui.modal(`<div class="modal-h"><h3>Create a post</h3><button class="icon-btn" data-close aria-label="Close">${ico('x', 18)}</button></div>
      <form id="npForm"><label class="field" style="margin-top:0"><span>Category</span><select id="npCat">${CATS.map(c => `<option>${c}</option>`).join('')}</select></label>
      <label class="field"><span>Title</span><input id="npTitle" maxlength="120" placeholder="e.g. Difference between ‘since’ and ‘for’" required></label>
      <label class="field"><span>Your post</span><textarea id="npBody" maxlength="2000" placeholder="Explain your question or tip…" required></textarea></label>
      <div class="field"><span>Photos or video <i class="optl">(optional · auto-compressed)</i></span><label class="btn btn-soft btn-sm" style="cursor:pointer;width:fit-content">${ico('plus', 14)} Add photo / video<input type="file" id="npFile" accept="image/*,video/*" multiple hidden></label><div id="npPrev" class="np-prev"></div></div>
      ${mine.length ? `<label class="field"><span>Attach one of your quizzes <i class="optl">(optional)</i></span><select id="npQuiz"><option value="">None</option>${mine.map(q => `<option value="${q.id}">${esc(q.title)}</option>`).join('')}</select></label>` : ''}
      <p class="form-err" id="npErr"></p><div class="modal-f"><button type="button" class="btn btn-soft" data-close>Cancel</button><button class="btn btn-primary" type="submit">Post</button></div></form>`);
    let files = []; const prevEl = m.querySelector('#npPrev'); const drawPrev = () => { prevEl.innerHTML = files.map((f, i) => `<span class="np-chip">${f.type.startsWith('video') ? '🎬' : '🖼️'} ${esc(f.name.slice(0, 22))} <button type="button" data-i="${i}" aria-label="Remove">×</button></span>`).join(''); prevEl.querySelectorAll('button').forEach(b => b.onclick = () => { files.splice(+b.dataset.i, 1); drawPrev(); }); };
    m.querySelector('#npFile').onchange = (e) => { for (const f of e.target.files) { const vid = f.type.startsWith('video'); if (vid && files.some(x => x.type.startsWith('video'))) continue; if (!vid && files.filter(x => !x.type.startsWith('video')).length >= 4) continue; files.push(f); } e.target.value = ''; drawPrev(); };
    m.querySelector('#npForm').onsubmit = async (e) => {
      e.preventDefault(); const btn = m.querySelector('#npForm button[type=submit]'); const title = m.querySelector('#npTitle').value.trim(), body = m.querySelector('#npBody').value.trim(); if (title.length < 4 || body.length < 5) { m.querySelector('#npErr').textContent = 'Please write a clear title and some details.'; return; }
      const media = []; const err = m.querySelector('#npErr'); btn.disabled = true;
      try { for (const f of files) { if (f.type.startsWith('video')) { err.textContent = 'Compressing video… 0%'; const b = await EZ.media.compressVideo(f, (p) => { err.textContent = 'Compressing video… ' + Math.round(p * 100) + '%'; }); err.textContent = 'Uploading video (' + EZ.media.fmt(b.size) + ')…'; media.push({ t: 'vid', u: await EZ.media.upload(b) }); } else { err.textContent = 'Compressing photo…'; const b = await EZ.media.compressImage(f); media.push({ t: 'img', u: await EZ.media.upload(b) }); } } } catch (er) { err.textContent = er.message; btn.disabled = false; return; }
      EZ.store.db.posts.unshift({ media, id: EZ.uid('p'), by: u.id, byName: u.name, byColor: u.color, cat: m.querySelector('#npCat').value, title, body, ts: Date.now(), likes: [], saves: [], comments: [], quizId: (m.querySelector('#npQuiz') || {}).value || '' });
      u.posts = (u.posts || 0) + 1; const g = EZ.addXP('post', EZ.rules().post, EZ.rules().postCap, u, true); EZ.checkBadges(u); EZ.store.save(); m.close(); EZ.ui.toast('Posted! ' + (g ? '+' + g + ' XP' : ''), 'ok'); if (location.hash.indexOf('#/community') !== 0) EZ.go('/community'); else after && after();
    };
  }
  function newQuiz(after) {
    const u = EZ.me(); let n = 0; const blockHtml = () => { n++; return `<div class="card flat qb" style="margin-top:12px"><div class="row between"><b>Question ${n}</b><button type="button" class="btn btn-ghost btn-sm" data-rm>Remove</button></div><label class="field"><span>Question</span><input class="qq" maxlength="200" required></label>${[0, 1, 2, 3].map(i => `<div class="row gap8" style="margin-top:8px"><input type="radio" name="ans${n}" value="${i}" ${i === 0 ? 'checked' : ''} aria-label="Correct option ${i + 1}" style="width:20px;height:20px;accent-color:var(--ok)"><input class="qo" placeholder="Option ${String.fromCharCode(65 + i)}" maxlength="80" required></div>`).join('')}<p class="xs muted">Select the radio for the correct option.</p><label class="field"><span>Explanation</span><input class="qe" maxlength="240" placeholder="Why is it correct?"></label></div>`; };
    const m = EZ.ui.modal(`<div class="modal-h"><h3>Create a quiz</h3><button class="icon-btn" data-close aria-label="Close">${ico('x', 18)}</button></div><form id="nqForm"><label class="field" style="margin-top:0"><span>Quiz title</span><input id="nqTitle" maxlength="80" required placeholder="e.g. Tense mini quiz"></label><label class="field"><span>Description</span><input id="nqDesc" maxlength="140"></label><div id="nqBlocks">${blockHtml()}${blockHtml()}${blockHtml()}</div><button type="button" class="btn btn-soft mt" id="nqAdd">${ico('plus', 16)} Add question</button><p class="form-err" id="nqErr"></p><div class="modal-f"><button type="button" class="btn btn-soft" data-close>Cancel</button><button class="btn btn-primary" type="submit">Publish quiz</button></div></form>`, { wide: true });
    m.querySelector('#nqAdd').onclick = () => { if (m.querySelectorAll('.qb').length >= 15) return; m.querySelector('#nqBlocks').insertAdjacentHTML('beforeend', blockHtml()); };
    m.addEventListener('click', (e) => { const r = e.target.closest('[data-rm]'); if (r && m.querySelectorAll('.qb').length > 1) r.closest('.qb').remove(); });
    m.querySelector('#nqForm').onsubmit = (e) => {
      e.preventDefault(); const qs = [...m.querySelectorAll('.qb')].map(b => { const opts = [...b.querySelectorAll('.qo')].map(i => i.value.trim()); const r = b.querySelector('input[type=radio]:checked'); return { q: b.querySelector('.qq').value.trim(), opts, ans: r ? +r.value : 0, exp: b.querySelector('.qe').value.trim() }; });
      if (qs.length < 3) { m.querySelector('#nqErr').textContent = 'Add at least 3 questions.'; return; } if (qs.some(q => new Set(q.opts.map(o => o.toLowerCase())).size < 4)) { m.querySelector('#nqErr').textContent = 'Each question needs 4 different options.'; return; }
      EZ.store.db.quizzes.unshift({ id: EZ.uid('z'), by: u.id, byName: u.name, title: m.querySelector('#nqTitle').value.trim(), desc: m.querySelector('#nqDesc').value.trim(), qs, ts: Date.now(), plays: 0 }); EZ.store.save(); m.close(); EZ.ui.toast('Quiz published! 🎉', 'ok'); after && after();
    };
  }
  function playQuiz(id) {
    const u = EZ.me(), z = EZ.store.db.quizzes.find(x => x.id === id); if (!z) return;
    EZ.startSession({ kind: 'quiz', qs: z.qs.map(q => EZ.shuffleOpts({ ...q, topic: 'community' })), count: z.qs.length, title: z.title, back: '/community?tab=quizzes', onFinish: (r) => { z.plays = (z.plays || 0) + 1; const p = Math.round(r.correct / r.total * 100); if (z.best == null || p > z.best) z.best = p; EZ.store.save(); return z.by === u.id ? 0 : EZ.addXP('quiz', EZ.rules().quizPlay, EZ.rules().quizCap, u, true); } });
  }
})();
