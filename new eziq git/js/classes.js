/* EZIQ — Classes: schedule, notifications, live classroom (WebRTC via Supabase Realtime signalling), teacher exams. */
(function () {
  const { esc, ico, empty } = EZ; const V = EZ.views = EZ.views || {};
  const sb = () => EZ.sb; const toast = (m, t) => EZ.ui.toast(m, t);
  const isTeacher = (u) => !!u && (u.role === 'teacher' || u.role === 'admin');
  const C = EZ.classes = { list: [], chans: [], timer: null };
  const fmtDT = (t) => new Date(t).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const needOnline = (root) => { root.innerHTML = empty('video', 'Classes need the online version', 'Live classes work when the app is connected to Supabase and you are signed in.', '<a class="btn btn-primary" href="#/dashboard">Back to dashboard</a>'); };

  /* ---------- data + realtime + reminders ---------- */
  async function load() { const { data } = await sb().from('classes').select('*').order('start_at', { ascending: true }).limit(200); C.list = data || []; try { const r = await sb().from('class_ratings').select('class_id,user_id,stars,review,user_name').limit(2000); C.rat = r.data || []; } catch (e) { C.rat = C.rat || []; } }
  const myRated = (id) => C.rat && C.rat.some(r => r.class_id === id && r.user_id === (EZ.me() || {}).id);
  const avgOf = (id) => { const a = (C.rat || []).filter(r => r.class_id === id); return a.length ? { n: a.length, avg: a.reduce((s, r) => s + r.stars, 0) / a.length } : null; };
  /* rating prompt shown to students after they leave / a class ends */
  const jk = () => 'eziq_joined_' + ((EZ.me() || {}).id || '');
  const joined = (id) => { try { return (JSON.parse(localStorage.getItem(jk()) || '[]')).includes(id); } catch (e) { return false; } };
  C.markJoined = (id) => { try { const a = JSON.parse(localStorage.getItem(jk()) || '[]'); if (!a.includes(id)) { a.push(id); localStorage.setItem(jk(), JSON.stringify(a.slice(-200))); } } catch (e) { } };
  C.rate = async function (id) {
    const u = EZ.me(); const cl = C.list.find(c => c.id === id); if (!cl || cl.teacher === u.id || u.role === 'admin' || !joined(id) || C.rating) return; C.rating = true;
    const ex = await sb().from('class_ratings').select('id').eq('class_id', id).eq('user_id', u.id).maybeSingle(); if (ex.data) { C.rating = false; return; } let st = 0;
    const m = EZ.ui.modal(`<div class="modal-h"><h3>Rate this class</h3><button class="icon-btn" data-close aria-label="Skip">${ico('x', 18)}</button></div><p class="small muted">${esc(cl.title)} · ${esc(cl.teacher_name)}</p><div class="stars" id="stRow" role="radiogroup" aria-label="Stars">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="star" data-n="${n}" aria-label="${n} star${n > 1 ? 's' : ''}">★</button>`).join('')}</div><label class="field"><span>Review <i class="optl">(optional)</i></span><textarea id="stTxt" rows="3" maxlength="500" placeholder="What did you think of the class?"></textarea></label><p class="form-err" id="stErr"></p><div class="modal-f"><button type="button" class="btn btn-soft" data-close>Skip</button><button class="btn btn-primary" id="stGo">Submit rating</button></div>`, { onClose: () => { C.rating = false; } });
    const paint = () => m.querySelectorAll('.star').forEach(b => b.classList.toggle('on', +b.dataset.n <= st)); m.querySelectorAll('.star').forEach(b => b.onclick = () => { st = +b.dataset.n; paint(); });
    m.querySelector('#stGo').onclick = async () => { if (!st) { m.querySelector('#stErr').textContent = 'Please tap a star rating (1–5).'; return; } const { error } = await sb().from('class_ratings').insert({ class_id: id, user_id: u.id, user_name: u.name, stars: st, review: m.querySelector('#stTxt').value.trim() || null }); if (error) { m.querySelector('#stErr').textContent = error.message; return; } m.close(); toast('Thanks for rating the class ⭐', 'ok'); await load(); if (/^#\/classes/.test(location.hash)) EZ.route(); };
  };
  EZ.on('cl-rate', (el) => C.rate(el.dataset.id));
  async function loadNotifs() {
    const u = EZ.me(); const { data } = await sb().from('notifications').select('*').eq('user_id', u.id).is('read_at', null).order('created_at').limit(30);
    (data || []).forEach(n => { EZ.notify(n.title + (n.body ? ' — ' + n.body : ''), u); });
    if (data && data.length) { EZ.ui.beep('notify'); EZ.ui.refreshBell(); toast('🔔 ' + data.length + ' new notification' + (data.length > 1 ? 's' : '')); await sb().from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', u.id).is('read_at', null); }
  }
  function reminders() {
    const u = EZ.me(); if (!u) return; let seen = {}; try { seen = JSON.parse(localStorage.getItem('eziq_remind') || '{}'); } catch (e) { }
    const now = Date.now(); let ch = false;
    C.list.forEach(c => { if (c.status !== 'scheduled') return; const d = Date.parse(c.start_at) - now; [[600000, '10m'], [60000, '1m']].forEach(([w, k]) => { const key = c.id + k; if (d > 0 && d <= w && !seen[key]) { seen[key] = 1; ch = true; EZ.push('⏰ Class starts in ' + (k === '10m' ? '10 minutes' : '1 minute'), c.title + ' · ' + c.teacher_name); } }); });
    if (ch) try { localStorage.setItem('eziq_remind', JSON.stringify(seen)); } catch (e) { }
  }
  C.start = async function () {
    if (!EZ.cloud) return; C.stop(); const u = EZ.me();
    await load(); await loadNotifs(); reminders(); C.timer = setInterval(reminders, 30000);
    const prev = {}; C.list.forEach(c => prev[c.id] = c.status);
    const ch1 = sb().channel('eziq-classes-' + u.id).on('postgres_changes', { event: '*', schema: 'public', table: 'classes' }, async (p) => {
      const n = p.new || {}; await load(); if (p.eventType !== 'DELETE' && n.status === 'live' && prev[n.id] !== 'live' && n.teacher !== u.id) EZ.push('🔴 Class is live', n.title + ' — join now!'); if (n.id) prev[n.id] = n.status;
      if (/^#\/classes/.test(location.hash)) EZ.route();
    }).subscribe();
    const ch2 = sb().channel('eziq-notif-' + u.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + u.id }, async (p) => { const n = p.new; EZ.push('🔔 ' + n.title, n.body); await sb().from('notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id); }).subscribe();
    C.chans = [ch1, ch2];
  };
  C.stop = function () { clearInterval(C.timer); C.chans.forEach(c => { try { sb().removeChannel(c); } catch (e) { } }); C.chans = []; C.list = []; };

  /* ---------- Classes page ---------- */
  V.classes = function (root) {
    if (!EZ.cloud) return needOnline(root); const u = EZ.me(); const T = isTeacher(u);
    const card = (c) => {
      const mine = c.teacher === u.id || u.role === 'admin'; const t = Date.parse(c.start_at); const live = c.status === 'live'; const ended = c.status === 'ended';
      const mins = Math.round((t - Date.now()) / 60000); const when = ended ? 'Ended' : live ? '🔴 Live now' : mins > 0 ? (mins < 60 ? 'Starts in ' + mins + ' min' : mins < 1440 ? 'Starts in ' + Math.round(mins / 60) + ' h' : fmtDT(t)) : 'Scheduled time reached';
      const btns = c.teacher === u.id ? (ended ? '' : live ? `<a class="btn btn-primary btn-sm" href="#/room/${c.id}">Enter room</a><button class="btn btn-soft btn-sm" data-act="cl-end" data-id="${c.id}">End</button>` : `<a class="btn btn-soft btn-sm" href="#/room/${c.id}">Enter room early</a><button class="btn btn-primary btn-sm" data-act="cl-start" data-id="${c.id}">${ico('video', 14)} Start class</button>`) : (live ? `<a class="btn btn-primary btn-sm" href="#/room/${c.id}">${ico('video', 14)} Join class</a>` : '');
      return `<div class="card cl-card ${live ? 'live' : ''}"><div class="row" style="align-items:flex-start"><span class="tile ${live ? 'tone-red' : 'tone-blue'}">${ico(live ? 'video' : 'calendar', 22)}</span><div class="grow"><h3>${esc(c.title)}</h3><div class="small muted">👩‍🏫 ${esc(c.teacher_name)} · ${fmtDT(t)} – ${new Date(t + c.duration_min * 60000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</div>${c.descr ? `<p class="small" style="margin-top:6px">${esc(c.descr)}</p>` : ''}</div></div><div class="row wrap" style="gap:8px;margin-top:12px"><span class="pill ${live ? 'red' : ''}">${when}</span>${(() => { const a = avgOf(c.id); return (mine && a) ? `<span class="pill">⭐ ${a.avg.toFixed(1)} (${a.n})</span>` : ''; })()}<span class="grow"></span>${!mine && ended && joined(c.id) && !myRated(c.id) && c.teacher !== u.id ? `<button class="btn btn-soft btn-sm" data-act="cl-rate" data-id="${c.id}">⭐ Rate</button>` : ''}${btns}${mine ? `<button class="icon-btn" style="width:34px;height:34px" data-act="cl-del" data-id="${c.id}" aria-label="Delete class">${ico('trash', 15)}</button>` : ''}</div></div>`;
    };
    const sec = (title, arr, emp) => `<h2 class="mt2" style="font-size:18px">${title}</h2><div class="grid auto mt">${arr.length ? arr.map(card).join('') : `<p class="muted small">${emp}</p>`}</div>`;
    const draw = () => {
      const live = C.list.filter(c => c.status === 'live'), up = C.list.filter(c => c.status === 'scheduled'), past = C.list.filter(c => c.status === 'ended').reverse().slice(0, 8);
      root.innerHTML = `${EZ.videoTabs('live')}<div class="page-h"><div><span class="pill">🎓 Online Classroom</span><h1>Classes</h1><p>Live classes from your teachers, with schedule reminders.</p></div>${T ? `<div class="row" style="gap:8px"><button class="btn btn-primary" data-act="cl-new">${ico('plus', 16)} Schedule class</button></div>` : ''}</div>${sec('Live now', live, 'No class is live right now.')}${sec('Upcoming', up, T ? 'Nothing scheduled — tap “Schedule class”.' : 'No upcoming classes yet. You will be notified when a teacher schedules one.')}${past.length ? sec('Recent', past, '') : ''}`;
    };
    draw(); load().then(draw); const iv = setInterval(draw, 30000);
    EZ.on('cl-new', () => {
      const d = new Date(Date.now() + 3600000); d.setMinutes(0, 0, 0); const loc = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); const locEnd = new Date(d.getTime() + 3600000 - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      const m = EZ.ui.modal(`<div class="modal-h"><h3>Schedule a class</h3><button class="icon-btn" data-close aria-label="Close">${ico('x', 18)}</button></div><form id="clF"><label class="field" style="margin-top:0"><span>Title</span><input id="clT" maxlength="120" placeholder="e.g. Preposition — full revision" required></label><label class="field"><span>Description <i class="optl">(optional)</i></span><textarea id="clD" rows="2" maxlength="400" placeholder="What will you cover?"></textarea></label><div class="grid2"><label class="field"><span>Starts</span><input id="clW" type="datetime-local" value="${loc}" required></label><label class="field"><span>Ends</span><input id="clX" type="datetime-local" value="${locEnd}" required></label></div><p class="xs muted" id="clDur" style="margin:-4px 0 6px">Length: 1 hour</p><p class="form-err" id="clE"></p><div class="modal-f"><button type="button" class="btn btn-soft" data-close>Cancel</button><button class="btn btn-primary" type="submit">Schedule &amp; notify students</button></div></form>`);
      const W = m.querySelector('#clW'), X = m.querySelector('#clX'), lab = m.querySelector('#clDur'); let gap = 60;
      const fmtLen = (n) => n <= 0 ? 'End must be after start' : 'Length: ' + (n >= 60 ? Math.floor(n / 60) + ' h ' + (n % 60 ? (n % 60) + ' min' : '') : n + ' min');
      const upd = () => { const n = Math.round((new Date(X.value) - new Date(W.value)) / 60000); lab.textContent = isNaN(n) ? '' : fmtLen(n); lab.style.color = n < 5 ? 'var(--bad)' : ''; if (n >= 5) gap = n; };
      W.addEventListener('change', () => { const st = new Date(W.value); if (!isNaN(st)) { X.value = new Date(st.getTime() + gap * 60000 - st.getTimezoneOffset() * 60000).toISOString().slice(0, 16); } upd(); }); X.addEventListener('change', upd); upd();
      m.querySelector('#clF').onsubmit = async (e) => { e.preventDefault(); const b = m.querySelector('button[type=submit]'); b.disabled = true; const start = new Date(m.querySelector('#clW').value); const end = new Date(m.querySelector('#clX').value); if (isNaN(start) || isNaN(end)) { m.querySelector('#clE').textContent = 'Pick a valid start and end time.'; b.disabled = false; return; } const mins = Math.round((end - start) / 60000); if (mins < 5) { m.querySelector('#clE').textContent = 'The end time must be at least 5 minutes after the start.'; b.disabled = false; return; } if (mins > 720) { m.querySelector('#clE').textContent = 'A class can be at most 12 hours long.'; b.disabled = false; return; }
        const row = { teacher: u.id, teacher_name: u.name, title: m.querySelector('#clT').value.trim(), descr: m.querySelector('#clD').value.trim(), start_at: start.toISOString(), duration_min: mins };
        const { error } = await sb().from('classes').insert(row); if (error) { m.querySelector('#clE').textContent = 'Could not schedule: ' + error.message; b.disabled = false; return; }
        await sb().rpc('notify_all', { p_title: '📅 New class: ' + row.title, p_body: u.name + ' · ' + fmtDT(start), p_link: '/classes' }); m.close(); toast('Class scheduled — students notified ✅', 'ok'); await load(); draw(); };
    });
    EZ.on('rm-golive', async (el) => { const id = location.hash.split('/')[2]; const c = C.list.find(x => x.id === id); if (!c) return; el.disabled = true; const { error } = await sb().from('classes').update({ status: 'live' }).eq('id', c.id); if (error) { el.disabled = false; return toast('Could not go live: ' + error.message, 'bad'); } await sb().rpc('notify_all', { p_title: '🔴 Class is live: ' + c.title, p_body: c.teacher_name + ' started the class — join now!', p_link: '/room/' + c.id }); c.status = 'live'; el.remove(); const st = $('#rmState'); if (st) st.textContent = 'LIVE'; toast('You are live — students can join now', 'ok'); });
  EZ.on('cl-start', async (el) => { const c = C.list.find(x => x.id === el.dataset.id); if (!c) return; const { error } = await sb().from('classes').update({ status: 'live' }).eq('id', c.id); if (error) return toast('Could not start the class.', 'bad'); await sb().rpc('notify_all', { p_title: '🔴 Class is live: ' + c.title, p_body: c.teacher_name + ' started the class — join now!', p_link: '/room/' + c.id }); c.status = 'live'; EZ.go('/room/' + c.id); });
    EZ.on('cl-end', async (el) => { if (!(await EZ.ui.confirm('End this class?', 'Students will be disconnected.', 'End class', true))) return; await sb().from('classes').update({ status: 'ended' }).eq('id', el.dataset.id); await load(); draw(); });
    EZ.on('cl-del', async (el) => { if (!(await EZ.ui.confirm('Delete this class?', 'It will be removed for everyone.', 'Delete', true))) return; await sb().from('classes').delete().eq('id', el.dataset.id); await load(); draw(); });
    return () => clearInterval(iv);
  };

  /* ---------- Live room (immersive, Meet-style) ---------- */
  const ICE = (window.EZ_CONFIG && EZ_CONFIG.ICE_SERVERS) || [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' }];
  V.room = function (root, args) {
    if (!EZ.cloud) return needOnline(root); const id = args[0]; const me = EZ.me(); const cl = C.list.find(c => c.id === id);
    const back = '<a class="btn btn-primary" href="#/classes">Back to classes</a>';
    if (!cl) { root.innerHTML = empty('video', 'Class not found', 'It may have been deleted.', back); return; }
    const host = cl.teacher === me.id;
    if (!host && cl.status !== 'live') { root.innerHTML = empty('calendar', cl.status === 'ended' ? 'This class has ended' : 'This class has not started yet', cl.title + ' · ' + fmtDT(cl.start_at), back); return; }
    const canShare = host && !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
    const wide = window.matchMedia('(min-width:900px)').matches;
    document.body.classList.add('in-room'); if (!host) C.markJoined(id);
    const bt = (act, id2, icon, label, extra) => `<button class="rb ${extra || ''}" ${id2 ? `id="${id2}"` : ''} data-act="${act}" aria-label="${label}"><span class="rbi">${ico(icon, 22)}</span><small>${label}</small></button>`;
    root.innerHTML = `<div class="room ${wide ? 'p-open' : ''}" id="room">
      <header class="rm-top"><div class="rm-info"><b class="trunc">${esc(cl.title)}</b><span class="rm-sub"><i class="rm-dot"></i><span id="rmState">${cl.status === 'live' ? 'LIVE' : 'PREPARING · students can’t join yet'}</span> · <span id="rmClock">00:00</span> · <span id="rmCount">1</span> in class</span></div>${host && cl.status === 'scheduled' ? `<button class="btn btn-primary btn-sm" id="rmGoLive" data-act="rm-golive">🔴 Go live</button>` : `<span class="rm-teacher">👩‍🏫 ${esc(cl.teacher_name)}</span>`}</header>
      <div class="rm-body"><section class="rm-stagewrap"><div class="rm-stage" id="rmStage"><video id="rmMain" autoplay playsinline ${host ? 'muted' : ''}></video><div class="rm-wait" id="rmWait"><div class="typing"><i></i><i></i><i></i></div><p id="rmWaitT">${host ? 'Starting your camera…' : 'Connecting to the teacher…'}</p></div><span class="rm-tag" id="rmTag"></span><div class="rm-pip" id="rmPip" hidden><video muted autoplay playsinline></video></div></div>${host ? '<div class="rm-strip" id="rmStrip"></div>' : ''}</section>
      <aside class="rm-panel" id="rmPanel"><div class="rm-ph"><div class="rm-tabs"><button class="on" data-act="rm-tab" data-t="chat">Chat</button><button data-act="rm-tab" data-t="people">People <span id="rmPN"></span></button></div><button class="rm-x" data-act="rm-panel" aria-label="Close panel">${ico('x', 18)}</button></div><div id="rmChat" class="rm-chat"></div><div id="rmPeople" class="rm-people" hidden></div><form class="rm-form" id="rmForm"><textarea id="rmIn" rows="1" maxlength="500" placeholder="Message everyone…" aria-label="Message"></textarea><button class="rm-send" type="submit" aria-label="Send">${ico('send', 18)}</button></form></aside></div>
      <footer class="rm-bar"><div class="rm-bar-in">${bt('rm-mic', 'bMic', 'micoff', 'Mic', 'off')}${bt('rm-cam', 'bCam', 'videooff', 'Camera', 'off')}${canShare ? bt('rm-share', 'bShare', 'screen', 'Share screen') : ''}${host ? '' : bt('rm-hand', 'bHand', 'hand', 'Raise hand')}${bt('rm-chatb', 'bChat', 'message', 'Chat')}${bt('rm-peopleb', 'bPeople', 'users', 'People')}${bt('rm-fs', 'bFs', 'expand', 'Full screen')}${bt('rm-leave', '', 'logout', 'Leave')}${host ? bt('rm-end', '', 'phone', 'End class', 'end') : ''}</div></footer></div>`;
    const $ = (s) => root.querySelector(s); const R = $('#room'); const main = $('#rmMain'); const peers = {}; const hands = {}; const stt = {}; const allow = {};
    let ch, dead = false, camTrack = null, micTrack = null, screen = null, sharing = false, people = {}, chatN = 0, allowAll = false, canMic = host, gotOffer = false, helloIv = null, actx = null, tGain = null, hideT = null; const t0 = Date.now();
    const sig = (to, type, data) => ch.send({ type: 'broadcast', event: 'sig', payload: { to, from: me.id, type, data } });
    const bc = (event, payload) => ch.send({ type: 'broadcast', event, payload: Object.assign({ from: me.id }, payload || {}) });
    const setBtn = (sel, on, iconOn, iconOff) => { const b = $(sel); if (!b) return; b.classList.toggle('on', on); b.classList.toggle('off', !on); b.querySelector('.rbi').innerHTML = ico(on ? iconOn : iconOff, 22); };
    const bitrate = async (sender, bps) => { try { const p = sender.getParameters(); if (!p.encodings || !p.encodings.length) p.encodings = [{}]; p.encodings[0].maxBitrate = bps; await sender.setParameters(p); } catch (e) { } };
    const pn = (n) => { const e = $('#rmPN'); if (e) e.textContent = n ? '(' + n + ')' : ''; const b = $('#bPeople'); if (b) b.classList.toggle('has-n', hands && Object.values(hands).some(Boolean) && host); };
    /* clock + overtime (class never auto-ends) */
    const clock = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); const el = $('#rmClock'); if (el) el.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); const planned = Date.parse(cl.start_at) + cl.duration_min * 60000; if (Date.now() > planned) { const e = $('.rm-sub'); if (e && !e.dataset.ot) { e.dataset.ot = 1; e.insertAdjacentHTML('beforeend', ' · <b style="color:#fbbf24">Overtime</b>'); } } }, 1000);
    /* chat */
    const addChat = (name, text, mine) => { const el = $('#rmChat'); if (!el) return; el.insertAdjacentHTML('beforeend', `<div class="cmsg ${mine ? 'me' : ''}"><div class="cbub">${mine ? '' : `<b class="cn">${esc(name)}</b>`}${esc(text)}</div></div>`); el.scrollTop = el.scrollHeight; if (!mine) { EZ.ui.beep('msg'); if (!R.classList.contains('p-open') || $('#rmChat').hidden) { chatN++; const b = $('#bChat'); b.classList.add('has-n'); } } };
    /* people panel */
    const renderPeople = () => {
      const keys = Object.keys(people); $('#rmCount').textContent = keys.length; const hc = keys.filter(k => hands[k]).length; pn(hc);
      keys.sort((a, b) => (people[b].host - people[a].host) || (!!hands[b] - !!hands[a]));
      $('#rmPeople').innerHTML = (host ? `<label class="rm-allow"><span>Let all students speak</span><label class="switch"><input type="checkbox" data-change="rm-allowall" ${allowAll ? 'checked' : ''}><i></i></label></label>` : '') + keys.map(k => { const p = people[k]; const isH = !!p.host; return `<div class="rm-prow">${EZ.avatar(p.name, p.color, 34)}<div class="grow"><b class="small trunc">${esc(p.name)}${k === me.id ? ' (you)' : ''}</b><div class="xs" style="opacity:.65">${isH ? 'Teacher' : hands[k] ? '✋ Hand raised' : 'Student'}</div></div>${host && !isH ? `<button class="rm-mini ${allow[k] || allowAll ? 'on' : ''}" data-act="rm-allow" data-id="${k}" title="${allow[k] ? 'Revoke mic' : 'Allow mic'}">${ico(allow[k] || allowAll ? 'mic' : 'micoff', 15)}</button><button class="rm-mini red" data-act="rm-kick" data-id="${k}" title="Remove">${ico('x', 15)}</button>` : ''}</div>`; }).join('');
    };
    /* ----- audio mixer (host): teacher mic + allowed student voices → each student gets a mix without their own voice ----- */
    const ctx = () => { if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)(); } if (actx.state === 'suspended') actx.resume(); return actx; };
    const route = () => { if (!host) return; const A = ctx(); Object.values(peers).forEach(P => { if (!P.dest) return; try { if (tGain) tGain.disconnect(P.dest); } catch (e) { } if (tGain) tGain.connect(P.dest); Object.values(peers).forEach(Q => { if (!Q.sg) return; try { Q.sg.disconnect(P.dest); } catch (e) { } if (Q !== P) Q.sg.connect(P.dest); }); }); Object.values(peers).forEach(Q => { if (Q.sg) { Q.sg.gain.value = (allow[Q.key] || allowAll) ? 1 : 0; } }); };
    const setHostMic = (track) => { if (!host || !track) return; const A = ctx(); tGain = A.createGain(); A.createMediaStreamSource(new MediaStream([track])).connect(tGain); route(); };
    const isAllowed = (k) => !!(allow[k] || allowAll);
    const sendPerm = (to, mic) => bc('perm', { to, mic, lower: true });
    /* ----- peer plumbing ----- */
    const mkPc = (key) => {
      const pc = new RTCPeerConnection({ iceServers: ICE }); const P = { pc, key, stream: new MediaStream(), pend: [], t: Date.now() };
      pc.onicecandidate = (e) => { if (e.candidate) sig(key, 'ice', e.candidate.toJSON()); };
      pc.ontrack = (e) => { P.stream.addTrack(e.track); e.track.onunmute = () => attach(key); attach(key); if (host && e.track.kind === 'audio' && !P.sg) { const A = ctx(); P.sg = A.createGain(); P.sg.gain.value = 0; A.createMediaStreamSource(new MediaStream([e.track])).connect(P.sg); P.sg.connect(A.destination); route(); } };
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && host && !dead) setTimeout(() => connect(key), 1200); };
      peers[key] = P; return P;
    };
    const drop = (key) => { const P = peers[key]; if (!P) return; try { P.pc.close(); } catch (e) { } try { P.sg && P.sg.disconnect(); } catch (e) { } delete peers[key]; const t = $('#tile-' + key); if (t) t.remove(); const st = $('#rmStrip'); if (st) st.classList.toggle('empty', !st.children.length); };
    const paintTile = (key) => { const t = $('#tile-' + key); if (!t) return; const s = stt[key] || {}; t.classList.toggle('cam', !!s.cam); t.classList.toggle('hand', !!hands[key]); t.classList.toggle('mic', isAllowed(key) && !!s.mic); const b = t.querySelector('.tv-allow'); if (b) { b.classList.toggle('on', isAllowed(key)); b.innerHTML = ico(isAllowed(key) ? 'mic' : 'micoff', 14); } };
    const attach = (key) => {
      const P = peers[key]; if (!P) return;
      if (host) { let t = $('#tile-' + key); if (!t) { const g = $('#rmStrip'); if (!g) return; const pp = people[key] || {}; g.insertAdjacentHTML('beforeend', `<div class="tile-v" id="tile-${key}"><video autoplay playsinline muted></video><div class="tv-ph">${EZ.avatar(pp.name || '?', pp.color, 44)}</div><div class="tv-n"><span class="tv-name">${esc(pp.name || 'Student')}</span><span class="tv-h">✋</span></div><div class="tv-act"><button class="tv-allow" data-act="rm-allow" data-id="${key}" aria-label="Allow or mute mic">${ico('micoff', 14)}</button></div></div>`); g.classList.remove('empty'); t = $('#tile-' + key); } const v = t.querySelector('video'); if (v.srcObject !== P.stream) { v.srcObject = P.stream; v.play().catch(() => { }); } }
      else { if (main.srcObject !== P.stream) main.srcObject = P.stream; main.play().catch(() => { main.muted = true; $('#rmTag').textContent = 'Tap the video to unmute'; main.onclick = () => { main.muted = false; main.onclick = null; $('#rmTag').textContent = ''; }; }); if (P.stream.getVideoTracks().length) $('#rmWait').hidden = true; }
      paintTile(key);
    };
    const curVideo = () => (sharing && screen ? screen.getVideoTracks()[0] : camTrack);
    async function connect(key) {
      if (dead) return; const old = peers[key]; if (old && Date.now() - old.t < 3000) return; drop(key); const P = mkPc(key); const pc = P.pc;
      const a = pc.addTransceiver('audio', { direction: 'sendrecv' }), v = pc.addTransceiver('video', { direction: 'sendrecv' }); P.a = a.sender; P.v = v.sender; P.dest = ctx().createMediaStreamDestination(); route();
      P.a.replaceTrack(P.dest.stream.getAudioTracks()[0]).catch(() => { }); if (curVideo()) P.v.replaceTrack(curVideo()).catch(() => { });
      const o = await pc.createOffer(); await pc.setLocalDescription(o); sig(key, 'offer', pc.localDescription);
      bc('share', { on: sharing, to: key }); if (isAllowed(key)) bc('perm', { to: key, mic: true }); if (hands[key] === undefined) { }
    }
    const flush = async (P) => { for (const c of P.pend.splice(0)) { try { await P.pc.addIceCandidate(c); } catch (e) { } } };
    const onSig = async ({ payload: m }) => {
      if (!m || m.to !== me.id || dead) return;
      try {
        if (m.type === 'offer' && !host) { drop(m.from); const P = mkPc(m.from); await P.pc.setRemoteDescription(m.data); await flush(P); P.pc.getTransceivers().forEach(t => { try { t.direction = 'sendrecv'; } catch (e) { } if (t.receiver.track.kind === 'audio') P.a = t.sender; else P.v = t.sender; }); if (micTrack && P.a) P.a.replaceTrack(micTrack); if (camTrack && P.v) { P.v.replaceTrack(camTrack); bitrate(P.v, 250000); } const an = await P.pc.createAnswer(); await P.pc.setLocalDescription(an); sig(m.from, 'answer', P.pc.localDescription); gotOffer = true; announce(); }
        else if (m.type === 'answer' && host) { const P = peers[m.from]; if (!P) return; await P.pc.setRemoteDescription(m.data); await flush(P); bitrate(P.v, sharing ? 1500000 : 800000); }
        else if (m.type === 'ice') { const P = peers[m.from]; if (!P) return; if (P.pc.remoteDescription) { try { await P.pc.addIceCandidate(m.data); } catch (e) { } } else P.pend.push(m.data); }
      } catch (e) { console.warn('rtc', e); }
    };
    /* ----- local media ----- */
    async function getMedia(kind) {
      const c = kind === 'mic' ? { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } } : { video: host ? { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24 } } : { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15 } } };
      try { return (await navigator.mediaDevices.getUserMedia(c)).getTracks()[0]; } catch (e) { toast(kind === 'mic' ? 'Microphone is blocked or not available — check browser permission.' : 'Camera is blocked or not available — check browser permission.', 'bad'); return null; }
    }
    const pushTrack = (kind, t) => Object.values(peers).forEach(P => { const s = kind === 'audio' ? P.a : P.v; if (s) s.replaceTrack(t).catch(() => { }); if (kind === 'video' && s && !host) bitrate(s, 250000); });
    const showLocal = () => { const t = curVideo(); const on = !!(t && t.enabled && t.readyState === 'live');
      if (host) { main.srcObject = on ? new MediaStream([t]) : null; $('#rmWait').hidden = on; $('#rmWaitT').textContent = on ? '' : 'Your camera is off'; main.style.objectFit = sharing ? 'contain' : 'cover'; main.classList.toggle('mirror', !sharing); }
      else { const pip = $('#rmPip'); pip.hidden = !on; if (on) { const v = pip.querySelector('video'); v.srcObject = new MediaStream([camTrack]); v.play().catch(() => { }); } } };
    const announce = () => { if (!host) bc('st', { mic: !!(micTrack && micTrack.enabled), cam: !!(camTrack && camTrack.enabled) }); };
    const micOn = async () => { if (!micTrack) { micTrack = await getMedia('mic'); if (!micTrack) return false; if (host) setHostMic(micTrack); else pushTrack('audio', micTrack); } else micTrack.enabled = true; setBtn('#bMic', true, 'mic', 'micoff'); announce(); return true; };
    const micOff = () => { if (micTrack) micTrack.enabled = false; setBtn('#bMic', false, 'mic', 'micoff'); announce(); };
    EZ.on('rm-mic', async () => {
      if (micTrack && micTrack.enabled) return micOff();
      if (!host && !canMic) { if (!hands[me.id]) { hands[me.id] = true; setBtn('#bHand', true, 'hand', 'hand'); bc('hand', { name: me.name, on: true }); renderPeople(); } return toast('✋ Hand raised — the teacher can let you speak.'); }
      await micOn();
    });
    EZ.on('rm-cam', async () => { if (!camTrack) { camTrack = await getMedia('cam'); if (!camTrack) return; if (!sharing) pushTrack('video', camTrack); } else camTrack.enabled = !camTrack.enabled; setBtn('#bCam', camTrack.enabled, 'video', 'videooff'); announce(); showLocal(); });
    EZ.on('rm-share', async () => {
      if (sharing) return stopShare();
      try { screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15 }, width: { max: 1920 } }, audio: false }); } catch (e) { return; }
      const t = screen.getVideoTracks()[0]; try { t.contentHint = 'detail'; } catch (e) { } sharing = true; t.onended = stopShare; pushTrack('video', t); Object.values(peers).forEach(P => bitrate(P.v, 1500000)); bc('share', { on: true }); setBtn('#bShare', true, 'screen', 'screen'); showLocal(); $('#rmTag').textContent = '🖥️ You are sharing your screen';
    });
    function stopShare() { if (!sharing) return; sharing = false; try { screen.getTracks().forEach(t => t.stop()); } catch (e) { } screen = null; pushTrack('video', camTrack); Object.values(peers).forEach(P => bitrate(P.v, 800000)); bc('share', { on: false }); setBtn('#bShare', false, 'screen', 'screen'); $('#rmTag').textContent = ''; showLocal(); }
    EZ.on('rm-hand', () => { const on = !hands[me.id]; hands[me.id] = on; setBtn('#bHand', on, 'hand', 'hand'); bc('hand', { name: me.name, on }); renderPeople(); });
    EZ.on('rm-allow', (el) => { const k = el.dataset.id; allow[k] = !allow[k]; if (allow[k]) hands[k] = false; sendPerm(k, !!allow[k]); route(); paintTile(k); renderPeople(); toast(allow[k] ? 'Mic allowed ✅' : 'Mic muted'); });
    EZ.on('rm-allowall', (el) => { allowAll = el.checked; bc('perm', { all: true, mic: allowAll, lower: allowAll }); if (allowAll) Object.keys(hands).forEach(k => hands[k] = false); route(); Object.keys(peers).forEach(paintTile); renderPeople(); toast(allowAll ? 'All students can speak' : 'Students muted'); });
    EZ.on('rm-kick', async (el) => { if (await EZ.ui.confirm('Remove this student?', 'They will be disconnected from the class.', 'Remove', true)) { bc('kick', { to: el.dataset.id }); drop(el.dataset.id); } });
    const openTab = (t) => { R.classList.add('p-open'); R.querySelectorAll('[data-act=rm-tab]').forEach(b => b.classList.toggle('on', b.dataset.t === t)); $('#rmChat').hidden = t !== 'chat'; $('#rmPeople').hidden = t !== 'people'; $('#rmForm').hidden = t !== 'chat'; if (t === 'chat') { chatN = 0; $('#bChat').classList.remove('has-n'); const c = $('#rmChat'); c.scrollTop = c.scrollHeight; } };
    EZ.on('rm-tab', (el) => openTab(el.dataset.t));
    EZ.on('rm-chatb', () => { if (R.classList.contains('p-open') && !$('#rmChat').hidden) R.classList.remove('p-open'); else openTab('chat'); });
    EZ.on('rm-peopleb', () => { if (R.classList.contains('p-open') && !$('#rmPeople').hidden) R.classList.remove('p-open'); else openTab('people'); });
    EZ.on('rm-panel', () => R.classList.remove('p-open'));
    const fsChange = () => { const on = document.fullscreenElement === R; R.classList.toggle('focus', on); const b = $('#bFs'); if (b) b.classList.toggle('on', on); if (on) { R.classList.remove('p-open'); kick(); } else R.classList.remove('idle'); };
    const kick = () => { R.classList.remove('idle'); clearTimeout(hideT); if (R.classList.contains('focus')) hideT = setTimeout(() => R.classList.add('idle'), 3200); };
    EZ.on('rm-fs', () => { if (document.fullscreenElement) { document.exitFullscreen(); return; } if (R.requestFullscreen) R.requestFullscreen().catch(() => R.classList.toggle('focus')); else { R.classList.toggle('focus'); $('#bFs').classList.toggle('on', R.classList.contains('focus')); kick(); } });
    document.addEventListener('fullscreenchange', fsChange); ['mousemove', 'touchstart', 'keydown'].forEach(ev => R.addEventListener(ev, kick, { passive: true }));
    EZ.on('rm-leave', async () => { if (host && !(await EZ.ui.confirm('Leave the room?', 'The class stays LIVE — it only ends when you press “End class”. You can come back any time.', 'Leave'))) return; EZ.go('/classes'); });
    EZ.on('rm-end', async () => { if (!(await EZ.ui.confirm('End class for everyone?', 'Students will be disconnected and the class is marked as ended.', 'End class', true))) return; bc('end'); await sb().from('classes').update({ status: 'ended' }).eq('id', cl.id); C.list.forEach(c => { if (c.id === cl.id) c.status = 'ended'; }); EZ.go('/classes'); });
    EZ.on('rm-allow-x', () => { });
    $('#rmForm').addEventListener('submit', (e) => { e.preventDefault(); const i = $('#rmIn'); const t = i.value.trim(); if (!t) return; i.value = ''; i.style.height = ''; bc('chat', { name: me.name, text: t }); addChat(me.name, t, true); });
    $('#rmIn').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#rmForm').requestSubmit(); } e.stopPropagation(); });
    $('#rmIn').addEventListener('input', (e) => { e.target.style.height = 'auto'; e.target.style.height = Math.min(96, e.target.scrollHeight) + 'px'; });
    /* ----- channel ----- */
    ch = sb().channel('eziq-room-' + cl.id, { config: { broadcast: { self: false }, presence: { key: me.id } } });
    ch.on('broadcast', { event: 'sig' }, onSig)
      .on('broadcast', { event: 'chat' }, ({ payload: p }) => addChat(p.name, p.text, false))
      .on('broadcast', { event: 'hand' }, ({ payload: p }) => { hands[p.from] = p.on; if (p.on && host) { toast('✋ ' + p.name + ' raised a hand'); EZ.ui.beep('notify'); } paintTile(p.from); renderPeople(); })
      .on('broadcast', { event: 'st' }, ({ payload: p }) => { stt[p.from] = { mic: p.mic, cam: p.cam }; paintTile(p.from); })
      .on('broadcast', { event: 'share' }, ({ payload: p }) => { if (host || (p.to && p.to !== me.id)) return; main.style.objectFit = p.on ? 'contain' : 'cover'; $('#rmTag').textContent = p.on ? '🖥️ Teacher is sharing their screen' : ''; })
      .on('broadcast', { event: 'perm' }, async ({ payload: p }) => { if (host || (!p.all && p.to !== me.id)) return; if (p.lower && hands[me.id]) { hands[me.id] = false; setBtn('#bHand', false, 'hand', 'hand'); }
        if (p.mic) { canMic = true; toast('🎤 The teacher gave you the mic — you can speak now', 'ok'); EZ.ui.beep('notify'); await micOn(); } else { canMic = false; if (micTrack && micTrack.enabled) { micOff(); toast('The teacher muted your mic'); } } })
      .on('broadcast', { event: 'kick' }, ({ payload: p }) => { if (p.to === me.id) { toast('You were removed from the class.', 'bad'); EZ.go('/classes'); } })
      .on('broadcast', { event: 'end' }, () => { if (!host) { toast('The class has ended. Thank you!', 'ok'); EZ.go('/classes'); } })
      .on('broadcast', { event: 'hello' }, ({ payload: p }) => { if (host) connect(p.from); })
      .on('presence', { event: 'sync' }, () => {
        const st = ch.presenceState(); people = {}; Object.keys(st).forEach(k => { people[k] = st[k][0]; });
        if (host) { Object.keys(peers).forEach(k => { if (!people[k]) drop(k); }); Object.keys(people).forEach(k => { if (k !== me.id && !people[k].host && !peers[k]) { connect(k); } }); }
        else { const hp = Object.keys(people).find(k => people[k].host); if (!hp) { $('#rmWait').hidden = false; $('#rmWaitT').textContent = 'The teacher stepped out — the class is still live. Please wait…'; } else if (!gotOffer) $('#rmWaitT').textContent = 'Connecting to the teacher…'; }
        renderPeople();
      });
    ch.subscribe(async (s) => { if (s !== 'SUBSCRIBED' || dead) return; await ch.track({ name: me.name, color: me.color, host }); if (!host) { const hello = () => { if (!gotOffer && !dead) bc('hello'); }; hello(); helloIv = setInterval(hello, 3500); } });
    openTab(wide ? 'chat' : 'chat'); if (!wide) R.classList.remove('p-open');
    setBtn('#bMic', false, 'mic', 'micoff'); setBtn('#bCam', false, 'video', 'videooff');
    if (host) (async () => { camTrack = await getMedia('cam'); const m = await getMedia('mic'); micTrack = m; if (m) setHostMic(m); setBtn('#bMic', !!micTrack, 'mic', 'micoff'); setBtn('#bCam', !!camTrack, 'video', 'videooff'); showLocal(); Object.values(peers).forEach(P => { if (camTrack) P.v.replaceTrack(camTrack); }); })();
    const unload = () => { try { ch.untrack(); } catch (e) { } }; window.addEventListener('pagehide', unload);
    return () => { dead = true; if (!host) setTimeout(() => C.rate(id), 600); document.body.classList.remove('in-room'); clearInterval(helloIv); clearInterval(clock); clearTimeout(hideT); window.removeEventListener('pagehide', unload); document.removeEventListener('fullscreenchange', fsChange); if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); Object.keys(peers).forEach(drop); [camTrack, micTrack].forEach(t => { try { t && t.stop(); } catch (e) { } }); try { screen && screen.getTracks().forEach(t => t.stop()); } catch (e) { } try { actx && actx.close(); } catch (e) { } try { ch.untrack(); sb().removeChannel(ch); } catch (e) { } };
  };

  /* ---------- Teachers: create exams in the Exams menu ---------- */
  const baseExams = V.exams;
  V.exams = function (root) {
    const r = baseExams(root); const u = EZ.me(); if (!isTeacher(u)) return r;
    const h = root.querySelector('.page-h'); if (h) h.insertAdjacentHTML('beforeend', `<button class="btn btn-primary" data-act="tc-exam">${ico('plus', 16)} Create exam</button>`);
    const mine = EZ.db().custom.exams.filter(e => e.by === u.id || (u.role === 'admin' && e.by));
    if (mine.length) root.insertAdjacentHTML('beforeend', `<div class="card mt2"><div class="card-h"><h2>Exams I created</h2></div>${mine.map(e => `<div class="row" style="padding:9px 0;border-top:1px solid var(--line)"><b class="grow small">${esc(e.title)}</b><span class="xs muted">${e.count} Q · ${e.minutes} min</span><button class="icon-btn" style="width:32px;height:32px" data-act="tc-delexam" data-id="${e.id}" aria-label="Delete exam">${ico('trash', 14)}</button></div>`).join('')}</div>`);
    return r;
  };
  EZ.on('tc-exam', () => {
    const u = EZ.me(); const m = EZ.ui.modal(`<div class="modal-h"><h3>Create exam</h3><button class="icon-btn" data-close aria-label="Close">${ico('x', 18)}</button></div><form id="tcF"><label class="field" style="margin-top:0"><span>Title</span><input id="tcT" required maxlength="60" placeholder="e.g. Weekly test — Prepositions"></label><label class="field"><span>Description</span><input id="tcD" maxlength="120"></label><div class="grid2"><label class="field"><span>Questions</span><input id="tcC" type="number" min="5" max="60" value="20"></label><label class="field"><span>Minutes</span><input id="tcM" type="number" min="5" max="180" value="20"></label></div><div class="field"><span>Topics <i class="optl">(none = mixed)</i></span><div class="chips" id="tcTp">${EZ.topics().map(t => `<button type="button" class="chip" data-id="${t.id}">${esc(t.name)}</button>`).join('')}</div></div><div class="modal-f"><button type="button" class="btn btn-soft" data-close>Cancel</button><button class="btn btn-primary" type="submit">Publish exam</button></div></form>`);
    m.querySelectorAll('#tcTp .chip').forEach(c => c.onclick = () => c.classList.toggle('on'));
    m.querySelector('#tcF').onsubmit = async (e) => { e.preventDefault(); const ex = { id: 'ce_' + EZ.uid(''), title: m.querySelector('#tcT').value.trim(), desc: (m.querySelector('#tcD').value.trim() || 'Exam') + ' · by ' + u.name, count: +m.querySelector('#tcC').value, minutes: +m.querySelector('#tcM').value, topics: [...m.querySelectorAll('#tcTp .chip.on')].map(c => c.dataset.id), by: u.id, byName: u.name };
      if (EZ.cloud) { const { error } = await sb().from('app_content').upsert({ kind: 'exam', id: ex.id, data: ex, updated_at: new Date().toISOString() }); if (error) return toast('Could not publish: ' + error.message, 'bad'); }
      EZ.db().custom.exams.push(ex); EZ.store.save(); m.close(); toast('Exam published for all students ✅', 'ok'); if (EZ.cloud) EZ.sb.rpc('notify_all', { p_title: '📝 New exam: ' + ex.title, p_body: u.name + ' published an exam', p_link: '/exams' }); EZ.route(); };
  });
  EZ.on('tc-delexam', async (el) => { if (!(await EZ.ui.confirm('Delete this exam?', 'Students will no longer see it.', 'Delete', true))) return; if (EZ.cloud) await sb().from('app_content').delete().eq('kind', 'exam').eq('id', el.dataset.id); const c = EZ.db().custom; c.exams = c.exams.filter(e => e.id !== el.dataset.id); EZ.store.save(); EZ.route(); });
})();
