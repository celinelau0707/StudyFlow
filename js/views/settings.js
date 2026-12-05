/* StudyFlow — settings: appearance, terms, goals, backup */
(function () {
  'use strict';
  const U = SB.util, ui = SB.ui, store = SB.store;
  SB.views = SB.views || {};

  const THEMES = [
    { id: 'sand', name: 'Warm sand', desc: 'Soft paper tone', sw: ['#F2ECE1', '#FCFAF6', '#A9614A', '#3A342B'] },
    { id: 'sage', name: 'Soft sage', desc: 'Low-glare green', sw: ['#EBF0E8', '#FAFCF8', '#5A7D60', '#2E362E'] },
    { id: 'mist', name: 'Morning mist', desc: 'Calm blue-grey', sw: ['#E9EFF3', '#F8FAFC', '#47758F', '#28333B'] },
    { id: 'lavender', name: 'Dusk lavender', desc: 'Muted purple', sw: ['#EDE8F4', '#FBF9FD', '#6A5384', '#332C3F'] },
    { id: 'rose', name: 'Dusty rose', desc: 'Gentle pink', sw: ['#F5ECEF', '#FDF9FA', '#9C6376', '#382F33'] },
    { id: 'night', name: 'Slate night', desc: 'Dark, low contrast', sw: ['#1B1F24', '#23282F', '#7FA2C4', '#D6DCE3'] },
    { id: 'forest', name: 'Forest night', desc: 'Dark and green', sw: ['#1E2321', '#252B28', '#8FB08C', '#D5DED6'] }
  ];

  function row(name, desc, control) {
    return '<div class="setting-row"><div class="setting-text"><div class="setting-name">' + U.esc(name) + '</div>' +
      (desc ? '<div class="setting-desc">' + U.esc(desc) + '</div>' : '') + '</div>' + control + '</div>';
  }

  function render(root) {
    const s = store.settings();
    const html = [];
    html.push('<div class="settings-grid">');

    /* appearance */
    html.push('<section class="card span-2"><div class="card-title"><h3>Appearance</h3><div class="card-actions small muted">Built for long sessions — muted, low-glare colours</div></div>' +
      '<div class="theme-grid">' + THEMES.map((t) =>
        '<button class="theme-tile' + (s.theme === t.id ? ' sel' : '') + '" data-act="theme" data-v="' + t.id + '">' +
        '<div class="theme-swatches">' + t.sw.map((c) => '<span style="background:' + c + '"></span>').join('') + '</div>' +
        '<div class="theme-name">' + U.esc(t.name) + '</div><div class="tiny muted">' + U.esc(t.desc) + '</div></button>').join('') +
      '</div>' +
      '<div class="divider"></div>' +
      row('Compact layout', 'Tighter spacing so more fits on screen.', '<div class="seg"><button class="' + (s.density === 'comfortable' ? 'active' : '') + '" data-act="density" data-v="comfortable">Comfortable</button><button class="' + (s.density === 'compact' ? 'active' : '') + '" data-act="density" data-v="compact">Compact</button></div>') +
      row('Text size', 'Applies across the whole app.', '<div class="seg"><button class="' + (s.fontSize === 'compact' ? 'active' : '') + '" data-act="fs" data-v="compact">Small</button><button class="' + (s.fontSize === 'normal' ? 'active' : '') + '" data-act="fs" data-v="normal">Normal</button><button class="' + (s.fontSize === 'large' ? 'active' : '') + '" data-act="fs" data-v="large">Large</button></div>') +
      row('Reduce animation', 'Turns off fades and transitions.', '<label class="check"><input type="checkbox" data-act="motion"' + (s.reducedMotion ? ' checked' : '') + '></label>') +
      '</section>');

    /* you */
    html.push('<section class="card"><div class="card-title"><h3>You &amp; your week</h3></div>' +
      row('Your name', 'Used in the greeting on the Today screen.', '<input class="input" style="width:170px" data-act="name" value="' + U.attr(s.name) + '" placeholder="Your name">') +
      row('Week starts on', 'Affects the timetable, week totals and calendar.', '<select class="select" style="width:140px" data-act="weekstart">' +
        ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d, i) => '<option value="' + i + '"' + (Number(s.weekStart) === i ? ' selected' : '') + '>' + d + '</option>').join('') + '</select>') +
      row('Timetable hours', 'The window shown on the weekly grid.', '<div class="row"><input class="input" type="number" min="0" max="23" style="width:74px" data-act="daystart" value="' + s.dayStart + '"><span class="small muted">to</span><input class="input" type="number" min="1" max="24" style="width:74px" data-act="dayend" value="' + s.dayEnd + '"></div>') +
      row('Show weekends', 'Hide Saturday and Sunday in the timetable.', '<label class="check"><input type="checkbox" data-act="weekends"' + (s.showWeekends ? ' checked' : '') + '></label>') +
      '</section>');

    /* goals + pomodoro */
    html.push('<section class="card"><div class="card-title"><h3>Goals &amp; timer</h3></div>' +
      row('Daily study goal', 'Minutes per day.', '<div class="row"><input class="input" type="number" min="0" step="15" style="width:90px" data-act="goaldaily" value="' + s.goalDaily + '"><span class="small muted">min</span></div>') +
      row('Weekly study goal', 'Minutes per week.', '<div class="row"><input class="input" type="number" min="0" step="30" style="width:90px" data-act="goalweekly" value="' + s.goalWeekly + '"><span class="small muted">min</span></div>') +
      row('Focus length', 'Pomodoro length in minutes.', '<input class="input" type="number" min="1" max="180" style="width:90px" data-act="pomoFocus" value="' + s.pomodoro.focus + '">') +
      row('Short break', 'Minutes between focus rounds.', '<input class="input" type="number" min="1" max="60" style="width:90px" data-act="pomoShort" value="' + s.pomodoro.short + '">') +
      row('Long break', 'Minutes for the longer break.', '<input class="input" type="number" min="1" max="120" style="width:90px" data-act="pomoLong" value="' + s.pomodoro.long + '">') +
      row('Auto-start breaks', 'Begin the break as soon as focus ends.', '<label class="check"><input type="checkbox" data-act="autoBreak"' + (s.pomodoro.autoStartBreaks ? ' checked' : '') + '></label>') +
      row('Auto-start next focus', 'Start the next focus round when a break ends.', '<label class="check"><input type="checkbox" data-act="autoFocus"' + (s.pomodoro.autoStartFocus ? ' checked' : '') + '></label>') +
      '</section>');

    /* reminders */
    const rem = s.reminder || { enabled: true, hours: 48 };
    const perm = SB.app.reminderPermission();
    const permText = perm === 'granted' ? 'Allowed — notifications will pop up'
      : perm === 'denied' ? 'Blocked in your browser settings'
      : perm === 'unsupported' ? 'This browser does not support notifications'
      : 'Not granted yet';
    const dueNow = store.dueSoon(Number(rem.hours) || 48);
    html.push('<section class="card span-2"><div class="card-title"><h3>Deadline reminders</h3>' +
      '<div class="card-actions small muted">' + U.esc(store.reminderHeadline(dueNow, Number(rem.hours) || 48)) + '</div></div>' +
      row('Remind me before deadlines', 'A notification listing what is coming up, so nothing slips.', '<label class="check"><input type="checkbox" data-act="reminder-enabled"' + (rem.enabled ? ' checked' : '') + '></label>') +
      row('How early', 'Hours before the deadline. Default 48 (two days).', '<div class="row"><input class="input" type="number" min="1" max="720" step="1" style="width:90px" data-act="reminder-hours" value="' + (Number(rem.hours) || 48) + '"><span class="small muted">hours</span></div>') +
      row('Pop-up notifications', permText + ' (browser state: ' + perm + ')', '<button class="btn btn-sm' + (perm === 'granted' ? '' : ' btn-primary') + '" data-act="notifications-on">' + (perm === 'granted' ? 'Check again' : 'Enable notifications') + '</button>') +
      row('Test it', 'Send a sample notification with the current permission.', '<button class="btn btn-sm" data-act="notification-test">Send test</button>') +
      '<p class="field-hint" style="margin-top:6px">Notifications appear while StudyFlow is open — it wakes every few minutes to check. ' +
      'Combine this with “Open at sign-in” below so it is running during the school day. If your browser blocks notifications on a local file, ' +
      'the same list still appears as an alert strip on the Today screen whenever you open the app.</p>' +
      '</section>');

    /* startup */
    html.push('<section class="card span-2"><div class="card-title"><h3>Open automatically at sign-in</h3></div>' +
      '<p class="small" style="margin-bottom:8px">Windows starts apps through the Startup folder, which a web page cannot change by itself. ' +
      'Two small scripts in this folder do it for you:</p>' +
      '<div class="setting-row"><div class="setting-text"><div class="setting-name">Turn it on</div>' +
      '<div class="setting-desc">Double-click <strong>Enable start with Windows.vbs</strong> once. StudyFlow will open in its own window each time you sign in to Windows.</div></div></div>' +
      '<div class="setting-row"><div class="setting-text"><div class="setting-name">Turn it off</div>' +
      '<div class="setting-desc">Double-click <strong>Disable start with Windows.vbs</strong>. Nothing else changes.</div></div></div>' +
      '<p class="field-hint" style="margin-top:6px">It is safe to leave running: with reminders on it wakes once every five minutes; with them off and no timer going, the page does no periodic work.</p>' +
      '</section>');

    /* terms */
    const terms = U.sortBy(store.list('terms'), (t) => t.start || '');
    html.push('<section class="card span-2"><div class="card-title"><h3>Terms &amp; semesters</h3>' +
      '<div class="card-actions"><button class="btn btn-sm btn-primary" data-act="add-term">' + ui.icon('plus', 13) + 'Add term</button></div></div>' +
      '<p class="small muted" style="margin-bottom:10px">A term is a date range (e.g. Fall Term, Sep–Dec). Pick the term in the top bar and StudyFlow shows only that term\'s classes and work.</p>');
    if (!terms.length) {
      html.push('<div class="empty"><strong>No terms yet</strong>Add one with a start and end date.<br><button class="btn btn-sm btn-primary" data-act="add-term" style="margin-top:10px">Add a term</button></div>');
    } else {
      html.push('<div class="list-rows">');
      terms.forEach((t) => {
        const isActive = (store.activeTerm() || {}).id === t.id;
        html.push('<div class="list-row">' +
          '<div class="grow"><div style="font-weight:600">' + U.esc(t.name) + (isActive ? ' <span class="pill pill-due-soon">current</span>' : '') + '</div>' +
          '<div class="small muted">' + U.esc(t.start && t.end ? U.fmtDateLong(t.start) + ' → ' + U.fmtDateLong(t.end) : 'No dates set') +
          ' · ' + store.list('meetings').filter((m) => m.termId === t.id).length + ' class times' +
          ' · ' + store.list('assignments').filter((a) => a.termId === t.id).length + ' items</div></div>' +
          '<button class="btn btn-sm" data-act="use-term" data-id="' + U.attr(t.id) + '">Use</button>' +
          '<button class="icon-btn" data-act="edit-term" data-id="' + U.attr(t.id) + '" title="Edit">' + ui.icon('edit', 16) + '</button>' +
          '<button class="icon-btn danger" data-act="del-term" data-id="' + U.attr(t.id) + '" title="Delete">' + ui.icon('trash', 16) + '</button>' +
          '</div>');
      });
      html.push('</div>');
    }
    html.push('</section>');

    /* data */
    const size = (function () {
      try { return Math.round((JSON.stringify(store.state).length / 1024) * 10) / 10 + ' KB'; } catch (e) { return '—'; }
    })();
    const counts = store.countItems();
    const snaps = store.snapshots();
    html.push('<section class="card span-2"><div class="card-title"><h3>Your data</h3>' +
      '<div class="card-actions small muted">' + counts.total + ' items · ' + size + '</div></div>');

    if (!store.storageOk) {
      html.push('<p class="small" style="margin-bottom:10px;color:var(--danger)"><strong>This browser is blocking local storage</strong>, so nothing is saved automatically. Use <em>Keep my data in a file</em> below, or export a backup. ' + U.esc(store._lastError || '') + '</p>');
    } else {
      html.push('<p class="small muted" style="margin-bottom:10px">Right now your data lives in this browser\'s storage for this page — ' +
        'it survives closing the window, but <strong>clearing browsing data, a new browser profile, or a different browser will lose it</strong>. ' +
        'Keeping it in a file on disk is the reliable option.</p>');
    }

    if (location.protocol === 'http:' || location.protocol === 'https:') {
      html.push('<p class="small" style="margin-bottom:10px;color:var(--ok)"><strong>Notification-ready version.</strong> StudyFlow is running from ' + U.esc(location.host) + ', so the browser can grant real Windows notifications.</p>');
    }

    /* where it is kept */
    html.push(row('Storage', store.storageOk ? 'This browser (local storage) · saved ' + U.since(store.lastSavedAt) : 'Not saving', '') +
      row('Automatic snapshots', snaps.length ? snaps.length + ' kept, newest ' + U.since(snaps[snaps.length - 1].at) + ' (' + snaps[snaps.length - 1].counts.total + ' items)' : 'none yet — they appear as you work',
        snaps.length ? '<button class="btn btn-sm" data-act="snapshots">Restore a snapshot…</button>' : '') +
      row('Data file', store.fileBacked ? 'Saving to ' + U.esc(store.fileName) + (store.lastFileWrite ? ' · written ' + U.since(store.lastFileWrite) : '')
        : (store.fileSupported ? 'Not set up — your data is only in this browser' : 'This browser cannot save to a file — use Export backup'),
        store.fileBacked
          ? '<div class="row"><button class="btn btn-sm" data-act="datafile-now">Save now</button><button class="btn btn-sm" data-act="datafile-open">Open another…</button><button class="btn btn-sm" data-act="datafile-off">Stop using the file</button></div>'
          : (store.fileSupported ? '<div class="row"><button class="btn btn-sm btn-primary" data-act="datafile">Keep my data in a file…</button><button class="btn btn-sm" data-act="datafile-open">Open an existing one…</button></div>' : '')));

    html.push('<div class="divider"></div><div class="row-wrap">' +
      '<button class="btn btn-primary" data-act="export">' + ui.icon('download', 15) + 'Export backup (.json)</button>' +
      '<button class="btn" data-act="import">' + ui.icon('upload', 15) + 'Import backup</button>' +
      '<button class="btn" data-act="copy">Copy to clipboard</button>' +
      '<button class="btn" data-act="copy-ai">' + ui.icon('copy', 15) + 'Copy my week for an AI</button>' +
      '<button class="btn" data-act="sample">Load sample term</button>' +
      '<div class="spacer"></div>' +
      '<button class="btn btn-danger" data-act="reset">Erase everything</button>' +
      '</div>' +
      '<input type="file" id="importFile" accept=".json,application/json" style="display:none">' +
      '</section>');

    /* help */
    html.push('<section class="card span-2"><div class="card-title"><h3>Closing StudyFlow &amp; resources</h3>' +
      '<div class="card-actions"><button class="btn btn-sm" data-act="close-app">' + ui.icon('close', 14) + 'Close StudyFlow</button></div></div>' +
      '<p class="small muted" style="margin-bottom:8px">There is no background service, tray icon or startup entry — StudyFlow is a page in your browser, so it costs nothing while it is closed. Two habits keep it cheap while it is open:</p>' +
      '<div class="setting-row"><div class="setting-text"><div class="setting-name">Close it when you are done</div>' +
      '<div class="setting-desc"><span class="kbd">Ctrl</span>+<span class="kbd">W</span> closes the tab, or use the button above. A running focus timer is remembered for next time.</div></div></div>' +
      '<div class="setting-row"><div class="setting-text"><div class="setting-name">It stays quiet in the background</div>' +
      '<div class="setting-desc">With no focus timer running it does one light reminder check every five minutes (turn reminders off for none at all). While a timer runs in a hidden window it only wakes up every few seconds to keep the clock honest.</div></div></div>' +
      '</section>');

    html.push('<section class="card span-2"><div class="card-title"><h3>How it fits together</h3></div>' +
      '<div class="onboard">' +
      '<div class="onboard-step"><div class="num">1</div><h4>Classes and activities fill your week</h4><p>Classes carry the colour for lessons; activities cover everything else — clubs, sport, music, tutoring, work — academic or non-academic, with their own days and date range. Both show on the timetable and calendar.</p></div>' +
      '<div class="onboard-step"><div class="num">2</div><h4>Work is unlimited</h4><p>Add as many assignments as you like — homework, assignments, projects, reading, revision. Filter by class, status, type or due date, and group them however you think.</p></div>' +
      '<div class="onboard-step"><div class="num">3</div><h4>To-dos: your next actions</h4><p>Work is what you owe; to-dos are what you need to <em>do</em> — errands, questions, printing, admin. Priorities P1–P4 order them, and the Today / This week / This month chips scope them. Hover a row to reschedule with one click.</p></div>' +
      '</div>' +
      '<div class="divider"></div>' +
      '<div class="card-label" style="margin-bottom:8px">Keyboard shortcuts</div>' +
      '<div class="row-wrap small">' +
      '<span><span class="kbd">N</span> add something</span>' +
      '<span><span class="kbd">Ctrl</span>+<span class="kbd">B</span> hide / show the menu</span>' +
      '<span><span class="kbd">Esc</span> close window</span>' +
      '<span><span class="kbd">1</span>…<span class="kbd">9</span> and <span class="kbd">0</span> jump between screens</span>' +
      '<span><span class="kbd">Ctrl</span>+<span class="kbd">S</span> export a backup</span>' +
      '</div>' +
      '</section>');

    html.push('</div>');
    root.innerHTML = html.join('');
    bind(root);
  }

  function bind(root) {
    U.on(root, 'click', '[data-act]', (e, el) => {
      const act = el.dataset.act, v = el.dataset.v, id = el.dataset.id;
      switch (act) {
        case 'theme': store.setSetting('theme', v); SB.app.applyAppearance(); break;
        case 'density': store.setSetting('density', v); SB.app.applyAppearance(); break;
        case 'fs': store.setSetting('fontSize', v); SB.app.applyAppearance(); break;
        case 'add-term': termForm(null); break;
        case 'edit-term': termForm(store.term(id)); break;
        case 'use-term': store.setSetting('activeTermId', id); SB.app.toast('Now showing ' + store.term(id).name + '.'); break;
        case 'del-term': {
          ui.confirm({ title: 'Delete term?', message: 'Classes and work linked to this term stay, but they will no longer be filtered by it.', confirmLabel: 'Delete term', danger: true })
            .then((ok) => {
              if (!ok) return;
              if (store.state.settings.activeTermId === id) store.state.settings.activeTermId = null;
              store.remove('terms', id);
              SB.app.toast('Term deleted.');
            });
          break;
        }
        case 'export': doExport(); break;
        case 'copy': U.copyText(JSON.stringify(store.exportObject(), null, 2)).then(() => SB.app.toast('Backup copied to the clipboard.')).catch(() => SB.app.toast('Could not copy — use Export instead.', { type: 'err' })); break;
        case 'import': root.querySelector('#importFile').click(); break;
        case 'sample': ui.confirm({ title: 'Load sample data?', message: 'This replaces what is here now with a ready-made example term.', confirmLabel: 'Load sample' }).then((ok) => { if (ok) { store.loadSample(); SB.app.toast('Sample loaded.'); } }); break;
        case 'close-app': SB.app.closeApp(); break;
        case 'copy-ai': SB.insights.copyForAI(); break;
        case 'datafile': {
          store.chooseDataFile().then(function (name) {
            if (store.fileHandleRemembered === false) {
              ui.toast('Saving to ' + name + ' — but this browser cannot remember the file, so you may need to pick it again next time.', { type: 'err', ms: 9000 });
            } else {
              SB.app.toast('Saving your data to ' + name + ' from now on.');
            }
            SB.app.render();
          }).catch(function (err) {
            if (err && err.name === 'AbortError') return;      /* user cancelled the file dialog */
            ui.toast(err.message || 'Could not set up the data file.', { type: 'err', ms: 6000 });
          });
          break;
        }
        case 'datafile-now':
          store.writeToFile().then(function (ok) {
            SB.app.toast(ok ? 'Written to ' + store.fileName + '.' : 'Could not write the file.', { type: ok ? '' : 'err' });
            SB.app.render();
          });
          break;
        case 'datafile-open':
          store.openDataFile().then(function (name) {
            SB.app.toast('Opened ' + name + ' — its data is loaded and will be kept up to date.');
            SB.app.render();
          }).catch(function (err) {
            if (err && err.name === 'AbortError') return;
            ui.toast(err.message || 'Could not open that data file.', { type: 'err', ms: 6000 });
          });
          break;
        case 'datafile-off':
          ui.confirm({ title: 'Stop using the data file?', message: 'Your data stays in this browser and the file is left on disk untouched.', confirmLabel: 'Stop using it' })
            .then(function (ok) {
              if (!ok) return;
              store.forgetDataFile().then(function () { SB.app.render(); SB.app.toast('The data file is no longer used.'); });
            });
          break;
        case 'snapshots': {
          const list = store.snapshots().slice().reverse();
          if (!list.length) { ui.toast('No snapshots yet.', { type: 'err' }); break; }
          ui.pick({
            title: 'Restore a snapshot',
            note: 'Snapshots are automatic copies kept in this browser. Restoring one replaces what is here now.',
            options: list.map(function (s) {
              return {
                id: String(s.at),
                label: U.since(s.at) + ' · ' + s.counts.total + ' items',
                desc: new Date(s.at).toLocaleString() + ' (' + s.label + ') — ' +
                  s.counts.assignments + ' work, ' + s.counts.tasks + ' to-dos, ' + s.counts.exams + ' exams, ' +
                  s.counts.activities + ' activities, ' + s.counts.sessions + ' sessions'
              };
            })
          }).then(function (id) {
            if (!id) return;
            if (store.restoreSnapshot(Number(id))) { SB.app.render(); SB.app.toast('Snapshot restored.'); }
            else ui.toast('Could not restore that snapshot.', { type: 'err' });
          });
          break;
        }
        case 'notifications-on':
          SB.app.enableReminders().then(function (p) {
            if (p === 'granted') { ui.toast('Notifications enabled.'); SB.app.checkReminders(); }
            else if (p === 'denied') ui.toast('Your browser blocked notifications for this page. The in-app deadline pop-up still works.', { type: 'err', ms: 8000 });
            else if (p === 'unsupported') ui.toast('This browser cannot show system notifications — the Today alert strip will still work.', { type: 'err', ms: 7000 });
            else ui.toast('The browser did not grant notification permission — this is common for local files. You will still get the in-app pop-up.', { ms: 8000 });
            SB.app.render();
          });
          break;
        case 'notification-test': {
          const sendSystem = function () {
            try {
              new Notification('StudyFlow reminders are working', { body: 'This is how a deadline reminder will look.', tag: 'studyflow-test' });
              ui.toast('Test notification sent.');
              return true;
            } catch (e) {
              ui.toast('Could not show a system notification: ' + e.message, { type: 'err' });
              return false;
            }
          };
          const sendFallback = function (reason) {
            const sample = store.dueSoon(Number(store.settings().reminder.hours) || 48).slice(0, 5);
            const list = sample.length ? sample : [{ kind: 'assignment', id: 'demo', title: 'Sample: lab report', subjectId: null, label: 'due in 2 days', dueAt: Date.now() + 2 * 86400000 }];
            SB.app.showReminderPopup(list, { test: true });
            ui.toast(reason || 'Here is the in-app reminder pop-up.', { ms: 7000 });
          };
          const p = SB.app.reminderPermission();
          if (p === 'granted') { if (!sendSystem()) sendFallback('System notification failed — here is the in-app pop-up.'); break; }
          if (p === 'denied' || p === 'unsupported') { sendFallback(p === 'denied' ? 'Notifications are blocked for this page — this is the in-app pop-up.' : 'This browser has no system notifications — this is the in-app pop-up.'); break; }
          /* not decided yet: ask now, from this click, then test whatever we got */
          SB.app.enableReminders().then(function (result) {
            if (result === 'granted') { sendSystem(); }
            else sendFallback('The browser did not allow system notifications (common for local files) — this is the in-app pop-up.');
            SB.app.render();
          });
          break;
        }
        case 'reset': ui.confirm({ title: 'Erase everything?', message: 'All classes, assignments, exams, to-dos and study history on this computer will be removed. Export a backup first if you are unsure.', confirmLabel: 'Erase everything', danger: true }).then((ok) => {
          if (!ok) return;
          store.clearAll();
          SB.app.toast('All data erased.');
        }); break;
      }
    });
    U.on(root, 'change', '[data-act]', (e, el) => {
      const act = el.dataset.act;
      const num = () => Math.max(0, Number(el.value) || 0);
      switch (act) {
        case 'motion': store.setSetting('reducedMotion', el.checked); SB.app.applyAppearance(); break;
        case 'weekends': store.setSetting('showWeekends', el.checked); break;
        case 'weekstart': store.setSetting('weekStart', Number(el.value)); break;
        case 'daystart': store.setSetting('dayStart', U.clamp(Number(el.value) || 0, 0, 23)); break;
        case 'dayend': store.setSetting('dayEnd', U.clamp(Number(el.value) || 22, 1, 24)); break;
        case 'goaldaily': store.setSetting('goalDaily', num()); break;
        case 'goalweekly': store.setSetting('goalWeekly', num()); break;
        case 'pomoFocus': setPomo('focus', num() || 25); break;
        case 'pomoShort': setPomo('short', num() || 5); break;
        case 'pomoLong': setPomo('long', num() || 15); break;
        case 'autoBreak': setPomo('autoStartBreaks', el.checked); break;
        case 'autoFocus': setPomo('autoStartFocus', el.checked); break;
        case 'reminder-enabled': {
          store.state.settings.reminder = Object.assign({ enabled: true, hours: 48 }, store.state.settings.reminder, { enabled: el.checked });
          store.commit('reminder');
          if (el.checked) SB.app.enableReminders().then(function () { SB.app.checkReminders(); SB.app.render(); });
          break;
        }
        case 'reminder-hours': {
          const hours = U.clamp(Number(el.value) || 48, 1, 720);
          store.state.settings.reminder = Object.assign({ enabled: true, hours: 48 }, store.state.settings.reminder, { hours: hours });
          store.commit('reminder');
          break;
        }
      }
    });
    U.on(root, 'input', '[data-act="name"]', U.debounce((e, el) => {
      store.setSetting('name', el.value.trim());
    }, 400));
    const file = root.querySelector('#importFile');
    if (file) {
      file.addEventListener('change', function () {
        const f = file.files && file.files[0];
        if (!f) return;
        U.readTextFile(f).then((text) => {
          store.importObject(JSON.parse(text));
          SB.app.toast('Backup restored.');
        }).catch((err) => SB.app.toast('Could not read that file: ' + err.message, { type: 'err', ms: 5000 }));
        file.value = '';
      });
    }
  }

  function setPomo(key, value) {
    store.state.settings.pomodoro[key] = value;
    const t = store.state.timer;
    if (!t.running) {
      if (t.mode === 'focus') t.targetMin = store.state.settings.pomodoro.focus;
      if (t.mode === 'short') t.targetMin = store.state.settings.pomodoro.short;
      if (t.mode === 'long') t.targetMin = store.state.settings.pomodoro.long;
    }
    store.commit('pomodoro');
  }

  function termForm(existing) {
    ui.openForm({
      title: existing ? 'Edit term' : 'New term',
      fields: [
        { name: 'name', label: 'Term name', type: 'text', required: true, span: 2, placeholder: 'e.g. Fall Term 2026' },
        { name: 'start', label: 'Starts', type: 'date' },
        { name: 'end', label: 'Ends', type: 'date' }
      ],
      values: existing || { name: '', start: U.todayISO(), end: U.toISO(U.addDays(new Date(), 90)) },
      submitLabel: existing ? 'Save' : 'Add term',
      deleteLabel: existing ? 'Delete' : null,
      onDelete: existing ? () => store.remove('terms', existing.id) : null,
      onSubmit: function (vals) {
        if (vals.start && vals.end && vals.end < vals.start) { ui.toast('The end date must come after the start date.', { type: 'err' }); return false; }
        if (existing) {
          store.update('terms', existing.id, vals);
          SB.app.toast('Term saved.');
        } else {
          const t = store.add('terms', Object.assign({ id: U.uid('term') }, vals));
          if (!store.state.settings.activeTermId || store.state.settings.activeTermId === '__all') store.setSetting('activeTermId', t.id);
          SB.app.toast('Term added.');
        }
      }
    });
  }

  function doExport() {
    const name = 'studyflow-backup-' + U.todayISO() + '.json';
    if (U.download(name, JSON.stringify(store.exportObject(), null, 2))) SB.app.toast('Backup saved to your downloads folder.');
    else SB.app.toast('Could not create the file — try “Copy to clipboard”.', { type: 'err' });
  }

  SB.views.settings = {
    id: 'settings', label: 'Settings', icon: 'settings', title: 'Settings', render: render,
    exportBackup: doExport,
    subtitle: () => 'Colours, goals, terms and backups'
  };
})();
