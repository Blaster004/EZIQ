/* EZIQ — Supabase cloud layer (active only when config.js has SUPABASE_URL + SUPABASE_ANON_KEY).
 * The app keeps its fast local working copy; this layer
 *   • signs users in with Supabase Auth,
 *   • pushes the student's profile/progress (debounced) and their posts, quizzes and reports,
 *   • pulls shared data (leaderboard, community, admin content) on login and every 30 s.
 * Security lives in the database (Row Level Security + guard triggers) — see the migration.
 */
(function () {
  if (!EZ.cloud) return;
  const C = window.EZ_CONFIG; const sb = EZ.sb = supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const D = () => EZ.store.db; const me = () => EZ.me();
  let dirty = false, pushing = false, pulling = false, quiet = false, timer = null, recovery = false;
  let snap = { posts: {}, quizzes: {}, content: {}, settings: {}, users: {}, reports: {} }, profSnap = '', stateSnap = '';
  const warn = (what, e) => { console.warn('[EZIQ sync]', what, e && e.message || e); };

  /* ---------- row <-> object mapping ---------- */
  const eng = (p) => ({ likes: p.likes || [], saves: p.saves || [], comments: p.comments || [] });
  const postRow = (p) => ({ id: p.id, owner: p.by, owner_name: p.byName, owner_color: p.byColor || '#2f7bff', cat: p.cat, title: p.title, body: p.body, quiz_id: p.quizId || '', media: p.media || [], engagement: eng(p), created_at: new Date(p.ts).toISOString() });
  const rowPost = (r) => { const e = r.engagement || {}; return { id: r.id, by: r.owner, byName: r.owner_name, byColor: r.owner_color, cat: r.cat, title: r.title, body: r.body, ts: Date.parse(r.created_at), quizId: r.quiz_id || '', media: r.media || [], likes: e.likes || [], saves: e.saves || [], comments: e.comments || [] }; };
  const quizRow = (q) => ({ id: q.id, owner: q.by, owner_name: q.byName, title: q.title, descr: q.desc || '', qs: q.qs, plays: q.plays || 0, best: q.best == null ? null : q.best, created_at: new Date(q.ts).toISOString() });
  const rowQuiz = (r) => ({ id: r.id, by: r.owner, byName: r.owner_name, title: r.title, desc: r.descr || '', qs: r.qs, plays: r.plays || 0, best: r.best, ts: Date.parse(r.created_at) });
  const sigPost = (p) => JSON.stringify(eng(p)); const sigQuiz = (q) => (q.plays || 0) + ':' + q.best;
  const J = JSON.stringify;

  function userFromProfile(r) {
    const u = EZ.store.blankUser({ name: r.name });
    Object.assign(u, { super: r.role === 'superadmin', id: r.id, name: r.name, role: r.role === 'superadmin' ? 'admin' : r.role, cls: r.cls, board: r.board, school: r.school, color: r.color, avatar: r.avatar_url || '', xp: r.xp, rating: r.rating, streak: r.streak, solved: r.solved, correct: r.correct, banned: r.banned, _week: r.week_xp, _month: r.month_xp });
    u.prefs = Object.assign({}, u.prefs, { lb: r.show_lb }); return u;
  }

  /* ---------- push (local -> cloud) ---------- */
  EZ.sync = {
    mark() { if (quiet || !me()) return; dirty = true; clearTimeout(timer); timer = setTimeout(push, 1500); },
    push: () => push(), pull: (f) => pull(f), loadUsers: () => loadUsers(), get recovery() { return recovery; },
    afterShow() { if (recovery) { recovery = false; setTimeout(recoveryModal, 600); } }
  };
  async function push() {
    const u = me(); if (!u) { dirty = false; return; } if (pushing) { dirty = true; return; }
    pushing = true; dirty = false; let failed = false; const d = D(); const admin = u.role === 'admin'; const chk = (what, r) => { if (r && r.error) { failed = true; warn(what, r.error); return false; } return true; };
    try {
      const col = { name: u.name, cls: u.cls, board: u.board, school: u.school, color: u.color, avatar_url: (u.avatar && !u.avatar.startsWith('data:')) ? u.avatar : null, xp: u.xp, week_xp: EZ.xpSince(u, 7), month_xp: EZ.xpSince(u, 30), rating: u.rating, streak: u.streak, solved: u.solved, correct: u.correct, show_lb: u.prefs.lb !== false };
      const cs = J(col); if (cs !== profSnap && chk('profile', await sb.from('profiles').update(col).eq('id', u.id))) profSnap = cs;
      const { pass, salt, id, ...rest } = u; const st = J(rest); if (st !== stateSnap && chk('state', await sb.from('user_state').upsert({ id: u.id, data: rest, updated_at: new Date().toISOString() }))) stateSnap = st;
      /* posts */
      for (const p of d.posts) { const sg = sigPost(p); if (!(p.id in snap.posts)) { if (p.by === u.id && chk('post+', await sb.from('posts').insert(postRow(p)))) snap.posts[p.id] = sg; } else if (snap.posts[p.id] !== sg && chk('post~', await sb.from('posts').update({ engagement: eng(p) }).eq('id', p.id))) snap.posts[p.id] = sg; }
      for (const id of Object.keys(snap.posts)) if (!d.posts.some(p => p.id === id)) { const r = await sb.from('posts').delete().eq('id', id); chk('post-', r); delete snap.posts[id]; }
      /* quizzes */
      for (const q of d.quizzes) { const sg = sigQuiz(q); if (!(q.id in snap.quizzes)) { if (q.by === u.id && chk('quiz+', await sb.from('quizzes').insert(quizRow(q)))) snap.quizzes[q.id] = sg; } else if (snap.quizzes[q.id] !== sg && chk('quiz~', await sb.from('quizzes').update({ plays: q.plays || 0, best: q.best == null ? null : q.best }).eq('id', q.id))) snap.quizzes[q.id] = sg; }
      for (const id of Object.keys(snap.quizzes)) if (!d.quizzes.some(q => q.id === id)) { chk('quiz-', await sb.from('quizzes').delete().eq('id', id)); delete snap.quizzes[id]; }
      /* reports */
      for (const r of d.reports) { if (!(r.id in snap.reports)) { if (r.by === u.id && chk('report+', await sb.from('reports').insert({ id: r.id, reporter: u.id, status: r.status, data: r }))) snap.reports[r.id] = r.status; } else if (admin && snap.reports[r.id] !== r.status && chk('report~', await sb.from('reports').update({ status: r.status, data: r }).eq('id', r.id))) snap.reports[r.id] = r.status; }
      if (admin) for (const id of Object.keys(snap.reports)) if (!d.reports.some(r => r.id === id)) { await sb.from('reports').delete().eq('id', id); delete snap.reports[id]; }
      if (!admin) d.reports = d.reports.filter(r => !(r.id in snap.reports));
      /* admin-only: shared content, settings, student roles */
      if (admin) {
        const items = []; d.custom.questions.forEach(x => items.push(['question', x.id, x])); d.custom.topics.forEach(x => items.push(['topic', x.id, x])); d.custom.exams.forEach(x => items.push(['exam', x.id, x]));
        const keys = new Set(); for (const [kind, id, data] of items) { const k = kind + ':' + id; keys.add(k); const sg = J(data); if (snap.content[k] !== sg && chk('content', await sb.from('app_content').upsert({ kind, id, data, updated_at: new Date().toISOString() }))) snap.content[k] = sg; }
        for (const k of Object.keys(snap.content)) if (!keys.has(k)) { const [kind, ...r] = k.split(':'); chk('content-', await sb.from('app_content').delete().eq('kind', kind).eq('id', r.join(':'))); delete snap.content[k]; }
        const settings = { rules: d.rules, announce: d.announce, badgesOff: d.badgesOff, hidden: d.custom.hidden };
        for (const k of Object.keys(settings)) { const sg = J(settings[k]); if (snap.settings[k] !== sg && chk('settings', await sb.from('app_settings').upsert({ key: k, value: settings[k] }))) snap.settings[k] = sg; }
        for (const o of d.users) if (o.id !== u.id) { const sg = o.role + ':' + !!o.banned; if (snap.users[o.id] !== undefined && snap.users[o.id] !== sg && chk('user', await sb.from('profiles').update({ role: o.role, banned: !!o.banned }).eq('id', o.id))) snap.users[o.id] = sg; }
      }
    } catch (e) { failed = true; warn('push', e); }
    pushing = false; quiet = true; EZ.store.save(); quiet = false;
    if (failed) { dirty = true; clearTimeout(timer); timer = setTimeout(push, 12000); }
  }

  const PCOLS = 'id,name,role,cls,board,school,color,xp,week_xp,month_xp,rating,streak,solved,correct,show_lb,banned,avatar_url';
  async function applyUsers(data) {
    const u = me(); if (!u || !data) return; const d = D(); const pr = { data }; const q0 = quiet; quiet = true;
    if (pr.data) { const mine = pr.data.find(r => r.id === u.id); if (mine) { if (mine.banned) { await EZ.cloudAuth.signOut(); location.reload(); return; } u.role = mine.role === 'superadmin' ? 'admin' : mine.role; u.super = mine.role === 'superadmin'; } const others = pr.data.filter(r => r.id !== u.id).map(userFromProfile); d.users = [u].concat(others); snap.users = {}; others.forEach(o => snap.users[o.id] = o.role + ':' + !!o.banned); }
    quiet = q0;
  }
  async function loadUsers() { const u = me(); if (!u) return false; const { data, error } = await sb.from('profiles').select(PCOLS).limit(2000); if (error || !data) return false; await applyUsers(data); return true; }
  /* ---------- pull (cloud -> local) ---------- */
  async function pull(force) {
    if (pulling || (!force && (dirty || pushing))) return; const u = me(); if (!u) return; pulling = true; const admin = u.role === 'admin';
    try {
      const [pr, po, qz, ct, se, rp] = await Promise.all([
        sb.from('profiles').select(PCOLS).limit(2000),
        sb.from('posts').select('*').order('created_at', { ascending: false }).limit(200),
        sb.from('quizzes').select('*').order('created_at', { ascending: false }).limit(100),
        sb.from('app_content').select('*'), sb.from('app_settings').select('*'),
        admin ? sb.from('reports').select('*').order('created_at', { ascending: false }).limit(200) : Promise.resolve({ data: null })]);
      if (pr.data) await applyUsers(pr.data);
      if (dirty || pushing) { pulling = false; return; } /* user changed something meanwhile — push first */
      quiet = true; const d = D();
      /* users applied above */
      if (po.data) { d.posts = po.data.map(rowPost); snap.posts = {}; d.posts.forEach(p => snap.posts[p.id] = sigPost(p)); }
      if (qz.data) { d.quizzes = qz.data.map(rowQuiz); snap.quizzes = {}; d.quizzes.forEach(q => snap.quizzes[q.id] = sigQuiz(q)); }
      if (ct.data) { d.custom.questions = ct.data.filter(r => r.kind === 'question').map(r => r.data); d.custom.topics = ct.data.filter(r => r.kind === 'topic').map(r => r.data); d.custom.exams = ct.data.filter(r => r.kind === 'exam').map(r => r.data); snap.content = {}; ct.data.forEach(r => snap.content[r.kind + ':' + r.id] = J(r.data)); }
      if (se.data) { snap.settings = {}; se.data.forEach(r => { snap.settings[r.key] = J(r.value); if (r.key === 'rules') d.rules = Object.assign({}, d.rules, r.value); else if (r.key === 'announce') d.announce = r.value; else if (r.key === 'badgesOff') d.badgesOff = r.value; else if (r.key === 'hidden') d.custom.hidden = r.value; }); }
      if (rp.data) { d.reports = rp.data.map(r => ({ ...r.data, status: r.status })); snap.reports = {}; rp.data.forEach(r => snap.reports[r.id] = r.status); }
      EZ.invalidateQ(); EZ.store.save();
    } catch (e) { warn('pull', e); }
    quiet = false; pulling = false;
  }
  setInterval(() => { if (me() && !document.hidden) pull().then(softRefresh); }, 30000); setTimeout(() => EZ.sync.refreshUsers && EZ.sync.refreshUsers(true), 1500);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (dirty) { clearTimeout(timer); push(); } } else if (me()) pull().then(softRefresh); });
  window.addEventListener('pagehide', () => { if (dirty) push(); });
  let lastU = 0; const UP = ['leaderboard', 'admin', 'user', 'friends', 'chat', 'community', 'classes', 'profile', 'dashboard'];
  async function refreshUsers(force) { if (!me() || (!force && Date.now() - lastU < 6000)) return; lastU = Date.now(); const before = (D().users || []).length; const ok = await loadUsers(); if (ok && (D().users.length !== before || force) && UP.includes(EZ.parseHash().page) && !document.querySelector('.modal-bg') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) EZ.route(); }
  EZ.sync.refreshUsers = refreshUsers;
  EZ.sync.demoRole = async (role) => { const { error } = await sb.rpc('demo_set_role', { p_role: role }); if (error) throw new Error(error.message); const u = me(); if (u) { u.role = role === 'superadmin' ? 'admin' : role; u.super = role === 'superadmin'; } await loadUsers(); if (u) { u.role = role === 'superadmin' ? 'admin' : role; u.super = role === 'superadmin'; } }; window.addEventListener('hashchange', () => { if (me() && UP.includes(EZ.parseHash().page)) refreshUsers(); });
  function softRefresh() { const pg = EZ.parseHash().page; if (['leaderboard', 'community', 'dashboard'].includes(pg) && !document.querySelector('.modal-bg') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) EZ.route(); }

  /* ---------- auth ---------- */
  const friendly = (e) => { const m = (e && e.message) || 'Something went wrong.'; if (/invalid login/i.test(m)) return 'Incorrect email or password.'; if (/not confirmed/i.test(m)) return 'Please confirm your email first — check your inbox (and spam).'; if (/already registered|already been registered/i.test(m)) return 'An account with this email already exists. Try logging in.'; if (/password.*(at least|short|weak)/i.test(m)) return 'Password must be at least 6 characters.'; if (/rate limit|too many/i.test(m)) return 'Too many attempts — please wait a minute and try again.'; if (/failed to fetch|network/i.test(m)) return 'Can’t reach the server. Check your internet connection.'; return m; };
  async function hydrate(au) {
    EZ.isDemo = ((au && au.email) || '').toLowerCase() === 'demo@eziq.app';
    const d = D(); const cached = d.users.find(x => x.id === au.id);
    let [{ data: prof }, { data: st }] = await Promise.all([sb.from('profiles').select('*').eq('id', au.id).maybeSingle(), sb.from('user_state').select('data').eq('id', au.id).maybeSingle()]);
    if (!prof) { await new Promise(r => setTimeout(r, 700)); ({ data: prof } = await sb.from('profiles').select('*').eq('id', au.id).maybeSingle()); }
    if (!prof) throw new Error('Your profile is not ready yet. Please try again in a moment.');
    if (prof.banned) { await sb.auth.signOut(); throw new Error('This account has been suspended. Please contact support.'); }
    const u = EZ.store.blankUser({ name: prof.name }); const sd = (st && st.data) || {};
    if (sd && Object.keys(sd).length) Object.assign(u, sd); else Object.assign(u, { xp: prof.xp, rating: prof.rating, streak: prof.streak, solved: prof.solved, correct: prof.correct });
    if (cached && (cached.solved > u.solved || cached.xp > u.xp)) { const { pass, salt, role, banned, ...c } = cached; Object.assign(u, c); } /* local cache had unsynced progress */
    Object.assign(u, { avatar: prof.avatar_url || '', super: prof.role === 'superadmin', id: prof.id, name: prof.name, email: au.email, role: prof.role === 'superadmin' ? 'admin' : prof.role, cls: prof.cls, board: prof.board, school: prof.school, color: prof.color, banned: false, pass: '', salt: '' });
    u.prefs = Object.assign({}, u.prefs, { lb: prof.show_lb });
    quiet = true; d.users = [u]; d.session = u.id; d.seeded = true; d.posts = []; d.quizzes = []; d.reports = []; snap = { posts: {}, quizzes: {}, content: {}, settings: {}, users: {}, reports: {} }; profSnap = ''; stateSnap = ''; quiet = false;
    EZ.touch(u); EZ.checkBadges(u); await pull(true); EZ.sync.mark(); try { EZ.online && EZ.online.start(); } catch (e) { console.warn(e); }
  }
  EZ.cloudAuth = {
    async restore() { const { data } = await sb.auth.getSession(); if (!data.session) return false; await hydrate(data.session.user); return true; },
    async signIn(email, pw) { const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password: pw }); if (error) throw new Error(friendly(error)); await hydrate(data.user); },
    async signUp(o) {
      if (!o.name || o.name.trim().length < 2) throw new Error('Please enter your full name.'); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email || '')) throw new Error('Please enter a valid email address.'); if (!o.password || o.password.length < 6) throw new Error('Password must be at least 6 characters.');
      const { data, error } = await sb.auth.signUp({ email: o.email.trim(), password: o.password, options: { emailRedirectTo: location.origin + location.pathname, data: { name: o.name.trim(), cls: o.cls, board: o.board, school: o.school, color: EZ.COLORS[Math.floor(Math.random() * EZ.COLORS.length)] } } });
      if (error) throw new Error(friendly(error));
      if (data.user && data.user.identities && data.user.identities.length === 0) throw new Error('An account with this email already exists. Try logging in.');
      if (!data.session) return { confirm: true }; await hydrate(data.user); return { confirm: false };
    },
    async google() { const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } }); if (error) throw new Error(/not enabled|unsupported provider/i.test(error.message) ? 'Google sign-in is not enabled yet.' : friendly(error)); },
    async reset(email) { const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname }); if (error) throw new Error(friendly(error)); },
    async updatePassword(pw) { if (!pw || pw.length < 6) throw new Error('New password must be at least 6 characters.'); const { error } = await sb.auth.updateUser({ password: pw }); if (error) throw new Error(friendly(error)); },
    async signOut() { clearTimeout(timer); try { EZ.online && EZ.online.stop(); } catch (e) { } try { if (dirty && me()) await push(); } catch (e) { } try { await sb.auth.signOut(); } catch (e) { } quiet = true; EZ.store.reset(); quiet = false; dirty = false; },
    async deleteAccount() { const { error } = await sb.rpc('delete_my_account'); if (error) throw new Error(friendly(error)); await EZ.cloudAuth.signOut(); }
  };
  sb.auth.onAuthStateChange((evt) => { if (evt === 'PASSWORD_RECOVERY') { recovery = true; if (me()) EZ.sync.afterShow(); } });
  function recoveryModal() {
    const m = EZ.ui.modal(`<div class="modal-h"><h3>Set a new password</h3></div><form id="rcF"><label class="field" style="margin-top:0"><span>New password</span><input type="password" id="rcP" autocomplete="new-password" placeholder="At least 6 characters" required></label><p class="form-err" id="rcE"></p><div class="modal-f"><button class="btn btn-primary" type="submit">Save password</button></div></form>`, { locked: true });
    m.querySelector('#rcF').onsubmit = async (e) => { e.preventDefault(); try { await EZ.cloudAuth.updatePassword(m.querySelector('#rcP').value); m.close(); EZ.ui.toast('Password updated', 'ok'); } catch (er) { m.querySelector('#rcE').textContent = er.message; } };
  }
})();
