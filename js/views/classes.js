/* StudyFlow — classes (subjects) with their repeating times and colours */
(function () {
  'use strict';
  const U = SB.util, ui = SB.ui, store = SB.store;
  SB.views = SB.views || {};

  function cardsHTML() {
    const subjects = U.sortBy(store.list('subjects'), (s) => s.name);
    if (!subjects.length) return '';
    return '<div class="subject-grid">' + subjects.map((s) => {
      const meetings = store.meetingsForSubject(s.id);
      const open = store.openAssignments().filter((a) => a.subjectId === s.id).length;
      return '<article class="subject-card">' +
        '<div class="subject-top" style="background:' + s.color + '"></div>' +
        '<div class="subject-inner">' +
        '<div class="row"><div style="flex:1;min-width:0">' +
        '<div class="subject-name">' + U.esc(s.name) + '</div>' +
        '<div class="subject-sub">' + U.esc([s.teacher, s.room].filter(Boolean).join(' · ') || 'No teacher or room set') + '</div>' +
        '</div>' +
        '<button class="icon-btn" title="Edit class" data-act="edit" data-id="' + U.attr(s.id) + '">' + ui.icon('edit', 16) + '</button>' +
        '<button class="icon-btn danger" title="Delete class" data-act="del" data-id="' + U.attr(s.id) + '">' + ui.icon('trash', 16) + '</button>' +
        '</div>' +
        '<div class="divider" style="margin:11px 0"></div>' +
        (meetings.length
          ? meetings.map((m) => '<div class="met-line" data-act="edit-time" data-id="' + U.attr(m.id) + '" style="cursor:pointer">' +
            ui.icon('clock', 14) + '<span style="flex:1">' + U.esc((m.days || []).slice().sort().map((d) => U.DOW_SHORT[d]).join(', ') || 'No days') +
            ' · ' + U.esc(U.fmtTimeRange(m.start, m.end)) + (m.location ? ' · ' + U.esc(m.location) : '') +
            '<br><span class="tiny muted">' + U.esc(store.describeRange(m)) + '</span></span>' +
            (store.meetingEnded(m) ? '<span class="pill pill-overdue">ended</span>' : '') + '</div>').join('')
          : '<p class="small muted">No class times yet — add the days this class repeats.</p>') +
        '<div class="row" style="margin-top:11px;gap:7px">' +
        '<button class="btn btn-sm" data-act="add-time" data-id="' + U.attr(s.id) + '">' + ui.icon('plus', 13) + 'Add time</button>' +
        '<button class="btn btn-sm btn-ghost" data-act="open-work" data-id="' + U.attr(s.id) + '">' + open + ' open</button>' +
        '</div></div></article>';
    }).join('') + '</div>';
  }

  function render(root) {
    const html = [];
    const subjects = store.list('subjects');
    const term = store.activeTerm();
    html.push('<div class="toolbar">' +
      '<span class="small muted">' + U.plural(subjects.length, 'class', 'classes') + (term ? ' in ' + U.esc(term.name) : '') + '</span>' +
      '<div class="spacer"></div>' +
      '<button class="btn btn-primary btn-sm" data-act="new">' + ui.icon('plus', 14) + 'Add class</button>' +
      '</div>');

    if (!subjects.length) {
      html.push('<div class="empty"><strong>No classes yet</strong>A class holds the name, colour, teacher and room — plus the days and times it repeats each week. Everything else (assignments, exams, to-dos, study time) is colour-coded from it.' +
        '<br><button class="btn btn-primary" data-act="new" style="margin-top:12px">Add your first class</button></div>');
    } else {
      html.push(cardsHTML());
    }
    root.innerHTML = html.join('');

    U.on(root, 'click', '[data-act]', (e, el) => {
      const id = el.dataset.id;
      switch (el.dataset.act) {
        case 'new': editor(null); break;
        case 'edit': editor(store.subject(id)); break;
        case 'del': removeSubject(id); break;
        case 'add-time': SB.views.schedule.newMeeting({ subjectId: id }); break;
        case 'edit-time': SB.views.schedule.editMeeting(id); break;
        case 'open-work': SB.app.go('assignments'); break;
      }
    });
  }

  function removeSubject(id) {
    const s = store.subject(id);
    if (!s) return;
    const used = store.openAssignments().filter((a) => a.subjectId === id).length
      + store.list('exams').filter((e) => e.subjectId === id).length
      + store.list('tasks').filter((t) => t.subjectId === id).length;
    ui.confirm({
      title: 'Delete ' + s.name + '?',
      message: used ? used + ' item(s) use this class. They stay, but will no longer be colour-coded until you pick another class.' : 'This also removes its class times from the timetable.',
      confirmLabel: 'Delete class', danger: true
    }).then((ok) => {
      if (!ok) return;
      store.meetingsForSubject(id).forEach((m) => store.remove('meetings', m.id, { silent: true }));
      store.remove('subjects', id);
      SB.app.toast('Class deleted.');
    });
  }

  /** Full class editor, including the repeating class times. */
  function editor(subject) {
    const terms = store.list('terms');
    const existingMeetings = subject ? store.meetingsForSubject(subject.id) : [];
    const defaultTermId = (existingMeetings[0] && existingMeetings[0].termId) || (store.activeTerm() || {}).id || null;
    const fields = [
      { name: 'name', label: 'Class name', type: 'text', required: true, span: 2, placeholder: 'e.g. Biology 101' },
      { name: 'color', label: 'Colour (used everywhere for this class)', type: 'color', span: 2 },
      { name: 'teacher', label: 'Teacher', type: 'text', placeholder: 'e.g. Ms. Chan' },
      { name: 'room', label: 'Room', type: 'text', placeholder: 'e.g. Lab 3' },
      { name: 'notes', label: 'Notes', type: 'textarea', span: 2, rows: 2, placeholder: 'Anything useful (optional)' }
    ];
    const values = subject ? {
      name: subject.name, color: subject.color || U.SUBJECT_COLORS[0].hex,
      teacher: subject.teacher || '', room: subject.room || '', notes: subject.notes || ''
    } : { color: U.colorFor(store.list('subjects').length) };

    const body = ui.buildForm(fields, values);

    /* repeating times editor */
    const wrap = U.h('div', { class: 'field', style: { gridColumn: 'span 2' } });
    wrap.appendChild(U.h('label', { class: 'field-label', text: 'Class times — the days it repeats' }));
    const rowsHost = U.h('div', { style: { display: 'flex', flexDirection: 'column', gap: '9px' } });
    const rows = (subject ? store.meetingsForSubject(subject.id) : []).map((m) => ({
      id: m.id, days: (m.days || []).slice(), start: m.start, end: m.end, location: m.location || m.room || '',
      repeatMode: m.repeatMode === 'dates' ? 'dates' : 'term', from: m.from || '', to: m.to || ''
    }));
    if (!rows.length) rows.push({ days: [1, 3, 5], start: '09:00', end: '10:00', location: '', repeatMode: 'term', from: '', to: '' });

    function paint() {
      rowsHost.innerHTML = '';
      rows.forEach((r, i) => {
        const row = U.h('div', { class: 'card', style: { padding: '10px 12px' } });
        const dayRow = U.h('div', { class: 'day-toggles', style: { marginBottom: '8px' } });
        for (let d = 0; d < 7; d++) {
          const b = U.h('button', { type: 'button', class: 'day-toggle' + (r.days.indexOf(d) >= 0 ? ' on' : ''), text: U.DOW_MIN[d] });
          b.addEventListener('click', () => {
            const i2 = r.days.indexOf(d);
            if (i2 >= 0) r.days.splice(i2, 1); else r.days.push(d);
            b.classList.toggle('on');
          });
          dayRow.appendChild(b);
        }
        const timeRow = U.h('div', { class: 'row', style: { gap: '8px' } });
        const st = U.h('input', { class: 'input', type: 'time', value: r.start, style: { width: '120px' } });
        st.addEventListener('change', () => { r.start = st.value; });
        const en = U.h('input', { class: 'input', type: 'time', value: r.end, style: { width: '120px' } });
        en.addEventListener('change', () => { r.end = en.value; });
        const rm = U.h('input', { class: 'input', placeholder: 'Room (optional)', value: r.location || '' });
        rm.addEventListener('input', () => { r.location = rm.value; });
        const del = U.h('button', { class: 'icon-btn danger', type: 'button', title: 'Remove this time', html: ui.icon('trash', 16) });
        del.addEventListener('click', () => { rows.splice(i, 1); paint(); });
        timeRow.appendChild(st);
        timeRow.appendChild(U.h('span', { class: 'small muted', text: 'to' }));
        timeRow.appendChild(en);
        timeRow.appendChild(rm);
        timeRow.appendChild(del);
        row.appendChild(dayRow);
        row.appendChild(timeRow);

        /* repeat range — the whole term, or its own dates */
        const rangeRow = U.h('div', { class: 'row', style: { gap: '8px', marginTop: '8px', flexWrap: 'wrap' } });
        const modeSel = U.h('select', { class: 'select', style: { width: '215px' } });
        [['term', 'Repeats for the whole term'], ['dates', 'Repeats only between dates']].forEach((o) => {
          const opt = U.h('option', { value: o[0], text: o[1] });
          if (r.repeatMode === o[0]) opt.selected = true;
          modeSel.appendChild(opt);
        });
        const fromInput = U.h('input', { class: 'input', type: 'date', value: r.from || '', style: { width: '150px' } });
        const toInput = U.h('input', { class: 'input', type: 'date', value: r.to || '', style: { width: '150px' } });
        const rangeHint = U.h('span', { class: 'small muted' });
        const customWrap = U.h('div', { class: 'row', style: { gap: '7px', flexWrap: 'wrap' } });
        customWrap.appendChild(U.h('span', { class: 'small muted', text: 'from' }));
        customWrap.appendChild(fromInput);
        customWrap.appendChild(U.h('span', { class: 'small muted', text: 'to' }));
        customWrap.appendChild(toInput);
        function syncRange() {
          r.repeatMode = modeSel.value;
          const custom = r.repeatMode === 'dates';
          customWrap.style.display = custom ? '' : 'none';
          const term = store.term(defaultTermId);
          rangeHint.textContent = custom
            ? 'Only shows on the timetable between these two dates. Leave “to” empty to keep it running.'
            : (term && term.start && term.end
              ? 'Follows ' + term.name + ': ' + U.fmtDateShort(term.start) + ' – ' + U.fmtDateShort(term.end) + '.'
              : 'This term has no start/end dates, so the class would repeat forever — set the term dates, or switch to “Repeats only between dates”.');
        }
        modeSel.addEventListener('change', syncRange);
        fromInput.addEventListener('change', () => { r.from = fromInput.value; });
        toInput.addEventListener('change', () => { r.to = toInput.value; });
        rangeRow.appendChild(modeSel);
        rangeRow.appendChild(customWrap);
        rangeRow.appendChild(rangeHint);
        row.appendChild(rangeRow);
        rowsHost.appendChild(row);
        syncRange();
      });
      if (!rows.length) rowsHost.appendChild(U.h('p', { class: 'small muted', text: 'No class times — this class will not appear on the timetable.' }));
    }
    paint();
    const addBtn = U.h('button', { class: 'btn btn-sm', type: 'button', html: ui.icon('plus', 13) + 'Add another day/time' });
    addBtn.addEventListener('click', () => { rows.push({ days: [], start: '09:00', end: '10:00', location: '' }); paint(); });
    wrap.appendChild(rowsHost);
    wrap.appendChild(addBtn);
    if (terms.length > 1) {
      wrap.appendChild(U.h('p', { class: 'field-hint', text: 'Class times below are added to the term you are currently viewing. Change the term in the top bar to add times for another term.' }));
    }
    body.appendChild(wrap);

    const foot = U.h('div', { class: 'row', style: { width: '100%' } });
    if (subject) {
      foot.appendChild(U.h('button', { class: 'btn btn-danger', text: 'Delete class', onclick: () => { m.close(); removeSubject(subject.id); } }));
    }
    foot.appendChild(U.h('div', { class: 'spacer' }));
    foot.appendChild(U.h('button', { class: 'btn', text: 'Cancel', onclick: () => m.close() }));
    foot.appendChild(U.h('button', {
      class: 'btn btn-primary', text: subject ? 'Save class' : 'Add class',
      onclick: function () {
        const vals = ui.readForm(body, fields);
        if (!vals.name) { ui.toast('Give the class a name.', { type: 'err' }); return; }
        const clean = rows.filter((r) => r.days.length);
        const bad = clean.filter((r) => U.parseHM(r.end) <= U.parseHM(r.start));
        if (bad.length) { ui.toast('Each class time needs an end time after its start time.', { type: 'err' }); return; }
        const sid = subject ? subject.id : U.uid('subj');
        if (!subject) {
          store.add('subjects', { id: sid, name: vals.name, color: vals.color, teacher: vals.teacher, room: vals.room, notes: vals.notes, createdAt: new Date().toISOString() }, { silent: true });
        } else {
          store.update('subjects', sid, { name: vals.name, color: vals.color, teacher: vals.teacher, room: vals.room, notes: vals.notes }, { silent: true });
        }
        const badRange = clean.filter((r) => r.repeatMode === 'dates' && !r.from && !r.to);
        if (badRange.length) {
          ui.toast('Give each custom repeat range at least a start or an end date — or switch it back to the whole term.', { type: 'err', ms: 5200 });
          return;
        }
        const badOrder = clean.filter((r) => r.repeatMode === 'dates' && r.from && r.to && r.to < r.from);
        if (badOrder.length) { ui.toast('The repeat range “to” date must come after the “from” date.', { type: 'err' }); return; }
        store.meetingsForSubject(sid).forEach((mt) => store.remove('meetings', mt.id, { silent: true }));
        clean.forEach((r) => store.state.meetings.push({
          id: r.id || U.uid('mtg'), subjectId: sid, termId: defaultTermId,
          days: r.days.slice().sort(), start: r.start, end: r.end, location: r.location || vals.room || '',
          repeatMode: r.repeatMode === 'dates' ? 'dates' : 'term',
          from: r.repeatMode === 'dates' ? (r.from || '') : '',
          to: r.repeatMode === 'dates' ? (r.to || '') : ''
        }));
        store.commit('class-save');
        m.close();
        SB.app.toast(subject ? 'Class saved.' : 'Class added to your timetable.');
      }
    }));

    const m = ui.modal({ title: subject ? 'Edit class' : 'New class', body: body, footer: foot, wide: true });
    body.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'time') { e.preventDefault(); }
    });
  }

  SB.views.classes = {
    id: 'classes', label: 'Classes', icon: 'classes', title: 'Classes', render: render, editSubject: (id) => editor(store.subject(id)),
    newClass: () => editor(null),
    subtitle: function () {
      const n = store.list('subjects').length;
      return n ? U.plural(n, 'class', 'classes') + ' · colours drive the whole app' : 'Add a class to start';
    }
  };
})();
