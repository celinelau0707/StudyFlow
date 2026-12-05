/* StudyFlow — month calendar of everything that is due */
(function () {
  'use strict';
  const U = SB.util, ui = SB.ui, store = SB.store;
  SB.views = SB.views || {};

  const local = {
    cursor: U.toISO(new Date(new Date().getFullYear(), new Date().getMonth(), 1)),
    selected: U.todayISO(),
    show: { assignments: true, exams: true, tasks: true, classes: true, activities: true }
  };

  function itemsOn(iso) {
    const out = [];
    if (!U.fromISO(iso)) return out;   /* nothing to list for an invalid date */
    if (local.show.assignments) {
      store.list('assignments').forEach((a) => {
        if (a.due === iso) out.push({ kind: 'assignment', id: a.id, title: a.title, color: store.subjectColor(a.subjectId), sub: U.typeLabel(a.type) + ' · ' + store.subjectName(a.subjectId), done: a.status === 'done', time: a.dueTime, priority: a.priority });
      });
    }
    if (local.show.exams) {
      store.list('exams').forEach((e) => {
        if (e.date === iso) out.push({ kind: 'exam', id: e.id, title: e.title, color: store.subjectColor(e.subjectId), sub: 'Exam · ' + store.subjectName(e.subjectId), time: e.time });
      });
    }
    if (local.show.tasks) {
      store.list('tasks').forEach((t) => {
        if (t.due === iso) out.push({ kind: 'task', id: t.id, title: t.title, color: t.subjectId ? store.subjectColor(t.subjectId) : 'var(--muted)', sub: 'To-do · ' + U.priority(t.priority).short, done: t.done, priority: t.priority });
      });
    }
    if (local.show.classes) {
      const dayIdx = U.fromISO(iso).getDay();
      const term = store.activeTerm();
      store.meetingsForDay(dayIdx, term ? term.id : null, iso).forEach((m) => {
        out.push({ kind: 'class', id: m.id, title: store.subjectName(m.subjectId), color: store.subjectColor(m.subjectId), sub: U.fmtTimeRange(m.start, m.end) + (m.location ? ' · ' + m.location : ''), time: m.start });
      });
    }
    if (local.show.activities) {
      const dayIdx = U.fromISO(iso).getDay();
      const term = store.activeTerm();
      store.activitiesForDay(dayIdx, term ? term.id : null, iso).forEach((a) => {
        out.push({
          kind: 'activity', id: a.id, title: a.title, color: store.activityColor(a),
          sub: 'Activity · ' + U.fmtTimeRange(a.start, a.end) + (a.location ? ' · ' + a.location : ''),
          time: a.start, activity: true
        });
      });
    }
    return out.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  }

  function render(root) {
    const s = store.settings();
    if (!U.fromISO(local.cursor)) local.cursor = U.toISO(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    if (!U.fromISO(local.selected)) local.selected = U.todayISO();
    const cur = U.fromISO(local.cursor);
    const first = U.startOfMonth(cur);
    const gridStart = U.startOfWeek(first, s.weekStart);
    const html = [];

    html.push('<div class="toolbar">' +
      '<div class="row"><button class="btn btn-sm" data-act="prev">' + ui.icon('chevron', 14).replace('M9 6l6 6-6 6', 'M15 6l-6 6 6 6') + '</button>' +
      '<button class="btn btn-sm" data-act="today">Today</button>' +
      '<button class="btn btn-sm" data-act="next">' + ui.icon('chevron', 14) + '</button></div>' +
      '<h2 style="font-size:1.1rem">' + U.esc(U.MON_LONG[cur.getMonth()] + ' ' + cur.getFullYear()) + '</h2>' +
      '<div class="spacer"></div>' +
      '<span class="tiny muted" style="margin-right:2px">Show</span>' +
      '<div class="chips">' +
      [
        ['classes', 'Classes', 'var(--accent)'],
        ['activities', 'Activities', store.ACTIVITY_CATEGORIES[0].color],
        ['assignments', 'Work', '#B4654A'],
        ['exams', 'Exams', '#A65A62'],
        ['tasks', 'To-dos', '#5E7C8A']
      ].map((f) => '<button class="chip chip-toggle' + (local.show[f[0]] ? ' on' : '') + '" data-filter="' + f[0] + '" style="--chip:' + f[2] + '" title="Show or hide ' + f[1] + '">' +
        '<i class="chip-dot" style="background:' + f[2] + '"></i>' + f[1] + '</button>').join('') +
      '</div>' +
      '<button class="btn btn-sm btn-ghost" data-act="all-filters">All</button>' +
      '</div>');

    html.push('<div class="cal-panel"><div>');
    html.push('<div class="cal-head">');
    for (let i = 0; i < 7; i++) html.push('<div>' + U.esc(U.DOW_SHORT[(s.weekStart + i) % 7]) + '</div>');
    html.push('</div><div class="cal-grid">');
    const today = U.todayISO();
    for (let i = 0; i < 42; i++) {
      const d = U.addDays(gridStart, i);
      const iso = U.toISO(d);
      const items = itemsOn(iso);
      const outMonth = d.getMonth() !== cur.getMonth();
      html.push('<div class="cal-day' + (outMonth ? ' out' : '') + (iso === today ? ' today' : '') + (iso === local.selected ? ' selected' : '') + '" data-day="' + iso + '">' +
        '<div class="cal-num">' + d.getDate() + '</div>' +
        items.slice(0, 3).map((it) => '<div class="cal-chip" title="' + U.attr(it.title + ' — ' + it.sub + (it.time ? ' · ' + U.fmtTime(it.time) : '')) + '" style="background:' + U.hexA(it.color.indexOf('var') === 0 ? '#8a8175' : it.color, 0.16) + ';border-left-color:' + it.color + ';color:' + (it.color.indexOf('var') === 0 ? 'var(--ink-2)' : U.mix(it.color, '#000000', 0.42)) + (it.done ? ';opacity:.55;text-decoration:line-through' : '') + '">' +
          (it.kind === 'class' && it.time ? U.esc(U.fmtTime(it.time).replace(' ', '')) + ' ' : '') + U.esc(it.title) + '</div>').join('') +
        (items.length > 3 ? '<div class="cal-more">+' + (items.length - 3) + ' more</div>' : '') +
        '</div>');
    }
    html.push('</div></div>');

    /* day panel */
    const selItems = itemsOn(local.selected);
    html.push('<aside class="card">' +
      '<div class="card-title"><h3>' + U.esc(U.fmtDateLong(local.selected)) + '</h3></div>' +
      '<div class="row-wrap" style="margin-bottom:12px">' +
      '<button class="btn btn-sm" data-act="add" data-v="assignment">' + ui.icon('plus', 13) + 'Work</button>' +
      '<button class="btn btn-sm" data-act="add" data-v="task">' + ui.icon('plus', 13) + 'To-do</button>' +
      '<button class="btn btn-sm" data-act="add" data-v="exam">' + ui.icon('plus', 13) + 'Exam</button>' +
      '<button class="btn btn-sm" data-act="add" data-v="activity">' + ui.icon('plus', 13) + 'Activity</button>' +
      '</div>');
    if (!selItems.length) html.push('<p class="small muted">Nothing on this day.</p>');
    selItems.forEach((it) => {
      html.push('<div class="due-item" data-act="open" data-kind="' + it.kind + '" data-id="' + U.attr(it.id) + '">' +
        '<div class="due-strip" style="background:' + it.color + '"></div>' +
        '<div style="flex:1;min-width:0"><div class="due-title" style="' + (it.done ? 'text-decoration:line-through;opacity:.6' : '') + '">' + U.esc(it.title) + '</div>' +
        '<div class="due-sub">' + U.esc(it.sub) + (it.time ? ' · ' + U.esc(U.fmtTime(it.time)) : '') + '</div></div>' +
        (it.priority ? '<span class="badge ' + U.priority(it.priority).cls + '">' + U.priority(it.priority).short + '</span>' : '') +
        '</div>');
    });
    html.push('</aside></div>');

    root.innerHTML = html.join('');

    U.on(root, 'click', '[data-act]', (e, el) => {
      const act = el.dataset.act;
      if (act === 'prev' || act === 'next') {
        local.cursor = U.toISO(U.addMonths(cur, act === 'prev' ? -1 : 1));
        SB.app.render();
      } else if (act === 'today') {
        local.cursor = U.toISO(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
        local.selected = U.todayISO();
        SB.app.render();
      } else if (act === 'add') {
        const iso = local.selected;
        if (el.dataset.v === 'assignment') SB.views.assignments.newAssignment({ due: iso });
        if (el.dataset.v === 'task') SB.views.tasks.newTask({ due: iso });
        if (el.dataset.v === 'exam') SB.views.exams.newExam({ date: iso });
        if (el.dataset.v === 'activity') SB.views.activities.newActivity();
      } else if (act === 'open') {
        const kind = el.dataset.kind, id = el.dataset.id;
        if (kind === 'assignment') SB.views.assignments.edit(id);
        else if (kind === 'exam') SB.views.exams.edit(id);
        else if (kind === 'task') SB.views.tasks.toggle(id);
        else if (kind === 'class') SB.views.schedule.editMeeting(id);
        else if (kind === 'activity') SB.views.activities.edit(id);
      }
    });
    U.on(root, 'click', '.cal-day', (e, el) => {
      local.selected = el.dataset.day;
      if (e.target.closest('.cal-chip')) {
        const items = itemsOn(local.selected);
        if (items[0] && (items[0].kind === 'assignment' || items[0].kind === 'exam')) {
          if (items[0].kind === 'assignment') SB.views.assignments.edit(items[0].id);
          else SB.views.exams.edit(items[0].id);
          return;
        }
      }
      SB.app.render();
    });
    U.on(root, 'click', '[data-filter]', (e, el) => {
      const key = el.dataset.filter;
      local.show[key] = !local.show[key];
      SB.app.render();
    });
    U.on(root, 'click', '[data-act="all-filters"]', () => {
      Object.keys(local.show).forEach((k) => { local.show[k] = true; });
      SB.app.render();
    });
  }

  SB.views.calendar = {
    id: 'calendar', label: 'Calendar', icon: 'calendar', title: 'Calendar', render: render,
    subtitle: function () {
      const today = U.todayISO();
      const week = U.weekDates(today, store.settings().weekStart);
      const n = store.assignmentsDueBetween(week[0], week[6]).filter((a) => a.status !== 'done').length;
      return n + ' due this week · everything in one month view';
    }
  };
})();
