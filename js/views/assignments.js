/* StudyFlow — assignments, homework, study items (unlimited, colour-coded) */
(function () {
  'use strict';
  const U = SB.util, ui = SB.ui, store = SB.store;
  SB.views = SB.views || {};

  const V = {};
  const local = V.local = { q: '', subjectId: '', status: 'open', type: '', sort: 'due', group: 'none', limit: 150 };

  const BUCKETS = [
    { id: 'overdue', label: 'Overdue', test: (a, t) => a.due && a.due < t },
    { id: 'today', label: 'Due today', test: (a, t) => a.due === t },
    { id: 'tomorrow', label: 'Due tomorrow', test: (a, t) => a.due === U.toISO(U.addDays(new Date(), 1)) },
    { id: 'week', label: 'Later this week', test: (a, t) => a.due > U.toISO(U.addDays(new Date(), 1)) && U.isThisWeek(a.due, store.settings().weekStart) },
    { id: 'later', label: 'Later', test: (a, t) => a.due && !U.isThisWeek(a.due, store.settings().weekStart) && a.due > t },
    { id: 'none', label: 'No due date', test: (a) => !a.due }
  ];

  function matches(a) {
    if (local.status === 'open' && a.status === 'done') return false;
    if (local.status === 'done' && a.status !== 'done') return false;
    if (local.subjectId && a.subjectId !== local.subjectId) return false;
    if (local.type && a.type !== local.type) return false;
    if (local.q) {
      const hay = (a.title + ' ' + (a.notes || '') + ' ' + store.subjectName(a.subjectId) + ' ' + (a.subtasks || []).map((s) => s.text).join(' ')).toLowerCase();
      if (hay.indexOf(local.q.toLowerCase()) < 0) return false;
    }
    return true;
  }

  function sorter(list) {
    switch (local.sort) {
      case 'priority': return U.sortBy(U.sortBy(list, (a) => Number(a.priority) || 3), (a) => a.due || '9999-12-31');
      case 'created': return U.sortBy(list, (a) => a.createdAt || '', 'desc');
      case 'class': return U.sortBy(list, (a) => store.subjectName(a.subjectId));
      case 'title': return U.sortBy(list, (a) => a.title);
      case 'progress': return U.sortBy(list, (a) => store.assignmentProgress(a), 'desc');
      default: return U.sortBy(U.sortBy(list, (a) => a.due || '9999-12-31'), (a) => Number(a.priority) || 3);
    }
  }

  function itemHTML(a) {
    const color = store.subjectColor(a.subjectId);
    const info = U.dueInfo(a.due, a.dueTime);
    const p = U.priority(a.priority);
    const prog = store.assignmentProgress(a);
    const toneCls = a.status === 'done' ? 'pill-done' : info.tone === 'overdue' ? 'pill-overdue' : (info.tone === 'today' || info.tone === 'soon') ? 'pill-due-soon' : 'pill';
    const subs = a.subtasks || [];
    const doneSubs = subs.filter((s) => s.done).length;
    const type = U.ASSIGNMENT_TYPES.filter((t) => t.id === a.type)[0] || { label: 'Task', icon: '•' };
    return '<article class="item' + (a.status === 'done' ? ' done' : '') + '" data-id="' + U.attr(a.id) + '">' +
      '<div class="item-strip" style="background:' + color + '"></div>' +
      '<div class="item-body">' +
      '<div class="item-top">' +
      '<div style="flex:1;min-width:0">' +
      '<div class="row" style="gap:9px;align-items:flex-start">' +
      '<input type="checkbox" class="task-check" data-act="done" data-id="' + U.attr(a.id) + '"' + (a.status === 'done' ? ' checked' : '') + ' title="Mark done">' +
      '<div style="min-width:0"><div class="item-title" data-act="edit" data-id="' + U.attr(a.id) + '" style="cursor:pointer">' + U.esc(a.title) + '</div>' +
      '<div class="item-meta">' +
      store.subjectChip(a.subjectId) +
      '<span class="pill">' + U.esc(type.icon + ' ' + type.label) + '</span>' +
      '<span class="badge ' + p.cls + '">' + p.short + '</span>' +
      (a.estMinutes ? '<span class="small muted">est ' + U.esc(U.fmtMinutes(a.estMinutes)) + '</span>' : '') +
      (a.spentMinutes ? '<span class="small muted">· ' + U.esc(U.fmtMinutes(a.spentMinutes)) + ' studied</span>' : '') +
      (subs.length ? '<span class="small muted">· ' + doneSubs + '/' + subs.length + ' checklist</span>' : '') +
      '</div></div></div></div>' +
      '<div class="item-right">' +
      '<span class="pill ' + toneCls + '">' + U.esc(a.status === 'done' ? 'Completed' : info.label) + '</span>' +
      '<div class="item-actions">' +
      '<button class="icon-btn" title="Study this now" data-act="focus" data-id="' + U.attr(a.id) + '">' + ui.icon('timer', 16) + '</button>' +
      '<button class="icon-btn" title="Edit" data-act="edit" data-id="' + U.attr(a.id) + '">' + ui.icon('edit', 16) + '</button>' +
      '<button class="icon-btn danger" title="Delete" data-act="del" data-id="' + U.attr(a.id) + '">' + ui.icon('trash', 16) + '</button>' +
      '</div></div></div>' +
      (subs.length && a.status !== 'done'
        ? '<div class="subtasks">' + subs.map((s) => '<label class="subtask' + (s.done ? ' done' : '') + '"><input type="checkbox" data-act="sub" data-id="' + U.attr(a.id) + '" data-sub="' + U.attr(s.id) + '"' + (s.done ? ' checked' : '') + '><span>' + U.esc(s.text) + '</span></label>').join('') + '</div>'
        : '') +
      (a.notes && local.status !== 'done' ? '<div class="item-note small">' + U.esc(a.notes.length > 220 ? a.notes.slice(0, 220) + '…' : a.notes) + '</div>' : '') +
      /* progress stays available on completed items too, so 100% is reversible */
      ('<div class="row" style="margin-top:10px;gap:10px">' +
        '<div class="progress-track" style="flex:1"><div class="progress-fill" data-fill="' + U.attr(a.id) + '" style="width:' + prog + '%;background:' + color + '"></div></div>' +
        '<span class="small muted" data-pct="' + U.attr(a.id) + '" style="width:38px;text-align:right">' + prog + '%</span>' +
        '<input type="range" min="0" max="100" step="5" value="' + prog + '" data-act="progress" data-id="' + U.attr(a.id) + '" style="width:130px;accent-color:' + color + '" title="' + (a.status === 'done' ? 'Drag below 100% to reopen this item' : 'Drag to set progress') + '">' +
        '</div>') +
      '</div></article>';
  }

  V.render = function (root) {
    const all = store.list('assignments');
    const filtered = sorter(all.filter(matches));
    const shown = filtered.slice(0, local.limit);
    const html = [];

    /* toolbar */
    html.push('<div class="toolbar">' +
      '<div class="search">' + ui.icon('search', 16) + '<input class="input" id="asgSearch" placeholder="Search title, notes or checklist" value="' + U.attr(local.q) + '"></div>' +
      '<select class="select" id="asgSubject" style="width:170px"><option value="">All classes</option>' + SB.views.schedule.subjectOptions(local.subjectId) + '</select>' +
      '<select class="select" id="asgType" style="width:150px"><option value="">All types</option>' + U.ASSIGNMENT_TYPES.map((t) => '<option value="' + t.id + '"' + (local.type === t.id ? ' selected' : '') + '>' + U.esc(t.label) + '</option>').join('') + '</select>' +
      '<div class="seg">' +
      '<button class="' + (local.status === 'open' ? 'active' : '') + '" data-act="status" data-v="open">Open</button>' +
      '<button class="' + (local.status === 'done' ? 'active' : '') + '" data-act="status" data-v="done">Done</button>' +
      '<button class="' + (local.status === 'all' ? 'active' : '') + '" data-act="status" data-v="all">All</button>' +
      '</div>' +
      '<select class="select" id="asgSort" style="width:170px">' +
      [['due', 'Sort: due date'], ['priority', 'Sort: priority'], ['progress', 'Sort: least done'], ['class', 'Sort: class'], ['title', 'Sort: title'], ['created', 'Sort: newest']]
        .map((o) => '<option value="' + o[0] + '"' + (local.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
      '</select>' +
      '<select class="select" id="asgGroup" style="width:160px">' +
      [['none', 'No grouping'], ['due', 'Group: due date'], ['subject', 'Group: class'], ['type', 'Group: type'], ['priority', 'Group: priority']]
        .map((o) => '<option value="' + o[0] + '"' + (local.group === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
      '</select>' +
      '<div class="spacer"></div>' +
      '<span class="small muted">' + filtered.length + ' of ' + all.length + ' item' + (all.length === 1 ? '' : 's') + '</span>' +
      '</div>');

    if (!all.length) {
      html.push('<div class="empty"><strong>No assignments yet</strong>Add homework, assignments, projects and revision sessions — there is no limit, and every one shows up colour-coded by class.<br>' +
        '<button class="btn btn-primary" data-act="new" style="margin-top:12px">Add your first assignment</button></div>');
      root.innerHTML = html.join('');
      bind(root);
      return;
    }
    if (!filtered.length) {
      html.push('<div class="empty"><strong>Nothing matches</strong>Try clearing the search or filters.</div>');
      root.innerHTML = html.join('');
      bind(root);
      return;
    }

    if (local.group === 'none') {
      html.push('<div class="list">' + shown.map(itemHTML).join('') + '</div>');
    } else {
      const today = U.todayISO();
      let groups;
      if (local.group === 'due') {
        groups = BUCKETS.map((b) => ({ label: b.label, items: shown.filter((a) => b.test(a, today)) })).filter((g) => g.items.length);
      } else if (local.group === 'subject') {
        const m = U.groupBy(shown, (a) => a.subjectId || 'none');
        groups = Array.from(m.entries()).map(([sid, items]) => ({ label: sid === 'none' ? 'No class' : store.subjectName(sid), color: store.subjectColor(sid), items: items }));
        groups.sort((a, b) => a.label.localeCompare(b.label));
      } else if (local.group === 'type') {
        groups = U.ASSIGNMENT_TYPES.map((t) => ({ label: t.label, items: shown.filter((a) => a.type === t.id) })).filter((g) => g.items.length);
      } else {
        groups = U.PRIORITIES.map((p) => ({ label: p.label, color: p.color, items: shown.filter((a) => Number(a.priority) === p.id) })).filter((g) => g.items.length);
      }
      groups.forEach((g) => {
        html.push('<section class="prio-group"><div class="prio-head">' +
          (g.color ? '<span class="prio-bar" style="background:' + g.color + '"></span>' : '') +
          '<h3>' + U.esc(g.label) + '</h3><span class="count">' + g.items.length + '</span></div>' +
          '<div class="list">' + g.items.map(itemHTML).join('') + '</div></section>');
      });
    }

    if (filtered.length > local.limit) {
      html.push('<div class="row" style="justify-content:center;margin-top:16px"><button class="btn" data-act="more">Show more (' + (filtered.length - local.limit) + ' remaining)</button></div>');
    }
    root.innerHTML = html.join('');
    bind(root);
  };

  function bind(root) {
    const search = root.querySelector('#asgSearch');
    if (search) {
      search.addEventListener('input', U.debounce(() => { local.q = search.value; SB.app.render(true); }, 200));
    }
    ['asgSubject', 'asgType', 'asgSort', 'asgGroup'].forEach((id) => {
      const el = root.querySelector('#' + id);
      if (!el) return;
      el.addEventListener('change', () => {
        if (id === 'asgSubject') local.subjectId = el.value;
        if (id === 'asgType') local.type = el.value;
        if (id === 'asgSort') local.sort = el.value;
        if (id === 'asgGroup') local.group = el.value;
        SB.app.render();
      });
    });
    U.on(root, 'click', '[data-act]', (e, el) => {
      const id = el.dataset.id;
      switch (el.dataset.act) {
        case 'status': local.status = el.dataset.v; SB.app.render(); break;
        case 'more': local.limit += 150; SB.app.render(); break;
        case 'new': newAssignment(); break;
        case 'edit': edit(id); break;
        case 'del': ui.deleteWithUndo('assignments', id, (store.assignment(id) || {}).title); break;
        case 'focus': SB.views.timer.startFor(id); break;
      }
    });
    U.on(root, 'change', '[data-act="done"]', (e, el) => toggleDone(el.dataset.id, el.checked));
    U.on(root, 'change', '[data-act="sub"]', (e, el) => {
      const a = store.assignment(el.dataset.id);
      if (!a) return;
      const st = (a.subtasks || []).filter((s) => s.id === el.dataset.sub)[0];
      if (st) st.done = el.checked;
      if (a.status !== 'done' && (a.subtasks || []).length && (a.subtasks || []).every((s) => s.done)) {
        a.status = 'done'; a.completedAt = new Date().toISOString();
        SB.app.toast('All checklist items done — marked complete.');
      }
      store.commit('subtask');
    });
    U.on(root, 'input', '[data-act="progress"]', (e, el) => {
      const a = store.assignment(el.dataset.id);
      if (!a) return;
      a.progress = Number(el.value);
      const fill = root.querySelector('[data-fill="' + el.dataset.id + '"]');
      const pct = root.querySelector('[data-pct="' + el.dataset.id + '"]');
      if (fill) fill.style.width = a.progress + '%';
      if (pct) pct.textContent = a.progress + '%';
    });
    U.on(root, 'change', '[data-act="progress"]', (e, el) => {
      const a = store.assignment(el.dataset.id);
      if (!a) return;
      const prevProgress = Number(a.progress) || 0;
      const prevStatus = a.status;
      a.progress = Number(el.value);
      if (a.progress >= 100) {
        a.status = 'done';
        a.completedAt = new Date().toISOString();
        store.commit('progress');
        SB.app.toast('“' + a.title + '” marked complete — drag it back below 100% to reopen.', {
          actionLabel: 'Undo',
          onAction: function () {
            const x = store.assignment(a.id);
            if (!x) return;
            x.status = prevStatus === 'done' ? 'doing' : prevStatus;
            x.progress = Math.min(prevProgress, 95);
            x.completedAt = null;
            store.commit('progress-undo');
          }
        });
        return;
      }
      /* dragging a finished item back down reopens it */
      if (a.status === 'done') {
        a.status = 'doing';
        a.completedAt = null;
        store.commit('progress-reopen');
        SB.app.toast('Reopened “' + a.title + '” at ' + a.progress + '%. It is back on your Work list.');
        return;
      }
      if (a.progress > 0 && a.status === 'todo') a.status = 'doing';
      if (a.progress === 0 && a.status === 'doing') a.status = 'todo';
      store.commit('progress');
    });
  }

  function toggleDone(id, done) {
    const a = store.assignment(id);
    if (!a) return;
    const prevProgress = Number(a.progress) || 0;
    const prevStatus = a.status;
    a.status = done ? 'done' : 'todo';
    a.completedAt = done ? new Date().toISOString() : null;
    if (done) a.progress = 100;
    else if (Number(a.progress) >= 100) a.progress = 90;   /* never leave it "open" at 100% */
    store.commit('toggle');
    if (done) {
      SB.app.toast('Nice — “' + a.title + '” done.', {
        actionLabel: 'Undo',
        onAction: function () {
          const x = store.assignment(id);
          if (!x) return;
          x.status = prevStatus === 'done' ? 'doing' : prevStatus;
          x.progress = Math.min(prevProgress, 95);
          x.completedAt = null;
          store.commit('toggle-undo');
        }
      });
    }
  }

  /* ---------- add / edit ---------- */
  function newAssignment(preset) {
    const subjects = store.list('subjects');
    if (!subjects.length) {
      SB.app.toast('Add a class first so this can be colour-coded.', { type: 'err' });
      SB.app.go('classes');
      return;
    }
    const term = store.activeTerm();
    const v = Object.assign({
      title: '', subjectId: subjects[0].id, type: 'homework', due: U.todayISO(), dueTime: '',
      priority: 3, status: 'todo', progress: 0, estMinutes: null, notes: ''
    }, preset || {});
    openEditor(v, null);
  }

  function edit(id) {
    const a = store.assignment(id);
    if (!a) return;
    openEditor(a, a);
  }

  function openEditor(values, existing) {
    const subjects = store.list('subjects');
    const fields = [
      { name: 'title', label: 'What is it?', type: 'text', required: true, span: 2, placeholder: 'e.g. Chapter 4 problem set' },
      { name: 'subjectId', label: 'Class', type: 'select', required: true, options: subjects.map((s) => ({ value: s.id, label: s.name })) },
      { name: 'type', label: 'Type', type: 'select', options: U.ASSIGNMENT_TYPES.map((t) => ({ value: t.id, label: t.label })) },
      { name: 'due', label: 'Due date (optional)', type: 'date', hint: 'Leave blank for work with no fixed deadline.' },
      { name: 'dueTime', label: 'Due time (optional)', type: 'time' },
      { name: 'priority', label: 'Priority', type: 'priority', span: 2, value: 3 },
      { name: 'status', label: 'Status', type: 'select', options: [{ value: 'todo', label: 'Not started' }, { value: 'doing', label: 'In progress' }, { value: 'done', label: 'Done' }] },
      { name: 'estMinutes', label: 'Estimate (minutes)', type: 'number', min: 0, step: 5, placeholder: 'e.g. 60' },
      { name: 'progress', label: 'Progress', type: 'range', span: 2, min: 0, max: 100, step: 5, suffix: '%' },
      { name: 'notes', label: 'Notes / instructions', type: 'textarea', span: 2, rows: 3, placeholder: 'Anything you need to remember (optional)' }
    ];

    const subWrap = U.h('div', { class: 'field', style: { gridColumn: 'span 2' } });
    subWrap.appendChild(U.h('label', { class: 'field-label', text: 'Checklist (optional)' }));
    const subList = U.h('div', { class: 'subtasks' });
    const subtasks = (existing && existing.subtasks ? JSON.parse(JSON.stringify(existing.subtasks)) : []);
    function paintSubs() {
      subList.innerHTML = '';
      subtasks.forEach((s, i) => {
        const row = U.h('label', { class: 'subtask' + (s.done ? ' done' : '') });
        const cb = U.h('input', { type: 'checkbox' });
        cb.checked = !!s.done;
        cb.addEventListener('change', () => { subtasks[i].done = cb.checked; paintSubs(); });
        row.appendChild(cb);
        row.appendChild(U.h('span', { text: s.text }));
        const del = U.h('button', { class: 'icon-btn danger subtask-del', type: 'button', html: ui.icon('trash', 15), title: 'Remove' });
        del.addEventListener('click', (ev) => { ev.preventDefault(); subtasks.splice(i, 1); paintSubs(); });
        row.appendChild(del);
        subList.appendChild(row);
      });
    }
    paintSubs();
    const addRow = U.h('div', { class: 'row', style: { marginTop: '8px' } });
    const addInput = U.h('input', { class: 'input', placeholder: 'Break it into steps… press Enter' });
    addInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && addInput.value.trim()) {
        e.preventDefault();
        subtasks.push({ id: U.uid('st'), text: addInput.value.trim(), done: false });
        addInput.value = '';
        paintSubs();
        addInput.focus();
      }
    });
    addRow.appendChild(addInput);
    subWrap.appendChild(subList);
    subWrap.appendChild(addRow);

    const spent = existing && existing.spentMinutes
      ? U.h('div', { class: 'small muted', text: 'Study time logged on this item: ' + U.fmtMinutes(existing.spentMinutes) })
      : null;

    ui.openForm({
      title: existing ? 'Edit assignment' : 'New assignment',
      wide: true,
      fields: fields,
      values: values,
      submitLabel: existing ? 'Save changes' : 'Add assignment',
      deleteLabel: existing ? 'Delete' : null,
      onDelete: existing ? () => ui.deleteWithUndo('assignments', existing.id, existing.title) : null,
      extraFooter: spent ? [spent] : [],
      afterRender: (body) => { body.appendChild(subWrap); },
      onSubmit: function (vals) {
        const data = Object.assign({}, vals, { subtasks: subtasks.filter((s) => s.text.trim()) });
        if (data.status === 'done' && (!existing || existing.status !== 'done')) data.completedAt = new Date().toISOString();
        if (data.status !== 'done') data.completedAt = null;
        if (data.status === 'done') data.progress = 100;
        if (existing) {
          store.update('assignments', existing.id, data);
          SB.app.toast('Saved.');
        } else {
          store.add('assignments', Object.assign({ id: U.uid('asg'), spentMinutes: 0, termId: (store.activeTerm() || {}).id || null, createdAt: new Date().toISOString() }, data));
          SB.app.toast('Assignment added.');
        }
      }
    });
  }

  SB.views.assignments = {
    id: 'assignments', label: 'Work', icon: 'assignments', title: 'Assignments & homework',
    render: V.render, edit: edit, newAssignment: newAssignment,
    subtitle: function () {
      const open = store.openAssignments().length;
      const overdue = store.overdueAssignments().length;
      return U.plural(open, 'open item') + (overdue ? ' · ' + overdue + ' overdue' : '') + ' · unlimited';
    }
  };
})();
