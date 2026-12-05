/* StudyFlow — to-do list with priorities (P1–P4) */
(function () {
  'use strict';
  const U = SB.util, ui = SB.ui, store = SB.store;
  SB.views = SB.views || {};

  const local = { status: 'active', horizon: 'today', q: '', subjectId: '', group: 'priority' };
  let dragId = null;

  /** Horizon = how far away the deadline is. "This week" means "everything I must
   *  touch by the end of the next 7 days", so it includes today and anything overdue. */
  const HORIZONS = [
    { id: 'today', label: 'Today', tip: 'Due today or already overdue' },
    { id: 'week', label: 'This week', tip: 'Due within the next 7 days (includes today and overdue)' },
    { id: 'month', label: 'This month', tip: 'Due within the next 31 days' },
    { id: 'later', label: 'Later', tip: 'Due after the next 31 days' },
    { id: 'nodate', label: 'No date', tip: 'To-dos with no deadline' },
    { id: 'all', label: 'All', tip: 'Everything' }
  ];
  const HORIZON_ORDER = ['overdue', 'today', 'week', 'month', 'later', 'nodate'];

  function horizonOf(t) {
    const today = U.todayISO();
    if (!t.due) return 'nodate';
    if (t.due < today) return 'overdue';
    if (t.due === today) return 'today';
    if (t.due <= U.toISO(U.addDays(new Date(), 7))) return 'week';
    if (t.due <= U.toISO(U.addDays(new Date(), 31))) return 'month';
    return 'later';
  }
  function inHorizon(t, horizon) {
    const h = horizonOf(t);
    switch (horizon) {
      case 'today': return h === 'today' || h === 'overdue';
      case 'week': return h === 'today' || h === 'overdue' || h === 'week';
      case 'month': return h === 'today' || h === 'overdue' || h === 'week' || h === 'month';
      case 'later': return h === 'later';
      case 'nodate': return h === 'nodate';
      default: return true;
    }
  }
  /** Everything except the horizon, so the chips' counts stay meaningful. */
  function baseMatches(t) {
    const today = U.todayISO();
    if (local.status === 'active' && t.done) return false;
    if (local.status === 'done' && !t.done) return false;
    if (local.subjectId && t.subjectId !== local.subjectId) return false;
    if (local.q) {
      const hay = (t.title + ' ' + (t.notes || '') + ' ' + (t.group || '') + ' ' + store.subjectName(t.subjectId)).toLowerCase();
      if (hay.indexOf(local.q.toLowerCase()) < 0) return false;
    }
    return true;
  }
  function matches(t) { return baseMatches(t) && inHorizon(t, local.horizon); }

  function sortList(list) {
    return U.sortBy(U.sortBy(U.sortBy(list, (t) => Number(t.order) || 0), (t) => t.due || '9999-12-31'), (t) => Number(t.priority) || 3);
  }

  /** After adding something, make sure the current view can actually show it —
   *  otherwise "I added a to-do and nothing happened" happens. */
  function focusAfterAdd(t) {
    if (local.status !== 'active') local.status = 'active';
    if (inHorizon(t, local.horizon)) return null;
    local.horizon = horizonOf(t);
    const h = HORIZONS.filter((x) => x.id === local.horizon)[0];
    return h ? h.label : null;
  }

  function rowHTML(t) {
    const p = U.priority(t.priority);
    const info = U.dueInfo(t.due);
    const toneCls = t.done ? 'pill-done' : info.tone === 'overdue' ? 'pill-overdue' : (info.tone === 'today' || info.tone === 'soon') ? 'pill-due-soon' : 'pill';
    const color = t.subjectId ? store.subjectColor(t.subjectId) : null;
    const draggable = local.group === 'priority' && local.status !== 'done';
    return '<div class="task' + (t.done ? ' done' : '') + '" data-id="' + U.attr(t.id) + '"' + (draggable ? ' draggable="true"' : '') + '>' +
      (draggable ? '<span class="drag-handle" title="Drag to reorder or change priority">' + ui.icon('grip', 16) + '</span>' : '') +
      '<input type="checkbox" class="task-check" data-act="toggle" data-id="' + U.attr(t.id) + '"' + (t.done ? ' checked' : '') + '>' +
      (color ? '<span class="due-strip" style="background:' + color + ';width:4px;flex:0 0 4px;border-radius:3px;min-height:26px"></span>' : '') +
      '<div style="flex:1;min-width:0">' +
      '<div class="task-title" data-act="edit" data-id="' + U.attr(t.id) + '" style="cursor:pointer">' + U.esc(t.title) + '</div>' +
      '<div class="task-meta">' +
      (t.subjectId ? store.subjectChip(t.subjectId) : '') +
      (t.due ? '<span class="pill ' + toneCls + '">' + U.esc(info.label) + '</span>' : '<span class="pill">no date</span>') +
      (t.group ? '<span class="small muted">' + U.esc(t.group) + '</span>' : '') +
      (t.notes ? '<span class="small muted">· ' + U.esc(t.notes.length > 60 ? t.notes.slice(0, 60) + '…' : t.notes) + '</span>' : '') +
      '</div></div>' +
      '<button class="badge ' + p.cls + '" data-act="set-prio" data-id="' + U.attr(t.id) + '" title="' + U.attr(p.label + ' — click to change priority') + '">' + p.short + '</button>' +
      '<div class="item-actions">' +
      (!t.done
        ? '<span class="bump">' +
          '<button class="btn btn-sm btn-ghost" data-act="bump" data-what="today" data-id="' + U.attr(t.id) + '" title="Move to today">Today</button>' +
          '<button class="btn btn-sm btn-ghost" data-act="bump" data-what="tomorrow" data-id="' + U.attr(t.id) + '" title="Move to tomorrow">+1d</button>' +
          '<button class="btn btn-sm btn-ghost" data-act="bump" data-what="week" data-id="' + U.attr(t.id) + '" title="Move to next week">+1w</button>' +
          (t.due ? '<button class="btn btn-sm btn-ghost" data-act="bump" data-what="clear" data-id="' + U.attr(t.id) + '" title="Remove the due date">✕</button>' : '') +
          '</span>'
        : '') +
      '<button class="icon-btn" title="Edit" data-act="edit" data-id="' + U.attr(t.id) + '">' + ui.icon('edit', 16) + '</button>' +
      '<button class="icon-btn danger" title="Delete" data-act="del" data-id="' + U.attr(t.id) + '">' + ui.icon('trash', 16) + '</button>' +
      '</div></div>';
  }

  function render(root) {
    const all = store.list('tasks');
    const filtered = sortList(all.filter(matches));
    const open = store.openTasks();
    const html = [];

    html.push('<div class="quick-add">' +
      '<input class="input" id="tkTitle" placeholder="Add a to-do… press Enter" style="flex:1">' +
      '<select class="select" id="tkPrio" style="width:150px">' + U.PRIORITIES.map((p) => '<option value="' + p.id + '"' + (p.id === 2 ? ' selected' : '') + '>' + U.esc(p.label) + '</option>').join('') + '</select>' +
      '<input class="input" type="date" id="tkDue" style="width:150px" title="Due date — optional, leave blank if it has no deadline">' +
      '<select class="select" id="tkSubject" style="width:180px"><option value="">No class</option>' + SB.views.schedule.subjectOptions('') + '</select>' +
      '<input class="input" id="tkGroup" placeholder="List (e.g. School)" style="width:150px" value="' + U.attr(SB.views.tasks.lastGroup || '') + '">' +
      '<button class="btn btn-primary" data-act="quickadd">' + ui.icon('plus', 15) + 'Add</button>' +
      '</div>');

    html.push('<div class="toolbar">' +
      '<div class="seg">' +
      '<button class="' + (local.status === 'active' ? 'active' : '') + '" data-act="status" data-v="active">Active ' + open.length + '</button>' +
      '<button class="' + (local.status === 'done' ? 'active' : '') + '" data-act="status" data-v="done">Done</button>' +
      '<button class="' + (local.status === 'all' ? 'active' : '') + '" data-act="status" data-v="all">All</button>' +
      '</div>' +
      '<select class="select" id="tkGroupBy" style="width:170px">' +
      [['priority', 'Group: priority'], ['due', 'Group: due date'], ['list', 'Group: list'], ['none', 'No grouping']]
        .map((o) => '<option value="' + o[0] + '"' + (local.group === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
      '</select>' +
      '<div class="search">' + ui.icon('search', 16) + '<input class="input" id="tkSearch" placeholder="Search to-dos" value="' + U.attr(local.q) + '"></div>' +
      '<div class="spacer"></div>' +
      '<span class="small muted">' + filtered.length + ' shown · ' + U.plural(open.filter((t) => Number(t.priority) === 1).length, 'urgent item') + '</span>' +
      '</div>');

    /* horizon chips: Today / This week / This month / Later / No date / All */
    const base = all.filter(baseMatches);
    const counts = {};
    HORIZONS.forEach((h) => { counts[h.id] = h.id === 'all' ? base.length : base.filter((t) => inHorizon(t, h.id)).length; });
    html.push('<div class="row-wrap" style="margin:-6px 0 14px">' +
      '<div class="chips">' + HORIZONS.map((h) =>
        '<button class="chip chip-toggle' + (local.horizon === h.id ? ' on' : '') + '" data-act="horizon" data-v="' + h.id + '" title="' + U.attr(h.tip) + '">' +
        U.esc(h.label) + '<span class="chip-num">' + counts[h.id] + '</span></button>').join('') + '</div>' +
      (counts.nodate && local.horizon !== 'nodate' && local.horizon !== 'all'
        ? '<span class="small muted" style="margin-left:4px">' + U.plural(counts.nodate, 'item') + ' without a date</span>' +
          '<button class="btn btn-sm btn-ghost" data-act="horizon" data-v="nodate">Show them</button>'
        : '') +
      '</div>');

    if (!all.length) {
      html.push('<div class="empty"><strong>No to-dos yet</strong>Unlike a plain checklist, every to-do here has a priority — so P1 urgent things always sit at the top.' +
        '<br><button class="btn btn-primary" data-act="new" style="margin-top:12px">Add your first to-do</button></div>');
      root.innerHTML = html.join('');
      bind(root);
      return;
    }
    if (!filtered.length) {
      const msg = local.horizon === 'today' ? 'Nothing due today — you are clear.'
        : local.horizon === 'week' ? 'Nothing left to do in the next 7 days.'
        : local.horizon === 'month' ? 'Nothing left to do this month.'
        : local.horizon === 'nodate' ? 'Every to-do has a date on it.'
        : 'Nothing matches this view.';
      html.push('<div class="empty"><strong>' + U.esc(msg) + '</strong>' +
        (local.horizon !== 'all' ? '<button class="btn btn-sm" data-act="horizon" data-v="all" style="margin-top:10px">See all ' + counts.all + ' to-dos</button>' : '') +
        '<br><button class="btn btn-sm btn-primary" data-act="new" style="margin-top:10px">Add a to-do</button></div>');
      root.innerHTML = html.join('');
      bind(root);
      return;
    }

    if (local.group === 'priority') {
      U.PRIORITIES.forEach((p) => {
        const items = filtered.filter((t) => Number(t.priority) === p.id);
        html.push('<section class="prio-group" data-prio="' + p.id + '">' +
          '<div class="prio-head"><span class="prio-bar" style="background:' + p.color + '"></span><h3>' + U.esc(p.label) + '</h3>' +
          '<span class="count">' + items.length + '</span>' +
          '<div class="spacer"></div>' +
          '<button class="btn btn-sm btn-ghost" data-act="add-prio" data-v="' + p.id + '">' + ui.icon('plus', 13) + 'Add to ' + p.short + '</button></div>' +
          '<div class="task-drop" data-prio="' + p.id + '" style="display:flex;flex-direction:column;gap:8px">' +
          (items.length ? items.map(rowHTML).join('') : '<p class="small muted" style="padding:2px 0 4px">Nothing here — drop a to-do in, or press “Add to ' + p.short + '”.</p>') +
          '</div></section>');
      });
      html.push('<p class="small muted">Drag the handle to reorder — drop a to-do into another priority group to change its priority in one move.</p>');
    } else if (local.group === 'due') {
      const buckets = [
        { id: 'overdue', label: 'Overdue' },
        { id: 'today', label: 'Today' },
        { id: 'week', label: 'This week' },
        { id: 'month', label: 'This month' },
        { id: 'later', label: 'Later' },
        { id: 'nodate', label: 'No date' }
      ].map((b) => ({ label: b.label, items: filtered.filter((t) => horizonOf(t) === b.id) })).filter((b) => b.items.length);
      buckets.forEach((b) => {
        html.push('<section class="prio-group"><div class="prio-head"><h3>' + U.esc(b.label) + '</h3><span class="count">' + b.items.length + '</span></div>' +
          '<div style="display:flex;flex-direction:column;gap:8px">' + b.items.map(rowHTML).join('') + '</div></section>');
      });
    } else if (local.group === 'list') {
      const m = U.groupBy(filtered, (t) => t.group || 'Ungrouped');
      Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0])).forEach(([name, items]) => {
        html.push('<section class="prio-group"><div class="prio-head"><h3>' + U.esc(name) + '</h3><span class="count">' + items.length + '</span></div>' +
          '<div style="display:flex;flex-direction:column;gap:8px">' + items.map(rowHTML).join('') + '</div></section>');
      });
    } else {
      html.push('<div style="display:flex;flex-direction:column;gap:8px">' + filtered.map(rowHTML).join('') + '</div>');
    }

    root.innerHTML = html.join('');
    bind(root);
  }

  function bind(root) {
    const search = root.querySelector('#tkSearch');
    if (search) search.addEventListener('input', U.debounce(() => { local.q = search.value; SB.app.render(true); }, 200));
    ['tkGroupBy'].forEach((id) => {
      const el = root.querySelector('#' + id);
      if (!el) return;
      el.addEventListener('change', () => {
        if (id === 'tkGroupBy') local.group = el.value;
        SB.app.render();
      });
    });
    const title = root.querySelector('#tkTitle');
    if (title) title.addEventListener('keydown', (e) => { if (e.key === 'Enter') quickAdd(root); });

    U.on(root, 'click', '[data-act]', (e, el) => {
      const id = el.dataset.id;
      switch (el.dataset.act) {
        case 'status': local.status = el.dataset.v; SB.app.render(); break;
        case 'horizon': local.horizon = el.dataset.v; SB.app.render(); break;
        case 'quickadd': quickAdd(root); break;
        case 'new': newTask(); break;
        case 'edit': edit(el.dataset.id); break;
        case 'del': ui.deleteWithUndo('tasks', el.dataset.id, (store.task(el.dataset.id) || {}).title); break;
        case 'add-prio': newTask({ priority: Number(el.dataset.v) }); break;
        case 'bump': bump(el.dataset.id, el.dataset.what); break;
        case 'set-prio': {
          const t = store.task(id);
          if (!t) return;
          ui.pick({
            title: 'Priority for “' + t.title + '”',
            options: U.PRIORITIES.map((p) => ({ id: p.id, label: p.label, color: p.color }))
          }).then((v) => {
            if (v == null) return;
            const t2 = store.task(id);
            if (!t2) return;
            t2.priority = Number(v);
            t2.order = store.nextOrder(v);
            store.commit('priority');
            SB.app.toast('Moved to ' + U.priority(v).short + '.');
          });
          break;
        }
      }
    });
    U.on(root, 'change', '[data-act="toggle"]', (e, el) => setDone(el.dataset.id, el.checked));

    /* drag & drop (priority grouping only) */
    const containers = U.qsa('.task-drop', root);
    containers.forEach((c) => {
      c.addEventListener('dragover', (e) => {
        e.preventDefault();
        const over = e.target.closest('.task');
        U.qsa('.task', root).forEach((t) => t.classList.remove('drop-target'));
        if (over && over.dataset.id !== dragId) over.classList.add('drop-target');
        else if (!over) c.style.outline = '2px dashed var(--accent)';
      });
      c.addEventListener('dragleave', () => { c.style.outline = ''; });
      c.addEventListener('drop', (e) => {
        e.preventDefault();
        c.style.outline = '';
        const over = e.target.closest('.task');
        U.qsa('.task', root).forEach((t) => t.classList.remove('drop-target'));
        reorder(dragId, over ? over.dataset.id : null, Number(c.dataset.prio));
      });
    });
    U.on(root, 'dragstart', '.task', (e, el) => {
      dragId = el.dataset.id;
      el.classList.add('dragging');
      try { e.dataTransfer.setData('text/plain', dragId); e.dataTransfer.effectAllowed = 'move'; } catch (err) { /* ignore */ }
    });
    U.on(root, 'dragend', '.task', (e, el) => {
      el.classList.remove('dragging');
      U.qsa('.task', root).forEach((t) => t.classList.remove('drop-target'));
      dragId = null;
    });
  }

  function quickAdd(root) {
    const input = root.querySelector('#tkTitle');
    const title = input.value.trim();
    if (!title) { SB.app.toast('Type what you need to do.', { type: 'err' }); return; }
    const priority = Number(root.querySelector('#tkPrio').value);
    const group = root.querySelector('#tkGroup').value.trim();
    SB.views.tasks.lastGroup = group;
    const item = {
      id: U.uid('task'), title: title, priority: priority,
      due: root.querySelector('#tkDue').value || '',
      subjectId: root.querySelector('#tkSubject').value || '',
      group: group, notes: '', done: false,
      createdAt: new Date().toISOString(), completedAt: null,
      order: store.nextOrder(priority)
    };
    const moved = focusAfterAdd(item);   /* make sure it is visible in the current horizon */
    store.add('tasks', item);
    input.value = '';
    input.focus();
    SB.app.toast('Added to ' + U.priority(priority).short + (moved ? ' — showing “' + moved + '” so you can see it' : '') + '.');
  }

  function setDone(id, done) {
    const t = store.task(id);
    if (!t) return;
    t.done = !!done;
    t.completedAt = done ? new Date().toISOString() : null;
    store.commit('task-done');
    if (done) SB.app.toast('Done ✔', { actionLabel: 'Undo', onAction: () => setDone(id, false) });
  }

  /** One-click rescheduling — no dialog needed. */
  function bump(id, what) {
    const t = store.task(id);
    if (!t) return;
    const previous = t.due || '';
    const labels = { today: 'today', tomorrow: 'tomorrow', week: 'next week', clear: 'no date' };
    if (what === 'today') t.due = U.todayISO();
    else if (what === 'tomorrow') t.due = U.toISO(U.addDays(new Date(), 1));
    else if (what === 'week') t.due = U.toISO(U.addDays(new Date(), 7));
    else t.due = '';
    store.commit('bump');
    ui.toast('“' + t.title + '” → ' + labels[what], {
      actionLabel: 'Undo',
      onAction: function () { const live = store.task(id); if (live) { live.due = previous; store.commit('bump-undo'); } }
    });
  }

  /** Drop `id` before `beforeId` (or at the end) inside priority `prio`. */
  function reorder(id, beforeId, prio) {
    const t = store.task(id);
    if (!t) return;
    const affected = new Set([Number(t.priority) || 3, prio]);
    t.priority = prio;
    t.order = 0;
    const group = U.sortBy(store.list('tasks').filter((x) => Number(x.priority) === prio && x.id !== id), (x) => Number(x.order) || 0);
    const idx = beforeId ? group.findIndex((x) => x.id === beforeId) : group.length;
    group.splice(idx < 0 ? group.length : idx, 0, t);
    group.forEach((x, i) => { x.order = i + 1; });
    affected.forEach((p) => {
      U.sortBy(store.list('tasks').filter((x) => Number(x.priority) === p), (x) => Number(x.order) || 0)
        .forEach((x, i) => { x.order = i + 1; });
    });
    store.commit('reorder');
  }

  function newTask(preset) {
    /* no due date by default — plenty of to-dos have no deadline */
    openEditor(Object.assign({ title: '', priority: 2, due: '', subjectId: '', group: '', notes: '', done: false }, preset || {}), null);
  }

  function edit(id) {
    const t = store.task(id);
    if (t) openEditor(t, t);
  }

  function openEditor(values, existing) {
    const fields = [
      { name: 'title', label: 'To-do', type: 'text', required: true, span: 2, placeholder: 'e.g. Ask Mr. Lau about question 18' },
      { name: 'priority', label: 'Priority', type: 'priority', span: 2, value: 2 },
      { name: 'due', label: 'Due date (optional)', type: 'date', hint: 'Leave blank if it has no deadline — it will sort to the bottom.' },
      { name: 'subjectId', label: 'Class', type: 'select', options: [{ value: '', label: 'No class' }].concat(store.list('subjects').map((s) => ({ value: s.id, label: s.name }))) },
      { name: 'group', label: 'List', type: 'text', placeholder: 'e.g. School, Personal' },
      { name: 'done', label: 'Completed', type: 'checkbox' },
      { name: 'notes', label: 'Notes', type: 'textarea', span: 2, rows: 2 }
    ];
    ui.openForm({
      title: existing ? 'Edit to-do' : 'New to-do',
      fields: fields, values: values,
      submitLabel: existing ? 'Save' : 'Add to-do',
      deleteLabel: existing ? 'Delete' : null,
      onDelete: existing ? () => ui.deleteWithUndo('tasks', existing.id, existing.title) : null,
      onSubmit: function (vals) {
        const data = Object.assign({}, vals);
        if (data.done && (!existing || !existing.done)) data.completedAt = new Date().toISOString();
        if (!data.done) data.completedAt = null;
        if (existing) store.update('tasks', existing.id, data);
        else {
          const item = Object.assign({ id: U.uid('task'), notes: '', createdAt: new Date().toISOString(), order: store.nextOrder(data.priority) }, data);
          const moved = focusAfterAdd(item);
          store.add('tasks', item);
          SB.app.toast('To-do added.' + (moved ? ' Showing “' + moved + '” so you can see it.' : ''));
          return;
        }
        SB.app.toast('Saved.');
      }
    });
  }

  SB.views.tasks = {
    id: 'tasks', label: 'To-dos', icon: 'tasks', title: 'To-do list with priorities',
    render: render, setDone: setDone, toggle: (id) => setDone(id, !(store.task(id) || {}).done),
    newTask: newTask, edit: edit, lastGroup: '',
    /** Jump here with a particular horizon selected (used by the dashboard). */
    show: function (horizon) { if (horizon) local.horizon = horizon; SB.app.go('tasks'); },
    subtitle: function () {
      const open = store.openTasks();
      const stats = store.stats();
      return stats.openTasksToday + ' to do today or overdue · ' + open.length + ' open in total · P1–P4';
    }
  };
})();
