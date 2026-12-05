/* StudyFlow — Today dashboard */
(function () {
  'use strict';
  const U = SB.util, ui = SB.ui, store = SB.store, C = SB.charts;
  SB.views = SB.views || {};

  const V = {};

  function greeting(name) {
    const h = new Date().getHours();
    const base = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    return base + (name ? ', ' + name : '') + '!';
  }

  /** Everything scheduled today — classes and activities — with live "now" detection. */
  function todayAgenda() {
    const term = store.activeTerm();
    const now = new Date();
    const day = now.getDay();
    const mins = now.getHours() * 60 + now.getMinutes();
    const iso = U.todayISO();
    const rows = store.meetingsForDay(day, term ? term.id : null, iso).map((m) => {
      const s = store.subject(m.subjectId);
      const start = U.parseHM(m.start), end = U.parseHM(m.end);
      return {
        kind: 'class', id: m.id,
        title: s ? s.name : 'Class',
        meta: [s && s.teacher, m.location || (s && s.room)].filter(Boolean).join(' · ') || 'No room set',
        color: store.subjectColor(m.subjectId),
        start: m.start, end: m.end,
        state: mins >= start && mins < end ? 'now' : (mins >= end ? 'past' : 'next')
      };
    });
    store.activitiesForDay(day, term ? term.id : null, iso).forEach((a) => {
      const start = U.parseHM(a.start), end = U.parseHM(a.end);
      rows.push({
        kind: 'activity', id: a.id,
        title: a.title,
        meta: [(a.kind || 'Activity'), a.location].filter(Boolean).join(' · '),
        color: store.activityColor(a),
        start: a.start, end: a.end,
        state: mins >= start && mins < end ? 'now' : (mins >= end ? 'past' : 'next')
      });
    });
    return U.sortBy(rows, (r) => U.parseHM(r.start));
  }

  /** Merged "what is coming up" feed: assignments + exams. */
  function dueFeed(limit) {
    const today = U.todayISO();
    const rows = [];
    store.list('assignments').forEach((a) => {
      if (a.status === 'done') return;
      if (!a.due) return;
      if (a.due < U.toISO(U.addDays(new Date(), -14))) return;
      rows.push({ kind: 'assignment', id: a.id, title: a.title, date: a.due, time: a.dueTime, subjectId: a.subjectId, priority: a.priority, progress: store.assignmentProgress(a), past: a.due < today });
    });
    store.list('exams').forEach((e) => {
      if (!e.date || e.date < U.toISO(U.addDays(new Date(), -7))) return;
      rows.push({ kind: 'exam', id: e.id, title: e.title, date: e.date, time: e.time, subjectId: e.subjectId, kindLabel: (U.EXAM_KINDS.filter((k) => k.id === e.kind)[0] || {}).label || 'Exam' });
    });
    rows.sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
    return limit ? rows.slice(0, limit) : rows;
  }

  function statCard(icon, value, label) {
    return '<div class="stat"><div class="stat-icon">' + ui.icon(icon, 19) + '</div>' +
      '<div><div class="stat-value">' + U.esc(value) + '</div><div class="stat-label">' + U.esc(label) + '</div></div></div>';
  }

  function onboarding() {
    return '<div class="card" style="margin-bottom:16px">' +
      '<div class="card-title"><h3>Welcome to StudyFlow 👋</h3><div class="card-actions"><button class="btn btn-sm" data-act="dismiss-onboard">Hide</button></div></div>' +
      '<p class="small muted" style="margin-bottom:14px">Three quick steps and you are set up. Everything is saved on this computer automatically — no account, nothing to install.</p>' +
      '<div class="onboard">' +
      '<div class="onboard-step"><div class="num">1</div><h4>Add your classes &amp; activities</h4><p>Classes for lessons, activities for the rest of your week — clubs, sport, tutoring, work. Give each one its days and it repeats on your timetable.</p><button class="btn btn-sm btn-soft" data-act="go-classes" style="margin-top:10px">Add a class</button><button class="btn btn-sm btn-ghost" data-act="go-activities" style="margin-top:10px">Add an activity</button></div>' +
      '<div class="onboard-step"><div class="num">2</div><h4>Add work &amp; priorities</h4><p>Assignments, homework, exams and to-dos — with a priority on every task, plus due dates and a checklist.</p><button class="btn btn-sm btn-soft" data-act="new-assignment" style="margin-top:10px">Add an assignment</button></div>' +
      '<div class="onboard-step"><div class="num">3</div><h4>Track your study time</h4><p>Press start on the focus timer, pick the subject you are studying, and StudyFlow keeps today and this week totals for you.</p><button class="btn btn-sm btn-soft" data-act="go-timer" style="margin-top:10px">Open focus timer</button></div>' +
      '</div>' +
      '<div class="divider"></div>' +
      '<div class="row-wrap"><span class="small muted">In a hurry? Load a ready-made sample term to look around:</span>' +
      '<button class="btn btn-sm" data-act="load-sample">Load sample data</button>' +
      '<button class="btn btn-sm btn-ghost" data-act="tour">Take the 1-minute tour</button></div>' +
      '</div>';
  }

  V.render = function (root) {
    const s = store.settings();
    const stats = store.stats();
    const term = store.activeTerm();
    const agenda = todayAgenda();
    const week = stats.weekRange;
    const html = [];

    const today = U.todayISO();
    const dueToday = dueFeed().filter((r) => r.date === today).length;
    const overdue = store.overdueAssignments().length;

    let sub = U.fmtDateLong(today) + ' · ' + (term ? term.name : 'no term yet');
    if (overdue) sub += ' · ' + U.plural(overdue, 'item') + ' overdue';
    else if (dueToday) sub += ' · ' + U.plural(dueToday, 'item') + ' due today';
    else sub += ' · nothing due today 🎉';

    html.push('<div class="greeting"><h2>' + U.esc(greeting(s.name)) + '</h2><p>' + U.esc(sub) + '</p></div>');

    if (!s.onboarded) html.push(onboarding());

    /* first run on the notification-ready (localhost) version */
    const hosted = location.protocol === 'http:' || location.protocol === 'https:';
    if (hosted && store.countItems().total === 0) {
      html.push('<div class="card" style="margin-bottom:16px;border-color:var(--accent-line)">' +
        '<div class="card-title"><h3>Bring your data across</h3><div class="card-actions small muted">' + U.esc(location.host) + '</div></div>' +
        '<p class="small" style="margin-bottom:8px">This is the notification-ready version. Browser data is tied to the address, so it starts empty even though the old local-file version still has your work.</p>' +
        '<ol class="small muted" style="margin:0 0 12px 18px;padding:0">' +
        '<li>Open <strong>Open StudyFlow (local file).bat</strong> (the old version).</li>' +
        '<li>Go to <strong>Settings → Your data → Export backup</strong>.</li>' +
        '<li>Come back here and press <strong>Import backup</strong>.</li>' +
        '</ol>' +
        '<div class="row-wrap">' +
        '<button class="btn btn-primary btn-sm" data-act="migrate-import">' + ui.icon('upload', 14) + 'Import backup</button>' +
        '<button class="btn btn-sm" data-act="load-sample">Load sample data</button>' +
        '<span class="small muted">New here? Just add a class — this card disappears once you have data.</span>' +
        '</div></div>');
    }

    /* deadline reminder strip */
    const rem = s.reminder || { enabled: true, hours: 48 };
    const soon = rem.enabled ? store.dueSoon(Number(rem.hours) || 48) : [];
    if (soon.length) {
      const hours = Number(rem.hours) || 48;
      html.push('<div class="card" style="margin-bottom:16px;border-color:var(--accent-line);background:var(--accent-soft)">' +
        '<div class="row" style="gap:12px;align-items:flex-start">' +
        '<div class="stat-icon" style="background:var(--surface)">' + ui.icon('bell', 18) + '</div>' +
        '<div style="flex:1;min-width:0">' +
        '<div style="font-weight:650">' + U.esc(store.reminderHeadline(soon, hours)) + '</div>' +
        '<div class="small muted" style="margin-top:3px">' +
        soon.slice(0, 3).map(function (i) { return U.esc(i.title) + ' — ' + U.esc(i.label); }).join(' · ') +
        (soon.length > 3 ? ' · …' : '') + '</div></div>' +
        '<button class="btn btn-sm" data-act="go-calendar">What\'s due</button>' +
        '</div></div>');
    }

    /* stat row */
    html.push('<div class="stat-row">' +
      statCard('timer', U.fmtMinutes(stats.todayMinutes), 'Studied today · goal ' + U.fmtMinutes(s.goalDaily)) +
      statCard('clock', U.fmtMinutes(stats.weekMinutes), 'Studied this week') +
      statCard('assignments', String(stats.dueNext7), stats.dueNext7 ? 'Due in the next 7 days' : 'Nothing due in the next 7 days') +
      statCard('exams', String(stats.overdue), 'Overdue items') +
      statCard('tasks', String(stats.openTasks), 'Open to-dos · ' + stats.p1Tasks + ' urgent') +
      '</div>');

    /* what to do first — ranked, no AI needed */
    const ranked = SB.insights.rank(3);
    const freeMin = SB.insights.freeMinutesToday();
    html.push('<section class="card" style="margin-bottom:16px">' +
      '<div class="card-title"><h3>Do this first</h3>' +
      '<div class="card-actions">' +
      '<span class="small muted" style="margin-right:6px">from your deadlines, priorities and the time you have left</span>' +
      '<button class="btn btn-sm" data-act="copy-ai" title="Copy a brief of your week to paste into any AI chat">' + ui.icon('copy', 14) + 'Copy my week for an AI</button>' +
      '</div></div>');
    if (!ranked.length) {
      html.push('<div class="empty"><strong>Nothing pending</strong>Every assignment, exam and to-do is done. Enjoy it — or get ahead on next week.' +
        '<br><button class="btn btn-sm" data-act="go-assignments" style="margin-top:10px">Open Work</button></div>');
    } else {
      html.push('<div class="small muted" style="margin:-4px 0 10px">' +
        (freeMin > 0
          ? 'About ' + U.esc(U.fmtMinutes(freeMin)) + ' of free time left today after your classes and activities.'
          : 'No free time left today — the top of this list is what to pick up next.') + '</div>');
      ranked.forEach((r, i) => {
        html.push('<div class="focus-row">' +
          '<span class="focus-rank" title="rank ' + (i + 1) + ' of your pending items (score ' + r.score + ' — deadline pressure + priority + effort, worked out from your own data)">' + (i + 1) + '</span>' +
          '<span class="due-strip" style="background:' + r.color + '"></span>' +
          '<div style="flex:1;min-width:0">' +
          '<div class="row-wrap" style="gap:8px"><strong style="font-size:.94rem">' + U.esc(r.title) + '</strong>' +
          '<span class="pill">' + U.esc(r.label) + '</span>' +
          (r.subjectId ? store.subjectChip(r.subjectId) : '') + '</div>' +
          '<div class="small muted" style="margin-top:3px">' + U.esc(r.reasons.slice(0, 4).join(' · ')) + '</div>' +
          '</div>' +
          '<div class="row" style="gap:4px">' +
          (r.kind !== 'task'
            ? '<button class="btn btn-sm" data-act="focus-start" data-kind="' + r.kind + '" data-id="' + U.attr(r.id) + '" title="Start the focus timer on this">' + ui.icon('timer', 14) + (r.kind === 'exam' ? 'Revise' : 'Start') + '</button>'
            : '') +
          '<button class="btn btn-sm btn-ghost" data-act="focus-open" data-kind="' + r.kind + '" data-id="' + U.attr(r.id) + '">Open</button>' +
          '<button class="btn btn-sm btn-ghost" data-act="focus-done" data-kind="' + r.kind + '" data-id="' + U.attr(r.id) + '">Done</button>' +
          '</div></div>');
      });
    }
    html.push('</section>');

    html.push('<div class="bento">');

    /* today's schedule: classes + activities */
    html.push('<section class="card span-2"><div class="card-title"><h3>Today\'s schedule</h3>' +
      '<div class="card-actions"><button class="btn btn-sm btn-ghost" data-act="go-schedule">Timetable' + ui.icon('arrowRight', 14) + '</button></div></div>');
    if (!agenda.length) {
      html.push('<div class="empty"><strong>Nothing scheduled today</strong>' +
        (store.list('subjects').length || store.list('activities').length ? 'Enjoy the free day — or use it to get ahead.' : 'Add a class, or an activity like a club or practice, and it will show up here on the right days.') +
        '<br><button class="btn btn-sm btn-primary" data-act="go-classes">Add a class</button>' +
        '<button class="btn btn-sm" data-act="new-activity" style="margin-left:8px">Add an activity</button></div>');
    } else {
      agenda.forEach((c) => {
        html.push('<div class="class-line ' + (c.state === 'now' ? 'now' : c.state === 'past' ? 'past' : '') + '">' +
          '<div class="class-time">' + U.esc(U.fmtTimeRange(c.start, c.end)) + '</div>' +
          '<div class="due-strip" style="background:' + c.color + '"></div>' +
          '<div style="flex:1;min-width:0">' +
          '<div class="class-name">' + U.esc(c.title) +
          (c.kind === 'activity' ? ' <span class="pill">activity</span>' : '') +
          (c.state === 'now' ? ' <span class="pill pill-due-soon">now</span>' : '') + '</div>' +
          '<div class="class-meta">' + U.esc(c.meta) + '</div>' +
          '</div>' +
          '<button class="icon-btn" title="' + (c.kind === 'activity' ? 'Edit activity' : 'Edit class') + '" data-act="' + (c.kind === 'activity' ? 'edit-activity' : 'edit-subject') + '" data-id="' + U.attr(c.id) + '">' + ui.icon('edit', 16) + '</button>' +
          '</div>');
      });
      html.push('<div class="row" style="margin-top:12px"><button class="btn btn-sm" data-act="go-schedule">See full week</button>' +
        '<button class="btn btn-sm btn-ghost" data-act="new-meeting">Add a class time</button>' +
        '<button class="btn btn-sm btn-ghost" data-act="new-activity">Add an activity</button></div>');
    }
    html.push('</section>');

    /* weekly study ring */
    const pct = s.goalWeekly > 0 ? Math.min(1, stats.weekMinutes / s.goalWeekly) : 0;
    html.push('<section class="card"><div class="card-label" style="margin-bottom:10px">Study time</div>' +
      '<div class="ring-wrap">' + C.ring({ value: stats.weekMinutes, max: s.goalWeekly || 1, size: 108, stroke: 10, color: 'var(--accent)', label: Math.round(pct * 100) + '%', caption: 'of weekly goal' }) +
      '<div><div style="font-size:1.3rem;font-weight:650">' + U.esc(U.fmtMinutes(stats.weekMinutes)) + '</div>' +
      '<div class="small muted">this week</div>' +
      '<div class="small" style="margin-top:8px">Today: <strong>' + U.esc(U.fmtMinutes(stats.todayMinutes)) + '</strong> / ' + U.esc(U.fmtMinutes(s.goalDaily)) + '</div>' +
      '</div></div>' +
      '<div class="divider"></div>' +
      '<div class="card-label" style="margin-bottom:6px">Subject you are on now</div>' +
      '<div class="row"><select class="select" id="dashSubject" style="flex:1">' + subjectOptions(store.state.timer.subjectId) + '</select>' +
      '<button class="btn btn-primary" data-act="dash-start">' + ui.icon(store.state.timer.running ? 'pause' : 'play', 15) + (store.state.timer.running ? 'Running' : 'Start') + '</button></div>' +
      '</section>');

    /* due soon */
    const feed = dueFeed(9);
    html.push('<section class="card span-2"><div class="card-title"><h3>Coming up</h3>' +
      '<div class="card-actions"><button class="btn btn-sm" data-act="new-assignment">' + ui.icon('plus', 14) + 'Assignment</button>' +
      '<button class="btn btn-sm" data-act="go-assignments">View all' + ui.icon('arrowRight', 14) + '</button></div></div>');
    if (!feed.length) {
      html.push('<div class="empty"><strong>Nothing on the horizon</strong>Add your first assignment or exam and it will appear here with a countdown.<br><button class="btn btn-sm btn-primary" data-act="new-assignment">Add an assignment</button></div>');
    } else {
      feed.forEach((r) => {
        const color = store.subjectColor(r.subjectId);
        const info = U.dueInfo(r.date, r.time);
        const toneCls = info.tone === 'overdue' ? 'pill-overdue' : (info.tone === 'today' || info.tone === 'soon') ? 'pill-due-soon' : 'pill';
        html.push('<div class="due-item" data-act="open-' + r.kind + '" data-id="' + U.attr(r.id) + '">' +
          '<div class="due-strip" style="background:' + color + '"></div>' +
          '<div style="flex:1;min-width:0">' +
          '<div class="due-title">' + U.esc(r.title) + '</div>' +
          '<div class="due-sub">' + U.esc(store.subjectName(r.subjectId)) + ' · ' + U.esc(r.kind === 'exam' ? r.kindLabel : U.typeLabel(store.assignment(r.id) ? store.assignment(r.id).type : '')) +
          (r.kind === 'assignment' && r.progress ? ' · ' + r.progress + '% done' : '') + '</div>' +
          '</div>' +
          '<div style="text-align:right"><span class="pill ' + toneCls + '">' + U.esc(info.label) + '</span>' +
          '<div class="small muted" style="margin-top:4px">' + U.esc(U.fmtDateShort(r.date)) + '</div></div>' +
          '</div>');
      });
    }
    html.push('</section>');

    /* priority tasks */
    /* only what is actually for today (plus anything overdue) */
    const openAll = store.openTasks();
    const todaysTasks = U.sortBy(openAll.filter((t) => t.due && t.due <= today), (t) => Number(t.priority) || 3).slice(0, 6);
    const elsewhere = openAll.length - todaysTasks.length;
    html.push('<section class="card"><div class="card-title"><h3>Today\'s to-dos</h3>' +
      '<div class="card-actions"><button class="btn btn-sm btn-ghost" data-act="go-tasks">All' + ui.icon('arrowRight', 14) + '</button></div></div>');
    if (!todaysTasks.length) {
      html.push('<div class="empty"><strong>Nothing due today</strong>' +
        (elsewhere ? U.plural(elsewhere, 'to-do') + ' sitting later in the week or with no date.' : 'No open to-dos at all.') +
        '<br><button class="btn btn-sm" data-act="go-tasks" style="margin-top:10px">See all to-dos</button>' +
        '<button class="btn btn-sm btn-primary" data-act="new-task" style="margin-top:10px;margin-left:8px">Add one</button></div>');
    } else {
      todaysTasks.forEach((t) => {
        const p = U.priority(t.priority);
        html.push('<div class="row" style="padding:7px 0;border-bottom:1px dashed var(--line)">' +
          '<input type="checkbox" class="task-check" data-act="toggle-task" data-id="' + U.attr(t.id) + '" style="width:17px;height:17px">' +
          '<div style="flex:1;min-width:0"><div style="font-size:.9rem;font-weight:550">' + U.esc(t.title) + '</div>' +
          '<div class="small muted">' + (t.due ? U.esc(U.dueInfo(t.due).label) : 'No due date') + '</div></div>' +
          '<span class="badge ' + p.cls + '">' + p.short + '</span></div>');
      });
      html.push('<div class="row" style="margin-top:10px"><button class="btn btn-sm" data-act="new-task">' + ui.icon('plus', 14) + 'Add to-do</button></div>');
    }
    html.push('</section>');

    /* week bars */
    const weekSessions = stats.weekSessions;
    const bars = week.map((iso) => {
      const d = U.fromISO(iso);
      const mins = U.sum(weekSessions.filter((x) => (x.endedAt || x.startedAt || '').slice(0, 10) === iso), (x) => Number(x.minutes) || 0);
      return { label: U.fmtDateMed(iso), short: U.DOW_MIN[d.getDay()], value: mins, today: iso === today };
    });
    const bySubject = store.minutesBySubject(stats.weekSessions);
    const subjRows = U.sortBy(Array.from(bySubject.entries()).map(([sid, mins]) => ({
      name: sid === 'none' ? 'No subject' : store.subjectName(sid), value: mins, color: store.subjectColor(sid)
    })), (r) => r.value, 'desc');
    html.push('<section class="card span-2"><div class="card-title"><h3>This week\'s study pattern</h3>' +
      '<div class="card-actions"><button class="btn btn-sm btn-ghost" data-act="go-timer">Timer' + ui.icon('arrowRight', 14) + '</button></div></div>' +
      '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px">' +
      '<div>' + C.bars(bars, { format: U.fmtMinutes }) + '</div>' +
      '<div><div class="card-label" style="margin-bottom:6px">By subject</div>' + C.hBars(subjRows.slice(0, 5), { format: U.fmtMinutes }) + '</div>' +
      '</div></section>');

    /* exams */
    const exams = store.upcomingExams(30).slice(0, 5);
    html.push('<section class="card"><div class="card-title"><h3>Exam countdown</h3>' +
      '<div class="card-actions"><button class="btn btn-sm btn-ghost" data-act="go-exams">All' + ui.icon('arrowRight', 14) + '</button></div></div>');
    if (!exams.length) {
      html.push('<div class="empty"><strong>No exams yet</strong>Quizzes, tests and finals all live here with a countdown.<br><button class="btn btn-sm btn-primary" data-act="new-exam">Add an exam</button></div>');
    } else {
      exams.forEach((e) => {
        const d = U.diffDays(today, e.date);
        const color = store.subjectColor(e.subjectId);
        html.push('<div class="due-item" data-act="open-exam" data-id="' + U.attr(e.id) + '">' +
          '<div class="due-strip" style="background:' + color + '"></div>' +
          '<div style="flex:1;min-width:0"><div class="due-title">' + U.esc(e.title) + '</div>' +
          '<div class="due-sub">' + U.esc(store.subjectName(e.subjectId)) + ' · ' + U.esc(U.fmtDateMed(e.date)) + (e.time ? ' · ' + U.esc(U.fmtTime(e.time)) : '') + '</div></div>' +
          '<div style="text-align:right"><div class="due-strong">' + (d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : d + ' days') + '</div>' +
          '<div class="small muted">' + U.esc(store.examProgress(e) + '% revised') + '</div></div></div>');
      });
    }
    html.push('</section>');

    html.push('</div>'); /* /bento */
    root.innerHTML = html.join('');

    /* ---- events ---- */
    U.on(root, 'click', '[data-act]', (e, el) => {
      const act = el.dataset.act, id = el.dataset.id;
      switch (act) {
        case 'go-schedule': SB.app.go('schedule'); break;
        case 'go-assignments': SB.app.go('assignments'); break;
        case 'go-tasks': SB.views.tasks.show('all'); break;
        case 'go-calendar': SB.app.go('calendar'); break;
        case 'go-exams': SB.app.go('exams'); break;
        case 'go-timer': SB.app.go('timer'); break;
        case 'go-classes': SB.app.go('classes'); break;
        case 'go-activities': SB.app.go('activities'); break;
        case 'copy-ai': SB.insights.copyForAI(); break;
        case 'focus-start':
          if (el.dataset.kind === 'exam') SB.views.timer.startFor(null, el.dataset.id);
          else SB.views.timer.startFor(el.dataset.id);
          break;
        case 'focus-open':
          if (el.dataset.kind === 'assignment') SB.views.assignments.edit(el.dataset.id);
          else if (el.dataset.kind === 'exam') SB.views.exams.edit(el.dataset.id);
          else SB.views.tasks.edit(el.dataset.id);
          break;
        case 'focus-done': SB.insights.markDone(el.dataset.kind, el.dataset.id); break;
        case 'new-assignment': SB.app.newItem('assignment'); break;
        case 'new-task': SB.app.newItem('task'); break;
        case 'new-exam': SB.app.newItem('exam'); break;
        case 'new-meeting': SB.app.newItem('meeting'); break;
        case 'load-sample':
          ui.confirm({
            title: 'Load the sample term?',
            message: 'This replaces everything you have entered with a ready-made example term. Your current data is snapshotted first, and you can restore it from Settings → Your data.',
            confirmLabel: 'Load sample'
          }).then(function (ok) {
            if (!ok) return;
            store.loadSample();
            SB.app.toast('Sample term loaded — explore, then clear it in Settings.');
          });
          break;
        case 'migrate-import': importBackupFile(); break;
        case 'dismiss-onboard': store.setSetting('onboarded', true); break;
        case 'tour': tour(); break;
        case 'edit-subject': SB.views.classes.editSubject(id); break;
        case 'edit-activity': SB.views.activities.edit(id); break;
        case 'new-activity': SB.views.activities.newActivity(); break;
        case 'open-assignment': SB.views.assignments.edit(id); break;
        case 'open-exam': SB.views.exams.edit(id); break;
        case 'dash-start': {
          const sel = root.querySelector('#dashSubject');
          if (sel) store.state.timer.subjectId = sel.value || null;
          SB.views.timer.toggleFromAnywhere();
          break;
        }
      }
    });
    U.on(root, 'change', '[data-act="toggle-task"]', (e, el) => {
      SB.views.tasks.setDone(el.dataset.id, el.checked);
    });
  };

  function subjectOptions(selected) {
    const subs = U.sortBy(store.list('subjects'), (s) => s.name);
    let out = '<option value="">— pick a subject —</option>';
    subs.forEach((s) => {
      out += '<option value="' + U.attr(s.id) + '"' + (s.id === selected ? ' selected' : '') + '>' + U.esc(s.name) + '</option>';
    });
    return out;
  }

  /** Pick a backup file from the dashboard and import it. */
  function importBackupFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';
    input.addEventListener('change', function () {
      const f = input.files && input.files[0];
      if (!f) return;
      U.readTextFile(f).then(function (text) {
        store.importObject(JSON.parse(text));
        SB.app.toast('Backup imported — your classes, work and study time are back.');
        input.remove();
      }).catch(function (err) {
        SB.app.toast('Could not read that file: ' + err.message, { type: 'err', ms: 6000 });
      });
    });
    document.body.appendChild(input);
    input.click();
  }

  function tour() {
    const body = U.h('div', { class: 'list' }, [
      U.h('p', { class: 'small', text: 'StudyFlow is built around five screens. You can reach any of them from the menu on the left.' }),
      U.h('div', { class: 'card' }, [
        U.h('div', { class: 'setting-row' }, [U.h('span', { html: SB.ui.icon('today') }), U.h('div', { class: 'setting-text' }, [U.h('div', { class: 'setting-name', text: 'Today' }), U.h('div', { class: 'setting-desc', text: 'Your day at a glance: classes and activities, what is due, priorities and study totals.' })])]),
        U.h('div', { class: 'setting-row' }, [U.h('span', { html: SB.ui.icon('calendar') }), U.h('div', { class: 'setting-text' }, [U.h('div', { class: 'setting-name', text: 'Calendar' }), U.h('div', { class: 'setting-desc', text: 'A month of everything: classes, activities, homework, exams and to-dos — with filter chips to switch each on or off.' })])]),
        U.h('div', { class: 'setting-row' }, [U.h('span', { html: SB.ui.icon('activities') }), U.h('div', { class: 'setting-text' }, [U.h('div', { class: 'setting-name', text: 'Activities' }), U.h('div', { class: 'setting-desc', text: 'Everything that is not a lesson: clubs, sport, music, tutoring, work. Academic or non-academic, repeating on your timetable.' })])]),
        U.h('div', { class: 'setting-row' }, [U.h('span', { html: SB.ui.icon('assignments') }), U.h('div', { class: 'setting-text' }, [U.h('div', { class: 'setting-name', text: 'Work' }), U.h('div', { class: 'setting-desc', text: 'Unlimited assignments, homework and study items. Every one is colour-coded by class.' })])]),
        U.h('div', { class: 'setting-row' }, [U.h('span', { html: SB.ui.icon('tasks') }), U.h('div', { class: 'setting-text' }, [U.h('div', { class: 'setting-name', text: 'To-dos' }), U.h('div', { class: 'setting-desc', text: 'A checklist that also has priorities (P1–P4) and due dates.' })])]),
        U.h('div', { class: 'setting-row' }, [U.h('span', { html: SB.ui.icon('timer') }), U.h('div', { class: 'setting-text' }, [U.h('div', { class: 'setting-name', text: 'Focus timer' }), U.h('div', { class: 'setting-desc', text: 'Start, pick the subject you are working on, and every minute is logged.' })])]),
        U.h('div', { class: 'setting-row' }, [U.h('span', { html: SB.ui.icon('schedule') }), U.h('div', { class: 'setting-text' }, [U.h('div', { class: 'setting-name', text: 'Timetable' }), U.h('div', { class: 'setting-desc', text: 'The weekly grid of classes and activities, for the term you picked.' })])]),
        U.h('div', { class: 'setting-row' }, [U.h('span', { html: SB.ui.icon('classes') }), U.h('div', { class: 'setting-text' }, [U.h('div', { class: 'setting-name', text: 'Classes' }), U.h('div', { class: 'setting-desc', text: 'The classes themselves: colour, teacher, room, and the days and date range they repeat.' })])])
      ]),
      U.h('p', { class: 'small muted', text: 'Shortcuts: press N to add something, Ctrl+B to hide the menu, Esc to close a window.' })
    ]);
    SB.ui.modal({ title: '1-minute tour', body: body, footer: false });
  }

  V.onboarding = onboarding;
  SB.views.dashboard = {
    id: 'dashboard', label: 'Today', icon: 'today', title: 'Today',
    render: V.render,
    subtitle: function () { const t = store.activeTerm(); return t ? t.name + (t.start && t.end ? ' · ' + U.fmtWeekRange(t.start, t.end) : '') : 'Set up your term in Settings'; }
  };
})();
