/* StudyFlow — activities: academic and non-academic commitments */
(function () {
  'use strict';
  const U = SB.util, ui = SB.ui, store = SB.store;
  SB.views = SB.views || {};

  const local = { q: '', category: 'all', when: 'active' };

  const KINDS = {
    academic: ['Study group', 'Tutoring', 'Extra class', 'Lab session', 'Revision session', 'Project meeting', 'Mentoring'],
    nonacademic: ['Club', 'Sport / training', 'Music lesson', 'Part-time job', 'Volunteering', 'Appointment', 'Performance', 'Other']
  };

  function matches(a) {
    if (local.category !== 'all' && a.category !== local.category) return false;
    if (local.when === 'active' && store.repeatEnded(a)) return false;
    if (local.when === 'ended' && !store.repeatEnded(a)) return false;
    if (local.q) {
      const hay = (a.title + ' ' + (a.kind || '') + ' ' + (a.location || '') + ' ' + (a.notes || '') + ' ' + store.subjectName(a.subjectId)).toLowerCase();
      if (hay.indexOf(local.q.toLowerCase()) < 0) return false;
    }
    return true;
  }

  function cardHTML(a) {
    const color = store.activityColor(a);
    const cat = store.activityCategory(a.category);
    const ended = store.repeatEnded(a);
    const days = (a.days || []).slice().sort().map((d) => U.DOW_SHORT[d]).join(', ');
    const once = a.repeatMode === 'once';
    return '<article class="subject-card">' +
      '<div class="subject-top" style="background:' + color + (ended ? ';opacity:.45' : '') + '"></div>' +
      '<div class="subject-inner">' +
      '<div class="row" style="align-items:flex-start">' +
      '<div style="flex:1;min-width:0">' +
      '<div class="subject-name">' + U.esc(a.title) + '</div>' +
      '<div class="item-meta" style="margin-top:6px">' +
      '<span class="chip" style="' + U.chipStyle(color) + '"><i class="chip-dot" style="background:' + color + '"></i>' + U.esc(cat.label) + '</span>' +
      (a.kind ? '<span class="pill">' + U.esc(a.kind) + '</span>' : '') +
      (once ? '<span class="pill">one-time</span>' : '') +
      (a.subjectId ? store.subjectChip(a.subjectId) : '') +
      (ended ? '<span class="pill pill-overdue">ended</span>' : '') +
      '</div></div>' +
      '<button class="icon-btn" title="Edit activity" data-act="edit" data-id="' + U.attr(a.id) + '">' + ui.icon('edit', 16) + '</button>' +
      '<button class="icon-btn danger" title="Delete activity" data-act="del" data-id="' + U.attr(a.id) + '">' + ui.icon('trash', 16) + '</button>' +
      '</div>' +
      '<div class="divider" style="margin:11px 0"></div>' +
      '<div class="met-line">' + ui.icon('clock', 14) + '<span style="flex:1">' +
      (once ? 'Once · ' + U.esc(a.onDate ? U.fmtDateMed(a.onDate) : 'no date') : (days || 'No days set')) +
      ' · ' + U.esc(U.fmtTimeRange(a.start, a.end)) + '</span></div>' +
      (a.location ? '<div class="met-line">' + ui.icon('classes', 14) + '<span style="flex:1">' + U.esc(a.location) + '</span></div>' : '') +
      '<div class="met-line">' + ui.icon('calendar', 14) + '<span style="flex:1">' + U.esc(store.describeRange(a)) + '</span></div>' +
      (a.notes ? '<p class="small muted" style="margin-top:8px">' + U.esc(a.notes) + '</p>' : '') +
      '</div></article>';
  }

  function render(root) {
    const all = store.list('activities');
    const shown = all.filter(matches);
    const html = [];

    html.push('<div class="toolbar">' +
      '<div class="search">' + ui.icon('search', 16) + '<input class="input" id="actSearch" placeholder="Search activities" value="' + U.attr(local.q) + '"></div>' +
      '<div class="chips" id="actCats">' +
      [['all', 'All', null]].concat(store.ACTIVITY_CATEGORIES.map((c) => [c.id, c.label, c.color])).map((c) =>
        '<button class="chip chip-toggle' + (local.category === c[0] ? ' on' : '') + '" data-act="cat" data-v="' + c[0] + '"' +
        (c[2] ? ' style="--chip:' + c[2] + '"' : '') + '>' +
        (c[2] ? '<i class="chip-dot" style="background:' + c[2] + '"></i>' : '') + U.esc(c[1]) + '</button>').join('') +
      '</div>' +
      '<div class="seg">' +
      '<button class="' + (local.when === 'active' ? 'active' : '') + '" data-act="when" data-v="active">Running</button>' +
      '<button class="' + (local.when === 'ended' ? 'active' : '') + '" data-act="when" data-v="ended">Ended</button>' +
      '<button class="' + (local.when === 'all' ? 'active' : '') + '" data-act="when" data-v="all">All</button>' +
      '</div>' +
      '<div class="spacer"></div>' +
      '<span class="small muted">' + shown.length + ' of ' + all.length + '</span>' +
      '<button class="btn btn-primary btn-sm" data-act="new">' + ui.icon('plus', 14) + 'Add activity</button>' +
      '</div>');

    if (!all.length) {
      html.push('<div class="empty"><strong>No activities yet</strong>Activities are the things that are not classes or homework — clubs, sport, music lessons, tutoring, a part-time job, volunteering, appointments. Put them on your timetable and calendar so you can see your real week.' +
        '<br><button class="btn btn-primary" data-act="new" style="margin-top:12px">Add your first activity</button></div>');
    } else if (!shown.length) {
      html.push('<div class="empty"><strong>Nothing matches</strong>Try another filter or clear the search.</div>');
    } else {
      store.ACTIVITY_CATEGORIES.forEach((c) => {
        const items = shown.filter((a) => a.category === c.id);
        if (!items.length) return;
        html.push('<section class="prio-group"><div class="prio-head">' +
          '<span class="prio-bar" style="background:' + c.color + '"></span>' +
          '<h3>' + U.esc(c.label) + ' activities</h3><span class="count">' + items.length + '</span>' +
          '<div class="spacer"></div><span class="tiny muted">' + U.esc(c.desc) + '</span></div>' +
          '<div class="subject-grid">' + items.map(cardHTML).join('') + '</div></section>');
      });
    }

    root.innerHTML = html.join('');

    const search = root.querySelector('#actSearch');
    if (search) search.addEventListener('input', U.debounce(() => { local.q = search.value; SB.app.render(true); }, 200));

    U.on(root, 'click', '[data-act]', (e, el) => {
      const id = el.dataset.id;
      switch (el.dataset.act) {
        case 'cat': local.category = el.dataset.v; SB.app.render(); break;
        case 'when': local.when = el.dataset.v; SB.app.render(); break;
        case 'new': editor(null); break;
        case 'edit': editor(store.activity(id)); break;
        case 'del': ui.deleteWithUndo('activities', id, (store.activity(id) || {}).title); break;
      }
    });
  }

  function editor(existing) {
    const terms = store.list('terms');
    const subjects = U.sortBy(store.list('subjects'), (s) => s.name);
    const term = store.activeTerm();
    const termRangeText = term && term.start && term.end
      ? 'Follows ' + term.name + ': ' + U.fmtDateShort(term.start) + ' – ' + U.fmtDateShort(term.end) + '.'
      : 'This term has no dates, so it would repeat without an end — set the term dates, or choose “Only between these dates”.';
    const values = existing || {
      title: '', category: 'nonacademic', kind: '', subjectId: '', days: [3],
      start: '16:00', end: '17:00', location: '', notes: '',
      repeatMode: 'once', onDate: U.todayISO(), from: '', to: '', termId: (term || {}).id || null
    };
    const fields = [
      { name: 'title', label: 'Activity name', type: 'text', required: true, span: 2, placeholder: 'e.g. Robotics Club' },
      { name: 'category', label: 'Type of activity', type: 'seg', required: true, span: 2, value: 'nonacademic',
        options: store.ACTIVITY_CATEGORIES.map((c) => ({ value: c.id, label: c.label })),
        hint: 'Academic: study groups, tutoring, extra classes, labs. Non-academic: clubs, sport, music, work, volunteering.' },
      { name: 'kind', label: 'Kind (optional)', type: 'text', span: 2, placeholder: 'e.g. Club, Sport, Study group, Part-time job', hint: 'Free text — it just helps you scan the list.' },
      { name: 'subjectId', label: 'Linked class (optional)', type: 'select', span: 2,
        options: [{ value: '', label: 'No class — use the activity colour' }].concat(subjects.map((s) => ({ value: s.id, label: s.name }))),
        hint: 'Link an academic activity to a class and it borrows that class colour.' },
      { name: 'repeatMode', label: 'Does it happen once, or repeat?', type: 'select', span: 2, options: [
        { value: 'once', label: 'Just once, on one date' },
        { value: 'term', label: 'Repeats every week for the whole term' },
        { value: 'dates', label: 'Repeats every week between two dates' }
      ], hint: 'Most one-off things — a single club meeting, an appointment, a concert — are "just once".' },
      { name: 'onDate', label: 'Date', type: 'date', span: 2, hint: 'Shows on your timetable, calendar and Today list for that date only.' + (termRangeText ? ' Repeating instead? ' + termRangeText : '') },
      { name: 'days', label: 'Happens on', type: 'days', span: 2, hint: 'Pick every day this repeats.' },
      { name: 'start', label: 'Starts', type: 'time', required: true },
      { name: 'end', label: 'Ends', type: 'time', required: true },
      { name: 'location', label: 'Where', type: 'text', span: 2, placeholder: 'e.g. Workshop 2, Sports field, Online' },
      { name: 'from', label: 'From (custom only)', type: 'date' },
      { name: 'to', label: 'Until (custom only)', type: 'date', hint: 'Leave empty to keep it running.' },
      { name: 'notes', label: 'Notes', type: 'textarea', span: 2, rows: 2, placeholder: 'Anything to remember (optional)' }
    ];

    ui.openForm({
      title: existing ? 'Edit activity' : 'New activity',
      wide: true,
      fields: fields,
      values: values,
      submitLabel: existing ? 'Save activity' : 'Add activity',
      deleteLabel: existing ? 'Delete activity' : null,
      onDelete: existing ? () => ui.deleteWithUndo('activities', existing.id, existing.title) : null,
      afterRender: function (body) {
        const mode = body.querySelector('#f_repeatMode');
        const onceWrap = body.querySelector('#f_onDate') ? body.querySelector('#f_onDate').closest('.field') : null;
        const daysWrap = body.querySelector('#f_days') ? body.querySelector('#f_days').closest('.field') : null;
        const fromWrap = body.querySelector('#f_from') ? body.querySelector('#f_from').closest('.field') : null;
        const toWrap = body.querySelector('#f_to') ? body.querySelector('#f_to').closest('.field') : null;
        function sync() {
          const once = mode.value === 'once';
          const custom = mode.value === 'dates';
          if (onceWrap) onceWrap.style.display = once ? '' : 'none';
          if (daysWrap) daysWrap.style.display = once ? 'none' : '';
          if (fromWrap) fromWrap.style.display = custom ? '' : 'none';
          if (toWrap) toWrap.style.display = custom ? '' : 'none';
        }
        if (mode) { mode.addEventListener('change', sync); sync(); }
      },
      onSubmit: function (vals) {
        if (U.parseHM(vals.end) <= U.parseHM(vals.start)) { ui.toast('The end time must be after the start time.', { type: 'err' }); return false; }
        if (vals.repeatMode === 'once') {
          if (!vals.onDate) { ui.toast('Pick the date of the one-off activity.', { type: 'err' }); return false; }
        } else if (!(vals.days || []).length) {
          ui.toast('Pick at least one day it happens on.', { type: 'err' });
          return false;
        } else if (vals.repeatMode === 'dates') {
          if (!vals.from && !vals.to) { ui.toast('Give the custom range a start and/or end date, or switch to repeating all term.', { type: 'err' }); return false; }
          if (vals.from && vals.to && vals.to < vals.from) { ui.toast('The “until” date must come after the “from” date.', { type: 'err' }); return false; }
        }
        const once = vals.repeatMode === 'once';
        const data = Object.assign({}, vals, {
          termId: (existing && existing.termId) || (store.activeTerm() || {}).id || null,
          /* a one-off still keeps a day, derived from its date, so switching it to
             "repeats" later starts from the right weekday */
          days: once ? [U.fromISO(vals.onDate).getDay()] : (vals.days || []),
          onDate: once ? vals.onDate : '',
          from: vals.repeatMode === 'dates' ? (vals.from || '') : '',
          to: vals.repeatMode === 'dates' ? (vals.to || '') : ''
        });
        if (existing) { store.update('activities', existing.id, data); SB.app.toast('Activity saved.'); }
        else { store.add('activities', Object.assign({ id: U.uid('act') }, data)); SB.app.toast('Activity added to your week.'); }
      }
    });
  }

  SB.views.activities = {
    id: 'activities', label: 'Activities', icon: 'activities', title: 'Activities', render: render,
    newActivity: () => editor(null),
    edit: (id) => editor(store.activity(id)),
    subtitle: function () {
      const list = store.list('activities');
      if (!list.length) return 'Clubs, sport, tutoring, work — everything that is not a class';
      const ac = list.filter((a) => a.category === 'academic').length;
      const non = list.filter((a) => a.category === 'nonacademic').length;
      return ac + ' academic · ' + non + ' non-academic · shown on your timetable and calendar';
    }
  };
})();
