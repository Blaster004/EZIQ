/* EZIQ — UI helpers: escaping, toasts, modals, avatars, charts, actions registry, sound. */
(function () {
  const ui = EZ.ui = {};
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  EZ.$ = $; EZ.$$ = $$;
  EZ.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const esc = EZ.esc;
  EZ.ico = EZ.icon;

  /* i18n for the always-visible labels */
  EZ.lang = () => { const u = EZ.me(); return (u && u.prefs.lang) || localStorage.getItem('eziq_lang') || 'en'; };
  EZ.t = (s) => { if (EZ.lang() !== 'bn') return s; const m = EZ.I18N.bn[s]; return m || s; };

  EZ.fmt = (n) => Number(n || 0).toLocaleString('en-US');
  EZ.pct = (n) => Math.round((n || 0) * 100) + '%';
  EZ.dur = (sec) => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), s = sec % 60; return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); };
  EZ.ago = (ts) => { const s = (Date.now() - ts) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago'; if (s < 604800) return Math.floor(s / 86400) + 'd ago'; return new Date(ts).toLocaleDateString(); };
  EZ.first = (n) => String(n || '').trim().split(/\s+/)[0] || 'Student';

  EZ.avatar = (name, color, size, uid) => { size = size || 40; const i = String(name || '?').trim().charAt(0); const img = uid && EZ.avatarOf && EZ.avatarOf(uid); const sp = `<span class="avatar" style="width:${size}px;height:${size}px;font-size:${Math.round(size * .42)}px;background:${img ? 'url(' + esc(img) + ') center/cover no-repeat' : (color || 'var(--grad2)')}" aria-hidden="true">${img ? '' : esc(i)}</span>`; if (!uid) return sp; const on = EZ.online && EZ.online.isOn(uid); return `<span class="av-wrap${on ? ' on' : ''}" data-uid="${esc(uid)}" style="width:${size}px;height:${size}px">${sp}<i class="on-dot" title="Online"></i>${EZ.roleBadge(EZ.roleOf(uid), size)}</span>`; };
  EZ.roleOf = (uid) => { const u = EZ.db && EZ.db() && EZ.db().users.find(x => x.id === uid); return u ? (u.super ? 'super' : u.role === 'admin' ? 'admin' : u.role === 'teacher' ? 'teacher' : '') : ''; };
  const ROLE = { super: ['Super Admin', 'crown'], admin: ['Admin', 'shield'], teacher: ['Teacher', 'book'] };
  EZ.roleLabel = (r) => ROLE[r] ? ROLE[r][0] : '';
  EZ.roleBadge = (r, size) => { if (!ROLE[r]) return ''; const d = Math.max(16, Math.round((size || 40) * .4)); return `<i class="rbadge r-${r}" title="${ROLE[r][0]}" style="width:${d}px;height:${d}px">${EZ.icon(ROLE[r][1], Math.round(d * .62))}</i>`; };
  EZ.roleChip = (r) => ROLE[r] ? `<span class="rchip r-${r}">${EZ.icon(ROLE[r][1], 13)} ${ROLE[r][0]}</span>` : '';
  EZ.aiLogo = (size, mini) => `<span class="ai-logo ${mini ? 'mini' : ''}" style="--s:${size || 96}px"><i class="ai-glow"></i><img src="assets/ai-logo.webp" alt="EZIQ AI"><i class="ai-ring"></i><i class="ai-spark"></i><span class="ai-orbit"><i><b></b></i></span></span>`;
  EZ.avatarU = (uid, name, color, size) => EZ.avatar(name, color, size, uid);
  EZ.tile = (icon, tone, cls) => icon === 'bot' ? `<span class="tile ${cls || ''} ai-tile">${EZ.aiLogo(cls === 'lg' ? 50 : cls === 'sm' ? 30 : 44)}</span>` : `<span class="tile ${cls || ''} tone-${tone || 'blue'}">${EZ.icon(icon, cls === 'lg' ? 26 : cls === 'sm' ? 18 : 22)}</span>`;
  EZ.ring = (pct, size, label, sub, stroke) => {
    size = size || 84; stroke = stroke || 8; const r = (size - stroke) / 2, c = 2 * Math.PI * r;
    return `<span class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}"><defs><linearGradient id="rg${size}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#27b8ff"/><stop offset="1" stop-color="#7a62ff"/></linearGradient></defs><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#rg${size})" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, pct / 100))}"/></svg><span class="rt"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span></span>`;
  };
  EZ.bar = (pct, cls) => `<div class="bar ${cls || ''}"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
  EZ.empty = (icon, title, text, btn) => `<div class="empty">${EZ.tile(icon, 'blue', 'lg')}<h3>${esc(title)}</h3><p>${esc(text)}</p>${btn || ''}</div>`;
  EZ.skeleton = (n) => Array.from({ length: n || 3 }, () => '<div class="skel" style="height:78px;margin-bottom:12px"></div>').join('');

  /* hydrate [data-ico] placeholders */
  ui.hydrate = (root) => $$('[data-ico]', root || document).forEach(el => { if (!el.dataset.done) { el.innerHTML = EZ.icon(el.dataset.ico, +el.dataset.size || 20); el.dataset.done = 1; } });

  /* ---------- toasts ---------- */
  ui.toast = (msg, type) => {
    const root = $('#toastRoot'); const el = document.createElement('div'); el.className = 'toast ' + (type || ''); el.setAttribute('role', 'status');
    el.innerHTML = `<span>${esc(msg)}</span>`; root.appendChild(el);
    while (root.children.length > 3) root.firstChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, 3200);
  };
  ui.xpPop = (n) => { const el = document.createElement('div'); el.className = 'xp-pop'; el.textContent = '+' + n + ' XP'; document.body.appendChild(el); setTimeout(() => el.remove(), 1700); };
  ui.confetti = () => {
    const c = document.createElement('div'); c.className = 'confetti'; const cols = ['#27b8ff', '#7a62ff', '#ff9f43', '#17b26a', '#f0508a', '#ffd66b'];
    for (let i = 0; i < 70; i++) { const p = document.createElement('i'); p.style.left = Math.random() * 100 + '%'; p.style.background = cols[i % cols.length]; p.style.animationDuration = 2 + Math.random() * 2.2 + 's'; p.style.animationDelay = Math.random() * .6 + 's'; p.style.transform = `rotate(${Math.random() * 360}deg)`; c.appendChild(p); }
    document.body.appendChild(c); setTimeout(() => c.remove(), 5200);
  };

  /* ---------- sound (WebAudio — no files needed) ---------- */
  let actx;
  ui.beep = (kind) => {
    const u = EZ.me(); if (u && u.prefs.sound === false) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
      const T = actx.currentTime; const master = actx.createGain(); master.gain.value = .5; master.connect(actx.destination);
      const note = (f, at, dur, type, vol) => { const o = actx.createOscillator(), g = actx.createGain(), fl = actx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 4200; o.type = type || 'sine'; o.frequency.value = f; o.connect(fl); fl.connect(g); g.connect(master); const t = T + at; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol || .22, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.start(t); o.stop(t + dur + .03); };
      const S = {
        ok: () => { note(659.25, 0, .22, 'triangle', .2); note(987.77, .09, .32, 'sine', .2); },
        bad: () => { note(233.08, 0, .2, 'triangle', .22); note(196, .13, .34, 'triangle', .2); },
        tick: () => note(880, 0, .06, 'square', .05),
        go: () => { note(523.25, 0, .16, 'triangle'); note(659.25, .12, .16, 'triangle'); note(1046.5, .26, .4, 'sine', .25); },
        win: () => { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => note(f, i * .11, .42, 'triangle', .2)); note(1567.98, .6, .7, 'sine', .16); },
        msg: () => { note(740, 0, .08, 'sine', .18); note(988, .07, .14, 'sine', .16); },
        notify: () => { note(880, 0, .18, 'sine', .2); note(1318.5, .14, .4, 'sine', .18); },
        click: () => note(600, 0, .04, 'sine', .08)
      };
      (S[kind] || S.click)();
    } catch (e) { }
  };


  /* ---------- modal ---------- */
  ui.modal = (html, opts) => {
    opts = opts || {}; const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true" ${opts.title ? `aria-label="${esc(opts.title)}"` : ''}>${html}</div>`;
    const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); if (opts.onClose) opts.onClose(); };
    const onKey = (e) => { if (e.key === 'Escape' && !opts.locked) close(); };
    bg.addEventListener('mousedown', (e) => { if (e.target === bg && !opts.locked) close(); });
    document.addEventListener('keydown', onKey); $('#modalRoot').appendChild(bg); ui.hydrate(bg);
    const f = $('input,textarea,select,button.btn-primary', bg); if (f && !opts.noFocus && innerWidth > 760) setTimeout(() => f.focus(), 40);
    bg.close = close; bg.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close)); return bg;
  };
  ui.confirm = (title, text, okLabel, danger) => new Promise(res => {
    const m = ui.modal(`<div class="modal-h"><h3>${esc(title)}</h3></div><p class="muted">${esc(text)}</p><div class="modal-f"><button class="btn btn-soft" data-close>Cancel</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="cfOk">${esc(okLabel || 'Confirm')}</button></div>`, { onClose: () => res(false), noFocus: true });
    m.querySelector('#cfOk').onclick = () => { res(true); m.onclose = null; m.remove(); };
  });
  ui.closeModals = () => $$('.modal-bg').forEach(m => m.remove());

  /* ---------- action registry (event delegation — works for dynamically rendered HTML) ---------- */
  const acts = EZ.acts = {};
  EZ.on = (name, fn) => { acts[name] = fn; };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const fn = acts[el.dataset.act]; if (!fn) return;
    if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault();
    fn(el, e);
  });
  document.addEventListener('change', (e) => { const el = e.target.closest('[data-change]'); if (el && acts[el.dataset.change]) acts[el.dataset.change](el, e); });
  document.addEventListener('input', (e) => { const el = e.target.closest('[data-input]'); if (el && acts[el.dataset.input]) acts[el.dataset.input](el, e); });
  document.addEventListener('submit', (e) => { const el = e.target.closest('[data-submit]'); if (el && acts[el.dataset.submit]) { e.preventDefault(); acts[el.dataset.submit](el, e); } });

  /* ---------- router helpers ---------- */
  EZ.go = (path) => { if (location.hash === '#' + path) EZ.route(); else location.hash = path; };
  EZ.parseHash = () => {
    let h = location.hash.replace(/^#/, '') || '/dashboard'; const [path, qs] = h.split('?'); const parts = path.split('/').filter(Boolean);
    const q = {}; (qs || '').split('&').filter(Boolean).forEach(p => { const [k, v] = p.split('='); q[decodeURIComponent(k)] = decodeURIComponent(v || ''); });
    return { page: parts[0] || 'dashboard', args: parts.slice(1), q };
  };

  /* chart of last N days of XP */
  EZ.xpChart = (u, n) => {
    n = n || 7; const t = EZ.today(); const days = []; for (let i = n - 1; i >= 0; i--) { const d = EZ.addDays(t, -i); days.push({ d, v: u.xpDay[d] || 0 }); }
    const mx = Math.max(10, ...days.map(x => x.v)); const nm = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return `<div class="chart" role="img" aria-label="XP earned in the last ${n} days">${days.map(x => `<div class="col2"><b>${x.v || ''}</b><i class="${x.v ? '' : 'zero'}" style="height:${Math.max(4, x.v / mx * 78)}%"></i><small>${n <= 7 ? nm[new Date(x.d + 'T12:00:00').getDay()] : x.d.slice(8)}</small></div>`).join('')}</div>`;
  };

  /* topic chip palette */
  EZ.cats = { 'Grammar Question': 'blue', 'Study Tips': 'green', 'SSC Preparation': 'violet', 'Discussion': 'orange', 'Share': 'pink', 'Quiz': 'cyan' };
  EZ.download = (name, text, mime) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime || 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
  EZ.copy = async (text) => { try { await navigator.clipboard.writeText(text); ui.toast('Copied to clipboard', 'ok'); } catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); ui.toast('Copied to clipboard', 'ok'); } catch (_) { ui.toast('Copy failed — please copy manually', 'bad'); } t.remove(); } };
})();
