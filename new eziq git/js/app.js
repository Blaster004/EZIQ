/* EZIQ — boot, preloader, auth, router, app chrome (sidebar, bottom nav, topbar, search, notifications) */
(function () {
  const { $, $$, esc, ico } = EZ; EZ.views = EZ.views || {};
  const NAV = [['dashboard', 'Dashboard', 'home'], ['practice', 'Practice', 'layers'], ['quick', 'Quick Practice', 'bolt'], ['exams', 'Exams', 'file'], ['board', 'Board Questions', 'book'], ['battle', 'Battle', 'swords', 'NEW'], ['leaderboard', 'Leaderboard', 'trophy'], ['classes', 'Classes', 'video', 'LIVE'], ['friends', 'Friends & Chat', 'message'], ['community', 'Community', 'users'], ['ai', 'EZIQ AI', 'ai-logo']];
  const NAV2 = [['profile', 'Profile', 'user'], ['settings', 'Settings', 'sliders']];
  const BOTTOM = [['dashboard', 'Home', 'home'], ['practice', 'Practice', 'layers'], ['battle', 'Battle', 'swords', 1], ['leaderboard', 'Ranks', 'trophy'], ['profile', 'Profile', 'user']];
  const ACTIVE = { play: 'quick', exam: 'exams', 'exam-result': 'exams', chat: 'friends', room: 'classes', videos: 'classes', watch: 'classes', 'battle-play': 'battle', user: 'leaderboard', arena: 'battle', 'arena-play': 'battle', admin: 'admin' };
  const TITLES = { videos: 'Uploaded classes', watch: 'Watch', dashboard: 'Dashboard', practice: 'Practice', quick: 'Quick Practice', play: 'Practice', exams: 'Exams', exam: 'Exam', 'exam-result': 'Exam Result', board: 'Board Questions', battle: 'Battle', 'battle-play': 'Battle', user: 'Profile', arena: 'Battle', 'arena-play': 'Battle', leaderboard: 'Leaderboard', friends: 'Friends', chat: 'Chat', classes: 'Classes', room: 'Live Class', community: 'Community', ai: 'EZIQ AI', profile: 'Profile', settings: 'Settings', admin: 'Admin' };
  let cleanup = null, pendingHash = null;

  /* ---------- theme & language ---------- */
  EZ.setTheme = (k) => {
    try { localStorage.setItem('eziq_theme', k); } catch (e) { }
    const r = k === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : k;
    document.documentElement.dataset.theme = r; const m = $('meta[name=theme-color]'); if (m) m.content = r === 'dark' ? '#050d24' : '#eef3ff'; paintThemeBtn();
  };
  const paintThemeBtn = () => { const b = $('#themeBtn'); if (b) b.innerHTML = EZ.icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon', 19); };
  const applySb = () => { let v = false; try { v = localStorage.getItem('eziq_sbmin') === '1'; } catch (e) { } document.body.classList.toggle('sb-min', v); }; applySb();
  EZ.on('sb-toggle', () => { const v = !document.body.classList.contains('sb-min'); try { localStorage.setItem('eziq_sbmin', v ? '1' : '0'); } catch (e) { } applySb(); });
  EZ.on('theme', () => EZ.setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
  EZ.on('lang', (el) => { const l = el.dataset.lang; try { localStorage.setItem('eziq_lang', l); } catch (e) { } const u = EZ.me(); if (u) { u.prefs.lang = l; EZ.store.save(); } document.documentElement.lang = l === 'bn' ? 'bn' : 'en'; EZ.refreshChrome(); EZ.route(); });

  /* ---------- chrome ---------- */
  EZ.refreshChrome = () => {
    const u = EZ.me(); if (!u) return; const lv = EZ.levelInfo(u.xp); const admin = u.role === 'admin';
    const item = ([p, n, i, tag]) => `<a class="nav-item" href="#/${p}" data-nav="${p}">${i === 'ai-logo' ? EZ.aiLogo(26, true) : EZ.icon(i, 21)}<span>${EZ.t(n)}</span>${tag ? `<b class="tag">${tag}</b>` : ''}</a>`;
    $('#sideNav').innerHTML = NAV.map(item).join('');
    $('#sideNav2').innerHTML = NAV2.map(item).join('') + (admin ? item(['admin', 'Admin', 'shield']) : '');
    $('#bottomNav').innerHTML = BOTTOM.map(([p, n, i, c]) => `<a class="bn-item ${c ? 'center-btn' : ''}" href="#/${p}" data-nav="${p}"><span class="bn-ico">${EZ.icon(i, c ? 24 : 22)}</span><span>${EZ.t(n)}</span></a>`).join('');
    $('#chipAvatar').innerHTML = EZ.avatarU(u.id, u.name, u.color, 38); $('#chipName').textContent = u.name; $('#chipMeta').textContent = 'Level ' + lv.n + ' · ' + EZ.fmt(u.xp) + ' XP';
    $('#searchInput').placeholder = EZ.t('Search topics, questions, or anything…');
    $$('#langSeg button').forEach(b => b.classList.toggle('on', b.dataset.lang === EZ.lang())); paintThemeBtn(); EZ.ui.refreshBell(); markNav(); if (EZ.online && EZ.online.badge) EZ.online.badge();
  };
  const markNav = () => { const { page } = EZ.parseHash(); const a = ACTIVE[page] || page; $$('[data-nav]').forEach(el => { const on = el.dataset.nav === a; el.classList.toggle('on', on); if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current'); }); };
  EZ.ui.refreshBell = () => { const u = EZ.me(); const d = $('#notifDot'); if (d && u) d.hidden = !u.notifs.some(n => !n.read); };
  const closeDD = () => $$('.dropdown').forEach(d => d.hidden = true);
  document.addEventListener('click', (e) => { if (!e.target.closest('.rel') && !e.target.closest('#searchBox')) closeDD(); });
  EZ.on('notifs', () => { const u = EZ.me(), p = $('#notifPanel'), show = p.hidden; closeDD(); if (!show) return; p.hidden = false; p.innerHTML = `<div class="dd-h">Notifications</div>` + (u.notifs.length ? u.notifs.slice(0, 10).map(n => `<div class="dd-item" style="${n.read ? 'opacity:.65' : ''}"><div>${esc(n.text)}<small>${EZ.ago(n.ts)}</small></div></div>`).join('') : `<div class="dd-item" style="justify-content:center;color:var(--muted)">You’re all caught up 🎉</div>`); u.notifs.forEach(n => n.read = true); EZ.store.saveSoon(); EZ.ui.refreshBell(); });
  EZ.on('usermenu', () => { const u = EZ.me(), p = $('#userPanel'), show = p.hidden; closeDD(); if (!show) return; p.hidden = false; p.innerHTML = `<a class="dd-item" href="#/profile">${EZ.icon('user', 19)} ${EZ.t('Profile')}</a><a class="dd-item" href="#/settings">${EZ.icon('sliders', 19)} ${EZ.t('Settings')}</a>${u.role === 'admin' ? `<a class="dd-item" href="#/admin">${EZ.icon('shield', 19)} ${EZ.t('Admin')}</a>` : ''}<button class="dd-item" data-act="logout">${EZ.icon('logout', 19)} ${EZ.t('Log out')}</button>`; p.querySelectorAll('a').forEach(a => a.addEventListener('click', closeDD)); });
  EZ.on('open-drawer', () => document.body.classList.add('drawer')); EZ.on('close-drawer', () => document.body.classList.remove('drawer'));
  document.addEventListener('click', (e) => { if (e.target.closest('.sidebar a')) document.body.classList.remove('drawer'); });
  EZ.on('logout', async () => { closeDD(); EZ.ui.closeModals(); if (EZ.cleanupCurrent) EZ.cleanupCurrent(); if (EZ.cloud) await EZ.cloudAuth.signOut(); else EZ.store.logout(); history.replaceState(null, '', location.pathname); showAuth(); EZ.ui.toast('Logged out. See you soon!'); });

  /* ---------- search ---------- */
  const si = () => $('#searchInput');
  document.addEventListener('keydown', (e) => {
    if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !$('.modal-bg') && EZ.me())) { e.preventDefault(); const i = si(); if (i) i.focus(); }
    if (e.key === 'Escape') { closeDD(); document.body.classList.remove('drawer'); if (document.activeElement === si()) si().blur(); }
  });
  EZ.on('__none', () => { });
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'searchInput') return; const v = e.target.value.trim().toLowerCase(), p = $('#searchPanel'); if (v.length < 2) { p.hidden = true; return; }
    const pages = NAV.concat(NAV2).filter(x => EZ.t(x[1]).toLowerCase().includes(v) || x[1].toLowerCase().includes(v)).slice(0, 3);
    const topics = EZ.topics().filter(t => t.name.toLowerCase().includes(v)).slice(0, 4);
    const qs = EZ.allQuestions().filter(q => q.q.toLowerCase().includes(v)).slice(0, 4);
    const row = (href, icon, t, s) => `<a class="dd-item" href="${href}" data-close-search>${EZ.icon(icon, 18)}<div class="grow"><div class="trunc" style="max-width:420px">${esc(t)}</div>${s ? `<small>${esc(s)}</small>` : ''}</div></a>`;
    p.innerHTML = (pages.length ? `<div class="dd-h">Pages</div>` + pages.map(x => row('#/' + x[0], x[2], EZ.t(x[1]))).join('') : '') + (topics.length ? `<div class="dd-h">Topics</div>` + topics.map(t => row('#/practice/' + t.id, t.icon, t.name, 'Lesson & practice')).join('') : '') + (qs.length ? `<div class="dd-h">Questions</div>` + qs.map(q => row('#/practice/' + q.topic, 'file', q.q, (EZ.topic(q.topic) || {}).name)).join('') : '') || `<div class="dd-item" style="justify-content:center;color:var(--muted)">No results for “${esc(e.target.value)}”</div>`;
    p.hidden = false; p.querySelectorAll('[data-close-search]').forEach(a => a.addEventListener('click', () => { p.hidden = true; e.target.value = ''; }));
  });

  /* ---------- router ---------- */
  EZ.route = function () {
    const u = EZ.me(); if (!u) { showAuth(); return; }
    const { page, args, q } = EZ.parseHash(); const view = EZ.views[page];
    if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; }
    document.body.classList.remove('drawer'); closeDD(); EZ.ui.closeModals(); const root = $('#view');
    if (!view) { root.innerHTML = EZ.empty('search', 'Page not found', 'That page does not exist.', '<a class="btn btn-primary" href="#/dashboard">Go to dashboard</a>'); markNav(); return; }
    if (page !== 'battle-play') $('.arena') && $('.arena').remove();
    try { cleanup = view(root, args, q) || null; EZ.cleanupCurrent = cleanup; } catch (err) { console.error(err); root.innerHTML = EZ.empty('flag', 'Something went wrong', 'This page hit an error. Please try again.', '<a class="btn btn-primary" href="#/dashboard">Go to dashboard</a>'); }
    EZ.ui.hydrate(root); markNav(); document.title = (TITLES[page] || 'EZIQ') + ' · EZIQ'; if (!['play', 'exam', 'battle-play'].includes(page) || true) window.scrollTo({ top: 0 }); EZ.ui.refreshBell();
    const chipM = $('#chipMeta'); if (chipM) { const lv = EZ.levelInfo(u.xp); chipM.textContent = 'Level ' + lv.n + ' · ' + EZ.fmt(u.xp) + ' XP'; }
  };
  window.addEventListener('hashchange', () => { if (EZ.me()) EZ.route(); });

  /* ---------- auth ---------- */
  function showAuth() { $('#app').hidden = true; $('#auth').hidden = false; document.body.classList.remove('drawer'); }
  const ROLES = [['student', 'Student'], ['teacher', 'Teacher'], ['admin', 'Admin'], ['superadmin', 'Super Admin']];
  function paintDemo() {
    let b = $('#demoFab'); if (!EZ.isDemo || !EZ.cloud) { if (b) b.hidden = true; return; }
    if (!b) { b = document.createElement('div'); b.id = 'demoFab'; document.body.appendChild(b); } b.hidden = false; const u = EZ.me(); const cur = u.super ? 'superadmin' : u.role; const nm = (ROLES.find(x => x[0] === cur) || ROLES[0])[1];
    b.innerHTML = `<div class="df-menu" id="dfMenu" hidden role="menu"><div class="df-h">🎭 Demo mode · switch role</div>${ROLES.map(([k, n]) => `<button role="menuitemradio" aria-checked="${cur === k}" class="${cur === k ? 'on' : ''}" data-act="demo-role" data-r="${k}"><span class="df-i">${EZ.icon(k === 'student' ? 'user' : k === 'teacher' ? 'book' : k === 'admin' ? 'shield' : 'crown', 16)}</span>${n}${cur === k ? '<i class="df-ck">✓</i>' : ''}</button>`).join('')}</div><button class="df-btn" data-act="demo-fab" aria-haspopup="menu" aria-label="Switch demo role"><span class="df-sw">⇄</span><span class="df-l">Switch role<b>${nm}</b></span><span class="df-c">▾</span></button>`;
  }
  EZ.on('demo-fab', () => { const m = $('#dfMenu'); if (m) m.hidden = !m.hidden; });
  document.addEventListener('click', (e) => { const m = $('#dfMenu'); if (m && !m.hidden && !e.target.closest('#demoFab')) m.hidden = true; });
  EZ.paintDemo = paintDemo;
  EZ.on('demo-role', async (el) => { const r = el.dataset.r; el.disabled = true; try { await EZ.sync.demoRole(r); EZ.ui.toast('Now using the ' + (ROLES.find(x => x[0] === r) || [0, r])[1] + ' role', 'ok'); const pg = EZ.parseHash().page; if (pg === 'admin' && r !== 'admin' && r !== 'superadmin') location.hash = '#/dashboard'; EZ.refreshChrome(); paintDemo(); const mm = $('#dfMenu'); if (mm) mm.hidden = true; EZ.route(); if (EZ.online && EZ.online.start) { try { EZ.classes && EZ.classes.stop && 0; } catch (e) { } } } catch (e) { EZ.ui.toast(e.message || 'Could not switch role', 'bad'); } el.disabled = false; });
  function showApp() { paintDemo(); $('#auth').hidden = true; $('#app').hidden = false; EZ.refreshChrome(); if (pendingHash) { location.hash = pendingHash; pendingHash = null; } if (!location.hash || location.hash === '#') location.hash = '#/dashboard'; EZ.route(); }
  EZ.on('auth-tab', (el) => { const t = el.dataset.tab; $$('.auth-seg button').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); $('#loginForm').hidden = t !== 'login'; $('#signupForm').hidden = t !== 'signup'; $('#liErr').textContent = $('#suErr').textContent = ''; });
  EZ.on('pw-eye', (el) => { const i = el.parentNode.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; el.innerHTML = EZ.icon(i.type === 'password' ? 'eye' : 'lock', 18); });
  EZ.on('google', () => EZ.ui.toast('Google sign-in is not available yet — please sign in or sign up manually with email for now.', 'bad'));
    EZ.on('forgot', () => {
    const cloud = EZ.cloud;
    const m = EZ.ui.modal(`<div class="modal-h"><h3>Reset password</h3><button class="icon-btn" data-close aria-label="Close">${EZ.icon('x', 18)}</button></div><p class="small muted">${cloud ? 'Enter your email and we’ll send you a link to choose a new password.' : 'Offline demo: enter your email and a new password.'}</p><form id="fpF"><label class="field"><span>Email</span><input type="email" id="fpE" value="${esc($('#liEmail').value)}" required></label>${cloud ? '' : '<label class="field"><span>New password</span><input type="password" id="fpP" placeholder="At least 6 characters" required></label>'}<p class="form-err" id="fpErr"></p><div class="modal-f"><button type="button" class="btn btn-soft" data-close>Cancel</button><button class="btn btn-primary" type="submit">${cloud ? 'Send reset link' : 'Reset password'}</button></div></form>`);
    m.querySelector('#fpF').onsubmit = async (e) => { e.preventDefault(); try { if (cloud) { await EZ.cloudAuth.reset(m.querySelector('#fpE').value); m.close(); EZ.ui.toast('Check your email for the reset link.', 'ok'); } else { EZ.store.resetPassword(m.querySelector('#fpE').value, m.querySelector('#fpP').value); m.close(); EZ.ui.toast('Password updated — you can log in now.', 'ok'); } } catch (er) { m.querySelector('#fpErr').textContent = er.message; } };
  });
  function wireAuth() {
    $('#suBoard').innerHTML = EZ.BOARDS.map(b => `<option>${b}</option>`).join('');
    const busy = (f, on) => { const b = f.querySelector('button[type=submit]'); b.disabled = on; };
    $('#loginForm').addEventListener('submit', async (e) => { e.preventDefault(); const em = $('#liEmail').value, pw = $('#liPass').value; if (!em || !pw) { $('#liErr').textContent = 'Please enter your email and password.'; return; } busy(e.target, true); try { if (EZ.cloud) await EZ.cloudAuth.signIn(em, pw); else EZ.store.login(em, pw, $('#liRemember').checked); $('#liPass').value = ''; EZ.ui.toast('Welcome back! 👋', 'ok'); showApp(); } catch (er) { $('#liErr').textContent = er.message; } busy(e.target, false); });
    $('#signupForm').addEventListener('submit', async (e) => {
      e.preventDefault(); if (!$('#suAgree').checked) { $('#suErr').textContent = 'Please accept the Terms & Privacy Policy.'; return; } busy(e.target, true);
      const o = { name: $('#suName').value, email: $('#suEmail').value, password: $('#suPass').value, cls: $('#suClass').value, board: $('#suBoard').value, school: $('#suSchool').value.trim() };
      try { if (EZ.cloud) { const r = await EZ.cloudAuth.signUp(o); if (r.confirm) { EZ.acts['auth-tab']({ dataset: { tab: 'login' } }); $('#liEmail').value = o.email; EZ.ui.toast('Account created! Check your email to confirm, then log in.', 'ok'); busy(e.target, false); return; } } else EZ.store.register(o); EZ.ui.toast('Account created — welcome to EZIQ! 🎉', 'ok'); showApp(); EZ.notify('👋 Welcome to EZIQ! Start with today’s Daily Challenge.'); } catch (er) { $('#suErr').textContent = er.message; } busy(e.target, false);
    });
    ['liEmail', 'liPass'].forEach(id => $('#' + id).addEventListener('input', () => $('#liErr').textContent = ''));
  }

  /* ---------- preloader + boot ---------- */
  function boot() {
    EZ.store.ensureSeed(); wireAuth(); EZ.ui.hydrate(document); document.querySelectorAll('.pw-eye').forEach(b => b.innerHTML = EZ.icon('eye', 18));
    const lang = localStorage.getItem('eziq_lang'); if (lang === 'bn') document.documentElement.lang = 'bn';
    const pre = $('#preloader'), bar = $('#plBar'), pct = $('#plPct'); const t0 = Date.now(), MIN = 2300; let p = 0, imgReady = false, fin = false;
    const img = new Image(); img.onload = img.onerror = () => { imgReady = true; }; img.src = 'assets/logo.png'; if (img.complete) imgReady = true;
    const finish = async () => {
      if (fin) return; fin = true; bar.style.width = '100%'; pct.textContent = '100';
      if (EZ.cloud) { try { await EZ.cloudAuth.restore(); } catch (e) { console.warn(e); } if (/access_token|error_description|type=(signup|recovery|magiclink)/.test(location.hash)) history.replaceState(null, '', location.pathname + (EZ.me() ? '#/dashboard' : '')); }
      const u = EZ.me(); const hash = location.hash; if (u) { if (!location.hash) location.hash = '#/dashboard'; showApp(); EZ.sync && EZ.sync.afterShow(); } else { if (hash && hash !== '#') pendingHash = hash; showAuth(); }
      setTimeout(() => { pre.classList.add('done'); setTimeout(() => pre.remove(), 800); }, 350);
    };
    const iv = setInterval(() => { const el = Date.now() - t0; const target = Math.min(100, el / MIN * 100); p = Math.min(target, p + 4 + Math.random() * 6); if (!imgReady) p = Math.min(p, 85); if (document.readyState !== 'complete') p = Math.min(p, 92); bar.style.width = p + '%'; pct.textContent = Math.floor(p); if (p >= 99.5 && imgReady && el >= MIN) { clearInterval(iv); finish(); } }, 90);
    setTimeout(() => { clearInterval(iv); finish(); }, 6000); /* never hang */
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  if ('serviceWorker' in navigator && false) navigator.serviceWorker.register('sw.js');
})();
