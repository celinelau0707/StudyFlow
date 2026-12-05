/* StudyFlow — tests, quizzes, midterms and finals */
(function () {
  'use strict';
  const U = SB.util, ui = SB.ui, store = SB.store;
  SB.views = SB.views || {};

  const local = { filter: 'upcoming', subjectId: '' };

  function kindLabel(id) { const k = U.EXAM_KINDS.filter((x) => x.id === id)[0]; return k ? k.label : 'Exam'; }

  function cardHTML(e) {
    const color = store.subjectColor(e.subjectId);
    const today = U.todayISO();
    const d = U.diffDays(today, e.date);
    const prog = store.examProgress(e);
    const topics = e.topics || [];
    const past = e.date && e.date < today;
    const countdown = !e.date ? 'No date' : d === 0 ? 'Today!' : d === 1 ? 'Tomorrow' : d > 0 ? d + ' days away' : (Math.abs(d) + ' days ago');
    return '<article class="item' + (past ? ' done' : '') + '" data-id="' + U.attr(e.id) + '">' +
      '<div class="item-strip" style="background:' + color + '"></div>' +
      '<div class="item-body">' +
      '<div class="item-top">' +
      '<div style="flex:1;min-width:0">' +
      '<div class="item-title" style="cursor:pointer" data-act="edit" data-id="' + U.attr(e.id) + '">' + U.esc(e.title) + '</div>' +
      '<div class="item-meta">' + store.subjectChip(e.subjectId) +
      '<span class="badge" style="background:' + U.hexA(color, 0.18) + ';color:' + U.mix(color, '#000000', 0.4) + '">' + U.esc(kindLabel(e.kind)) + '</span>' +
      '<span class="pill">' + U.esc(U.fmtDateMed(e.date) || 'no date') + (e.time ? ' · ' + U.esc(U.fmtTime(e.time)) : '') + '</span>' +
      (e.duration ? '<span class="pill">' + e.duration + ' min</span>' : '') +
      (e.location ? '<span class="pill">' + U.esc(e.location) + '</span>' : '') +
      (e.score ? '<span class="pill pill-done">Score ' + U.esc(e.score) + '</span>' : '') +
      '</div></div>' +
      '<div class="item-right">' +
      '<div class="due-strong" style="color:' + (past ? 'var(--muted)' : d <= 3 ? 'var(--danger)' : 'inherit') + '">' + U.esc(countdown) + '</div>' +
      '<div class="item-actions">' +
      '<button class="icon-btn" title="Study for this" data-act="focus" data-id="' + U.attr(e.id) + '">' + ui.icon('timer', 16) + '</button>' +
      '<button class="icon-btn" title="Edit" data-act="edit" data-id="' + U.attr(e.id) + '">' + ui.icon('edit', 16) + '</button>' +
      '<button class="icon-btn danger" title="Delete" data-act="del" data-id="' + U.attr(e.id) + '">' + ui.icon('trash', 16) + '</button>' +
      '</div></div></div>' +
      (topics.length
        ? '<div class="row" style="margin-top:10px;gap:10px">' +
        '<div class="progress-track" style="flex:1"><div class="progress-fill" style="width:' + prog + '%;background:' + color + '"></div></div>' +
        '<span class="small muted" style="white-space:nowrap">' + prog + '% revised · ' + topics.filter((t) => t.done).length + '/' + topics.length + '</span></div>' +
        '<div class="subtasks" style="margin-top:8px">' + topics.map((t) => '<label class="subtask' + (t.done ? ' done' : '') + '"><input type="checkbox" data-act="topic" data-id="' + U.attr(e.id) + '" data-topic="' + U.attr(t.id) + '"' + (t.done ? ' checked' : '') + '><span>' + U.esc(t.text) + '</span></label>').join('') + '</div>'
        : '') +
      (e.notes ? '<div class="item-note small">' + U.esc(e.notes) + '</div>' : '') +
      '</div></article>';
  }

  function render(root) {
    const all = store.list('exams');
    const today = U.todayISO();
    let list = all.filter((e) => {
      if (local.subjectId && e.subjectId !== local.subjectId) return false;
      if (local.filter === 'upcoming') return !e.date || e.date >= today;
      if (local.filter === 'past') return e.date && e.date < today;
      return true;
    });
    list = local.filter === 'past' ? U.sortBy(list, (e) => e.date, 'desc') : U.sortBy(list, (e) => e.date || '9999', 'asc');

    const html = [];
    html.push('<div class="toolbar">' +
      '<div class="seg">' +
      '<button class="' + (local.filter === 'upcoming' ? 'active' : '') + '" data-act="filter" data-v="upcoming">Upcoming</button>' +
      '<button class="' + (local.filter === 'past' ? 'active' : '') + '" data-act="filter" data-v="past">Past</button>' +
      '<button class="' + (local.filter === 'all' ? 'active' : '') + '" data-act="filter" data-v="all">All</button>' +
      '</div>' +
      '<select class="select" id="exSubject" style="width:180px"><option value="">All classes</option>' + SB.views.schedule.subjectOptions(local.subjectId) + '</select>' +
      '<div class="spacer"></div>' +
      '<span class="small muted">' + list.length + ' exam' + (list.length === 1 ? '' : 's') + '</span>' +
      '<button class="btn btn-primary btn-sm" data-act="new">' + ui.icon('plus', 14) + 'Add exam</button>' +
      '</div>');

    if (!all.length) {
      html.push('<div class="empty"><strong>No exams tracked yet</strong>Add quizzes, tests, midterms and finals. Each one gets a countdown and a revision checklist you can tick off.<br>' +
        '<button class="btn btn-primary" data-act="new" style="margin-top:12px">Add your first exam</button></div>');
    } else if (!list.length) {
      html.push('<div class="empty"><strong>Nothing here</strong>Switch the filter above to see other exams.</div>');
    } else {
      html.push('<div class="list">' + list.map(cardHTML).join('') + '</div>');
    }
    root.innerHTML = html.join('');

    const sel = root.querySelector('#exSubject');
    if (sel) sel.addEventListener('change', () => { local.subjectId = sel.value; SB.app.render(); });
    U.on(root, 'click', '[data-act]', (e, el) => {
      switch (el.dataset.act) {
        case 'filter': local.filter = el.dataset.v; SB.app.render(); break;
        case 'new': newExam(); break;
        case 'edit': edit(el.dataset.id); break;
        case 'del': ui.deleteWithUndo('exams', el.dataset.id, (store.byId('exams', el.dataset.id) || {}).title); break;
        case 'focus': SB.views.timer.startFor(null, el.dataset.id); break;
      }
    });
    U.on(root, 'change', '[data-act="topic"]', (e, el) => {
      const ex = store.byId('exams', el.dataset.id);
      if (!ex) return;
      const t = (ex.topics || []).filter((x) => x.id === el.dataset.topic)[0];
      if (t) t.done = el.checked;
      store.commit('topic');
    });
  }

  function newExam(preset) {
    const subjects = store.list('subjects');
    if (!subjects.length) { SB.app.toast('Add a class first.', { type: 'err' }); SB.app.go('classes'); return; }
    openEditor(Object.assign({
      title: '', subjectId: subjects[0].id, kind: 'test', date: U.toISO(U.addDays(new Date(), 7)),
      time: '09:00', duration: 60, location: '', notes: '', score: ''
    }, preset || {}), null);
  }

  function edit(id) {
    const ex = store.byId('exams', id);
    if (ex) openEditor(ex, ex);
  }

  function openEditor(values, existing) {
    const subjects = store.list('subjects');
    const fields = [
      { name: 'title', label: 'Exam name', type: 'text', required: true, span: 2, placeholder: 'e.g. Calculus midterm' },
      { name: 'subjectId', label: 'Class', type: 'select', required: true, options: subjects.map((s) => ({ value: s.id, label: s.name })) },
      { name: 'kind', label: 'Kind', type: 'select', options: U.EXAM_KINDS.map((k) => ({ value: k.id, label: k.label })) },
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'time', label: 'Start time', type: 'time' },
      { name: 'duration', label: 'Duration (minutes)', type: 'number', min: 0, step: 10 },
      { name: 'location', label: 'Room / location', type: 'text', placeholder: 'e.g. Hall A' },
      { name: 'score', label: 'Result (optional)', type: 'text', span: 2, placeholder: 'e.g. 87% or A-  — fill in after the exam' },
      { name: 'notes', label: 'Notes', type: 'textarea', span: 2, rows: 2, placeholder: 'Allowed materials, topics to remember…' }
    ];

    const subWrap = U.h('div', { class: 'field', style: { gridColumn: 'span 2' } });
    subWrap.appendChild(U.h('label', { class: 'field-label', text: 'Revision checklist' }));
    const list = U.h('div', { class: 'subtasks' });
    const topics = (existing && existing.topics ? JSON.parse(JSON.stringify(existing.topics)) : []);
    function paint() {
      list.innerHTML = '';
      topics.forEach((t, i) => {
        const row = U.h('label', { class: 'subtask' + (t.done ? ' done' : '') });
        const cb = U.h('input', { type: 'checkbox' });
        cb.checked = !!t.done;
        cb.addEventListener('change', () => { topics[i].done = cb.checked; paint(); });
        row.appendChild(cb);
        row.appendChild(U.h('span', { text: t.text }));
        const del = U.h('button', { class: 'icon-btn danger subtask-del', type: 'button', html: ui.icon('trash', 15) });
        del.addEventListener('click', (ev) => { ev.preventDefault(); topics.splice(i, 1); paint(); });
        row.appendChild(del);
        list.appendChild(row);
      });
      if (!topics.length) list.appendChild(U.h('p', { class: 'small muted', text: 'Add the topics you need to revise — tick them off as you go.' }));
    }
    paint();
    const input = U.h('input', { class: 'input', placeholder: 'Add a topic… press Enter', style: { marginTop: '8px' } });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && input.value.trim()) {
        e.preventDefault();
        topics.push({ id: U.uid('tp'), text: input.value.trim(), done: false });
        input.value = ''; paint(); input.focus();
      }
    });
    subWrap.appendChild(list);
    subWrap.appendChild(input);

    ui.openForm({
      title: existing ? 'Edit exam' : 'New exam',
      wide: true,
      fields: fields, values: values,
      submitLabel: existing ? 'Save changes' : 'Add exam',
      deleteLabel: existing ? 'Delete' : null,
      onDelete: existing ? () => ui.deleteWithUndo('exams', existing.id, existing.title) : null,
      afterRender: (body) => body.appendChild(subWrap),
      onSubmit: function (vals) {
        const data = Object.assign({}, vals, { topics: topics.filter((t) => t.text.trim()) });
        if (existing) { store.update('exams', existing.id, data); SB.app.toast('Saved.'); }
        else store.add('exams', Object.assign({ id: U.uid('exam'), status: 'upcoming', createdAt: new Date().toISOString() }, data));
        if (!existing) SB.app.toast('Exam added — countdown started.');
      }
    });
  }

  SB.views.exams = {
    id: 'exams', label: 'Exams', icon: 'exams', title: 'Exams', render: render, edit: edit, newExam: newExam,
    subtitle: function () {
      const up = store.upcomingExams(30);
      if (!up.length) return 'Tests, quizzes, midterms and finals';
      const d = U.diffDays(U.todayISO(), up[0].date);
      return 'Next: ' + up[0].title + ' · ' + (d === 0 ? 'today!' : d === 1 ? 'tomorrow' : 'in ' + d + ' days');
    }
  };
})();
