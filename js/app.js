/* StudyFlow — app shell: routing, top bar, shortcuts */
(function () {
  'use strict';
  const U = SB.util, ui = SB.ui, store = SB.store;

  const ORDER = ['dashboard', 'calendar', 'assignments', 'activities', 'exams', 'tasks', 'timer', 'schedule', 'classes', 'settings'];
  const app = {
    current: 'dashboard',
    view: document.getElementById('view'),
    titleEl: document.getElementById('viewTitle'),
    subEl: document.getElementById('viewSub'),
    navEl: document.getElementById('nav'),
    termEl: document.getElementById('termPicker')
  };
  SB.app = app;

  /* ---------- appearance ---------- */
  app.applyAppearance = function () {
    const s = store.settings();
    const html = document.documentElement;
    html.setAttribute('data-theme', s.theme || 'sand');
    html.setAttribute('data-density', s.density || 'comfortable');
    html.setAttribute('data-fs', s.fontSize || 'normal');
    if (s.reducedMotion) html.setAttribute('data-motion', 'reduced');
    else html.removeAttribute('data-motion');
    app.paintNav();
  };

  /* ---------- navigation ---------- */
  app.paintNav = function () {
    const stats = (function () { try { return store.stats(); } catch (e) { return null; } })();
    const badges = {
      assignments: stats && stats.dueNext7 ? String(stats.dueNext7) : '',
      tasks: stats && stats.openTasksToday ? String(stats.openTasksToday) : '',
      exams: stats && stats.upcomingExams ? String(stats.upcomingExams) : '',
      timer: store.state.timer.running ? '●' : ''
    };
    app.navEl.innerHTML = ORDER.map((id, i) => {
      const v = SB.views[id];
      if (!v) return '';
      const b = badges[id];
      const key = i < 9 ? String(i + 1) : '0';
      return '<button class="nav-item' + (id === app.current ? ' active' : '') + '" data-go="' + id + '" title="' + U.attr(v.label) + ' (' + key + ')">' +
        ui.icon(v.icon, 18) + '<span>' + U.esc(v.label) + '</span>' +
        (b ? '<span class="nav-badge' + (id === 'timer' ? '' : '') + '">' + U.esc(b) + '</span>' : '') +
        '</button>';
    }).join('');
  };

  app.go = function (id, opts) {
    if (!SB.views[id]) id = 'dashboard';
    app.current = id;
    if (location.hash !== '#' + id) {
      try { history.replaceState(null, '', '#' + id); } catch (e) { location.hash = id; }
    }
    app.render({ keepScroll: false });
    if (!(opts && opts.silent)) app.view.focus({ preventScroll: true });
    /* on small windows the menu overlays the page, so get out of the way after navigating */
    if (window.innerWidth <= 860) document.body.classList.add('nav-hidden');
  };

  /* ---------- render ---------- */
  app.render = function (opts) {
    opts = opts || {};
    const view = SB.views[app.current] || SB.views.dashboard;
    const active = document.activeElement;
    const remember = (active && app.view.contains(active) && active.id)
      ? { id: active.id, start: active.selectionStart, end: active.selectionEnd }
      : null;
    const scroll = opts.keepScroll === false ? 0 : window.scrollY;

    /* swap in a fresh node so delegated listeners from the previous paint cannot stack up */
    const fresh = app.view.cloneNode(false);
    app.view.parentNode.replaceChild(fresh, app.view);
    app.view = fresh;

    try {
      view.render(app.view);
    } catch (err) {
      app.view.innerHTML = '<div class="empty"><strong>Something went wrong drawing this screen</strong>' +
        U.esc(err.message) + '<br><button class="btn btn-sm" data-go="dashboard" style="margin-top:10px">Back to Today</button></div>';
      console.error(err);
    }

    app.titleEl.textContent = view.title || view.label;
    app.subEl.textContent = typeof view.subtitle === 'function' ? (view.subtitle() || '') : '';
    app.paintNav();
    app.paintTermPicker();

    if (opts.keepScroll !== false && scroll) window.scrollTo(0, scroll);
    if (remember) {
      const again = app.view.querySelector('#' + remember.id);
      if (again) {
        again.focus({ preventScroll: true });
        try { if (remember.start != null && again.setSelectionRange) again.setSelectionRange(remember.start, remember.end); } catch (e) { /* not a text field */ }
      }
    }
    if (SB.views.timer && SB.views.timer.updatePill) SB.views.timer.updatePill();
    scheduleTick();
    app.updateTitle();
  };

  app.refresh = app.render;

  /* ---------- term picker ---------- */
  app.paintTermPicker = function () {
    const terms = store.list('terms');
    const active = store.settings().activeTermId;
    const wrap = document.getElementById('termPickerWrap');
    if (!terms.length) { wrap.style.display = 'none'; return; }
    wrap.style.display = '';
    app.termEl.innerHTML = terms.map((t) => '<option value="' + U.attr(t.id) + '"' + (t.id === active ? ' selected' : '') + '>' + U.esc(t.name) + '</option>').join('') +
      '<option value="__all"' + (active === '__all' ? ' selected' : '') + '>All classes</option>';
  };

  /* ---------- quick add ---------- */
  app.newItem = function (kind) {
    switch (kind) {
      case 'assignment': SB.views.assignments.newAssignment(); break;
      case 'task': SB.views.tasks.newTask(); break;
      case 'exam': SB.views.exams.newExam(); break;
      case 'activity': SB.views.activities.newActivity(); break;
      case 'class': SB.views.classes.newClass(); break;
      case 'meeting': SB.views.schedule.newMeeting(); break;
      default: quickAddPicker();
    }
  };

  function quickAddPicker() {
    ui.pick({
      title: 'What would you like to add?',
      options: [
        { id: 'assignment', label: 'Assignment / homework', desc: 'Anything with a due date and a class', icon: 'assignments' },
        { id: 'task', label: 'To-do with a priority', desc: 'P1 urgent → P4 someday, with a due date', icon: 'tasks' },
        { id: 'exam', label: 'Exam / quiz / test', desc: 'With a countdown and revision checklist', icon: 'exams' },
        { id: 'activity', label: 'Activity', desc: 'Club, sport, music lesson, tutoring, work', icon: 'activities' },
        { id: 'class', label: 'Class', desc: 'Name, colour, teacher and the days it repeats', icon: 'classes' },
        { id: 'meeting', label: 'Class time', desc: 'Add another day or hour to an existing class', icon: 'clock' },
        { id: 'study', label: 'Log study time', desc: 'Add minutes you have already studied', icon: 'timer' }
      ],
      note: 'Tip: press N anywhere to open this list.'
    }).then((id) => {
      if (!id) return;
      if (id === 'study') { SB.views.timer.manualLog(); return; }
      app.newItem(id);
    });
  }

  app.toast = ui.toast;

  /* ---------- clock: only runs while it is actually needed ---------- */
  let tickTimer = null;
  function timerActive() {
    const t = store.state.timer;
    return !!(t && (t.running || (Number(t.elapsedSec) || 0) > 0));
  }
  function tickDelay() {
    if (!timerActive()) return 0;                 // nothing to update → no timers at all
    return document.hidden ? 4000 : 500;          // in the background it barely wakes up
  }
  function runTick() {
    try { SB.views.timer.tick(); } catch (e) { /* keep going */ }
    app.updateTitle();
  }
  function scheduleTick() {
    if (tickTimer) { clearTimeout(tickTimer); tickTimer = null; }
    const d = tickDelay();
    if (!d) return;
    tickTimer = setTimeout(function () {
      tickTimer = null;
      runTick();
      scheduleTick();
    }, d);
  }
  app.updateTitle = function () {
    const base = 'StudyFlow — Classes, Assignments, Exams & Focus Timer';
    const t = store.state.timer;
    const badge = app.reminderBadge ? '⏰ ' + app.reminderBadge + ' · ' : '';
    if (t && t.running) {
      const left = Math.max(0, (Number(t.targetMin) || 25) * 60 - ((Number(t.elapsedSec) || 0) + (t.startedAt ? (Date.now() - t.startedAt) / 1000 : 0)));
      document.title = badge + U.fmtClock(left) + ' · ' + (t.subjectId ? store.subjectName(t.subjectId) : 'Focus') + ' — StudyFlow';
      return;
    }
    const target = badge + base;
    if (document.title !== target) document.title = target;
  };

  /* ---------- deadline reminders ---------- */
  app.checkReminders = function () {
    const r = store.settings().reminder || {};
    if (!r.enabled) return { shown: 0 };
    const items = store.dueSoon(r.hours || 48);
    app.dueSoonItems = items;
    if (!items.length) return { shown: 0, due: 0 };
    const seen = store.reminded();
    const fresh = items.filter(function (i) { return !seen[store.reminderKey(i)]; });
    if (!fresh.length) return { shown: 0, due: items.length };
    const granted = ('Notification' in window) && Notification.permission === 'granted';
    if (!granted) {
      /* no system notification available — use the in-app pop-up instead */
      const shown = app.showReminderPopup(fresh);
      return { shown: shown ? fresh.length : 0, due: items.length, permission: app.reminderPermission(), fallback: true };
    }
    const hours = Number(r.hours) || 48;
    const body = fresh.slice(0, 4).map(function (i) { return '• ' + i.title + ' — ' + i.label; }).join('\n') +
      (fresh.length > 4 ? '\n…and ' + (fresh.length - 4) + ' more' : '');
    try {
      const n = new Notification(store.reminderHeadline(fresh, hours), {
        body: body, tag: 'studyflow-deadlines'
      });
      n.onclick = function () { try { window.focus(); } catch (e) { /* ignore */ } app.go('calendar'); try { n.close(); } catch (e) { /* ignore */ } };
      store.markReminded(fresh);
      app.lastReminderAt = Date.now();
      app.render();
      return { shown: fresh.length, due: items.length };
    } catch (e) {
      return { shown: 0, due: items.length, error: e.message };
    }
  };
  app.reminderPermission = function () {
    try { return ('Notification' in window) ? Notification.permission : 'unsupported'; } catch (e) { return 'unsupported'; }
  };
  app.enableReminders = function () {
    if (!('Notification' in window)) return Promise.resolve('unsupported');
    return Promise.resolve(Notification.requestPermission()).catch(function () { return 'error'; }).then(function () {
      /* trust what the browser actually reports, not just the promise's answer */
      const p = app.reminderPermission();
      if (p === 'granted') {
        store.clearReminded();
        app.checkReminders();
      }
      return p;
    });
  };
  /** In-app pop-up used when the browser will not give us system notifications. */
  app.showReminderPopup = function (items, opts) {
    const isTest = !!(opts && opts.test);
    if (!items || !items.length) return false;
    if (document.querySelector('.overlay')) return false;   /* never interrupt another dialog */
    const list = U.h('div', { class: 'list' });
    items.slice(0, 8).forEach(function (i) {
      list.appendChild(U.h('div', { class: 'row', style: { padding: '8px 0', borderBottom: '1px dashed var(--line)', gap: '10px' } }, [
        U.h('span', { class: 'chip-dot', style: { background: store.subjectColor(i.subjectId), width: '8px', height: '8px' } }),
        U.h('div', { style: { flex: '1', minWidth: '0' } }, [
          U.h('div', { style: { fontWeight: '600', fontSize: '.92rem' }, text: i.title }),
          U.h('div', { class: 'small muted', text: i.label + ' · ' + (i.kind === 'exam' ? 'exam' : i.kind === 'task' ? 'to-do' : 'work') })
        ])
      ]));
    });
    if (items.length > 8) list.appendChild(U.h('p', { class: 'small muted', text: '…and ' + (items.length - 8) + ' more' }));
    list.appendChild(U.h('p', { class: 'field-hint', style: { marginTop: '8px' }, text: 'This is the in-app reminder. Allow browser notifications in Settings for a system pop-up even when this window is behind another one.' }));
    const foot = U.h('div', { class: 'row', style: { width: '100%' } });
    foot.appendChild(U.h('button', { class: 'btn', text: 'Later', onclick: function () { if (!isTest) store.markReminded(items); m.close(); } }));
    foot.appendChild(U.h('div', { class: 'spacer' }));
    foot.appendChild(U.h('button', {
      class: 'btn btn-primary', text: 'Open calendar',
      onclick: function () { if (!isTest) store.markReminded(items); app.reminderBadge = 0; m.close(); app.go('calendar'); }
    }));
    const m = ui.modal({ title: store.reminderHeadline(items, Number((store.settings().reminder || {}).hours) || 48), body: list, footer: foot });
    if (!isTest) {
      store.markReminded(items);
      app.reminderBadge = items.length;
      app.updateTitle();
    }
    return true;
  };

  /* ---------- closing the app ---------- */
  app.closeApp = function () {
    store.save();                                 // everything is already saved; be explicit
    try { window.close(); } catch (e) { /* browsers only allow this for script-opened windows */ }
    setTimeout(function () { if (!window.closed) closeHelp(); }, 350);
  };

  function closeHelp() {
    const body = U.h('div', { class: 'list' }, [
      U.h('p', { class: 'small', text: 'StudyFlow runs inside a browser window, so your browser is the thing that closes it. There is no background service and no tray icon.' }),
      U.h('div', { class: 'card' }, [
        U.h('div', { class: 'setting-row' }, [U.h('span', { html: ui.icon('close', 16) }), U.h('div', { class: 'setting-text' }, [U.h('div', { class: 'setting-name', text: 'Close the tab or window' }), U.h('div', { class: 'setting-desc', text: 'Press Ctrl+W (⌘W on a Mac), or click the ✕ on the tab / window.' })])]),
        U.h('div', { class: 'setting-row' }, [U.h('span', { html: ui.icon('timer', 16) }), U.h('div', { class: 'setting-text' }, [U.h('div', { class: 'setting-name', text: 'Nothing keeps running afterwards' }), U.h('div', { class: 'setting-desc', text: 'All clock updates stop when the page closes. Your data is saved, and a running focus timer is remembered for next time.' })])]),
        U.h('div', { class: 'setting-row' }, [U.h('span', { html: ui.icon('pause', 16) }), U.h('div', { class: 'setting-text' }, [U.h('div', { class: 'setting-name', text: 'Quiet in the background too' }), U.h('div', { class: 'setting-desc', text: 'When the window is hidden or minimised, StudyFlow only wakes up a few times a minute (and not at all when no timer is running) so it costs almost nothing.' })])])
      ]),
      U.h('p', { class: 'small muted', text: 'Tip: the launcher opens StudyFlow in its own small window — closing that window (or Alt+F4) is enough.' })
    ]);
    const foot = U.h('div', { class: 'row', style: { width: '100%' } });
    if (store.state.timer.running) {
      foot.appendChild(U.h('button', { class: 'btn', text: 'Pause the focus timer', onclick: function () { SB.views.timer.pause(); ui.toast('Focus timer paused and saved.'); } }));
    }
    foot.appendChild(U.h('div', { class: 'spacer' }));
    foot.appendChild(U.h('button', { class: 'btn', text: 'Leave it open', onclick: () => m.close() }));
    foot.appendChild(U.h('button', { class: 'btn btn-primary', text: 'Close now', onclick: function () { m.close(); app.closeApp(); } }));
    const m = ui.modal({ title: 'Closing StudyFlow', body: body, footer: foot });
  }

  /* ---------- wiring ---------- */
  function wire() {
    app.navEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-go]');
      if (b) app.go(b.dataset.go);
    });
    document.getElementById('quickAdd').addEventListener('click', quickAddPicker);
    document.getElementById('themeBtn').addEventListener('click', () => app.go('settings'));
    document.getElementById('sidebarToggle').addEventListener('click', () => document.body.classList.remove('nav-hidden'));
    document.getElementById('sidebarCollapse').addEventListener('click', () => document.body.classList.add('nav-hidden'));
    document.getElementById('focusModeBtn').addEventListener('click', () => document.body.classList.add('nav-hidden'));
    const closeBtn = document.getElementById('closeAppBtn');
    if (closeBtn) closeBtn.addEventListener('click', () => app.closeApp());
    app.termEl.addEventListener('change', () => {
      store.setSetting('activeTermId', app.termEl.value);
      app.toast('Showing ' + (app.termEl.value === '__all' ? 'all classes' : store.termLabel(app.termEl.value)) + '.');
    });
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-go]');
      if (b && !b.closest('.modal')) app.go(b.dataset.go);
    });

    document.addEventListener('keydown', function (e) {
      const tag = (e.target.tagName || '').toLowerCase();
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
      if (e.key === 'Escape') {
        if (!document.querySelector('.overlay')) document.body.classList.remove('nav-hidden');
        return;
      }
      if (typing) return;
      if (e.key === 'n' || e.key === 'N') { if (!e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); quickAddPicker(); } return; }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B')) { e.preventDefault(); document.body.classList.toggle('nav-hidden'); return; }
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); SB.views.settings.exportBackup(); return; }
      if (/^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const n = Number(e.key);
        const id = n === 0 ? ORDER[9] : ORDER[n - 1];
        if (id) { e.preventDefault(); app.go(id); }
      }
    });

    window.addEventListener('hashchange', () => {
      const id = location.hash.replace('#', '');
      if (id && SB.views[id] && id !== app.current) app.go(id);
    });

    /* every data change repaints the current screen (scroll + focus are preserved) */
    store.subscribe(function (reason) {
      if (reason === 'storage-error') {
        if (!store._storageWarned) {
          store._storageWarned = true;
          ui.toast('This browser is blocking local storage — export a backup from Settings.', { type: 'err', ms: 9000 });
        }
        return;
      }
      app.render();
    });
  }

  /* ---------- boot ---------- */
  app.boot = function () {
    store.load();
    app.applyAppearance();
    wire();

    const start = (location.hash || '').replace('#', '');
    app.current = SB.views[start] ? start : 'dashboard';
    app.go(app.current, { silent: true });

    if (!store.storageOk) {
      ui.toast('Local storage is unavailable — data will not be saved automatically.', { type: 'err', ms: 9000 });
    }

    /* ---------- data safety on startup ---------- */
    store.reconnectDataFile().then(function (adopted) {
      if (store.adoptedFromFile) {
        app.render();
        ui.toast('Loaded your data from ' + (store.fileName || 'your data file') + '.', { ms: 6000 });
      } else if (store.needsFilePermission) {
        ui.toast('Reconnect “' + (store.fileName || 'your data file') + '” to keep saving to it.', {
          actionLabel: 'Reconnect', ms: 15000,
          onAction: function () {
            store.reconnectDataFile({ request: true }).then(function (ok) {
              if (ok) { app.render(); ui.toast('Data file reconnected.'); }
              else ui.toast('Could not reconnect — open Settings → Your data.', { type: 'err' });
            });
          }
        });
      }
    });

    /* the browser lost the data, but we kept snapshots: offer them back */
    const snaps = store.snapshots();
    if (store.countItems().total === 0 && snaps.length && snaps[snaps.length - 1].counts.total > 0) {
      const last = snaps[snaps.length - 1];
      ui.toast('This browser has no StudyFlow data. Restore your last session (' + last.counts.total + ' items, ' + U.since(last.at) + ')?', {
        actionLabel: 'Restore', ms: 25000,
        onAction: function () {
          if (store.restoreSnapshot(last.at)) { app.render(); ui.toast('Restored ' + last.counts.total + ' items.'); }
          else ui.toast('Could not restore that snapshot.', { type: 'err' });
        }
      });
    }

    window.addEventListener('beforeunload', function () { store.flushFile(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) store.flushFile(); });

    /* deadline reminders: on open, every five minutes, and whenever the window comes back */
    app.checkReminders();
    setInterval(function () { if (!document.hidden) app.checkReminders(); }, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) app.checkReminders(); });

    /* live clock: self-scheduling, and completely off when there is nothing to show */
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) runTick();
      scheduleTick();
    });
    scheduleTick();
    app.updateTitle();

    /* resume a running session after a refresh */
    if (store.state.timer.running && store.state.timer.startedAt) {
      ui.toast('Your focus timer is still running.', { ms: 4000 });
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', app.boot);
  else app.boot();
})();
