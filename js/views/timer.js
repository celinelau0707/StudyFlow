/* StudyFlow — focus timer + study time tracking by subject */
(function () {
  'use strict';
  const U = SB.util, ui = SB.ui, store = SB.store, C = SB.charts;
  SB.views = SB.views || {};

  const local = { history: 12 };

  function timer() { return store.state.timer; }
  function elapsedSec(t) {
    t = t || timer();
    return (Number(t.elapsedSec) || 0) + (t.running && t.startedAt ? (Date.now() - t.startedAt) / 1000 : 0);
  }
  function targetSec() { return Math.max(60, (Number(timer().targetMin) || 25) * 60); }

  function durations() {
    const p = store.settings().pomodoro;
    return { focus: p.focus, short: p.short, long: p.long };
  }

  function beep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 660;
      g.gain.value = 0.0001;
      o.connect(g); g.connect(ctx.destination);
      o.start();
      g.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.1);
      o.stop(ctx.currentTime + 1.2);
      setTimeout(() => { try { ctx.close(); } catch (e) { /* ignore */ } }, 1500);
    } catch (e) { /* audio is optional */ }
  }

  /* ---------- controls ---------- */
  function start() {
    const t = timer();
    if (!t.subjectId && store.list('subjects').length) {
      const sel = document.getElementById('tmSubject');
      if (sel && sel.value) t.subjectId = sel.value;
      else t.subjectId = store.list('subjects')[0].id;
    }
    if (!t.targetMin) t.targetMin = durations().focus;
    t.running = true;
    t.startedAt = Date.now();
    store.commit('timer-start');
  }
  function pause() {
    const t = timer();
    if (!t.running) return;
    t.elapsedSec = elapsedSec(t);
    t.running = false;
    t.startedAt = null;
    store.commit('timer-pause');
  }
  function reset() {
    const t = timer();
    t.running = false; t.startedAt = null; t.elapsedSec = 0;
    store.commit('timer-reset');
  }
  /** Stop and save whatever time has been worked. */
  function stopAndLog() {
    const t = timer();
    const mins = Math.round(elapsedSec(t) / 60);
    if (mins >= 1) {
      store.logSession({
        subjectId: t.subjectId,
        assignmentId: t.assignmentId,
        minutes: mins,
        startedAt: new Date(Date.now() - mins * 60000).toISOString(),
        kind: 'focus'
      });
      SB.app.toast('Logged ' + U.fmtMinutes(mins) + (t.subjectId ? ' of ' + store.subjectName(t.subjectId) : '') + '.');
    } else {
      SB.app.toast('Less than a minute — nothing logged.');
    }
    reset();
  }
  /** Called when the countdown hits zero. */
  function complete() {
    const t = timer();
    const mins = Math.max(1, Math.round(targetSec() / 60));
    const wasFocus = t.mode === 'focus';
    if (wasFocus) {
      store.logSession({ subjectId: t.subjectId, assignmentId: t.assignmentId, minutes: mins, kind: 'focus', startedAt: new Date(Date.now() - mins * 60000).toISOString() });
    }
    beep();
    const p = store.settings().pomodoro;
    const nextMode = t.mode === 'focus' ? 'short' : 'focus';
    t.mode = nextMode;
    t.targetMin = nextMode === 'focus' ? p.focus : p.short;
    t.elapsedSec = 0; t.startedAt = null; t.running = false;
    store.commit('timer-complete');
    SB.app.toast(wasFocus ? 'Focus session complete — ' + U.fmtMinutes(mins) + ' logged. Time for a break.' : 'Break over — ready for the next round?');
    if ((wasFocus && p.autoStartBreaks) || (!wasFocus && p.autoStartFocus)) start();
  }
  function setMode(mode) {
    const t = timer();
    const d = durations();
    if (t.running) { pause(); }
    t.mode = mode;
    t.targetMin = d[mode] || d.focus;
    t.elapsedSec = 0;
    store.commit('timer-mode');
  }

  /** Lightweight refresh used by the app tick — no full re-render. */
  function tick() {
    const t = timer();
    const left = Math.max(0, targetSec() - elapsedSec(t));
    const nodes = document.querySelectorAll('[data-timer-clock]');
    if (nodes.length) {
      const txt = U.fmtClock(left);
      nodes.forEach((n) => { if (n.textContent !== txt) n.textContent = txt; });
    }
    const pctNodes = document.querySelectorAll('[data-timer-pct]');
    if (pctNodes.length) {
      const pct = U.clamp(elapsedSec(t) / targetSec(), 0, 1);
      pctNodes.forEach((n) => {
        const size = 230, stroke = 12, r = (size - stroke) / 2, circ = 2 * Math.PI * r;
        n.setAttribute('stroke-dashoffset', String(circ * (1 - pct)));
      });
    }
    if (t.running && elapsedSec(t) >= targetSec()) complete();
    updatePill();
  }

  function updatePill() {
    const host = document.getElementById('timerPill');
    if (!host) return;
    const t = timer();
    const left = Math.max(0, targetSec() - elapsedSec(t));
    const idle = !t.running && left === targetSec();
    /* the clock text itself is refreshed by tick(); only rebuild on state changes */
    const sig = idle ? 'idle' : [t.running, t.subjectId || '', t.mode].join('|');
    if (host.dataset.sig === sig) {
      if (idle) host.style.display = 'none';
      return;
    }
    host.dataset.sig = sig;
    if (idle) { host.innerHTML = ''; host.style.display = 'none'; return; }
    host.style.display = '';
    host.innerHTML = '<button class="btn btn-sm" id="timerPillBtn" title="Open the focus timer">' +
      ui.icon(t.running ? 'pause' : 'play', 14) +
      '<span data-timer-clock style="font-variant-numeric:tabular-nums">' + U.fmtClock(left) + '</span>' +
      '<span class="small muted">' + U.esc(t.subjectId ? store.subjectName(t.subjectId) : 'focus') + '</span></button>';
    const btn = document.getElementById('timerPillBtn');
    if (btn) btn.addEventListener('click', (e) => {
      e.preventDefault();
      SB.app.go('timer');
    });
  }

  /* ---------- view ---------- */
  function render(root) {
    const s = store.settings();
    const t = timer();
    const stats = store.stats();
    const elapsed = elapsedSec(t);
    const target = targetSec();
    const left = Math.max(0, target - elapsed);
    const modeLabel = t.mode === 'focus' ? 'Focus' : t.mode === 'short' ? 'Short break' : 'Long break';
    const html = [];

    html.push('<div class="timer-stage">');

    /* hero */
    const size = 230, stroke = 12, r = (size - stroke) / 2, circ = 2 * Math.PI * r;
    const pct = U.clamp(elapsed / target, 0, 1);
    html.push('<section class="timer-hero' + (t.running ? ' running' : '') + '">' +
      '<div class="timer-mode-row">' +
      [['focus', 'Focus'], ['short', 'Short break'], ['long', 'Long break']].map((m) =>
        '<button class="btn btn-sm' + (t.mode === m[0] ? ' btn-soft' : ' btn-ghost') + '" data-act="mode" data-v="' + m[0] + '">' +
        m[1] + ' <span class="small muted">' + durations()[m[0]] + 'm</span></button>').join('') +
      '</div>' +
      '<div style="position:relative;width:' + size + 'px;height:' + size + 'px;margin:0 auto">' +
      '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--surface-3)" stroke-width="' + stroke + '"/>' +
      '<circle data-timer-pct cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--accent)" stroke-width="' + stroke + '" stroke-linecap="round" ' +
      'stroke-dasharray="' + circ + '" stroke-dashoffset="' + (circ * (1 - pct)) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>' +
      '</svg>' +
      '<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center">' +
      '<div class="timer-big" data-timer-clock style="font-size:3.05rem">' + U.fmtClock(left) + '</div>' +
      '<div class="small muted">' + U.esc(modeLabel) + ' · ' + Math.round(pct * 100) + '%</div>' +
      '</div></div>' +
      '<div class="timer-sub">' + (t.running
        ? 'Working on ' + U.esc(t.subjectId ? store.subjectName(t.subjectId) : 'no subject') + (t.assignmentId && store.assignment(t.assignmentId) ? ' · ' + U.esc(store.assignment(t.assignmentId).title) : '')
        : (elapsed > 0 ? 'Paused — press start to carry on' : 'Press start and every minute is saved against the subject you choose.')) + '</div>' +
      '<div class="timer-ctrls">' +
      (t.running
        ? '<button class="btn btn-lg" data-act="pause">' + ui.icon('pause', 18) + 'Pause</button>'
        : '<button class="btn btn-lg btn-primary" data-act="start">' + ui.icon('play', 18) + (elapsed > 0 ? 'Resume' : 'Start') + '</button>') +
      '<button class="btn" data-act="stop" title="Stop and save the time worked">' + ui.icon('stop', 16) + 'Stop &amp; save</button>' +
      '<button class="btn btn-ghost" data-act="reset" title="Clear the clock without saving">Reset</button>' +
      '</div>' +
      '<div class="timer-subject">' +
      '<div class="field"><label class="field-label">Subject you are studying</label>' +
      '<select class="select" id="tmSubject" data-act="subject">' + SB.views.schedule.subjectOptions(t.subjectId) + '</select></div>' +
      '<div class="field"><label class="field-label">Working on (optional)</label>' +
      '<select class="select" id="tmAssignment" data-act="assignment"><option value="">— nothing specific —</option>' +
      U.sortBy(store.openAssignments(), (a) => a.due || '9999').map((a) => '<option value="' + U.attr(a.id) + '"' + (t.assignmentId === a.id ? ' selected' : '') + '>' + U.esc(a.title) + '</option>').join('') +
      '</select></div>' +
      '<button class="btn" data-act="manual">' + ui.icon('plus', 15) + 'Log time manually</button>' +
      '</div>' +
      '</section>');

    /* right column: today + goals */
    const dayPct = s.goalDaily > 0 ? Math.min(1, stats.todayMinutes / s.goalDaily) : 0;
    const weekPct = s.goalWeekly > 0 ? Math.min(1, stats.weekMinutes / s.goalWeekly) : 0;
    html.push('<div class="grid" style="gap:14px">' +
      '<section class="card"><div class="card-title"><h3>Today</h3><div class="card-actions small muted">' + U.esc(U.fmtDateMed(U.todayISO())) + '</div></div>' +
      '<div class="ring-wrap">' + C.ring({ value: stats.todayMinutes, max: s.goalDaily || 1, size: 104, stroke: 10, label: Math.round(dayPct * 100) + '%', caption: 'of daily goal' }) +
      '<div><div style="font-size:1.4rem;font-weight:650">' + U.esc(U.fmtMinutes(stats.todayMinutes)) + '</div>' +
      '<div class="small muted">of ' + U.esc(U.fmtMinutes(s.goalDaily)) + ' goal</div>' +
      '<div class="small" style="margin-top:8px">' + stats.todaySessions.length + ' session' + (stats.todaySessions.length === 1 ? '' : 's') + ' today</div></div></div></section>' +
      '<section class="card"><div class="card-title"><h3>This week</h3></div>' +
      '<div class="ring-wrap">' + C.ring({ value: stats.weekMinutes, max: s.goalWeekly || 1, size: 104, stroke: 10, label: U.fmtMinutes(stats.weekMinutes), caption: Math.round(weekPct * 100) + '% of weekly goal' }) +
      '<div class="small muted">Target ' + U.esc(U.fmtMinutes(s.goalWeekly)) + '.<br><a href="#" data-act="go-settings">Change goals</a></div></div></section>' +
      '</div>');

    html.push('</div>'); /* /timer-stage */

    /* charts + history */
    const week = U.weekDates(U.todayISO(), s.weekStart);
    const bars = week.map((iso) => {
      const mins = U.sum(stats.weekSessions.filter((x) => (x.endedAt || x.startedAt || '').slice(0, 10) === iso), (x) => Number(x.minutes) || 0);
      return { label: U.fmtDateMed(iso), short: U.DOW_MIN[U.fromISO(iso).getDay()], value: mins, today: iso === U.todayISO() };
    });
    const bySubject = store.minutesBySubject(stats.weekSessions);
    const rows = U.sortBy(Array.from(bySubject.entries()).map(([sid, mins]) => ({
      name: sid === 'none' ? 'No subject' : store.subjectName(sid), value: mins, color: store.subjectColor(sid)
    })), (x) => x.value, 'desc');

    const sessions = U.sortBy(store.list('sessions'), (x) => x.endedAt || x.startedAt, 'desc');
    html.push('<div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;margin-top:16px">' +
      '<section class="card"><div class="card-title"><h3>Last 7 days</h3><div class="card-actions small muted">' + U.esc(U.fmtMinutes(stats.weekMinutes)) + ' total</div></div>' +
      C.bars(bars, { format: U.fmtMinutes }) + '</section>' +
      '<section class="card"><div class="card-title"><h3>Time by subject</h3><div class="card-actions small muted">this week</div></div>' +
      C.hBars(rows, { format: U.fmtMinutes }) + '</section>' +
      '</div>');

    html.push('<section class="card" style="margin-top:14px"><div class="card-title"><h3>Study history</h3>' +
      '<div class="card-actions"><span class="small muted">' + store.list('sessions').length + ' sessions logged</span></div></div>');
    if (!sessions.length) {
      html.push('<div class="empty"><strong>No study time logged yet</strong>Start the timer above, or log time you have already done.<br><button class="btn btn-sm" data-act="manual" style="margin-top:10px">Log time manually</button></div>');
    } else {
      html.push('<div class="list-rows">');
      sessions.slice(0, local.history).forEach((x) => {
        const color = store.subjectColor(x.subjectId);
        const d = new Date(x.endedAt || x.startedAt);
        const when = U.isSameDay(d, new Date()) ? 'Today ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes())
          : U.fmtDateMed(U.toISO(d)) + ' ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes());
        html.push('<div class="list-row">' +
          '<span class="due-strip" style="background:' + color + ';width:4px;flex:0 0 4px;border-radius:3px;min-height:26px"></span>' +
          '<div class="grow"><div style="font-weight:550;font-size:.9rem">' + U.esc(x.subjectId ? store.subjectName(x.subjectId) : 'Study session') + '</div>' +
          '<div class="small muted">' + U.esc(when) + (x.kind === 'manual' ? ' · added manually' : '') + '</div></div>' +
          '<span class="pill">' + U.esc(U.fmtMinutes(x.minutes)) + '</span>' +
          '<button class="icon-btn danger" data-act="del-session" data-id="' + U.attr(x.id) + '" title="Delete">' + ui.icon('trash', 16) + '</button>' +
          '</div>');
      });
      html.push('</div>');
      if (sessions.length > local.history) {
        html.push('<div class="row" style="justify-content:center;margin-top:12px"><button class="btn btn-sm" data-act="more-history">Show older sessions</button></div>');
      }
    }
    html.push('</section>');

    root.innerHTML = html.join('');
    bind(root);
    updatePill();
  }

  function bind(root) {
    U.on(root, 'click', '[data-act]', (e, el) => {
      switch (el.dataset.act) {
        case 'start': start(); break;
        case 'pause': pause(); break;
        case 'reset': reset(); break;
        case 'stop': stopAndLog(); break;
        case 'mode': setMode(el.dataset.v); break;
        case 'manual': manualLog(); break;
        case 'go-settings': SB.app.go('settings'); break;
        case 'more-history': local.history += 25; SB.app.render(); break;
        case 'del-session': ui.deleteWithUndo('sessions', el.dataset.id, 'study session'); break;
      }
    });
    U.on(root, 'change', '[data-act="subject"]', (e, el) => {
      store.state.timer.subjectId = el.value || null;
      store.commit('timer-subject');
    });
    U.on(root, 'change', '[data-act="assignment"]', (e, el) => {
      const t = timer();
      t.assignmentId = el.value || null;
      if (el.value) { const a = store.assignment(el.value); if (a && a.subjectId) t.subjectId = a.subjectId; }
      store.commit('timer-assignment');
    });
  }

  function manualLog() {
    const subjects = U.sortBy(store.list('subjects'), (x) => x.name);
    ui.openForm({
      title: 'Log study time',
      fields: [
        { name: 'subjectId', label: 'Subject', type: 'select', span: 2, options: [{ value: '', label: 'No subject' }].concat(subjects.map((x) => ({ value: x.id, label: x.name }))) },
        { name: 'minutes', label: 'Minutes studied', type: 'number', required: true, min: 1, step: 5, value: 30 },
        { name: 'date', label: 'Date', type: 'date', value: U.todayISO() },
        { name: 'assignmentId', label: 'Add to an assignment (optional)', type: 'select', span: 2, options: [{ value: '', label: '— none —' }].concat(U.sortBy(store.openAssignments(), (a) => a.due || '9999').map((a) => ({ value: a.id, label: a.title }))) },
        { name: 'note', label: 'Note', type: 'text', span: 2, placeholder: 'e.g. revised chapter 4' }
      ],
      values: { subjectId: timer().subjectId || '', minutes: 30, date: U.todayISO() },
      submitLabel: 'Log it',
      onSubmit: function (vals) {
        const mins = Number(vals.minutes) || 0;
        if (mins <= 0) { ui.toast('Enter how many minutes you studied.', { type: 'err' }); return false; }
        const iso = vals.date || U.todayISO();
        const end = new Date(U.fromISO(iso).getTime() + 12 * 3600000);
        store.logSession({
          subjectId: vals.subjectId || null,
          assignmentId: vals.assignmentId || null,
          minutes: mins, kind: 'manual', note: vals.note,
          startedAt: new Date(end.getTime() - mins * 60000).toISOString(),
          endedAt: end.toISOString()
        });
        SB.app.toast('Logged ' + U.fmtMinutes(mins) + '.');
      }
    });
  }

  SB.views.timer = {
    id: 'timer', label: 'Focus timer', icon: 'timer', title: 'Focus timer',
    render: render, tick: tick, start: start, pause: pause, stopAndLog: stopAndLog, setMode: setMode,
    manualLog: manualLog,
    isRunning: () => !!timer().running,
    /** Toggle from the dashboard button. */
    toggleFromAnywhere: function () {
      if (timer().running) pause(); else start();
    },
    /** Start a focus session aimed at an assignment or exam. */
    startFor: function (assignmentId, examId) {
      const t = timer();
      if (assignmentId) {
        const a = store.assignment(assignmentId);
        if (a) { t.subjectId = a.subjectId || t.subjectId; t.assignmentId = a.id; }
      }
      if (examId) {
        const ex = store.byId('exams', examId);
        if (ex) { t.subjectId = ex.subjectId || t.subjectId; t.assignmentId = null; }
      }
      if (t.mode !== 'focus') { t.mode = 'focus'; t.targetMin = store.settings().pomodoro.focus; }
      if (!t.running) start(); else store.commit('timer-target');
      SB.app.go('timer');
    },
    updatePill: updatePill,
    subtitle: function () {
      const stats = store.stats();
      return 'Today ' + U.fmtMinutes(stats.todayMinutes) + ' of ' + U.fmtMinutes(store.settings().goalDaily) + ' · week ' + U.fmtMinutes(stats.weekMinutes);
    }
  };
})();
