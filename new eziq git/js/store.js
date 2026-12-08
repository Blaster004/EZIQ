/* EZIQ — data layer.
 * All app state goes through EZ.store / EZ.me so a backend (Supabase) can replace the
 * localStorage adapter later without touching the UI. Nothing here is hard-coded UI data:
 * users, progress, XP, posts, exams and admin edits are all persisted.
 */
(function () {
  EZ.cloud = !!(window.EZ_CONFIG && EZ_CONFIG.SUPABASE_URL && EZ_CONFIG.SUPABASE_ANON_KEY && window.supabase);
  const KEY = EZ.cloud ? 'eziq_cloud_v1' : 'eziq_db_v1';
  const day = (d) => { d = d || new Date(); const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); };
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return day(d); };
  EZ.today = day; EZ.addDays = addDays;
  EZ.uid = (p) => (p || 'id') + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

  /* tiny non-cryptographic salted hash — OFFLINE DEMO ONLY. Real auth = Supabase Auth (see README). */
  function hash(str, salt) {
    str = salt + '|' + str; let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }

  const DEFAULT_RULES = { correct: 10, practiceCap: 400, finish: 5, finishGood: 10, daily: 50, examCorrect: 3, examBonus: 40, streak: 15, battleWin: 60, battleLoss: 15, battleCap: 400, post: 8, postCap: 24, comment: 2, commentCap: 10, quizPlay: 5, quizCap: 40 };

  function blank() {
    return { v: 1, users: [], session: null, custom: { questions: [], hidden: [], topics: [], exams: [] }, posts: [], quizzes: [], reports: [], rules: { ...DEFAULT_RULES }, badgesOff: [], announce: '', seeded: false };
  }
  let db;
  function load() { try { db = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch (e) { db = blank(); } if (!db.rules) db.rules = { ...DEFAULT_RULES }; if (!db.custom) db.custom = { questions: [], hidden: [], topics: [], exams: [] }; ['questions', 'hidden', 'topics', 'exams'].forEach(k => db.custom[k] = db.custom[k] || []); db.badgesOff = db.badgesOff || []; db.reports = db.reports || []; db.quizzes = db.quizzes || []; db.posts = db.posts || []; }
  let saveT;
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); EZ.sync && EZ.sync.mark(); } catch (e) { EZ.ui && EZ.ui.toast('Storage is full — please free some space.', 'bad'); } }
  function saveSoon() { clearTimeout(saveT); saveT = setTimeout(save, 150); }
  window.addEventListener('beforeunload', save);
  /* keep several tabs of the same browser in sync (also what makes private battle rooms usable for testing) */
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    try {
      const n = JSON.parse(e.newValue);
      n.users.forEach(nu => { const o = db.users.find(x => x.id === nu.id); if (o) Object.assign(o, nu); else db.users.push(nu); });
      ['posts', 'quizzes', 'reports', 'custom', 'rules', 'badgesOff', 'announce'].forEach(k => { if (n[k] !== undefined) db[k] = n[k]; });
      EZ.invalidateQ && EZ.invalidateQ(); EZ.ui && EZ.ui.refreshBell && EZ.ui.refreshBell();
    } catch (err) { }
  });
  load();

  const COLORS = ['#2f7bff', '#7c5cff', '#f0508a', '#17b26a', '#ff8a3d', '#0fb5d8', '#e0457b', '#5b6cff'];
  EZ.COLORS = COLORS;

  function newUser(o) {
    const salt = Math.random().toString(36).slice(2, 8);
    return {
      id: EZ.uid('u'), name: o.name, email: o.email.toLowerCase(), salt, pass: hash(o.password, salt), role: o.role || 'student',
      cls: o.cls || 'Class 10', board: o.board || 'Dhaka', school: o.school || '', color: o.color || COLORS[Math.floor(Math.random() * COLORS.length)],
      created: Date.now(), xp: 0, solved: 0, correct: 0, streak: 0, bestStreak: 0, lastDay: '', xpDay: {}, capLog: {}, topicStats: {}, done: {}, wrongs: [], sessions: [], exams: [], examDetail: {}, activeExam: null,
      battles: [], rating: 1000, friends: [], saved: [], savedQ: [], dailyDone: [], posts: 0, badges: [], notifs: [], aiChat: [],
      prefs: { lang: 'en', sound: true, nBattle: true, nDaily: true, nCommunity: true, lb: true, invites: true }, banned: false
    };
  }

  const store = EZ.store = {
    get db() { return db; }, save, saveSoon,
    reset() { db = blank(); save(); },
    users() { return db.users; },
    findByEmail(e) { e = (e || '').toLowerCase().trim(); return db.users.find(u => u.email === e); },
    register(o) {
      if (!o.name || o.name.trim().length < 2) throw new Error('Please enter your full name.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email || '')) throw new Error('Please enter a valid email address.');
      if (!o.password || o.password.length < 6) throw new Error('Password must be at least 6 characters.');
      if (store.findByEmail(o.email)) throw new Error('An account with this email already exists. Try logging in.');
      const u = newUser({ ...o, name: o.name.trim() }); db.users.push(u); db.session = u.id; save(); touchDay(u); return u;
    },
    login(email, pw, remember) {
      const u = store.findByEmail(email);
      if (!u || u.pass !== hash(pw || '', u.salt)) throw new Error('Incorrect email or password.');
      if (u.banned) throw new Error('This account has been suspended. Please contact support.');
      db.session = u.id; save();
      try { remember === false ? sessionStorage.setItem('eziq_tmp', u.id) : sessionStorage.removeItem('eziq_tmp'); } catch (e) { }
      return u;
    },
    logout() { db.session = null; save(); },
    me() { const u = db.users.find(x => x.id === db.session); return u && !u.banned ? u : null; },
    resetPassword(email, pw) {
      const u = store.findByEmail(email); if (!u) throw new Error('No account found with this email.');
      if (!pw || pw.length < 6) throw new Error('Password must be at least 6 characters.');
      u.salt = Math.random().toString(36).slice(2, 8); u.pass = hash(pw, u.salt); save();
    },
    changePassword(u, cur, nw) {
      if (u.pass !== hash(cur || '', u.salt)) throw new Error('Current password is incorrect.');
      if (!nw || nw.length < 6) throw new Error('New password must be at least 6 characters.');
      u.salt = Math.random().toString(36).slice(2, 8); u.pass = hash(nw, u.salt); save();
    },
    hash,
    blankUser(o) { const u = newUser({ name: o.name || 'Student', email: o.email || 'x@x.xx', password: 'cloud-managed' }); u.pass = ''; u.salt = ''; return u; },
    ensureSeed() {
      if (EZ.cloud) return;
      /* seeded accounts: demo student + admin (offline demo only) */
      if (!store.findByEmail('demo@eziq.app')) {
        const u = newUser({ name: 'Demo Student', email: 'demo@eziq.app', password: 'demo1234', cls: 'Class 10', board: 'Dhaka', school: 'Demo High School' });
        u.id = 'u_demo'; u.color = '#7c5cff'; db.users.push(u);
        /* give the demo account a little believable history */
        const topics = EZ.TOPICS.map(t => t.id);
        for (let i = 6; i >= 0; i--) { const d = addDays(day(), -i); const x = [40, 90, 60, 130, 80, 150, 70][6 - i]; u.xpDay[d] = x; u.xp += x; }
        u.lastDay = day(); u.streak = 4; u.bestStreak = 4; u.solved = 62; u.correct = 49;
        ['connectors', 'preposition', 'tense', 'narration'].forEach((t, i) => { u.topicStats[t] = { solved: 14 - i * 2, correct: 12 - i * 2 - (i === 3 ? 3 : 0), last: Date.now() - (i + 1) * 5400000 }; });
        u.rating = 1090;
      }
      if (!store.findByEmail('admin@eziq.app')) {
        const a = newUser({ name: 'EZIQ Admin', email: 'admin@eziq.app', password: 'Admin@123', role: 'admin', color: '#0fb5d8' }); a.id = 'u_admin'; db.users.push(a);
      }
      if (!db.seeded) {
        const names = EZ.DEMO_STUDENTS; const now = Date.now();
        const seedPosts = [
          { by: 0, cat: 'Study Tips', title: 'How I learned prepositions in 3 days', body: 'I made a list of 40 fixed phrases (good at, fond of, afraid of …) and revised them with a mini quiz each night. The key is to learn the WHOLE phrase, not just the preposition.', ago: 3 },
          { by: 1, cat: 'Grammar Question', title: 'Difference between “since” and “for”?', body: 'I always get confused. Is it “I have lived here since 5 years” or “for 5 years”? Please explain with examples.', ago: 7, comments: [[2, 'Use “for” with a duration (for 5 years) and “since” with a starting point (since 2019).'], [0, 'Quick trick: since = point, for = period.']] },
          { by: 2, cat: 'SSC Preparation', title: 'Plan for the last 30 days', body: 'Week 1: Tense, Voice, Narration. Week 2: Right form of verbs, Connectors, Prepositions. Week 3: Transformation + Tag questions. Week 4: Full mock exams every 2 days and review mistakes.', ago: 26 },
          { by: 3, cat: 'Discussion', title: 'Is it “neither of them is” or “are”?', body: 'My teacher said “is”, but I have seen “are” in books. Which one is right for SSC?', ago: 30, comments: [[4, 'For SSC use “is” — neither of + plural noun takes a singular verb in exam grammar.']] }
        ];
        seedPosts.forEach((p, i) => { const s = names[p.by]; db.posts.push({ id: 'p_seed' + i, by: s.id, byName: s.name, byColor: COLORS[(p.by * 3) % COLORS.length], cat: p.cat, title: p.title, body: p.body, ts: now - p.ago * 3600000, likes: [s.id === 'd1' ? 'd2' : 'd1', 'd3'].slice(0, (i % 2) + 1), saves: [], comments: (p.comments || []).map((c, j) => ({ id: 'c_s' + i + j, by: names[c[0]].id, byName: names[c[0]].name, color: COLORS[(c[0] * 3) % COLORS.length], text: c[1], ts: now - p.ago * 3600000 + (j + 1) * 600000 })), seed: true }); });
        db.seeded = true;
      }
      save();
    }
  };

  /* ---------- helpers on the current user ---------- */
  EZ.me = () => store.me();
  EZ.rules = () => db.rules;

  function touchDay(u) {
    const t = day();
    if (u.lastDay === t) return;
    const prevStreak = u.streak || 0;
    u.streak = u.lastDay === addDays(t, -1) ? prevStreak + 1 : 1;
    u.lastDay = t; if (u.streak > (u.bestStreak || 0)) u.bestStreak = u.streak;
    if (u.streak > 1) { const g = EZ.addXP('streak', db.rules.streak, db.rules.streak, u, true); if (g) EZ.notify('🔥 ' + u.streak + '-day streak! +' + g + ' XP', u); }
    /* prune old cap logs */
    Object.keys(u.capLog).forEach(k => { if (k.slice(0, 10) < addDays(t, -3)) delete u.capLog[k]; });
  }
  EZ.touch = (u) => { u = u || EZ.me(); if (u) { touchDay(u); saveSoon(); } };

  /* Award XP with a per-reason daily cap (anti point-farming). Returns XP actually granted. */
  EZ.addXP = function (reason, amount, cap, u, silent) {
    u = u || EZ.me(); if (!u || amount <= 0) return 0;
    const t = day(), k = t + ':' + reason; const used = u.capLog[k] || 0;
    let give = cap == null ? amount : Math.max(0, Math.min(amount, cap - used)); if (give <= 0) return 0;
    u.capLog[k] = used + give; u.xp += give; u.xpDay[t] = (u.xpDay[t] || 0) + give;
    const before = u.badges.length; EZ.checkBadges(u);
    saveSoon(); if (!silent && u === EZ.me() && EZ.ui) EZ.ui.xpPop(give);
    return give;
  };

  EZ.levelInfo = function (xp) {
    const L = EZ.LEVELS; let i = 0; while (i < L.length - 1 && xp >= L[i + 1].at) i++;
    const cur = L[i], nxt = L[i + 1]; const pct = nxt ? Math.min(100, Math.round((xp - cur.at) / (nxt.at - cur.at) * 100)) : 100;
    return { n: cur.n, name: cur.name, at: cur.at, next: nxt ? nxt.at : cur.at, pct, max: !nxt };
  };

  EZ.checkBadges = function (u) {
    u = u || EZ.me(); if (!u) return;
    EZ.BADGES.forEach(b => {
      if (u.badges.includes(b.id) || db.badgesOff.includes(b.id)) return;
      let ok = false; try { ok = b.test(u); } catch (e) { }
      if (ok) { u.badges.push(b.id); EZ.notify('🏅 Badge unlocked: ' + b.name, u); if (u === EZ.me() && EZ.ui) EZ.ui.toast('🏅 Badge unlocked: ' + b.name, 'ok'); }
    });
  };

  EZ.notify = function (text, u) { u = u || EZ.me(); if (!u) return; u.notifs.unshift({ id: EZ.uid('n'), text, ts: Date.now(), read: false }); u.notifs.length = Math.min(u.notifs.length, 30); saveSoon(); if (EZ.ui && EZ.ui.refreshBell) EZ.ui.refreshBell(); };

  /* record a single answered question */
  EZ.recordAnswer = function (q, correct, u) {
    u = u || EZ.me(); if (!u) return;
    touchDay(u); u.solved++; if (correct) u.correct++;
    const ts = u.topicStats[q.topic] || (u.topicStats[q.topic] = { solved: 0, correct: 0, last: 0 });
    ts.solved++; if (correct) ts.correct++; ts.last = Date.now();
    if (q.id) {
      if (correct) { u.done[q.id] = 1; u.wrongs = u.wrongs.filter(x => x !== q.id); }
      else { if (u.done[q.id] == null) u.done[q.id] = 0; if (!u.wrongs.includes(q.id)) { u.wrongs.unshift(q.id); u.wrongs.length = Math.min(u.wrongs.length, 150); } }
    }
    EZ.checkBadges(u); saveSoon();
  };

  /* ---------- question bank (seed + admin content) ---------- */
  EZ.topics = () => EZ.TOPICS.concat(db.custom.topics.map(t => ({ ...t, custom: true })));
  EZ.topic = (id) => EZ.topics().find(t => t.id === id);
  let qCache = null; EZ.invalidateQ = () => { qCache = null; };
  EZ.allQuestions = function (opts) {
    if (!qCache) {
      const out = [];
      Object.keys(EZ.QBANK).forEach(tid => EZ.QBANK[tid].forEach((r, i) => out.push({ id: tid + '-' + (i + 1), topic: tid, q: r[0], opts: r[1], ans: r[2], exp: r[3], src: 'seed', official: false, type: 'MCQ' })));
      db.custom.questions.forEach(c => out.push({ ...c, src: 'custom' }));
      qCache = out;
    }
    const hidden = db.custom.hidden;
    return (opts && opts.includeHidden) ? qCache : qCache.filter(q => !hidden.includes(q.id));
  };
  EZ.questionsOf = (tid) => EZ.allQuestions().filter(q => q.topic === tid);
  EZ.qById = (id) => EZ.allQuestions({ includeHidden: true }).find(q => q.id === id);
  EZ.topicProgress = function (tid, u) {
    u = u || EZ.me(); const qs = EZ.questionsOf(tid); const mastered = qs.filter(q => u && u.done[q.id] === 1).length;
    const ts = (u && u.topicStats[tid]) || { solved: 0, correct: 0, last: 0 };
    return { total: qs.length, mastered, solved: ts.solved, acc: ts.solved ? ts.correct / ts.solved : null, last: ts.last, pct: qs.length ? Math.round(mastered / qs.length * 100) : 0 };
  };
  EZ.weakTopics = function (u) {
    u = u || EZ.me(); return EZ.topics().map(t => ({ t, p: EZ.topicProgress(t.id, u) })).filter(x => x.p.solved >= 3 && x.p.acc !== null && x.p.acc < .75).sort((a, b) => a.p.acc - b.p.acc);
  };

  /* ---------- seeded RNG & shuffle ---------- */
  EZ.rng = function (seed) { let s = 0; for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  EZ.shuffle = function (arr, rnd) { rnd = rnd || Math.random; const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* randomise the option order of a question; returns a copy with `ans` updated */
  EZ.shuffleOpts = function (q, rnd) {
    const idx = EZ.shuffle(q.opts.map((_, i) => i), rnd); return { ...q, opts: idx.map(i => q.opts[i]), ans: idx.indexOf(q.ans) };
  };

  /* ---------- leaderboard ---------- */
  EZ.xpSince = (u, days) => { let s = 0; const t = day(); for (let i = 0; i < days; i++) s += u.xpDay[addDays(t, -i)] || 0; return s; };
  EZ.students = function (opts) {
    const real = db.users.filter(u => u.prefs.lb !== false && !u.banned && !(u.role === 'admin' && !EZ.cloud && !u.super && u.email === 'admin@eziq.app')).map(u => ({ role: u.super ? 'super' : u.role === 'admin' ? 'admin' : u.role === 'teacher' ? 'teacher' : '', id: u.id, name: u.name, xp: u.xp, week: u._week != null ? u._week : EZ.xpSince(u, 7), month: u._month != null ? u._month : EZ.xpSince(u, 30), acc: u.solved ? u.correct / u.solved : 0, rating: u.rating, streak: u.streak, board: u.board, color: u.color, real: true }));
    if (EZ.cloud && !(opts && opts.bots)) return real;
    const demo = EZ.DEMO_STUDENTS.map((d, i) => ({ ...d, color: COLORS[(i * 3) % COLORS.length], real: false }));
    return real.concat(demo);
  };
  EZ.rankOf = function (u, key) { key = key || 'xp'; const list = EZ.students().sort((a, b) => b[key] - a[key]); const i = list.findIndex(s => s.id === u.id); return i < 0 ? null : i + 1; };

  EZ.battleStats = function (u) { const b = u.battles; const w = b.filter(x => x.result === 'win').length; return { total: b.length, wins: w, losses: b.filter(x => x.result === 'loss').length, rate: b.length ? Math.round(w / b.length * 100) : 0 }; };
})();
