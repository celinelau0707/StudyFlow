/* StudyFlow — weekly timetable built from repeating class times */
(function () {
  'use strict';
  const U = SB.util, ui = SB.ui, store = SB.store;
  SB.views = SB.views || {};

  const V = { local: { weekOffset: 0, listMode: false, hours: 13 } };
  const PX_PER_HOUR = 62;

  function currentTermId() {
    const t = store.activeTerm();
    return t ? t.id : null;
  }

  function weekDates() {
    const base = U.addDays(new Date(), V.local.weekOffset * 7);
    return U.weekDates(U.toISO(base), store.settings().weekStart);
  }

  /** Lay out overlapping classes side by side. */
  function lanes(meetings) {
    const items = meetings.map((m) => ({ m: m, s: U.parseHM(m.start), e: Math.max(U.parseHM(m.end), U.parseHM(m.start) + 20) }));
    items.sort((a, b) => a.s - b.s || a.e - b.e);
    const clusters = [];
    let cur = null;
    items.forEach((it) => {
      if (cur && it.s < cur.end) { cur.items.push(it); cur.end = Math.max(cur.end, it.e); }
      else { cur = { items: [it], end: it.e }; clusters.push(cur); }
    });
    clusters.forEach((c) => {
      const laneEnds = [];
      c.items.forEach((it) => {
        let placed = false;
        for (let i = 0; i < laneEnds.length; i++) {
          if (laneEnds[i] <= it.s) { laneEnds[i] = it.e; it.lane = i; placed = true; break; }
        }
        if (!placed) { it.lane = laneEnds.length; laneEnds.push(it.e); }
      });
      c.lanes = Math.max(1, laneEnds.length);
    });
    const map = new Map();
    clusters.forEach((c) => c.items.forEach((it) => map.set(it.m.id, { lane: it.lane, lanes: c.lanes })));
    return map;
  }

  V.render = function (root) {
    const s = store.settings();
    const termId = V.local.termId === undefined ? currentTermId() : V.local.termId;
    const dates = weekDates();
    const days = s.showWeekends ? 7 : 5;
    const startMin = s.dayStart * 60, endMin = Math.max(s.dayEnd * 60, startMin + 60);
    const height = ((endMin - startMin) / 60) * PX_PER_HOUR;
    const today = U.todayISO();
    const term = termId ? store.term(termId) : store.activeTerm();
    const html = [];

    /* toolbar */
    html.push('<div class="toolbar">' +
      '<div class="row"><button class="btn btn-sm" data-act="prev">' + ui.icon('chevron', 14).replace('M9 6l6 6-6 6', 'M15 6l-6 6 6 6') + 'Prev</button>' +
      '<button class="btn btn-sm" data-act="thisweek">This week</button>' +
      '<button class="btn btn-sm" data-act="next">Next' + ui.icon('chevron', 14) + '</button></div>' +
      '<div class="muted small" style="min-width:190px">' + U.esc(U.fmtWeekRange(dates[0], dates[6])) + (V.local.weekOffset === 0 ? ' · this week' : '') + '</div>' +
      '<label class="check"><input type="checkbox" data-act="weekends"' + (s.showWeekends ? ' checked' : '') + '>Weekends</label>' +
      '<div class="spacer"></div>' +
      '<div class="seg"><button class="' + (!V.local.listMode ? 'active' : '') + '" data-act="mode-grid">Grid</button>' +
      '<button class="' + (V.local.listMode ? 'active' : '') + '" data-act="mode-list">List</button></div>' +
      '<button class="btn btn-sm btn-ghost" data-act="print">Print</button>' +
      '<button class="btn btn-primary btn-sm" data-act="add">' + ui.icon('plus', 14) + 'Class time</button>' +
      '</div>');

    if (term) {
      const outside = term.start && term.end && (dates[6] < term.start || dates[0] > term.end);
      html.push('<div class="row-wrap small muted" style="margin:-6px 0 12px"><span class="chip" style="background:var(--surface-3)">' + U.esc(term.name) + '</span>' +
        (term.start && term.end ? '<span>' + U.esc(U.fmtWeekRange(term.start, term.end)) + '</span>' : '') +
        (outside ? '<span class="pill pill-due-soon">This week is outside the term dates</span>' : '') + '</div>');
    }

    /* classes that are set to repeat, but not during the week on screen */
    const notThisWeek = store.list('meetings').filter((m) => (!termId || m.termId === termId) && !dates.some((iso) => store.repeatCovers(m, iso)))
      .map((m) => ({ item: m, label: store.subjectName(m.subjectId) }))
      .concat(store.list('activities').filter((a) => (!termId || a.termId === termId) && !dates.some((iso) => store.repeatCovers(a, iso)))
        .map((a) => ({ item: a, label: a.title + ' (activity)' })));
    if (notThisWeek.length && (store.list('subjects').length || store.list('activities').length)) {
      const names = U.uniq(notThisWeek.map((x) => x.label)).join(', ');
      const ranges = notThisWeek.map((x) => x.label + ' (' + store.describeRange(x.item) + ')').join(' · ');
      html.push('<div class="row-wrap small muted" style="margin:-8px 0 12px">' +
        '<span class="pill">' + notThisWeek.length + ' scheduled item' + (notThisWeek.length === 1 ? '' : 's') + ' outside its repeat dates this week</span>' +
        '<span title="' + U.attr(ranges) + '">' + U.esc(names) + '</span>' +
        '<button class="btn btn-sm btn-ghost" data-act="go-classes">Edit in Classes</button>' +
        '<button class="btn btn-sm btn-ghost" data-act="go-activities">Edit in Activities</button></div>');
    }

    if (!store.list('subjects').length) {
      html.push('<div class="empty"><strong>No classes yet</strong>Add a class, choose the days it repeats and its colour. It will then appear here every week for the whole term.<br>' +
        '<button class="btn btn-primary" data-act="add" style="margin-top:12px">Add your first class</button></div>');
      root.innerHTML = html.join('');
      bind(root);
      return;
    }

    if (V.local.listMode) {
      html.push('<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">');
      for (let i = 0; i < 7; i++) {
        const dayIdx = U.fromISO(dates[i]).getDay();
        const list = store.meetingsForDay(dayIdx, termId, dates[i]);
        const acts = store.activitiesForDay(dayIdx, termId, dates[i]);
        const isToday = dates[i] === today;
        html.push('<section class="card"' + (isToday ? ' style="border-color:var(--accent)"' : '') + '>' +
          '<div class="card-title"><h3>' + U.esc(U.DOW_LONG[dayIdx]) + '</h3>' +
          '<div class="card-actions small muted">' + U.esc(U.fmtDateShort(dates[i])) + (isToday ? ' <span class="pill pill-due-soon">today</span>' : '') + '</div></div>');
        if (!list.length && !acts.length) html.push('<p class="small muted">Nothing scheduled.</p>');
        list.forEach((m) => {
          const subj = store.subject(m.subjectId);
          const color = store.subjectColor(m.subjectId);
          html.push('<div class="met-line" style="align-items:flex-start;padding:7px 0;border-bottom:1px dashed var(--line);cursor:pointer" data-act="edit-meeting" data-id="' + U.attr(m.id) + '">' +
            '<span class="due-strip" style="background:' + color + ';min-height:30px"></span>' +
            '<span style="flex:1"><strong>' + U.esc(subj ? subj.name : 'Class') + '</strong><br>' +
            '<span class="small muted">' + U.esc(U.fmtTimeRange(m.start, m.end)) + (m.location ? ' · ' + U.esc(m.location) : '') + '</span></span></div>');
        });
        acts.forEach((a) => {
          const color = store.activityColor(a);
          html.push('<div class="met-line" style="align-items:flex-start;padding:7px 0;border-bottom:1px dashed var(--line);cursor:pointer" data-act="edit-activity" data-id="' + U.attr(a.id) + '">' +
            '<span class="due-strip" style="background:' + U.hexA(color, 0.35) + ';border:1px dashed ' + color + ';min-height:30px"></span>' +
            '<span style="flex:1"><strong>' + U.esc(a.title) + '</strong> <span class="tiny muted">activity</span><br>' +
            '<span class="small muted">' + U.esc(U.fmtTimeRange(a.start, a.end)) + (a.location ? ' · ' + U.esc(a.location) : '') + (a.kind ? ' · ' + U.esc(a.kind) : '') + '</span></span></div>');
        });
        html.push('</section>');
      }
      html.push('</div>');
      root.innerHTML = html.join('');
      bind(root);
      return;
    }

    /* grid */
    const cols = '58px repeat(' + days + ',minmax(0,1fr))';
    html.push('<div class="sch-grid" style="grid-template-columns:' + cols + '">');
    html.push('<div class="sch-corner"></div>');
    for (let i = 0; i < days; i++) {
      const d = U.fromISO(dates[i]);
      const dueCount = store.list('assignments').filter((a) => a.due === dates[i] && a.status !== 'done').length;
      html.push('<div class="sch-head' + (dates[i] === today ? ' today' : '') + '">' + U.esc(U.DOW_SHORT[d.getDay()]) +
        '<span class="sg-date">' + d.getDate() + (dueCount ? ' · ' + dueCount + ' due' : '') + '</span></div>');
    }
    html.push('<div class="sch-hours" style="height:' + height + 'px">');
    for (let h = s.dayStart; h <= s.dayEnd; h++) {
      html.push('<div class="sch-hour" style="top:' + ((h - s.dayStart) * PX_PER_HOUR) + 'px">' + U.esc(U.fmtTime(U.toHM(h * 60))) + '</div>');
    }
    html.push('</div>');
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    for (let i = 0; i < days; i++) {
      const dayIdx = U.fromISO(dates[i]).getDay();
      const list = store.meetingsForDay(dayIdx, termId, dates[i])
        .map((m) => ({ item: m, kind: 'class' }))
        .concat(store.activitiesForDay(dayIdx, termId, dates[i]).map((a) => ({ item: a, kind: 'activity' })));
      const laneMap = lanes(list.map((e) => e.item));
      html.push('<div class="sch-col' + (dates[i] === today ? ' today-col' : '') + '" style="height:' + height + 'px" data-day="' + dayIdx + '" data-iso="' + dates[i] + '">');
      list.forEach((entry) => {
        const m = entry.item;
        const isActivity = entry.kind === 'activity';
        const start = U.clamp(U.parseHM(m.start), startMin, endMin);
        const end = U.clamp(Math.max(U.parseHM(m.end), start + 20), startMin, endMin);
        const top = ((start - startMin) / 60) * PX_PER_HOUR;
        const hgt = Math.max(22, ((end - start) / 60) * PX_PER_HOUR - 3);
        const lane = laneMap.get(m.id) || { lane: 0, lanes: 1 };
        const width = 100 / lane.lanes;
        const color = isActivity ? store.activityColor(m) : store.subjectColor(m.subjectId);
        const subj = isActivity ? null : store.subject(m.subjectId);
        const label = isActivity ? m.title : (subj ? subj.name : 'Class');
        const sub = U.fmtTime(m.start) + (m.location ? ' · ' + m.location : '');
        html.push('<div class="sch-block' + (isActivity ? ' activity' : '') + '" data-act="' + (isActivity ? 'edit-activity' : 'edit-meeting') + '" data-id="' + U.attr(m.id) + '" ' +
          'title="' + U.attr(label + (isActivity ? ' (activity)' : '') + ' · ' + U.fmtTimeRange(m.start, m.end)) + '" ' +
          'style="top:' + top + 'px;height:' + hgt + 'px;left:calc(' + (lane.lane * width) + '% + 3px);width:calc(' + width + '% - 6px);' +
          'background:' + U.hexA(color, isActivity ? 0.1 : 0.16) + ';border-left:3px ' + (isActivity ? 'dashed' : 'solid') + ' ' + color + ';color:' + U.mix(color, '#000000', 0.42) + '">' +
          '<b>' + U.esc(label) + (isActivity ? ' <span class="act-tag">activity</span>' : '') + '</b>' +
          (hgt > 38 ? '<span>' + U.esc(sub) + '</span>' : '') +
          '</div>');
      });
      if (dates[i] === today && nowMin > startMin && nowMin < endMin) {
        html.push('<div class="now-line" style="top:' + (((nowMin - startMin) / 60) * PX_PER_HOUR) + 'px"></div>');
      }
      html.push('</div>');
    }
    html.push('</div>');
    html.push('<p class="small muted" style="margin-top:10px">Tip: click any empty space in the grid to add a class at that day and time. Click a coloured block to edit it.</p>');

    root.innerHTML = html.join('');
    bind(root);
  };

  function bind(root) {
    U.on(root, 'click', '[data-act]', (e, el) => {
      switch (el.dataset.act) {
        case 'prev': V.local.weekOffset--; SB.app.render(); break;
        case 'next': V.local.weekOffset++; SB.app.render(); break;
        case 'thisweek': V.local.weekOffset = 0; SB.app.render(); break;
        case 'mode-grid': V.local.listMode = false; SB.app.render(); break;
        case 'mode-list': V.local.listMode = true; SB.app.render(); break;
        case 'print': window.print(); break;
        case 'add': meetingForm(null, null); break;
        case 'edit-meeting': meetingForm(store.byId('meetings', el.dataset.id), null); break;
        case 'edit-activity': SB.views.activities.edit(el.dataset.id); break;
        case 'go-classes': SB.app.go('classes'); break;
        case 'go-activities': SB.app.go('activities'); break;
      }
    });
    U.on(root, 'change', '[data-act="weekends"]', (e, el) => {
      store.setSetting('showWeekends', el.checked);
    });
    U.on(root, 'click', '.sch-col', (e, col) => {
      if (e.target.closest('.sch-block')) return;
      const s = store.settings();
      const rect = col.getBoundingClientRect();
      const y = e.clientY - rect.top;
      const mins = s.dayStart * 60 + (y / PX_PER_HOUR) * 60;
      const snapped = Math.round(mins / 15) * 15;
      meetingForm(null, { days: [Number(col.dataset.day)], start: U.toHM(U.clamp(snapped, s.dayStart * 60, s.dayEnd * 60 - 60)), end: U.toHM(U.clamp(snapped + 60, s.dayStart * 60 + 60, s.dayEnd * 60)) });
    });
  }

  /** Add / edit a repeating class time. */
  function meetingForm(existing, preset) {
    const subjects = U.sortBy(store.list('subjects'), (s) => s.name);
    if (!subjects.length) {
      SB.app.toast('Add a class first — classes hold the name, colour and teacher.', { type: 'err' });
      SB.app.go('classes');
      return;
    }
    const terms = store.list('terms');
    const v = existing || Object.assign({ subjectId: subjects[0].id, termId: currentTermId() || (terms[0] && terms[0].id) || null, days: [1], start: '09:00', end: '10:00', location: '', repeatMode: 'term', from: '', to: '' }, preset || {});
    const term = store.term(v.termId) || store.activeTerm();
    const termRangeText = term && term.start && term.end
      ? 'Follows ' + term.name + ': ' + U.fmtDateShort(term.start) + ' – ' + U.fmtDateShort(term.end) + '.'
      : 'This term has no dates, so the class would repeat without an end. Set the term dates (Settings → Terms), or choose “Only between these dates”.';
    const fields = [
      { name: 'subjectId', label: 'Class', type: 'select', required: true, span: 2, options: subjects.map((s) => ({ value: s.id, label: s.name })) },
      { name: 'days', label: 'Repeats on', type: 'days', required: true, span: 2, hint: 'Pick every day this class happens.' },
      { name: 'start', label: 'Starts', type: 'time', required: true },
      { name: 'end', label: 'Ends', type: 'time', required: true },
      { name: 'location', label: 'Room / location', type: 'text', placeholder: 'e.g. Lab 3', span: 2 },
      { name: 'repeatMode', label: 'How long does it repeat?', type: 'select', span: 2, options: [
        { value: 'term', label: 'For the whole term' },
        { value: 'dates', label: 'Only between these dates' }
      ], hint: termRangeText },
      { name: 'from', label: 'Repeat from (custom only)', type: 'date', span: 1 },
      { name: 'to', label: 'Repeat until (custom only)', type: 'date', span: 1, hint: 'Leave “until” empty to keep it running.' }
    ];
    if (terms.length > 1) fields.splice(1, 0, { name: 'termId', label: 'Term', type: 'select', span: 2, options: terms.map((t) => ({ value: t.id, label: t.name })) });

    const changes = U.h('div', { class: 'small muted' }, ['Want the whole term at once? Add the class in Classes and set all its days there.']);
    ui.openForm({
      title: existing ? 'Edit class time' : 'Add class time',
      fields: fields,
      values: v,
      submitLabel: existing ? 'Save' : 'Add to timetable',
      extraFooter: [changes],
      deleteLabel: existing ? 'Delete this time' : null,
      onDelete: existing ? () => ui.deleteWithUndo('meetings', existing.id, 'class time') : null,
      onSubmit: function (values) {
        if (U.parseHM(values.end) <= U.parseHM(values.start)) { ui.toast('The end time must be after the start time.', { type: 'err' }); return false; }
        if (values.repeatMode === 'dates' && !values.from && !values.to) {
          ui.toast('Choose a start and/or end date, or switch back to “For the whole term”.', { type: 'err' });
          return false;
        }
        if (values.repeatMode === 'dates' && values.from && values.to && values.to < values.from) {
          ui.toast('The repeat end date must come after the start date.', { type: 'err' });
          return false;
        }
        if (existing) store.update('meetings', existing.id, values);
        else store.add('meetings', Object.assign({ id: U.uid('mtg') }, values));
        SB.app.toast(existing ? 'Class time updated.' : 'Added to your timetable.');
      },
      afterRender: function (body) {
        /* the two date boxes only matter for a custom range */
        const mode = body.querySelector('#f_repeatMode');
        const fromWrap = body.querySelector('#f_from') ? body.querySelector('#f_from').closest('.field') : null;
        const toWrap = body.querySelector('#f_to') ? body.querySelector('#f_to').closest('.field') : null;
        function sync() {
          const custom = mode.value === 'dates';
          if (fromWrap) fromWrap.style.display = custom ? '' : 'none';
          if (toWrap) toWrap.style.display = custom ? '' : 'none';
        }
        if (mode) { mode.addEventListener('change', sync); sync(); }
      }
    });
  }

  SB.views.schedule = {
    id: 'schedule', label: 'Timetable', icon: 'schedule', title: 'Timetable',
    render: V.render,
    newMeeting: (preset) => meetingForm(null, preset),
    editMeeting: (id) => meetingForm(store.byId('meetings', id), null),
    subjectOptions: function (selected) {
      return U.sortBy(store.list('subjects'), (s) => s.name).map((s) => ({
        value: s.id, label: s.name + (s.teacher ? ' · ' + s.teacher : '')
      })).map((o) => '<option value="' + U.attr(o.value) + '"' + (o.value === selected ? ' selected' : '') + '>' + U.esc(o.label) + '</option>').join('');
    },
    subtitle: function () {
      const t = store.activeTerm();
      return t ? 'Repeating classes for ' + t.name : 'Create a term in Settings to group your classes';
    }
  };
})();
