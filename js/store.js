/* StudyFlow — state, local persistence and shared selectors */
(function () {
  'use strict';
  const U = SB.util;
  const KEY = 'studyflow.data.v1';
  const VERSION = 1;

  const DEFAULT_SETTINGS = {
    name: '',
    theme: 'sand',
    density: 'comfortable',
    fontSize: 'normal',
    reducedMotion: false,
    weekStart: 1,
    dayStart: 7,
    dayEnd: 22,
    showWeekends: true,
    goalDaily: 90,
    goalWeekly: 600,
    pomodoro: { focus: 25, short: 5, long: 15, longEvery: 4, autoStartBreaks: true, autoStartFocus: false },
    reminder: { enabled: true, hours: 48 },
    activeTermId: null,
    onboarded: false,
    sessionCount: 0
  };

  const EMPTY = () => ({
    version: VERSION,
    settings: Object.assign({}, DEFAULT_SETTINGS, { pomodoro: Object.assign({}, DEFAULT_SETTINGS.pomodoro) }),
    terms: [], subjects: [], meetings: [], activities: [], assignments: [], exams: [], tasks: [], sessions: [],
    timer: { mode: 'focus', running: false, startedAt: null, elapsedSec: 0, targetMin: 25, subjectId: null, assignmentId: null }
  });

  const store = {
    state: EMPTY(),
    storageOk: true,
    listeners: [],
    _lastError: ''
  };

  /* ---------- persistence ---------- */
  store.load = function () {
    let raw = null;
    try { raw = localStorage.getItem(KEY); }
    catch (e) { store.storageOk = false; store._lastError = e.message; }
    try { const t = localStorage.getItem(TS_KEY); if (t) store.lastSavedAt = Number(t) || null; }
    catch (e) { /* ignore */ }
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        store.state = store.migrate(parsed);
      } catch (e) {
        store._lastError = 'Saved data could not be read: ' + e.message;
        store.state = EMPTY();
      }
    }
    return store.state;
  };
  store.migrate = function (data) {
    const s = Object.assign(EMPTY(), data || {});
    s.settings = Object.assign({}, DEFAULT_SETTINGS, (data && data.settings) || {});
    s.settings.pomodoro = Object.assign({}, DEFAULT_SETTINGS.pomodoro, (data && data.settings && data.settings.pomodoro) || {});
    s.settings.reminder = Object.assign({ enabled: true, hours: 48 }, (data && data.settings && data.settings.reminder) || {});
    ['terms', 'subjects', 'meetings', 'activities', 'assignments', 'exams', 'tasks', 'sessions'].forEach((k) => {
      if (!Array.isArray(s[k])) s[k] = [];
    });
    s.timer = Object.assign({ mode: 'focus', running: false, startedAt: null, elapsedSec: 0, targetMin: s.settings.pomodoro.focus, subjectId: null, assignmentId: null }, data && data.timer);
    s.version = VERSION;
    return s;
  };
  store.save = function () {
    if (!store.storageOk) return false;
    try {
      localStorage.setItem(KEY, JSON.stringify(store.state));
      try { localStorage.setItem(TS_KEY, String(Date.now())); } catch (e) { /* timestamp is a nicety */ }
      store.lastSavedAt = Date.now();
      store.autoSnapshot();
      if (store.fileBacked) store.queueFileWrite();
      return true;
    } catch (e) {
      store.storageOk = false;
      store._lastError = e.message;
      if (store.listeners.length) store.listeners.forEach((fn) => fn('storage-error'));
      return false;
    }
  };
  store.subscribe = function (fn) { store.listeners.push(fn); return () => { store.listeners = store.listeners.filter((f) => f !== fn); }; };
  store.emit = function (reason) { store.listeners.forEach((fn) => { try { fn(reason); } catch (e) { console.error(e); } }); };
  store.commit = function (reason) { store.save(); store.emit(reason || 'change'); };

  /* ============================================================
     Data safety
     Browser storage can be wiped (clearing site data, a new browser
     profile, private windows). Two protections:
       1. rolling snapshots kept beside the data, so a bad/blank load
          can be undone;
       2. an optional real file on disk, written on every change.
     ============================================================ */
  const SNAP_KEY = 'studyflow.snapshots.v1';
  const TS_KEY = 'studyflow.savedAt.v1';
  const SNAP_MAX = 5;
  const SNAP_EVERY = 30 * 1000;
  store.lastSavedAt = null;
  store.fileSupported = !!(typeof window !== 'undefined' && (window.showSaveFilePicker || window.showOpenFilePicker));
  store.fileBacked = false;
  store.fileName = '';
  store.needsFilePermission = false;

  function countItems(d) {
    const c = {};
    ['terms', 'subjects', 'meetings', 'activities', 'assignments', 'exams', 'tasks', 'sessions']
      .forEach((k) => { c[k] = ((d && d[k]) || []).length; });
    c.total = c.terms + c.subjects + c.meetings + c.activities + c.assignments + c.exams + c.tasks + c.sessions;
    return c;
  }
  store.countItems = function () { return countItems(store.state); };

  store.snapshots = function () {
    try {
      const raw = localStorage.getItem(SNAP_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  };
  /** Store a copy of the current data (kept to the last few). */
  store.takeSnapshot = function (label) {
    if (!store.storageOk) return null;
    const counts = countItems(store.state);
    if (!counts.total) return null;                 /* nothing worth keeping */
    try {
      const json = JSON.stringify(store.state);
      if (json.length > 400000) return null;        /* don't fill the quota */
      const list = store.snapshots();
      const last = list[list.length - 1];
      list.push({ at: Date.now(), label: label || 'auto', counts: counts, data: JSON.parse(json) });
      while (list.length > SNAP_MAX) list.shift();
      localStorage.setItem(SNAP_KEY, JSON.stringify(list));
      return { at: list[list.length - 1].at, label: label || 'auto', counts: counts };
    } catch (e) { return null; }
  };
  /** Snapshot at most every few minutes while you work. */
  store.autoSnapshot = function () {
    const list = store.snapshots();
    const last = list[list.length - 1];
    if (last && Date.now() - last.at < SNAP_EVERY) return null;
    return store.takeSnapshot('auto');
  };
  store.restoreSnapshot = function (at) {
    const list = store.snapshots();
    const s = at ? list.filter((x) => x.at === at)[0] : list[list.length - 1];
    if (!s || !s.data) return false;
    store.takeSnapshot('before-restore');
    store.replaceAll(s.data);
    return true;
  };

  /* ---------- optional: keep the data in a real file on disk ---------- */
  const DB_NAME = 'studyflow', DB_STORE = 'handles';
  let fileHandle = null, fileTimer = null;

  function idbOpen() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function idbSet(key, val) {
    return idbOpen().then((db) => new Promise((res, rej) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(val, key);
      tx.oncomplete = () => res(true);
      tx.onerror = () => rej(tx.error);
    }));
  }
  function idbGet(key) {
    return idbOpen().then((db) => new Promise((res, rej) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const r = tx.objectStore(DB_STORE).get(key);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
  }
  function idbDel(key) {
    return idbOpen().then((db) => new Promise((res) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete(key);
      tx.oncomplete = () => res(true);
    }));
  }
  function payload() {
    return JSON.stringify(Object.assign({}, store.state, { app: 'StudyFlow', savedAt: new Date().toISOString() }), null, 1);
  }
  store.queueFileWrite = function () {
    if (!store.fileBacked || !fileHandle) return;
    if (fileTimer) clearTimeout(fileTimer);
    fileTimer = setTimeout(function () { fileTimer = null; store.writeToFile(); }, 500);
  };
  store.writeToFile = function () {
    if (!fileHandle) return Promise.resolve(false);
    return fileHandle.createWritable()
      .then((w) => w.write(payload()).then(() => w.close()))
      .then(() => { store.lastFileWrite = Date.now(); return true; })
      .catch((e) => { store._lastError = 'File save failed: ' + e.message; return false; });
  };
  /** Pick (or create) the file the app keeps your data in. */
  store.chooseDataFile = function () {
    if (!store.fileSupported) return Promise.reject(new Error('This browser cannot save to a file — use “Export backup” instead.'));
    return window.showSaveFilePicker({
      suggestedName: 'studyflow-data.json',
      types: [{ description: 'StudyFlow data', accept: { 'application/json': ['.json'] } }]
    }).then((handle) => {
      fileHandle = handle;
      store.fileName = handle.name || 'studyflow-data.json';
      store.fileBacked = true;
      store.needsFilePermission = false;
      return idbSet('datafile', handle).then(function () { store.fileHandleRemembered = true; })
        .catch(function () { store.fileHandleRemembered = false; })
        .then(() => store.writeToFile());
    }).then(() => store.fileName);
  };
  /** Open an existing StudyFlow JSON file and keep saving to it. */
  store.openDataFile = function () {
    if (!window.showOpenFilePicker) return Promise.reject(new Error('This browser cannot open a data file — use “Import backup” instead.'));
    return window.showOpenFilePicker({
      multiple: false,
      types: [{ description: 'StudyFlow data', accept: { 'application/json': ['.json'] } }]
    }).then(function (handles) {
      const handle = handles[0];
      return handle.getFile().then(function (f) { return f.text(); }).then(function (text) {
        const data = JSON.parse(text);
        store.replaceAll(data);
        fileHandle = handle;
        store.fileName = handle.name || 'studyflow-data.json';
        store.fileBacked = true;
        store.needsFilePermission = false;
        return idbSet('datafile', handle).catch(function () { store.fileHandleRemembered = false; }).then(function () {
          return store.writeToFile();
        });
      }).then(function () { return store.fileName; });
    });
  };
  /**
   * After a restart: adopt the saved handle when the browser still trusts it,
   * otherwise flag that one click is needed to re-connect.
   */
  store.reconnectDataFile = function (opts) {
    if (!store.fileSupported) return Promise.resolve(null);
    return idbGet('datafile').then((handle) => {
      if (!handle) return null;
      return handle.queryPermission({ mode: 'readwrite' }).then((perm) => {
        if (perm !== 'granted') {
          store.needsFilePermission = true;
          store.fileName = handle.name || '';
          if (opts && opts.request) {
            return handle.requestPermission({ mode: 'readwrite' }).then((asked) => {
              if (asked !== 'granted') return null;
              fileHandle = handle; store.fileBacked = true; store.needsFilePermission = false;
              return store.loadFromFile();
            });
          }
          return null;
        }
        fileHandle = handle;
        store.fileBacked = true;
        store.needsFilePermission = false;
        store.fileName = handle.name || '';
        return store.loadFromFile();
      });
    }).catch(() => null);
  };
  /** Adopt whatever is in the data file when it is at least as new as this browser's copy. */
  store.loadFromFile = function () {
    if (!fileHandle) return Promise.resolve(false);
    return fileHandle.getFile()
      .then((f) => f.text())
      .then((text) => {
        if (!text || !text.trim()) return false;      /* empty file: keep what we have and write to it */
        const data = JSON.parse(text);
        const localCount = countItems(store.state).total;
        const fileTime = data.savedAt ? new Date(data.savedAt).getTime() : 0;
        const localTime = store.lastSavedAt || 0;
        if (localCount === 0 || fileTime > localTime + 1000) {
          store.state = store.migrate(data);
          store.lastSavedAt = Date.now();
          store.save();
          store.emit('file-load');
          store.adoptedFromFile = true;
          return true;
        }
        store.save();                                  /* keep the browser copy and refresh the file */
        return false;
      })
      .catch((e) => { store._lastError = 'Could not read the data file: ' + e.message; return false; });
  };
  store.forgetDataFile = function () {
    fileHandle = null; store.fileBacked = false; store.fileName = ''; store.needsFilePermission = false;
    return idbDel('datafile').catch(() => false);
  };
  store.flushFile = function () {
    if (fileTimer) { clearTimeout(fileTimer); fileTimer = null; }
    if (store.fileBacked) store.writeToFile();
  };

  /* ---------- generic CRUD ---------- */
  store.list = function (name) { return store.state[name] || []; };
  store.byId = function (name, id) { return store.list(name).filter((x) => x.id === id)[0] || null; };
  store.add = function (name, item, opts) {
    const arr = store.state[name];
    arr.push(item);
    if (!(opts && opts.silent)) store.commit('add:' + name);
    return item;
  };
  store.update = function (name, id, patch, opts) {
    const it = store.byId(name, id);
    if (!it) return null;
    Object.assign(it, patch);
    if (!(opts && opts.silent)) store.commit('update:' + name);
    return it;
  };
  store.remove = function (name, id, opts) {
    const arr = store.state[name];
    const i = arr.findIndex((x) => x.id === id);
    if (i < 0) return false;
    arr.splice(i, 1);
    if (!(opts && opts.silent)) store.commit('remove:' + name);
    return true;
  };
  store.replaceAll = function (data) {
    store.takeSnapshot('before-replace');
    store.state = store.migrate(data);
    store.commit('reload');
  };

  /* ---------- settings ---------- */
  store.settings = function () { return store.state.settings; };
  store.setSetting = function (key, value) {
    store.state.settings[key] = value;
    store.commit('settings');
  };

  /* ---------- terms ---------- */
  store.activeTerm = function () {
    const id = store.state.settings.activeTermId;
    if (id === '__all') return null;   // explicit "show every class" choice
    const t = id ? store.byId('terms', id) : null;
    if (t) return t;
    const today = U.todayISO();
    const current = store.list('terms').filter((x) => x.start && x.end && x.start <= today && today <= x.end);
    if (current.length) return current[0];
    return store.list('terms')[0] || null;
  };
  store.term = function (id) { return store.byId('terms', id); };
  store.termLabel = function (id) { const t = store.byId('terms', id); return t ? t.name : 'No term'; };
  /** Is a term active on the given date (falls back to true for undated terms)? */
  store.termCovers = function (termId, iso) {
    if (!termId) return true;
    const t = store.byId('terms', termId);
    if (!t) return true;
    if (!t.start || !t.end) return true;
    return t.start <= iso && iso <= t.end;
  };

  /* ---------- subjects ---------- */
  store.subject = function (id) { return store.byId('subjects', id); };
  store.subjectName = function (id) { const s = store.subject(id); return s ? s.name : 'Unassigned'; };
  store.subjectColor = function (id) {
    const s = store.subject(id);
    if (s && s.color) return s.color;
    return U.colorFor(U.stableHash(id || 'none'));
  };
  store.subjectChip = function (id, extraCls) {
    const s = store.subject(id);
    const c = store.subjectColor(id);
    const name = s ? s.name : 'No class';
    return '<span class="chip ' + (extraCls || '') + '" style="' + U.chipStyle(c) + '"><i class="chip-dot" style="background:' + c + '"></i>' + U.esc(name) + '</span>';
  };

  /* ---------- meetings (repeating classes) ---------- */
  /**
   * The date range a repeating class runs for.
   * repeatMode 'term' (default) follows the term's start/end dates;
   * repeatMode 'dates' uses the class's own from/to dates.
   */
  store.meetingRange = function (m) {
    if (m && m.repeatMode === 'once') {
      const d = m.onDate || m.from || '';
      return { from: d, to: d, source: 'once' };
    }
    if (m && m.repeatMode === 'dates') {
      return { from: m.from || '', to: m.to || '', source: 'dates' };
    }
    const t = m && m.termId ? store.byId('terms', m.termId) : null;
    return { from: (t && t.start) || '', to: (t && t.end) || '', source: 'term', term: t };
  };
  /** Does this class actually run on the given date? */
  store.meetingCovers = function (m, iso) {
    if (!iso) return true;
    if (!store.termCovers(m.termId, iso)) return false;
    const r = store.meetingRange(m);
    if (r.from && iso < r.from) return false;
    if (r.to && iso > r.to) return false;
    return true;
  };
  store.describeRange = function (m) {
    const r = store.meetingRange(m);
    if (r.source === 'once') {
      return r.from ? 'Once on ' + U.fmtDateMed(r.from) : 'One-off — no date picked yet';
    }
    if (!r.from && !r.to) {
      return r.source === 'dates'
        ? 'Repeats with no end date — set one in Classes'
        : 'No term dates set — repeats without an end';
    }
    const txt = (r.from ? U.fmtDateShort(r.from) : '…') + ' – ' + (r.to ? U.fmtDateShort(r.to) : '…');
    return r.source === 'term' ? 'Term dates: ' + txt : txt;
  };
  store.meetingEnded = function (m) {
    const r = store.meetingRange(m);
    return !!(r.to && r.to < U.todayISO());
  };
  /* the same repeat logic applies to activities */
  store.repeatRange = store.meetingRange;
  store.repeatCovers = store.meetingCovers;
  store.repeatEnded = store.meetingEnded;
  store.meetingsForDay = function (dayIdx, termId, iso) {
    return U.sortBy(
      store.list('meetings').filter((m) => {
        if ((m.days || []).indexOf(dayIdx) < 0) return false;
        if (termId && m.termId !== termId) return false;
        if (iso && !store.meetingCovers(m, iso)) return false;
        return true;
      }),
      (m) => U.parseHM(m.start)
    );
  };
  store.meetingsForSubject = function (subjectId) {
    return U.sortBy(store.list('meetings').filter((m) => m.subjectId === subjectId), (m) => U.parseHM(m.start));
  };
  store.meetingSummary = function (m) {
    const days = (m.days || []).slice().sort().map((d) => U.DOW_SHORT[d]).join(', ');
    return (days || 'No days set') + (m.start ? ' · ' + U.fmtTimeRange(m.start, m.end) : '');
  };

  /* ---------- activities (academic + non-academic commitments) ---------- */
  store.ACTIVITY_CATEGORIES = [
    { id: 'academic', label: 'Academic', desc: 'Study groups, tutoring, extra classes, labs, revision sessions', color: '#7A6BA8' },
    { id: 'nonacademic', label: 'Non-academic', desc: 'Clubs, sport, music, part-time work, volunteering', color: '#B08648' }
  ];
  store.activityCategory = function (id) {
    return store.ACTIVITY_CATEGORIES.filter((c) => c.id === id)[0] || store.ACTIVITY_CATEGORIES[1];
  };
  store.activity = function (id) { return store.byId('activities', id); };
  /** Activities borrow the linked class's colour, otherwise their category colour. */
  store.activityColor = function (a) {
    if (a && a.subjectId) return store.subjectColor(a.subjectId);
    return store.activityCategory(a && a.category).color;
  };
  store.activitiesForDay = function (dayIdx, termId, iso) {
    return U.sortBy(store.list('activities').filter((a) => {
      /* a one-off happens on its date, whatever weekday it lands on */
      if (a.repeatMode !== 'once' && (a.days || []).indexOf(dayIdx) < 0) return false;
      if (termId && a.termId !== termId) return false;
      if (iso && !store.repeatCovers(a, iso)) return false;
      return true;
    }), (a) => U.parseHM(a.start));
  };

  /* ---------- assignments ---------- */
  store.assignment = function (id) { return store.byId('assignments', id); };
  store.openAssignments = function (termId) {
    return store.list('assignments').filter((a) => a.status !== 'done' && (!termId || !a.termId || a.termId === termId));
  };
  store.assignmentsDueBetween = function (fromISO, toISO) {
    return store.list('assignments').filter((a) => a.due && a.due >= fromISO && a.due <= toISO);
  };
  store.overdueAssignments = function () {
    const today = U.todayISO();
    return store.list('assignments').filter((a) => a.status !== 'done' && a.due && a.due < today);
  };
  store.assignmentProgress = function (a) {
    if (a.status === 'done') return 100;
    if (Array.isArray(a.subtasks) && a.subtasks.length) {
      const done = a.subtasks.filter((s) => s.done).length;
      return Math.round((done / a.subtasks.length) * 100);
    }
    return U.clamp(Number(a.progress) || 0, 0, 100);
  };

  /* ---------- exams ---------- */
  store.upcomingExams = function (days) {
    const today = U.todayISO();
    const limit = days ? U.toISO(U.addDays(new Date(), days)) : '9999-12-31';
    return U.sortBy(store.list('exams').filter((e) => e.date && e.date >= today && e.date <= limit), (e) => e.date + (e.time || ''));
  };
  store.examProgress = function (e) {
    if (!Array.isArray(e.topics) || !e.topics.length) return e.status === 'done' ? 100 : 0;
    return Math.round((e.topics.filter((t) => t.done).length / e.topics.length) * 100);
  };

  /* ---------- tasks (priority to-do) ---------- */
  store.task = function (id) { return store.byId('tasks', id); };
  store.openTasks = function () { return store.list('tasks').filter((t) => !t.done); };
  store.nextOrder = function (priority) {
    const arr = store.list('tasks').filter((t) => Number(t.priority) === Number(priority));
    return arr.length ? Math.max.apply(null, arr.map((t) => Number(t.order) || 0)) + 1 : 1;
  };

  /* ---------- study sessions ---------- */
  store.sessionsInRange = function (fromISO, toISO) {
    return store.list('sessions').filter((s) => {
      const d = (s.endedAt || s.startedAt || '').slice(0, 10);
      return d && d >= fromISO && d <= toISO;
    });
  };
  store.todaySessions = function () { const t = U.todayISO(); return store.sessionsInRange(t, t); };
  store.weekSessions = function () {
    const w = U.weekDates(U.todayISO(), store.state.settings.weekStart);
    return store.sessionsInRange(w[0], w[6]);
  };
  store.minutesBySubject = function (sessions) {
    const m = new Map();
    sessions.forEach((s) => {
      const k = s.subjectId || 'none';
      m.set(k, (m.get(k) || 0) + (Number(s.minutes) || 0));
    });
    return m;
  };
  store.logSession = function (opts) {
    const minutes = Math.round(opts.minutes || 0);
    if (minutes <= 0) return null;
    const endedAt = opts.endedAt || new Date().toISOString();
    const s = {
      id: U.uid('ses'),
      subjectId: opts.subjectId || null,
      assignmentId: opts.assignmentId || null,
      minutes: minutes,
      startedAt: opts.startedAt || new Date(Date.now() - minutes * 60000).toISOString(),
      endedAt: endedAt,
      kind: opts.kind || 'focus',
      note: opts.note || ''
    };
    store.state.sessions.push(s);
    store.state.settings.sessionCount = (store.state.settings.sessionCount || 0) + 1;
    // keep study time on the linked assignment
    if (s.assignmentId) {
      const a = store.assignment(s.assignmentId);
      if (a) a.spentMinutes = (Number(a.spentMinutes) || 0) + minutes;
    }
    store.commit('session');
    return s;
  };

  /* ---------- aggregate stats ---------- */
  /* ---------- deadline reminders ---------- */
  const REMIND_KEY = 'studyflow.reminded.v1';
  /** Everything with a deadline inside the next `hours` (and anything already overdue). */
  store.dueSoon = function (hours) {
    const span = Number(hours) > 0 ? Number(hours) : 48;
    const now = Date.now(), limit = now + span * 3600000;
    const out = [];
    const add = (kind, item, ts, title, subjectId, hm) => {
      if (ts == null || ts > limit) return;
      out.push({
        kind: kind, id: item.id, title: title, subjectId: subjectId || null,
        dueAt: ts, hm: hm || '', label: U.untilLabel(ts, hm)
      });
    };
    store.list('assignments').forEach(function (a) {
      if (a.status === 'done' || !a.due) return;
      add('assignment', a, U.dueTimestamp(a.due, a.dueTime, '23:59'), a.title, a.subjectId, a.dueTime);
    });
    store.list('exams').forEach(function (e) {
      if (!e.date) return;
      /* an exam that has already happened is not a deadline — it is in the past */
      if (e.date < U.todayISO()) return;
      add('exam', e, U.dueTimestamp(e.date, e.time, '09:00'), e.title, e.subjectId, e.time);
    });
    store.list('tasks').forEach(function (t) {
      if (t.done || !t.due) return;
      add('task', t, U.dueTimestamp(t.due, '', '23:59'), t.title, t.subjectId, '');
    });
    out.sort(function (a, b) { return a.dueAt - b.dueAt; });
    return out;
  };
  /** Honest headline: overdue items are not "in the next N hours". */
  store.reminderHeadline = function (items, hours) {
    const now = Date.now();
    const over = items.filter(function (i) { return i.dueAt < now; }).length;
    const up = items.length - over;
    const h = Number(hours) || 48;
    if (!items.length) return 'Nothing due';
    if (over && up) return over + ' overdue · ' + up + ' due within ' + h + 'h';
    if (over) return over + ' overdue deadline' + (over === 1 ? '' : 's');
    return up + ' deadline' + (up === 1 ? '' : 's') + ' in the next ' + h + ' hours';
  };
  store.reminderKey = function (item) { return item.kind + ':' + item.id + ':' + item.dueAt; };
  store.reminded = function () {
    try { return JSON.parse(localStorage.getItem(REMIND_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  };
  store.markReminded = function (items) {
    const map = store.reminded();
    const cutoff = Date.now() - 45 * 86400000;
    Object.keys(map).forEach(function (k) { if (!(map[k] > cutoff)) delete map[k]; });
    items.forEach(function (it) { map[store.reminderKey(it)] = Date.now(); });
    try { localStorage.setItem(REMIND_KEY, JSON.stringify(map)); } catch (e) { /* not fatal */ }
  };
  store.clearReminded = function () {
    try { localStorage.removeItem(REMIND_KEY); } catch (e) { /* ignore */ }
  };

  store.stats = function () {
    const today = U.todayISO();
    const inSeven = U.toISO(U.addDays(new Date(), 7));
    const week = U.weekDates(today, store.state.settings.weekStart);
    const todaySessions = store.todaySessions();
    const weekSessions = store.weekSessions();
    const weekAssignments = store.assignmentsDueBetween(week[0], week[6]).filter((a) => a.status !== 'done');
    /* genuinely the next 7 days (today through today+7), not the Mon–Sun calendar week */
    const dueNext7 = store.list('assignments').filter((a) => a.status !== 'done' && a.due && a.due >= today && a.due <= inSeven);
    const dueNext7Exams = store.upcomingExams(7);
    return {
      todayMinutes: U.sum(todaySessions, (s) => Number(s.minutes) || 0),
      weekMinutes: U.sum(weekSessions, (s) => Number(s.minutes) || 0),
      todaySessions: todaySessions,
      weekSessions: weekSessions,
      overdue: store.overdueAssignments().length,
      dueWeek: weekAssignments.length,
      dueNext7: dueNext7.length,
      dueNext7List: dueNext7,
      dueNext7Exams: dueNext7Exams.length,
      openTasks: store.openTasks().length,
      openTasksToday: store.openTasks().filter((t) => t.due && t.due <= today).length,
      openTasksNoDate: store.openTasks().filter((t) => !t.due).length,
      p1Tasks: store.openTasks().filter((t) => Number(t.priority) === 1).length,
      upcomingExams: store.upcomingExams(14).length,
      weekRange: week
    };
  };

  /* ---------- import / export ---------- */
  store.exportObject = function () {
    return Object.assign({}, store.state, { exportedAt: new Date().toISOString(), app: 'StudyFlow' });
  };
  store.importObject = function (data) {
    if (!data || typeof data !== 'object') throw new Error('That file does not look like a StudyFlow backup.');
    if (!data.settings && !data.subjects && !data.assignments) throw new Error('That file has no StudyFlow data in it.');
    store.replaceAll(data);
  };
  store.clearAll = function () {
    store.takeSnapshot('before-erase');
    store.state = EMPTY();
    store.commit('cleared');
  };

  /* ---------- sample data ---------- */
  store.loadSample = function () {
    store.takeSnapshot('before-sample');
    const fresh = EMPTY();
    const term = { id: 'term_sample', name: 'Fall Term', start: U.toISO(U.addDays(new Date(), -30)), end: U.toISO(U.addDays(new Date(), 70)) };
    fresh.terms = [term];
    const defs = [
      { name: 'Biology 101', color: '#5E8A63', teacher: 'Ms. Chan', room: 'Lab 3', days: [1, 3, 5], start: '09:00', end: '10:15' },
      { name: 'Calculus', color: '#4C7A9C', teacher: 'Mr. Lau', room: 'B204', days: [1, 2, 4], start: '10:30', end: '11:45' },
      { name: 'World History', color: '#B08334', teacher: 'Mrs. Ho', room: 'A110', days: [2, 4], start: '13:00', end: '14:15' },
      { name: 'English Literature', color: '#9B6483', teacher: 'Mr. Yeung', room: 'C301', days: [3, 5], start: '14:30', end: '15:45' },
      { name: 'Computer Science', color: '#5C6BA8', teacher: 'Ms. Ng', room: 'Comp Lab', days: [2, 4], start: '15:00', end: '16:30' }
    ];
    const subjects = [], meetings = [];
    defs.forEach((d, i) => {
      const sid = 'subj_sample_' + i;
      subjects.push({ id: sid, name: d.name, color: d.color, teacher: d.teacher, room: d.room, notes: '', createdAt: new Date().toISOString() });
      const mtg = { id: 'mtg_sample_' + i, subjectId: sid, termId: term.id, days: d.days, start: d.start, end: d.end, location: d.room, repeatMode: 'term', from: '', to: '' };
      // one class demonstrates its own shorter repeat range
      if (d.name === 'Computer Science') {
        mtg.repeatMode = 'dates';
        mtg.from = U.toISO(U.addDays(new Date(), -30));
        mtg.to = U.toISO(U.addDays(new Date(), 14));
      }
      meetings.push(mtg);
    });
    fresh.subjects = subjects;
    fresh.meetings = meetings;
    const D = (n) => U.toISO(U.addDays(new Date(), n));
    fresh.assignments = [
      { id: 'asg_1', subjectId: 'subj_sample_0', title: 'Cell structure lab report', type: 'assignment', due: D(1), dueTime: '23:59', priority: 1, status: 'doing', progress: 40, estMinutes: 120, spentMinutes: 45, notes: 'Include labelled diagrams of the mitochondria and chloroplast.', subtasks: [{ id: 'st1', text: 'Collect microscope photos', done: true }, { id: 'st2', text: 'Write method section', done: false }, { id: 'st3', text: 'Draw labelled diagrams', done: false }], createdAt: new Date().toISOString(), completedAt: null },
      { id: 'asg_2', subjectId: 'subj_sample_1', title: 'Problem set 6 (integrals)', type: 'homework', due: D(2), dueTime: '08:00', priority: 2, status: 'todo', progress: 0, estMinutes: 90, spentMinutes: 0, notes: 'Questions 12–24, show all working.', subtasks: [], createdAt: new Date().toISOString(), completedAt: null },
      { id: 'asg_3', subjectId: 'subj_sample_2', title: 'Essay: causes of WWI', type: 'assignment', due: D(5), dueTime: '17:00', priority: 2, status: 'doing', progress: 15, estMinutes: 180, spentMinutes: 30, notes: '1200 words, at least 5 sources.', subtasks: [{ id: 'st4', text: 'Outline thesis', done: true }, { id: 'st5', text: 'Find 5 sources', done: false }], createdAt: new Date().toISOString(), completedAt: null },
      { id: 'asg_4', subjectId: 'subj_sample_4', title: 'Build a to-do app with arrays', type: 'project', due: D(9), dueTime: '23:59', priority: 3, status: 'todo', progress: 0, estMinutes: 240, spentMinutes: 0, notes: 'Pairs allowed. Submit .zip with screenshots.', subtasks: [], createdAt: new Date().toISOString(), completedAt: null },
      { id: 'asg_5', subjectId: 'subj_sample_3', title: 'Read Macbeth Act 2', type: 'reading', due: D(0), dueTime: '20:00', priority: 2, status: 'todo', progress: 0, estMinutes: 45, spentMinutes: 0, notes: 'Note 3 quotes about ambition.', subtasks: [], createdAt: new Date().toISOString(), completedAt: null },
      { id: 'asg_6', subjectId: 'subj_sample_0', title: 'Revise photosynthesis notes', type: 'study', due: D(-1), dueTime: '', priority: 1, status: 'todo', progress: 60, estMinutes: 40, spentMinutes: 20, notes: '', subtasks: [], createdAt: new Date().toISOString(), completedAt: null }
    ];
    fresh.exams = [
      { id: 'exam_1', subjectId: 'subj_sample_1', title: 'Calculus midterm', kind: 'midterm', date: D(6), time: '09:00', duration: 90, location: 'Hall A', topics: [{ id: 't1', text: 'Limits & continuity', done: true }, { id: 't2', text: 'Differentiation rules', done: true }, { id: 't3', text: 'Integration by parts', done: false }, { id: 't4', text: 'Series', done: false }], status: 'upcoming', score: '', notes: 'Calculator allowed.', createdAt: new Date().toISOString() },
      { id: 'exam_2', subjectId: 'subj_sample_0', title: 'Biology quiz: cell cycle', kind: 'quiz', date: D(3), time: '09:00', duration: 30, location: 'Lab 3', topics: [{ id: 't5', text: 'Mitosis stages', done: false }, { id: 't6', text: 'Meiosis', done: false }], status: 'upcoming', score: '', notes: '', createdAt: new Date().toISOString() },
      { id: 'exam_3', subjectId: 'subj_sample_2', title: 'History final exam', kind: 'final', date: D(28), time: '13:30', duration: 150, location: 'Hall B', topics: [{ id: 't7', text: 'Unit 1–5 revision', done: false }], status: 'upcoming', score: '', notes: 'Essay-based.', createdAt: new Date().toISOString() }
    ];
    fresh.tasks = [
      { id: 'task_1', title: 'Print lab report draft', priority: 1, due: D(0), subjectId: 'subj_sample_0', done: false, notes: 'Library printer closes at 8pm.', group: 'School', createdAt: new Date().toISOString(), completedAt: null, order: 1 },
      { id: 'task_2', title: 'Ask Mr. Lau about question 18', priority: 1, due: D(0), subjectId: 'subj_sample_1', done: false, notes: '', group: 'School', createdAt: new Date().toISOString(), completedAt: null, order: 2 },
      { id: 'task_3', title: 'Return library books', priority: 2, due: D(2), subjectId: '', done: false, notes: '', group: 'Personal', createdAt: new Date().toISOString(), completedAt: null, order: 1 },
      { id: 'task_4', title: 'Study 30 min of vocabulary', priority: 2, due: D(0), subjectId: 'subj_sample_3', done: true, notes: '', group: 'School', createdAt: new Date().toISOString(), completedAt: new Date().toISOString(), order: 2 },
      { id: 'task_5', title: 'Plan weekend revision timetable', priority: 3, due: D(4), subjectId: '', done: false, notes: '', group: 'Personal', createdAt: new Date().toISOString(), completedAt: null, order: 1 },
      { id: 'task_6', title: 'Watch CS lecture recording', priority: 4, due: '', subjectId: 'subj_sample_4', done: false, notes: '', group: 'School', createdAt: new Date().toISOString(), completedAt: null, order: 1 }
    ];
    const ses = [];
    for (let i = 6; i >= 0; i--) {
      const subs = ['subj_sample_0', 'subj_sample_1', 'subj_sample_2', 'subj_sample_4', 'subj_sample_3'];
      const n = 1 + (i % 3);
      for (let j = 0; j < n; j++) {
        const mins = [25, 45, 30, 50][(i + j) % 4];
        const d = U.addDays(new Date(), -i);
        d.setHours(16 + j, 10, 0, 0);
        ses.push({ id: 'ses_sample_' + i + '_' + j, subjectId: subs[(i + j) % subs.length], assignmentId: null, minutes: mins, startedAt: d.toISOString(), endedAt: new Date(d.getTime() + mins * 60000).toISOString(), kind: 'focus', note: '' });
      }
    }
    fresh.sessions = ses;
    fresh.activities = [
      { id: 'act_1', title: 'Robotics Club', category: 'nonacademic', kind: 'Club', subjectId: '', days: [3], start: '16:30', end: '18:00', location: 'Workshop 2', notes: 'Bring the kit bag.', termId: term.id, repeatMode: 'term', from: '', to: '' },
      { id: 'act_2', title: 'Biology study group', category: 'academic', kind: 'Study group', subjectId: 'subj_sample_0', days: [2], start: '17:00', end: '18:00', location: 'Library, level 3', notes: '', termId: term.id, repeatMode: 'term', from: '', to: '' },
      { id: 'act_3', title: 'Football training', category: 'nonacademic', kind: 'Sport', subjectId: '', days: [2, 4], start: '18:30', end: '20:00', location: 'Sports field', notes: '', termId: term.id, repeatMode: 'term', from: '', to: '' },
      { id: 'act_4', title: 'Violin lesson', category: 'nonacademic', kind: 'Music lesson', subjectId: '', days: [5], start: '17:00', end: '17:45', location: 'Room 12', notes: '', termId: term.id, repeatMode: 'dates', from: U.toISO(U.addDays(new Date(), -30)), to: U.toISO(U.addDays(new Date(), 21)) },
      { id: 'act_5', title: 'Tutoring: Calculus', category: 'academic', kind: 'Tutoring', subjectId: 'subj_sample_1', days: [6], start: '10:00', end: '11:00', location: 'Online', notes: '', termId: term.id, repeatMode: 'term', from: '', to: '' }
    ];
    fresh.settings.activeTermId = term.id;
    fresh.settings.name = store.state.settings.name || '';
    fresh.settings.onboarded = true;
    fresh.timer.targetMin = fresh.settings.pomodoro.focus;
    store.state = fresh;
    store.commit('sample');
  };

  SB.store = store;
})();
