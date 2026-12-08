/* EZIQ — Online layer (needs Supabase): presence (green dot), worldwide battles, friend requests, friend chat. */
(function () {
  const { esc, ico } = EZ; const V = EZ.views = EZ.views || {};
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const sb = () => EZ.sb; const uid = () => { const u = EZ.me(); return u && u.id; };
  let frSig = null; const S = { on: new Set(), rows: [], names: {}, unread: {}, chans: [], pres: null, queue: null, started: false, chatCb: null };
  const visible = () => { const u = EZ.me(); return !u || !u.prefs || u.prefs.showOnline !== false; };
  const toast = (m, t) => EZ.ui.toast(m, t);
  /* in-app + system notification */
  EZ.push = (title, body, silent) => { try { EZ.notify(title + (body ? ' — ' + body : '')); EZ.ui.refreshBell(); } catch (e) { } if (!silent) EZ.ui.beep('notify'); try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(title, { body: body || '', icon: 'assets/favicon.png' }); } catch (e) { } };
  try { if ('Notification' in window && Notification.permission === 'default') document.addEventListener('click', () => { try { Notification.requestPermission(); } catch (e) { } }, { once: true }); } catch (e) { }

  /* ---------- netChannel: Supabase broadcast with a BroadcastChannel-like API ---------- */
  EZ.netChannel = (code) => {
    const ch = sb().channel('eziq-battle-' + code, { config: { broadcast: { self: false } } }); let ready = false; const q = []; const o = { onmessage: null };
    const raw = (m) => ch.send({ type: 'broadcast', event: 'm', payload: m });
    ch.on('broadcast', { event: 'm' }, (p) => { if (o.onmessage) o.onmessage({ data: p.payload }); });
    ch.subscribe((s) => { if (s === 'SUBSCRIBED') { ready = true; q.splice(0).forEach(raw); } });
    o.postMessage = (m) => { if (ready) raw(m); else q.push(m); }; o.close = () => { try { sb().removeChannel(ch); } catch (e) { } };
    return o;
  };

  /* ---------- presence ---------- */
  const isOn = (id) => id === uid() ? visible() : S.on.has(id);
  const paint = () => document.querySelectorAll('.av-wrap[data-uid]').forEach(el => el.classList.toggle('on', isOn(el.dataset.uid)));
  const applyStatus = async () => { if (!S.pres || !S.presReady) return; try { if (visible()) await S.pres.track({ t: Date.now() }); else await S.pres.untrack(); } catch (e) { } paint(); };

  /* ---------- friends ---------- */
  const rel = (id) => { const r = S.rows.find(x => x.requester === id || x.addressee === id); if (!r) return { st: 'none' }; if (r.status === 'accepted') return { st: 'friend', r }; return { st: r.requester === uid() ? 'sent' : 'incoming', r }; };
  const friendIds = () => S.rows.filter(r => r.status === 'accepted').map(r => r.requester === uid() ? r.addressee : r.requester);
  const incoming = () => S.rows.filter(r => r.status === 'pending' && r.addressee === uid());
  const info = (id) => { const s = EZ.students({ bots: false }).find(x => x.id === id); return s || S.names[id] || { id, name: 'Student', color: '#9aa8c6' }; };
  const unreadTotal = () => Object.values(S.unread).reduce((a, b) => a + b, 0);
  async function loadFriends() {
    const { data, error } = await sb().from('friendships').select('*'); if (error) return; S.rows = data || [];
    const need = [...new Set(S.rows.flatMap(r => [r.requester, r.addressee]))].filter(i => i !== uid() && !S.names[i]);
    if (need.length) { const { data: ps } = await sb().from('profiles').select('id,name,color,xp,rating,board').in('id', need); (ps || []).forEach(p => S.names[p.id] = p); }
    const u = EZ.me(); if (u) u.friends = friendIds(); badge(); const ns = S.rows.map(r => r.id + r.status).sort().join(); const changed = frSig !== null && ns !== frSig; frSig = ns; if (changed && /^#\/(friends|battle)\b/.test(location.hash) && !S.busyUI) EZ.route();
  }
  async function loadUnread() { const { data } = await sb().from('messages').select('sender').eq('recipient', uid()).is('read_at', null).limit(500); S.unread = {}; (data || []).forEach(m => S.unread[m.sender] = (S.unread[m.sender] || 0) + 1); badge(); }
  function badge() {
    const n = incoming().length + unreadTotal();
    document.querySelectorAll('[data-nav="friends"]').forEach(el => { let b = el.querySelector('.nbadge'); if (!n) { if (b) b.remove(); return; } if (!b) { b = document.createElement('b'); b.className = 'nbadge'; el.appendChild(b); } b.textContent = n > 99 ? '99+' : n; });
  }
  EZ.friends = {
    async act(id, remove) {
      const r = rel(id);
      if (r.st === 'none') { const { error } = await sb().from('friendships').insert({ requester: uid(), addressee: id, status: 'pending' }); toast(error ? 'Could not send request.' : 'Friend request sent ✉️', error ? 'bad' : 'ok'); }
      else if (r.st === 'incoming' && !remove) { const { error } = await sb().from('friendships').update({ status: 'accepted' }).eq('id', r.r.id); toast(error ? 'Could not accept.' : 'You are now friends 🎉', error ? 'bad' : 'ok'); }
      else { if (r.st === 'friend' && !(await EZ.ui.confirm('Remove friend?', 'You will no longer be able to chat.', 'Remove', true))) return; await sb().from('friendships').delete().eq('id', r.r.id); toast(r.st === 'incoming' ? 'Request declined' : r.st === 'sent' ? 'Request cancelled' : 'Friend removed'); }
      await loadFriends(); if (location.hash.startsWith('#/friends')) EZ.route();
    }
  };
  EZ.on('fr-act', (el) => EZ.friends.act(el.dataset.id)); EZ.on('fr-no', (el) => EZ.friends.act(el.dataset.id, true));

  /* ---------- invites + worldwide quick match ---------- */
  function sendInvite(target, code) {
    const ch = sb().channel('eziq-user-' + target, { config: { broadcast: { self: false } } });
    ch.subscribe((s) => { if (s === 'SUBSCRIBED') { const u = EZ.me(); ch.send({ type: 'broadcast', event: 'invite', payload: { code, from: uid(), name: u.name, color: u.color } }); setTimeout(() => sb().removeChannel(ch), 1500); } });
  }
  function challenge(id) {
    if (!UUID.test(id)) return false; if (EZ.battleApi.busy()) { toast('Finish your current battle first.'); return true; }
    const code = EZ.battleApi.createRoom({ auto: true }); if (!code) return true; sendInvite(id, code); EZ.push('⚔️ Battle request sent', 'Waiting for ' + info(id).name + ' to accept…', true); toast('Battle request sent to ' + info(id).name + ' — waiting…', 'ok'); return true;
  }
  EZ.on('inv-yes', (el) => { EZ.ui.closeModals(); if (EZ.battleApi.busy()) return toast('Finish your current battle first.'); (el.dataset.code.length === 7 && el.dataset.code[0] === 'A') ? EZ.arena.join(el.dataset.code.slice(1)) : EZ.battleApi.joinRoom(el.dataset.code); });
  EZ.on('inv-no', () => EZ.ui.closeModals());
  const hashCode = (a, b) => { const s = [a, b].sort().join(''); let h = 2166136261; const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let out = ''; for (let i = 0; i < 6; i++) { for (let j = i; j < s.length; j += 6) h = Math.imul(h ^ s.charCodeAt(j), 16777619) >>> 0; out += A[h % A.length]; } return out; };
  let mm = null;
  function stopMatch(close) { if (!mm) return; clearTimeout(mm.to); try { mm.ch.untrack(); sb().removeChannel(mm.ch); } catch (e) { } if (close) try { mm.m.close(); } catch (e) { } mm = null; }
  function quickMatch() {
    if (!UUID.test(uid() || '')) return false; if (mm) return true;
    const m = EZ.ui.modal(`<div class="center"><div class="typing"><i></i><i></i><i></i></div><h3 class="mt">Searching worldwide…</h3><p class="muted small" id="mmInfo">Looking for a student to battle.</p><button class="btn btn-soft mt" data-act="mm-cancel">Cancel</button></div>`, { locked: true, onClose: () => stopMatch(false) });
    const ch = sb().channel('eziq-queue', { config: { presence: { key: uid() } } }); mm = { ch, m };
    const sync = () => {
      if (!mm) return; const ids = Object.keys(ch.presenceState()).sort(); const i = ids.indexOf(uid()); if (i < 0) return;
      const info2 = document.getElementById('mmInfo'); if (info2) info2.textContent = ids.length > 1 ? 'Opponent found…' : (S.on.size ? S.on.size + ' students online — waiting for someone to search too.' : 'Waiting for another student to search.');
      const j = i % 2 ? i - 1 : i + 1; if (j >= ids.length) return; const p = ids[j], host = i % 2 === 0, code = hashCode(uid(), p);
      stopMatch(true); EZ.ui.closeModals();
      if (host) EZ.battleApi.createRoom({ code, auto: true }); else EZ.battleApi.joinRoom(code);
    };
    ch.on('presence', { event: 'sync' }, sync).subscribe(async (s) => { if (s === 'SUBSCRIBED') await ch.track({ t: Date.now() }); });
    mm.to = setTimeout(() => { stopMatch(true); toast('No real players found right now. Try again, create a public lobby, or play vs AI.'); }, 25000);
    return true;
  }
  EZ.on('mm-cancel', () => stopMatch(true));

  /* ---------- start / stop ---------- */
  function start() {
    if (!EZ.cloud || S.started || !UUID.test(uid() || '')) return; S.started = true; const me = uid();
    S.pres = sb().channel('eziq-presence', { config: { presence: { key: me } } });
    S.pres.on('presence', { event: 'sync' }, () => { S.on = new Set(Object.keys(S.pres.presenceState())); paint(); }).subscribe((s) => { if (s === 'SUBSCRIBED') { S.presReady = true; applyStatus(); } });
    const inv = sb().channel('eziq-user-' + me, { config: { broadcast: { self: false } } });
    inv.on('broadcast', { event: 'invite' }, ({ payload: p }) => {
      if (!p || !/^[A-Z0-9]{6}$/.test(p.code || '') || EZ.battleApi.busy()) return; const u = EZ.me(); if (u.prefs.invites === false || u.prefs.nBattle === false) return;
      EZ.push('⚔️ ' + p.name + ' challenged you', 'Open EZIQ to accept the battle'); EZ.ui.modal(`<div class="center">${EZ.avatar(p.name, p.color, 64)}<h3 class="mt">${esc(p.name)} challenged you ⚔️</h3><p class="muted small">Join the battle now?</p><div class="modal-f"><button class="btn btn-soft" data-act="inv-no">Not now</button><button class="btn btn-primary" data-act="inv-yes" data-code="${esc(p.code)}">Accept</button></div></div>`);
    }).subscribe();
    const db = sb().channel('eziq-db-' + me)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, (p) => { const n = p.new || {}; if (p.eventType === 'INSERT' && n.addressee === me) { const s = info(n.requester); EZ.push('👋 Friend request', (s.name || 'Someone') + ' wants to be your friend'); } loadFriends(); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'recipient=eq.' + me }, (p) => { const m = p.new; if (S.chatCb && S.chatCb(m)) return; S.unread[m.sender] = (S.unread[m.sender] || 0) + 1; badge(); EZ.ui.beep('msg'); toast(info(m.sender).name + ': ' + String(m.body).slice(0, 60)); if (document.hidden) EZ.push('💬 ' + info(m.sender).name, String(m.body).slice(0, 80), true); if (location.hash.startsWith('#/friends')) EZ.route(); })
      .subscribe();
    S.chans = [inv, db]; loadFriends(); loadUnread(); try { EZ.classes.start(); } catch (e) { console.warn(e); }
  }
  function stop() { try { EZ.classes.stop(); } catch (e) { } S.started = false; S.presReady = false; stopMatch(true); [S.pres].concat(S.chans).forEach(c => { try { c && sb().removeChannel(c); } catch (e) { } }); S.pres = null; S.chans = []; S.on = new Set(); S.rows = []; S.unread = {}; }
  EZ.online = { sendInvite, start, stop, isOn, refresh: applyStatus, badge, challenge, quickMatch, count: () => S.on.size };

  /* ---------- Friends page ---------- */
  const offlineMsg = (root) => { root.innerHTML = EZ.empty('users', 'Friends & chat need the online version', 'Real friend requests and live chat work once the app is connected to the internet and you are signed in with a real account.', '<a class="btn btn-primary" href="#/dashboard">Back to dashboard</a>'); };
  const person = (s, right) => `<div class="row" style="padding:10px 0;border-top:1px solid var(--line)">${EZ.avatarU(s.id, s.name, s.color, 42)}<div class="grow"><b class="small trunc">${esc(s.name)}</b><div class="xs muted">${EZ.fmt(s.xp || 0)} XP${s.board ? ' · ' + esc(s.board) : ''}</div></div>${right}</div>`;
  V.friends = function (root) {
    if (!EZ.cloud || !UUID.test(uid() || '')) return offlineMsg(root);
    let term = '';
    const draw = () => {
      const fr = friendIds(), inc = incoming(), sent = S.rows.filter(r => r.status === 'pending' && r.requester === uid());
      const online = fr.filter(isOn).length;
      let res = '';
      if (term.length >= 2) { const q = term.toLowerCase(); const list = EZ.students({ bots: false }).filter(s => s.id !== uid() && s.name.toLowerCase().includes(q)).slice(0, 8); res = `<div class="card mt"><div class="card-h"><h2>Search results</h2></div>${list.map(s => { const r = rel(s.id); const b = r.st === 'friend' ? `<a class="btn btn-soft btn-sm" href="#/chat/${s.id}">Chat</a>` : r.st === 'sent' ? `<button class="btn btn-soft btn-sm" data-act="fr-no" data-id="${s.id}">Requested ✕</button>` : r.st === 'incoming' ? `<button class="btn btn-primary btn-sm" data-act="fr-act" data-id="${s.id}">Accept</button>` : `<button class="btn btn-primary btn-sm" data-act="fr-act" data-id="${s.id}">${ico('plus', 14)} Add</button>`; return person(s, b); }).join('') || '<p class="small muted">No students found with that name.</p>'}</div>`; }
      EZ.$('#frBody').innerHTML = `${res}
        ${inc.length ? `<div class="card mt"><div class="card-h"><h2>Friend requests <span class="pill">${inc.length}</span></h2></div>${inc.map(r => person(info(r.requester), `<button class="btn btn-primary btn-sm" data-act="fr-act" data-id="${r.requester}">Accept</button><button class="btn btn-soft btn-sm" data-act="fr-no" data-id="${r.requester}">Decline</button>`)).join('')}</div>` : ''}
        <div class="card mt"><div class="card-h"><h2>My friends</h2><span class="xs muted">${online} online · ${fr.length} total</span></div>${fr.length ? fr.sort((a, b) => isOn(b) - isOn(a)).map(id => { const n = S.unread[id] || 0; return person(info(id), `<a class="btn btn-primary btn-sm" href="#/chat/${id}">${ico('message', 14)} Chat${n ? ` <span class="pill">${n}</span>` : ''}</a><button class="icon-btn" style="width:34px;height:34px" data-act="b-challenge" data-id="${id}" aria-label="Challenge to a battle" title="Battle">${ico('swords', 15)}</button><button class="icon-btn" style="width:34px;height:34px" data-act="fr-no" data-id="${id}" aria-label="Remove friend">${ico('x', 14)}</button>`); }).join('') : '<p class="small muted">No friends yet — search a student above and send a request.</p>'}</div>
        ${sent.length ? `<div class="card mt"><div class="card-h"><h2>Sent requests</h2></div>${sent.map(r => person(info(r.addressee), `<button class="btn btn-soft btn-sm" data-act="fr-no" data-id="${r.addressee}">Cancel</button>`)).join('')}</div>` : ''}`;
    };
    root.innerHTML = `<div class="page-h"><div><h1>Friends & Chat</h1><p class="muted">🌍 ${S.on.size || 1} student${S.on.size === 1 ? '' : 's'} online right now</p></div></div><div class="card"><input id="frSearch" type="text" class="input" placeholder="Search students by name to add…" autocomplete="off"></div><div id="frBody"></div>`;
    draw(); EZ.$('#frSearch').addEventListener('input', (e) => { term = e.target.value.trim(); S.busyUI = !!term; draw(); });
    loadFriends(); loadUnread();
    return () => { S.busyUI = false; };
  };

  /* ---------- Chat page ---------- */
  V.chat = function (root, args) {
    const id = args[0]; if (!EZ.cloud || !UUID.test(id || '')) return offlineMsg(root);
    if (!S.fl) { root.innerHTML = '<p class="muted center" style="padding:60px 0">Loading chat…</p>'; loadFriends().catch(() => { }).then(() => { S.fl = 1; EZ.route(); }); return; }
    const tu = EZ.store.users().find(x => x.id === id); const staff = EZ.me().role === 'admin' || (tu && tu.role === 'admin');
    if (rel(id).st !== 'friend' && !staff) { root.innerHTML = EZ.empty('message', 'Not friends yet', 'You can chat with a student after they accept your friend request.', '<a class="btn btn-primary" href="#/friends">Open Friends</a>'); return; }
    const p = info(id), me = uid(); let msgs = [], dead = false;
    root.innerHTML = `<div class="dm card"><div class="dm-h"><a class="icon-btn" href="#/friends" aria-label="Back">${ico('arrowL', 18)}</a>${EZ.avatarU(id, p.name, p.color, 42)}<div class="grow"><b class="trunc">${esc(p.name)}</b><div class="xs muted" id="chSt"></div></div><button class="btn btn-soft btn-sm" data-act="b-challenge" data-id="${id}">${ico('swords', 14)} Battle</button></div><div class="dm-body" id="chBody" aria-live="polite"></div><form class="dm-f" id="chForm"><textarea id="chIn" rows="1" maxlength="1000" placeholder="Type a message…" aria-label="Message"></textarea><button class="btn btn-primary" type="submit" aria-label="Send">${ico('send', 18)}</button></form></div>`;
    const body = EZ.$('#chBody'); const st = () => { const el = EZ.$('#chSt'); if (el) el.innerHTML = isOn(id) ? '<span style="color:#22c55e">● Online</span>' : 'Offline'; }; st(); const iv = setInterval(st, 4000);
    const t2 = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const dayLbl = (ts) => { const d = new Date(ts), n = new Date(); const k = (x) => x.toDateString(); const y = new Date(n - 864e5); return k(d) === k(n) ? 'Today' : k(d) === k(y) ? 'Yesterday' : d.toLocaleDateString([], { day: 'numeric', month: 'short' }); };
    let lastDay = ''; const bub = (m) => { let h = ''; const dl = dayLbl(m.created_at); if (dl !== lastDay) { lastDay = dl; h = `<div class="dm-day">${dl}</div>`; } return h + `<div class="cmsg ${m.sender === me ? 'me' : ''}"><div class="cbub">${esc(m.body)}<small>${t2(m.created_at)}</small></div></div>`; };
    const scroll = () => { body.scrollTop = body.scrollHeight; };
    const drawAll = () => { lastDay = ''; body.innerHTML = msgs.length ? msgs.map(bub).join('') : '<p class="muted small center" style="margin:auto">No messages yet — say hi 👋</p>'; scroll(); };
    const add = (m) => { if (msgs.some(x => x.id === m.id)) return; if (!msgs.length) body.innerHTML = ''; msgs.push(m); body.insertAdjacentHTML('beforeend', bub(m)); scroll(); };
    const markRead = async () => { await sb().from('messages').update({ read_at: new Date().toISOString() }).eq('sender', id).eq('recipient', me).is('read_at', null); S.unread[id] = 0; badge(); };
    S.chatCb = (m) => { if (m.sender !== id) return false; add(m); EZ.ui.beep('msg'); markRead(); return true; };
    (async () => { const { data } = await sb().from('messages').select('*').or(`and(sender.eq.${me},recipient.eq.${id}),and(sender.eq.${id},recipient.eq.${me})`).order('created_at', { ascending: false }).limit(100); if (dead) return; msgs = (data || []).reverse(); drawAll(); markRead(); })();
    const inp = EZ.$('#chIn'); const grow = () => { inp.style.height = 'auto'; inp.style.height = Math.min(inp.scrollHeight, 120) + 'px'; };
    const send = async () => { const text = inp.value.trim(); if (!text) return; inp.value = ''; grow(); EZ.ui.beep('click'); const { data, error } = await sb().from('messages').insert({ sender: me, recipient: id, body: text }).select().single(); if (error) { toast('Message not sent: ' + ((error && error.message) || 'please try again'), 'bad'); inp.value = text; } else add(data); inp.focus(); };
    inp.addEventListener('input', grow); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
    EZ.$('#chForm').addEventListener('submit', (e) => { e.preventDefault(); send(); });
    return () => { dead = true; clearInterval(iv); S.chatCb = null; };
  };
})();
