/* EZIQ — Super-admin tools (Roles tab inside Admin). */
(function () {
  const { esc, ico } = EZ; const sb = () => EZ.sb; const toast = (m, t) => EZ.ui.toast(m, t);

  /* ---------- super-admin tabs inside Admin ---------- */
  EZ.superTab = (tab) => {
    const db = EZ.store.db; const me = EZ.me();
    if (tab === 'roles') {
      const list = db.users.filter(x => x.id !== me.id); const roleOf = (x) => x.super ? 'super' : (x.role === 'admin' || x.role === 'teacher') ? x.role : 'student';
      const cnt = (r) => list.filter(x => roleOf(x) === r).length; const cls = EZ.classes.list || []; const exams = EZ.db().custom.exams || [];
      const kpi = (n, l, t) => `<div class="card" style="padding:14px"><div class="muted small">${l}</div><h2 style="margin-top:2px">${n}</h2></div>`;
      const row = (x) => { const r = roleOf(x); const mc = cls.filter(c => c.teacher === x.id); const live = mc.filter(c => c.status === 'live').length; const ex = exams.filter(e => e.by === x.id).length;
        const mon = r === 'teacher' || r === 'admin' || r === 'super' ? `${mc.length} class${mc.length === 1 ? '' : 'es'}${live ? ' · <b style="color:#dc2626">' + live + ' live</b>' : ''} · ${ex} exam${ex === 1 ? '' : 's'}` : `${EZ.fmt(x.xp || 0)} XP`;
        return `<tr data-role="${r}" data-name="${esc(x.name.toLowerCase())}"><td><div class="row" style="gap:10px">${EZ.avatar(x.name, x.color, 34)}<div><b>${esc(x.name)}</b><div class="xs muted">${esc(x.cls || '')}${x.school ? ' · ' + esc(x.school) : ''}</div></div></div></td><td>${r === 'super' ? '<span class="pill violet">Super admin</span>' : `<select data-change="su-role" data-id="${x.id}" aria-label="Role for ${esc(x.name)}"><option value="student" ${r === 'student' ? 'selected' : ''}>Student</option><option value="teacher" ${r === 'teacher' ? 'selected' : ''}>Teacher</option><option value="admin" ${r === 'admin' ? 'selected' : ''}>Admin</option></select>`}</td><td class="small">${mon}</td><td>${x.banned ? '<span class="pill red">Suspended</span>' : '<span class="pill green">Active</span>'}</td><td>${r === 'super' ? '' : `<button class="btn btn-soft btn-sm" data-act="su-ban" data-id="${x.id}">${x.banned ? 'Reactivate' : 'Suspend'}</button>`}</td></tr>`; };
      const order = { super: 0, admin: 1, teacher: 2, student: 3 }; list.sort((a, b) => order[roleOf(a)] - order[roleOf(b)] || a.name.localeCompare(b.name));
      return `<div class="grid auto mb">${kpi(cnt('super') + 1, 'Super admins')}${kpi(cnt('admin'), 'Admins')}${kpi(cnt('teacher'), 'Teachers')}${kpi(cnt('student'), 'Students')}</div>
        <div class="card"><div class="card-h"><div><h2>Staff &amp; roles</h2><div class="sub">Monitor every admin, teacher and student. Only super admins can create or remove admins.</div></div></div>
        <div class="row wrap" style="gap:8px;margin-bottom:12px"><div class="chips" id="suF">${[['all', 'All'], ['admin', 'Admins'], ['teacher', 'Teachers'], ['student', 'Students']].map(([k, l], i) => `<button class="chip ${i ? '' : 'on'}" data-act="su-f" data-k="${k}">${l}</button>`).join('')}</div><input id="suQ" type="search" placeholder="Search name…" data-input="su-q" style="max-width:240px;flex:1 1 160px"></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>User</th><th>Role</th><th>Activity</th><th>Status</th><th></th></tr></thead><tbody id="suBody">${list.map(row).join('') || '<tr><td colspan="5" class="muted">No other users yet.</td></tr>'}</tbody></table></div></div>`;
    }
  };
  const suFilter = () => { const k = (EZ.$('#suF .chip.on') || {}).dataset ? EZ.$('#suF .chip.on').dataset.k : 'all'; const q = (EZ.$('#suQ').value || '').trim().toLowerCase(); EZ.$$('#suBody tr[data-role]').forEach(tr => { tr.hidden = !((k === 'all' || tr.dataset.role === k || (k === 'admin' && tr.dataset.role === 'super')) && (!q || tr.dataset.name.includes(q))); }); };
  EZ.on('su-f', (el) => { EZ.$$('#suF .chip').forEach(c => c.classList.toggle('on', c === el)); suFilter(); }); EZ.on('su-q', suFilter);
  EZ.on('su-ban', async (el) => { const me = EZ.me(); if (!me.super) return toast('Only a super admin can do this.', 'bad'); const x = EZ.store.db.users.find(u => u.id === el.dataset.id); if (!x || x.super) return; if (!(await EZ.ui.confirm(x.banned ? 'Reactivate ' + x.name + '?' : 'Suspend ' + x.name + '?', x.banned ? 'They can log in again.' : 'They will be signed out and cannot log in.', x.banned ? 'Reactivate' : 'Suspend', !x.banned))) return; x.banned = !x.banned; EZ.store.save(); EZ.route(); });
  EZ.on('su-role', (el) => { const me = EZ.me(); if (!me.super) return toast('Only a super admin can change roles.', 'bad'); const x = EZ.store.db.users.find(u => u.id === el.dataset.id); if (!x || x.super) return; x.role = el.value; EZ.store.save(); EZ.route(); EZ.ui.toast(x.name + ' is now ' + (el.value === 'student' ? 'a student' : 'a' + (el.value === 'admin' ? 'n admin' : ' teacher')), 'ok'); });
})();
