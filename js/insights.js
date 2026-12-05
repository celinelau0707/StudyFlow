/* StudyFlow — "what should I do next?" ranking, and the export for AI planning.
   Deliberately arithmetic only: no network, no key, same answer every time. */
(function () {
  'use strict';
  const U = SB.util, ui = SB.ui, store = SB.store;
  const I = {};

  const PRIO_WEIGHT = { 1: 30, 2: 20, 3: 10, 4: 4 };
  const TYPE_WEIGHT = { project: 10, assignment: 6, study: 6, homework: 4, reading: 2, other: 2 };
  const EXAM_WEIGHT = { final: 15, midterm: 12, practical: 8, test: 6, quiz: 4 };

  function daysLeft(iso) { return iso ? U.diffDays(U.todayISO(), iso) : null; }

  /** Minutes left today after the classes and activities still to come. */
  I.freeMinutesToday = function () {
    const s = store.settings();
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const dayEnd = (Number(s.dayEnd) || 22) * 60;
    if (nowMin >= dayEnd) return 0;
    const iso = U.todayISO(), term = store.activeTerm(), dayIdx = now.getDay();
    let busy = 0;
    const add = (start, end) => {
      const a = Math.max(nowMin, U.parseHM(start)), b = U.parseHM(end);
      if (b > a) busy += b - a;
    };
    store.meetingsForDay(dayIdx, term ? term.id : null, iso).forEach((m) => add(m.start, m.end));
    store.activitiesForDay(dayIdx, term ? term.id : null, iso).forEach((a) => add(a.start, a.end));
    return Math.max(0, dayEnd - nowMin - busy);
  };

  function dueWord(d) {
    if (d === null) return 'no due date';
    if (d < 0) return Math.abs(d) + (Math.abs(d) === 1 ? ' day' : ' days') + ' overdue';
    if (d === 0) return 'due today';
    if (d === 1) return 'due tomorrow';
    return 'due in ' + d + ' days';
  }
  function urgency(d, noDate) {
    if (noDate) return 12;
    if (d < 0) return 100;
    if (d === 0) return 90;
    if (d === 1) return 75;
    if (d <= 3) return 60;
    if (d <= 7) return 45;
    if (d <= 14) return 30;
    if (d <= 31) return 18;
    return 8;
  }
  function ageDays(item) {
    if (!item.createdAt) return 0;
    const t = new Date(item.createdAt).getTime();
    return isNaN(t) ? 0 : Math.floor((Date.now() - t) / 86400000);
  }
  function short(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; }

  function assignmentCandidates(free) {
    return store.openAssignments().map((a) => {
      const d = daysLeft(a.due);
      const prio = Number(a.priority) || 3;
      const prog = store.assignmentProgress(a);
      const est = Number(a.estMinutes) || 0;
      const remaining = est ? Math.max(0, Math.round(est * (1 - prog / 100))) : 0;
      const subs = a.subtasks || [];
      const subsLeft = subs.filter((s) => !s.done).length;
      let score = urgency(d, !a.due) + (PRIO_WEIGHT[prio] || 10) + (TYPE_WEIGHT[a.type] || 0);
      const reasons = [dueWord(a.due ? d : null)];
      if (prio === 1) reasons.push('P1 urgent');
      if (prog === 0) reasons.push('not started');
      else if (prog < 100) reasons.push(prog + '% done');
      if (remaining) reasons.push('about ' + U.fmtMinutes(remaining) + ' left');
      if (subsLeft) reasons.push(subsLeft + ' of ' + subs.length + ' steps left');
      if (prog >= 70) { score += 8; }
      if (prog === 0 && d !== null && d <= 2) { score += 10; }
      if (remaining && free && remaining > free * 0.9) { score -= 8; reasons.push('bigger than the time you have left today'); }
      const age = ageDays(a);
      if (age >= 7 && prog === 0 && d !== null && d <= 14) { score += 6; reasons.push('sitting ' + age + ' days'); }
      return {
        kind: 'assignment', id: a.id, title: a.title, subjectId: a.subjectId,
        color: store.subjectColor(a.subjectId), label: U.typeLabel(a.type),
        due: a.due, dueTime: a.dueTime, daysLeft: d, progress: prog,
        score: Math.round(score), reasons: reasons
      };
    });
  }

  function examCandidates() {
    const today = U.todayISO();
    return store.list('exams').filter((e) => e.date && e.date >= today).map((e) => {
      const d = daysLeft(e.date);
      const rev = store.examProgress(e);
      const kind = U.EXAM_KINDS.filter((k) => k.id === e.kind)[0];
      const topicsLeft = (e.topics || []).filter((t) => !t.done).length;
      let score = Math.round(urgency(d, false) * 0.95) + (EXAM_WEIGHT[e.kind] || 5);
      const reasons = ['exam ' + (d === 0 ? 'today' : d === 1 ? 'tomorrow' : 'in ' + d + ' days')];
      if (kind) reasons.push(kind.label);
      if (rev <= 25) { score += 18; reasons.push(rev === 0 ? 'nothing revised yet' : rev + '% revised'); }
      else if (rev < 50) { score += 12; reasons.push(rev + '% revised'); }
      else if (rev < 80) { reasons.push(rev + '% revised'); }
      else { score -= 10; reasons.push(rev + '% revised — nearly ready'); }
      if (topicsLeft) reasons.push(topicsLeft + ' topic' + (topicsLeft === 1 ? '' : 's') + ' left');
      return {
        kind: 'exam', id: e.id, title: e.title, subjectId: e.subjectId,
        color: store.subjectColor(e.subjectId), label: kind ? kind.label : 'Exam',
        due: e.date, dueTime: e.time, daysLeft: d, progress: rev,
        score: Math.round(score), reasons: reasons
      };
    });
  }

  function todoCandidates() {
    return store.openTasks().map((t) => {
      const d = daysLeft(t.due);
      const prio = Number(t.priority) || 3;
      /* actions are usually quick, so urgency counts for a bit less than for work */
      let score = (t.due ? urgency(d, false) * 0.8 : 10) + (PRIO_WEIGHT[prio] || 10) * 0.9;
      const reasons = [t.due ? dueWord(d) : 'no date'];
      if (prio === 1) reasons.push('P1 urgent');
      if (t.subjectId) reasons.push(store.subjectName(t.subjectId));
      if (t.group) reasons.push(t.group);
      return {
        kind: 'task', id: t.id, title: t.title, subjectId: t.subjectId,
        color: t.subjectId ? store.subjectColor(t.subjectId) : 'var(--muted)',
        label: 'To-do', due: t.due, dueTime: '', daysLeft: d,
        score: Math.round(score), reasons: reasons
      };
    });
  }

  /** Everything pending, best-first. */
  I.rank = function (limit) {
    const free = I.freeMinutesToday();
    const all = assignmentCandidates(free).concat(examCandidates(), todoCandidates());
    all.sort((a, b) => b.score - a.score ||
      ((a.daysLeft === null ? 999 : a.daysLeft) - (b.daysLeft === null ? 999 : b.daysLeft)) ||
      String(a.title).localeCompare(String(b.title)));
    return limit ? all.slice(0, limit) : all;
  };

  /** Mark a ranked item done (with undo). */
  I.markDone = function (kind, id) {
    if (kind === 'task') { SB.views.tasks.setDone(id, true); return; }
    if (kind === 'assignment') {
      const a = store.assignment(id);
      if (!a) return;
      const prev = { status: a.status, progress: a.progress };
      store.update('assignments', id, { status: 'done', progress: 100, completedAt: new Date().toISOString() });
      ui.toast('Done — “' + a.title + '”', {
        actionLabel: 'Undo',
        onAction: function () { store.update('assignments', id, prev); }
      });
    }
  };

  /* ============================================================
     Export for AI planning
     A readable brief, not a JSON dump: an AI (or a person) needs
     the clock, the fixed commitments and the relative deadlines.
     ============================================================ */
  function assignmentLine(a) {
    const bits = [];
    bits.push(a.title);
    bits.push(store.subjectName(a.subjectId) || 'no class');
    bits.push(U.typeLabel(a.type));
    bits.push(U.fmtDateMed(a.due) + (a.dueTime ? ' ' + U.fmtTime(a.dueTime) : '') + ' (' + dueWord(daysLeft(a.due)) + ')');
    const prog = store.assignmentProgress(a);
    bits.push(prog === 0 ? 'not started' : prog + '% done');
    const est = Number(a.estMinutes) || 0;
    if (est) bits.push('estimated ' + U.fmtMinutes(est) + (a.spentMinutes ? ', ' + U.fmtMinutes(a.spentMinutes) + ' logged' : ''));
    const subs = a.subtasks || [];
    if (subs.length) bits.push((subs.length - subs.filter((s) => s.done).length) + ' of ' + subs.length + ' steps left');
    if (a.notes) bits.push('notes: ' + short(a.notes, 120));
    return '- [P' + (a.priority || 3) + '] ' + bits.join(' — ');
  }
  function examLine(e) {
    const kind = U.EXAM_KINDS.filter((k) => k.id === e.kind)[0];
    const d = daysLeft(e.date);
    const bits = [e.title, store.subjectName(e.subjectId) || 'no class', kind ? kind.label : 'Exam',
      U.fmtDateMed(e.date) + (e.time ? ' ' + U.fmtTime(e.time) : '') + ' (in ' + d + ' day' + (d === 1 ? '' : 's') + ')',
      store.examProgress(e) + '% revised'];
    const left = (e.topics || []).filter((t) => !t.done).map((t) => t.text);
    if (left.length) bits.push('still to revise: ' + left.join('; '));
    if (e.notes) bits.push('notes: ' + short(e.notes, 100));
    return '- ' + bits.join(' — ');
  }
  function taskLine(t) {
    const bits = [t.title];
    if (t.subjectId) bits.push(store.subjectName(t.subjectId));
    bits.push('P' + (t.priority || 3));
    bits.push(t.due ? U.fmtDateMed(t.due) + ' (' + dueWord(daysLeft(t.due)) + ')' : 'no date');
    if (t.group) bits.push('list: ' + t.group);
    if (t.notes) bits.push('notes: ' + short(t.notes, 80));
    return '- ' + bits.join(' — ');
  }
  function scheduleLines() {
    const s = store.settings(), term = store.activeTerm();
    const today = U.todayISO();
    const week = U.weekDates(today, s.weekStart);
    const out = [];
    week.forEach((iso) => {
      const d = U.fromISO(iso), dayIdx = d.getDay();
      const rows = store.meetingsForDay(dayIdx, term ? term.id : null, iso)
        .map((m) => U.fmtTimeRange(m.start, m.end) + ' ' + store.subjectName(m.subjectId) + (m.location ? ' (' + m.location + ')' : ''));
      store.activitiesForDay(dayIdx, term ? term.id : null, iso).forEach((a) => {
        rows.push(U.fmtTimeRange(a.start, a.end) + ' ' + a.title + ' (activity' + (a.kind ? ': ' + a.kind : '') + ')');
      });
      out.push('- ' + U.DOW_LONG[dayIdx] + (iso === today ? ' (today)' : '') + ': ' + (rows.length ? rows.join('; ') : 'nothing scheduled'));
    });
    return out;
  }

  /** What is still ahead of me today — so a planner knows the shape of the rest of the day. */
  function remainingTodayLines() {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const iso = U.todayISO(), term = store.activeTerm(), dayIdx = now.getDay();
    const rows = [];
    store.meetingsForDay(dayIdx, term ? term.id : null, iso).forEach((m) => {
      if (U.parseHM(m.end) > nowMin) rows.push(U.fmtTimeRange(m.start, m.end) + ' ' + store.subjectName(m.subjectId) + ' (class)');
    });
    store.activitiesForDay(dayIdx, term ? term.id : null, iso).forEach((a) => {
      if (U.parseHM(a.end) > nowMin) rows.push(U.fmtTimeRange(a.start, a.end) + ' ' + a.title + ' (activity)');
    });
    return U.sortBy(rows, (x) => U.parseHM(x.slice(0, 5)));
  }

  I.summaryText = function (extra) {
    const s = store.settings();
    const stats = store.stats();
    const term = store.activeTerm();
    const today = U.todayISO();
    const open = store.openAssignments();
    const byBucket = (a, lo, hi) => { const d = daysLeft(a.due); return d !== null && d >= lo && d <= hi; };
    const overdue = open.filter((a) => a.due && daysLeft(a.due) < 0);
    const dueToday = open.filter((a) => a.due && daysLeft(a.due) === 0);
    const next7 = open.filter((a) => byBucket(a, 1, 7));
    const next31 = open.filter((a) => byBucket(a, 8, 31));
    const noDate = open.filter((a) => !a.due);
    const exams = store.upcomingExams(60);
    const tasks = store.openTasks();
    const tasksToday = tasks.filter((t) => t.due && daysLeft(t.due) <= 0);
    const tasksWeek = tasks.filter((t) => t.due && daysLeft(t.due) > 0 && daysLeft(t.due) <= 7);
    const tasksLater = tasks.filter((t) => t.due && daysLeft(t.due) > 7);
    const tasksNoDate = tasks.filter((t) => !t.due);
    const stalled = open.filter((a) => {
      const d = daysLeft(a.due), age = ageDays(a);
      return d !== null && d >= 0 && d <= 14 && store.assignmentProgress(a) === 0 && !(a.spentMinutes > 0) && age >= 7;
    });
    const minutesBySubject = U.sortBy(Array.from(store.minutesBySubject(stats.weekSessions).entries())
      .map(([sid, m]) => ({ name: sid === 'none' ? 'no subject' : store.subjectName(sid), minutes: m })), (x) => x.minutes, 'desc');

    const L = [];
    L.push('# StudyFlow — I need help planning my week');
    L.push('');
    L.push('Below is my own study data. Help me decide what to do first and how to fit it in.');
    L.push('');
    L.push('## Context');
    L.push('- Today is ' + U.fmtDateLong(today) + '. My week starts on ' + U.DOW_LONG[s.weekStart] + '.');
    const now = new Date();
    L.push('- It is now ' + U.fmtTime(U.pad(now.getHours()) + ':' + U.pad(now.getMinutes())) + '.');
    if (term) L.push('- Term: ' + term.name + (term.start && term.end ? ' (' + U.fmtDateMed(term.start) + ' to ' + U.fmtDateMed(term.end) + ')' : ''));
    L.push('- Study goals: ' + U.fmtMinutes(s.goalDaily) + ' per day, ' + U.fmtMinutes(s.goalWeekly) + ' per week. Logged so far: ' + U.fmtMinutes(stats.todayMinutes) + ' today, ' + U.fmtMinutes(stats.weekMinutes) + ' this week.');
    L.push('- Free time left today after my classes and activities: about ' + U.fmtMinutes(I.freeMinutesToday()) + '. I usually study in 25–50 minute blocks.');
    const still = remainingTodayLines();
    L.push('- Still ahead of me today: ' + (still.length ? still.join('; ') : 'nothing — the rest of the day is mine'));
    L.push('- Totals: ' + open.length + ' unfinished work items, ' + exams.length + ' exams coming up, ' + tasks.length + ' open to-dos.');
    L.push('');
    L.push('## My fixed commitments this week');
    L.push.apply(L, scheduleLines());
    L.push('');
    L.push('## Work — overdue (' + overdue.length + ')');
    L.push(overdue.length ? overdue.map(assignmentLine).join('\n') : '- none');
    L.push('');
    L.push('## Work — due today (' + dueToday.length + ')');
    L.push(dueToday.length ? dueToday.map(assignmentLine).join('\n') : '- none');
    L.push('');
    L.push('## Work — next 7 days (' + next7.length + ')');
    L.push(next7.length ? next7.map(assignmentLine).join('\n') : '- none');
    L.push('');
    if (next31.length) {
      L.push('## Work — later, next 31 days (' + next31.length + ')');
      L.push(next31.map(assignmentLine).join('\n'));
      L.push('');
    }
    if (noDate.length) {
      L.push('## Work with no deadline (' + noDate.length + ')');
      L.push(noDate.map(assignmentLine).join('\n'));
      L.push('');
    }
    L.push('## Exams (' + exams.length + ')');
    L.push(exams.length ? exams.map(examLine).join('\n') : '- none');
    L.push('');
    L.push('## To-dos — today or overdue (' + tasksToday.length + ')');
    L.push(tasksToday.length ? tasksToday.map(taskLine).join('\n') : '- none');
    L.push('');
    L.push('## To-dos — this week (' + tasksWeek.length + ')');
    L.push(tasksWeek.length ? tasksWeek.map(taskLine).join('\n') : '- none');
    L.push('');
    if (tasksLater.length) {
      L.push('## To-dos — later (' + tasksLater.length + ')');
      L.push(tasksLater.map(taskLine).join('\n'));
      L.push('');
    }
    if (tasksNoDate.length) {
      L.push('## To-dos with no date (' + tasksNoDate.length + ')');
      L.push(tasksNoDate.map(taskLine).join('\n'));
      L.push('');
    }
    if (stalled.length) {
      L.push('## Going stale — due soon, nothing done yet, untouched for a while (' + stalled.length + ')');
      L.push(stalled.map(assignmentLine).join('\n'));
      L.push('');
    }
    L.push('## Study time this week, by subject');
    L.push(minutesBySubject.length ? minutesBySubject.map((x) => '- ' + x.name + ': ' + U.fmtMinutes(x.minutes)).join('\n') : '- nothing logged yet');
    L.push('');
    if (extra && extra.trim()) {
      L.push('## Things you should know');
      L.push(extra.trim());
      L.push('');
    }
    L.push('## What I would like from you');
    L.push('1. The single thing I should do first right now, and why.');
    L.push('2. A plan for today that fits the free time above, with rough time blocks and short breaks.');
    L.push('3. A plan for the rest of the week: what to work on each day, and what to deliberately postpone or drop.');
    L.push('4. Anything that realistically will not fit, and what I should ask my teacher about.');
    L.push('5. Keep it specific and short — bullets, not essays. Use my own item names.');
    return L.join('\n');
  };

  /** Copy or download the brief. */
  I.copyForAI = function () {
    const open = store.openAssignments().length;
    const exams = store.upcomingExams(60).length;
    const tasks = store.openTasks().length;
    const notes = U.h('textarea', {
      class: 'textarea', rows: 3,
      placeholder: 'Optional — e.g. “I have a match Thursday evening”, “the essay matters most”, “I want Sunday free”'
    });
    const body = U.h('div', { class: 'list' }, [
      U.h('p', { class: 'small', text: 'Copies a short brief of your week — classes and activities, every unfinished item with its deadline and progress, exams and revision, to-dos and your study totals. Paste it into any AI chat (or send it to a tutor) and ask for a plan.' }),
      U.h('div', { class: 'card', style: { padding: '11px 13px' } }, [
        U.h('div', { class: 'small', text: 'Includes: ' + open + ' work items, ' + exams + ' exams, ' + tasks + ' to-dos, this week\'s timetable, and ' + U.fmtMinutes(store.stats().weekMinutes) + ' of logged study time.' })
      ]),
      U.h('div', { class: 'field' }, [U.h('label', { class: 'field-label', text: 'Anything the planner should know?' }), notes]),
      U.h('p', { class: 'tiny muted', text: 'This is the only feature that shares your data — it leaves the computer only when you paste it somewhere.' })
    ]);
    const foot = U.h('div', { class: 'row', style: { width: '100%' } });
    foot.appendChild(U.h('div', { class: 'spacer' }));
    foot.appendChild(U.h('button', { class: 'btn', text: 'Cancel', onclick: () => m.close() }));
    foot.appendChild(U.h('button', {
      class: 'btn', text: 'Download .md',
      onclick: function () {
        if (U.download('studyflow-plan-' + U.todayISO() + '.md', I.summaryText(notes.value), 'text/markdown')) {
          m.close();
          ui.toast('Saved to your downloads folder — attach it to any AI chat.');
        } else ui.toast('Could not create the file.', { type: 'err' });
      }
    }));
    foot.appendChild(U.h('button', {
      class: 'btn btn-primary', text: 'Copy to clipboard',
      onclick: function () {
        const text = I.summaryText(notes.value);
        U.copyText(text).then(function () {
          m.close();
          ui.toast('Copied ' + Math.round(text.length / 1024) + ' KB — paste it into any AI chat.', { ms: 4200 });
        }).catch(function () {
          ui.toast('Clipboard blocked — use “Download .md” instead.', { type: 'err' });
        });
      }
    }));
    const m = ui.modal({ title: 'Copy my week for an AI', body: body, footer: foot });
  };

  SB.insights = I;
})();
