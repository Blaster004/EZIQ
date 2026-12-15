/* EZIQ — Uploaded Classes (video library). Teachers / admins / super admin upload; everyone watches, likes, comments. */
(function () {
  const { esc, ico, empty } = EZ; const V = EZ.views = EZ.views || {}; const sb = () => EZ.sb; const toast = (m, t) => EZ.ui.toast(m, t);
  const MAX = 50 * 1024 * 1024, OK = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'];
  const D = { list: [], likes: [], comments: [], loaded: false }; let flt = 'new', q = '';
  const canUpload = (u) => !!u && (u.role === 'teacher' || u.role === 'admin');
  const compact = (n) => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1).replace('.0', '') + 'K' : String(n || 0);
  const dur = (s) => { s = Math.max(0, Math.round(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  const lc = (id) => D.likes.filter(l => l.video_id === id).length, cc = (id) => D.comments.filter(c => c.video_id === id).length;
  const liked = (id) => D.likes.some(l => l.video_id === id && l.user_id === EZ.me().id);
  const needOnline = (root) => { root.innerHTML = empty('video', 'Online only', 'Uploaded classes need the online (Supabase) mode.', '<a class="btn btn-primary" href="#/dashboard">Home</a>'); };
  async function load() {
    const [v, l, c] = await Promise.all([sb().from('class_videos').select('*').order('created_at', { ascending: false }).limit(300), sb().from('video_likes').select('video_id,user_id').limit(10000), sb().from('video_comments').select('video_id').limit(10000)]);
    if (v.data) D.list = v.data; if (l.data) D.likes = l.data; if (c.data) D.comments = c.data; D.loaded = true;
  }
  const tabs = (on) => `<div class="vtabs"><a href="#/classes" class="${on === 'live' ? 'on' : ''}">${ico('video', 16)} Live &amp; scheduled</a><a href="#/videos" class="${on === 'videos' ? 'on' : ''}">${ico('play', 16)} Uploaded classes</a></div>`;
  EZ.videoTabs = tabs;
  const thumb = (v) => v.thumb_url ? `<img src="${esc(v.thumb_url)}" alt="" loading="lazy">` : `<div class="vph">${ico('play', 34)}</div>`;
  const ownerLine = (v) => `${esc(v.uploader_name || 'Teacher')} ${v.uploader_role && v.uploader_role !== 'student' ? `<span class="vrole">${esc(EZ.roleLabel(v.uploader_role) || '')}</span>` : ''}`;
  const card = (v) => `<a class="vcard" href="#/watch/${v.id}" data-v="${v.id}"><div class="vthumb">${thumb(v)}<span class="vdur">${dur(v.duration)}</span></div><div class="vmeta">${EZ.avatarU(v.uploader, v.uploader_name || 'T', '#2f7bff', 38)}<div class="vtx"><b class="vtt">${esc(v.title)}</b><span class="vsub">${ownerLine(v)}</span><span class="vsub">${compact(v.views)} views · ${EZ.ago(Date.parse(v.created_at))}</span></div></div></a>`;

  /* ---------- library page ---------- */
  V.videos = function (root) {
    if (!EZ.cloud) return needOnline(root); const u = EZ.me(); const up = canUpload(u);
    const filtered = () => { let a = D.list.slice(); const t = q.toLowerCase(); if (t) a = a.filter(v => (v.title + ' ' + (v.descr || '') + ' ' + (v.uploader_name || '')).toLowerCase().includes(t)); if (flt === 'pop') a.sort((x, y) => y.views - x.views); if (flt === 'mine') a = a.filter(v => v.uploader === u.id); if (flt === 'liked') a = a.filter(v => liked(v.id)); return a; };
    const grid = () => { const a = filtered(); const el = EZ.$('#vGrid'); if (!el) return; el.innerHTML = a.length ? a.map(card).join('') : (D.loaded ? `<div class="vempty">${ico('play', 40)}<h3>${q ? 'No videos match your search' : 'No uploaded classes yet'}</h3><p class="muted small">${up ? 'Tap “Upload video” to share your first class.' : 'Teachers will upload recorded classes here.'}</p></div>` : Array(6).fill('<div class="vcard sk"><div class="vthumb"></div><div class="vmeta"><span class="sk-c"></span><div class="vtx"><b class="sk-l"></b><span class="sk-l s"></span></div></div></div>').join('')); EZ.$$('#vChips button').forEach(b => b.classList.toggle('on', b.dataset.f === flt)); };
    root.innerHTML = `${tabs('videos')}<div class="page-h"><div><span class="pill">▶️ Recorded classes</span><h1>Uploaded classes</h1><p>Watch recorded lessons anytime — pause, rewind and learn at your pace.</p></div>${up ? `<button class="btn btn-primary" data-act="v-up">${ico('plus', 16)} Upload video</button>` : ''}</div>
      <div class="vbar"><div class="vsearch">${ico('search', 18)}<input id="vQ" type="search" placeholder="Search classes, teachers…" value="${esc(q)}" aria-label="Search videos"></div><div class="chips" id="vChips">${[['new', 'Latest'], ['pop', 'Most viewed'], ['liked', 'Liked']].concat(up ? [['mine', 'My uploads']] : []).map(([k, n]) => `<button class="chip" data-act="v-f" data-f="${k}">${n}</button>`).join('')}</div></div><div class="vgrid" id="vGrid"></div>`;
    grid(); load().then(grid).catch(() => { D.loaded = true; grid(); });
    EZ.$('#vQ').addEventListener('input', (e) => { q = e.target.value.trim(); grid(); });
    EZ.on('v-f', (el) => { flt = el.dataset.f; grid(); });
    EZ.on('v-up', () => uploadModal());
    /* hover preview (desktop) */
    const g = EZ.$('#vGrid'); if (matchMedia('(hover:hover)').matches) { g.addEventListener('mouseover', (e) => { const c = e.target.closest('.vcard[data-v]'); if (!c || c.dataset.pv) return; c.dataset.pv = 1; const v = D.list.find(x => x.id === c.dataset.v); if (!v) return; c._t = setTimeout(() => { const t = c.querySelector('.vthumb'); const el = document.createElement('video'); el.src = v.video_url; el.muted = true; el.loop = true; el.playsInline = true; el.className = 'vprev'; el.autoplay = true; t.prepend(el); el.play().catch(() => { }); }, 600); }); g.addEventListener('mouseout', (e) => { const c = e.target.closest('.vcard[data-v]'); if (!c || c.contains(e.relatedTarget)) return; clearTimeout(c._t); delete c.dataset.pv; const p = c.querySelector('.vprev'); if (p) p.remove(); }); }
  };

  /* ---------- upload ---------- */
  function videoInfo(file) {
    return new Promise((res) => {
      const url = URL.createObjectURL(file); const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.playsInline = true; v.src = url; let done = false;
      const fin = (o) => { if (done) return; done = true; URL.revokeObjectURL(url); res(o); };
      v.onerror = () => fin({ duration: 0, blob: null }); setTimeout(() => fin({ duration: v.duration || 0, blob: null }), 9000);
      v.onloadedmetadata = () => { const d = isFinite(v.duration) ? v.duration : 0; v.currentTime = Math.min(Math.max(d * .1, .5), Math.max(d - .1, 0)); v.onseeked = () => { try { const w = 640, h = Math.round(w * (v.videoHeight || 360) / (v.videoWidth || 640)); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(v, 0, 0, w, h); c.toBlob((b) => fin({ duration: d, blob: b }), 'image/jpeg', .82); } catch (e) { fin({ duration: d, blob: null }); } }; };
    });
  }
  async function xhrUpload(path, file, onP, hold) {
    const { data } = await sb().auth.getSession(); const tok = data.session && data.session.access_token; const C = window.EZ_CONFIG;
    return new Promise((res, rej) => { const x = new XMLHttpRequest(); hold.x = x; x.open('POST', `${C.SUPABASE_URL}/storage/v1/object/videos/${path.split('/').map(encodeURIComponent).join('/')}`); x.setRequestHeader('Authorization', 'Bearer ' + tok); x.setRequestHeader('apikey', C.SUPABASE_ANON_KEY); x.setRequestHeader('x-upsert', 'false'); x.setRequestHeader('Content-Type', file.type || 'video/mp4'); x.setRequestHeader('cache-control', 'max-age=31536000');
      x.upload.onprogress = (e) => { if (e.lengthComputable) onP(e.loaded / e.total); }; x.onload = () => x.status < 300 ? res() : rej(new Error((() => { try { return JSON.parse(x.responseText).message; } catch (e) { return 'HTTP ' + x.status; } })())); x.onerror = () => rej(new Error('Network error')); x.onabort = () => rej(new Error('cancelled')); x.send(file); });
  }
  function uploadModal() {
    const u = EZ.me(); if (!canUpload(u)) return toast('Only teachers and admins can upload.', 'bad'); const hold = {}; let file = null, info = null;
    const m = EZ.ui.modal(`<div class="modal-h"><h3>Upload a class video</h3><button class="icon-btn" data-close aria-label="Close">${ico('x', 18)}</button></div>
      <form id="vF"><label class="vdrop" id="vDrop"><input type="file" id="vFile" accept="video/mp4,video/webm,video/quicktime,video/*" hidden>${ico('upload', 34)}<b>Choose a video file</b><span class="xs muted">MP4, WebM or MOV · up to 50 MB</span></label>
      <div id="vPrev" hidden><img id="vImg" alt="" class="vpimg"><div class="xs muted" id="vInfo"></div></div>
      <label class="field"><span>Title</span><input id="vT" maxlength="120" required placeholder="e.g. Tense — Complete Revision"></label>
      <label class="field"><span>Description <i class="optl">(optional)</i></span><textarea id="vD" rows="3" maxlength="2000" placeholder="What does this class cover?"></textarea></label>
      <div id="vProg" hidden><div class="bar"><i id="vBar" style="width:0"></i></div><div class="xs muted mt" id="vPct">Uploading… 0%</div></div><p class="form-err" id="vE"></p>
      <div class="modal-f"><button type="button" class="btn btn-soft" id="vCancel">Cancel</button><button type="submit" class="btn btn-primary" id="vGo" disabled>${ico('upload', 15)} Upload</button></div></form>`, { locked: true });
    const E = (t) => m.querySelector('#vE').textContent = t || ''; let busy = false;
    m.querySelector('#vCancel').onclick = () => { if (hold.x) hold.x.abort(); m.close(); }; m.querySelector('.modal-h [data-close]').onclick = () => { if (hold.x) hold.x.abort(); m.close(); };
    m.querySelector('#vFile').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return; E(); if (!(OK.includes(f.type) || /\.(mp4|webm|mov|m4v)$/i.test(f.name))) return E('Please choose an MP4, WebM or MOV video.'); if (f.size > MAX) return E('That file is ' + (f.size / 1048576).toFixed(1) + ' MB. The limit is 50 MB — trim or compress it first.');
      file = f; m.querySelector('#vGo').disabled = true; m.querySelector('#vDrop').querySelector('b').textContent = f.name; info = await videoInfo(f); m.querySelector('#vPrev').hidden = false;
      if (info.blob) m.querySelector('#vImg').src = URL.createObjectURL(info.blob); else m.querySelector('#vImg').remove(); m.querySelector('#vInfo').textContent = (info.duration ? 'Length ' + dur(info.duration) + ' · ' : '') + (f.size / 1048576).toFixed(1) + ' MB';
      if (!m.querySelector('#vT').value) m.querySelector('#vT').value = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 120); m.querySelector('#vGo').disabled = false;
    };
    m.querySelector('#vF').onsubmit = async (e) => {
      e.preventDefault(); if (!file || busy) return; busy = true; E(); const go = m.querySelector('#vGo'); go.disabled = true; m.querySelector('#vProg').hidden = false; m.querySelector('#vCancel').textContent = 'Cancel upload';
      const ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'mp4'; const base = u.id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7); const vp = base + '.' + ext; let tp = '';
      try {
        await xhrUpload(vp, file, (p) => { m.querySelector('#vBar').style.width = Math.round(p * 100) + '%'; m.querySelector('#vPct').textContent = 'Uploading… ' + Math.round(p * 100) + '%'; }, hold);
        const pub = (p) => sb().storage.from('videos').getPublicUrl(p).data.publicUrl; let tu = null;
        if (info && info.blob) { tp = base + '-t.jpg'; const r = await sb().storage.from('videos').upload(tp, info.blob, { contentType: 'image/jpeg', cacheControl: '31536000' }); if (!r.error) tu = pub(tp); }
        const row = { uploader: u.id, uploader_name: u.name, uploader_role: EZ.roleOf(u.id) === 'super' ? 'super' : EZ.roleOf(u.id) || u.role, title: m.querySelector('#vT').value.trim(), descr: m.querySelector('#vD').value.trim() || null, video_url: pub(vp), thumb_url: tu, duration: Math.round(info ? info.duration : 0) };
        const ins = await sb().from('class_videos').insert(row).select().single(); if (ins.error) throw new Error(ins.error.message);
        try { await sb().rpc('notify_all', { p_title: '🎬 New class video: ' + row.title, p_body: u.name + ' uploaded a recorded class', p_link: '/watch/' + ins.data.id }); } catch (x) { }
        D.list.unshift(ins.data); m.close(); toast('Video uploaded 🎉', 'ok'); EZ.go('/watch/' + ins.data.id);
      } catch (err) { busy = false; go.disabled = false; m.querySelector('#vProg').hidden = true; m.querySelector('#vCancel').textContent = 'Cancel'; try { await sb().storage.from('videos').remove([vp].concat(tp ? [tp] : [])); } catch (x) { } if (err.message !== 'cancelled') E('Upload failed: ' + err.message); }
    };
  }

  /* ---------- watch page ---------- */
  V.watch = function (root, args) {
    if (!EZ.cloud) return needOnline(root); const id = args[0]; const me = EZ.me(); let dead = false; let viewed = false;
    const render = () => {
      const v = D.list.find(x => x.id === id); if (!v) { root.innerHTML = D.loaded ? empty('video', 'Video not found', 'It may have been removed.', '<a class="btn btn-primary" href="#/videos">Browse uploaded classes</a>') : '<p class="muted center" style="padding:80px 0">Loading video…</p>'; return; }
      const own = v.uploader === me.id || me.role === 'admin'; const rest = D.list.filter(x => x.id !== id).slice(0, 12); const L = liked(id);
      root.innerHTML = `<div class="watch"><div class="wmain"><div class="vplayer"><video id="vPl" src="${esc(v.video_url)}" ${v.thumb_url ? `poster="${esc(v.thumb_url)}"` : ''} controls playsinline preload="metadata" controlslist="nodownload"></video></div>
        <h1 class="wtitle">${esc(v.title)}</h1>
        <div class="wrow"><a class="wown" href="#/user/${v.uploader}">${EZ.avatarU(v.uploader, v.uploader_name || 'T', '#2f7bff', 42)}<span><b>${esc(v.uploader_name || 'Teacher')}</b><small>${v.uploader_role && v.uploader_role !== 'student' ? esc(EZ.roleLabel(v.uploader_role) || 'Teacher') : 'Teacher'}</small></span></a>
          <div class="wact"><button class="btn btn-soft btn-sm ${L ? 'liked' : ''}" data-act="w-like">${L ? '👍' : '👍'} <span id="wLc">${compact(lc(id))}</span></button><button class="btn btn-soft btn-sm" data-act="w-share">${ico('link', 14)} Share</button><div class="spd" role="group" aria-label="Playback speed">${[.75, 1, 1.25, 1.5, 2].map(s => `<button class="chip ${s === 1 ? 'on' : ''}" data-act="w-spd" data-s="${s}">${s}x</button>`).join('')}</div>${own ? `<button class="btn btn-soft btn-sm" style="color:var(--bad)" data-act="w-del">${ico('trash', 14)} Delete</button>` : ''}</div></div>
        <div class="wdesc" id="wDesc"><b><span id="wViews">${compact(v.views)}</span> views · ${EZ.ago(Date.parse(v.created_at))}</b><p>${esc(v.descr || 'No description.').replace(/\n/g, '<br>')}</p></div>
        <h2 class="wch" id="wCh">${compact(cc(id))} Comments</h2><form class="wcf" id="wCf">${EZ.avatarU(me.id, me.name, me.color, 36)}<input id="wCi" maxlength="1000" placeholder="Add a comment…" autocomplete="off"><button class="btn btn-primary btn-sm" type="submit">Post</button></form><div id="wCm"></div></div>
        <aside class="wside"><h3 class="wup">Up next</h3>${rest.length ? rest.map(x => `<a class="vrow" href="#/watch/${x.id}"><div class="vthumb">${thumb(x)}<span class="vdur">${dur(x.duration)}</span></div><div class="vtx"><b class="vtt">${esc(x.title)}</b><span class="vsub">${esc(x.uploader_name || '')}</span><span class="vsub">${compact(x.views)} views · ${EZ.ago(Date.parse(x.created_at))}</span></div></a>`).join('') : '<p class="muted small">No other videos yet.</p>'}</aside></div>`;
      const pl = EZ.$('#vPl'); pl.addEventListener('timeupdate', async () => { if (viewed || pl.currentTime < 3) return; viewed = true; const { error } = await sb().rpc('video_view', { p_id: id }); if (!error) { v.views = (v.views || 0) + 1; const el = EZ.$('#wViews'); if (el) el.textContent = compact(v.views); } });
      EZ.on('w-spd', (el) => { const p = EZ.$('#vPl'); if (p) p.playbackRate = +el.dataset.s; EZ.$$('.spd .chip').forEach(b => b.classList.toggle('on', b === el)); });
      comments();
    };
    const comments = async () => {
      const { data } = await sb().from('video_comments').select('*').eq('video_id', id).order('created_at', { ascending: false }).limit(200); if (dead) return; const el = EZ.$('#wCm'); if (!el) return; const list = data || [];
      const ch = EZ.$('#wCh'); if (ch) ch.textContent = compact(list.length) + ' Comments';
      el.innerHTML = list.map(c => `<div class="wc">${EZ.avatarU(c.user_id, c.user_name || 'User', '#6d5dfc', 36)}<div class="grow"><b class="small">${esc(c.user_name || 'User')}</b> <span class="xs muted">${EZ.ago(Date.parse(c.created_at))}</span><div class="small" style="white-space:pre-wrap;word-break:break-word">${esc(c.body)}</div></div>${(c.user_id === me.id || me.role === 'admin') ? `<button class="icon-btn" style="width:30px;height:30px" data-act="w-dc" data-id="${c.id}" aria-label="Delete comment">${ico('trash', 14)}</button>` : ''}</div>`).join('') || '<p class="muted small">Be the first to comment.</p>';
    };
    EZ.on('w-like', async () => { const was = liked(id); if (was) { D.likes = D.likes.filter(l => !(l.video_id === id && l.user_id === me.id)); await sb().from('video_likes').delete().eq('video_id', id).eq('user_id', me.id); } else { D.likes.push({ video_id: id, user_id: me.id }); await sb().from('video_likes').insert({ video_id: id, user_id: me.id }); } const b = EZ.$('[data-act=w-like]'); if (b) { b.classList.toggle('liked', !was); EZ.$('#wLc').textContent = compact(lc(id)); } });
    EZ.on('w-share', () => EZ.copy(location.origin + location.pathname + '#/watch/' + id));
    EZ.on('w-dc', async (el) => { await sb().from('video_comments').delete().eq('id', el.dataset.id); comments(); });
    EZ.on('w-del', async () => { if (!(await EZ.ui.confirm('Delete this video?', 'This permanently removes the video and its comments.', 'Delete', true))) return; const v = D.list.find(x => x.id === id); const { error } = await sb().from('class_videos').delete().eq('id', id); if (error) return toast('Could not delete: ' + error.message, 'bad'); try { const px = (u) => decodeURIComponent((u || '').split('/videos/')[1] || ''); await sb().storage.from('videos').remove([px(v.video_url), px(v.thumb_url)].filter(Boolean)); } catch (e) { } D.list = D.list.filter(x => x.id !== id); toast('Video deleted'); EZ.go('/videos'); });
    document.addEventListener('submit', function f(e) { if (dead) return document.removeEventListener('submit', f); if (e.target.id !== 'wCf') return; e.preventDefault(); const i = EZ.$('#wCi'); const t = i.value.trim(); if (!t) return; i.value = ''; sb().from('video_comments').insert({ video_id: id, user_id: me.id, user_name: me.name, body: t }).then(({ error }) => { if (error) { toast('Could not post comment', 'bad'); i.value = t; } else comments(); }); });
    const key = (e) => { const p = EZ.$('#vPl'); if (!p || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; const k = e.key.toLowerCase(); if (k === ' ' || k === 'k') { e.preventDefault(); p.paused ? p.play() : p.pause(); } else if (k === 'j' || e.key === 'ArrowLeft') p.currentTime -= 10; else if (k === 'l' || e.key === 'ArrowRight') p.currentTime += 10; else if (k === 'm') p.muted = !p.muted; else if (k === 'f') { document.fullscreenElement ? document.exitFullscreen() : p.requestFullscreen && p.requestFullscreen(); } };
    document.addEventListener('keydown', key);
    render(); if (!D.loaded || !D.list.find(x => x.id === id)) load().then(() => { if (!dead) render(); }).catch(() => { }); else load().then(() => { if (!dead && EZ.$('#vPl') && EZ.$('#vPl').paused) { const c = EZ.$('#wLc'); if (c) c.textContent = compact(lc(id)); } }).catch(() => { });
    return () => { dead = true; document.removeEventListener('keydown', key); };
  };
})();
