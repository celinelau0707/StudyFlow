/* StudyFlow — shared helpers (dates, formatting, colors, DOM) */
window.SB = window.SB || {};
(function () {
  'use strict';
  const U = {};

  const DOW_LONG = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const DOW_SHORT = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const DOW_MIN = ['S','M','T','W','T','F','S'];
  const MON_LONG = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const MON_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  U.DOW_LONG = DOW_LONG; U.DOW_SHORT = DOW_SHORT; U.DOW_MIN = DOW_MIN;
  U.MON_LONG = MON_LONG; U.MON_SHORT = MON_SHORT;

  const pad = (n) => String(n).padStart(2, '0');
  U.pad = pad;

  /* ---------- ids ---------- */
  U.uid = function (prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  };

  /* ---------- dates: stored as 'YYYY-MM-DD', times as 'HH:MM' ---------- */
  U.toISO = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  U.fromISO = function (s) {
    if (!s) return null;
    const p = String(s).split('-').map(Number);
    const d = new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
    return isNaN(d.getTime()) ? null : d;
  };
  U.todayISO = function () { return U.toISO(new Date()); };
  U.nowHM = function () { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  U.parseHM = function (s) {
    if (!s) return 0;
    const p = String(s).split(':').map(Number);
    return (p[0] || 0) * 60 + (p[1] || 0);
  };
  U.toHM = function (mins) {
    mins = Math.max(0, Math.round(mins));
    return pad(Math.floor(mins / 60) % 24) + ':' + pad(mins % 60);
  };
  U.addDays = function (date, n) { const d = new Date(date.getTime()); d.setDate(d.getDate() + n); return d; };
  U.addMonths = function (date, n) { const d = new Date(date.getFullYear(), date.getMonth() + n, 1); return d; };
  U.startOfWeek = function (date, weekStart) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diff = (d.getDay() - (weekStart || 0) + 7) % 7;
    return U.addDays(d, -diff);
  };
  U.startOfMonth = function (date) { return new Date(date.getFullYear(), date.getMonth(), 1); };
  U.endOfMonth = function (date) { return new Date(date.getFullYear(), date.getMonth() + 1, 0); };
  U.isSameDay = function (a, b) {
    return !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  };
  U.diffDays = function (fromISO, toISO) {
    const a = U.fromISO(fromISO), b = U.fromISO(toISO);
    if (!a || !b) return null;
    const ms = new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate());
    return Math.round(ms / 86400000);
  };
  U.weekDates = function (anchorISO, weekStart) {
    const start = U.startOfWeek(U.fromISO(anchorISO) || new Date(), weekStart);
    const out = [];
    for (let i = 0; i < 7; i++) out.push(U.toISO(U.addDays(start, i)));
    return out;
  };

  /* ---------- date / time formatting ---------- */
  U.fmtTime = function (hm) {
    if (!hm) return '';
    const m = U.parseHM(hm), h24 = Math.floor(m / 60), mm = m % 60;
    const ap = h24 < 12 ? 'AM' : 'PM';
    let h = h24 % 12; if (h === 0) h = 12;
    return h + (mm ? ':' + pad(mm) : '') + ' ' + ap;
  };
  U.fmtTimeRange = function (a, b) { return U.fmtTime(a) + (b ? ' – ' + U.fmtTime(b) : ''); };
  U.fmtDateShort = function (iso) {
    const d = U.fromISO(iso); if (!d) return '';
    return MON_SHORT[d.getMonth()] + ' ' + d.getDate();
  };
  U.fmtDateMed = function (iso) {
    const d = U.fromISO(iso); if (!d) return '';
    return DOW_SHORT[d.getDay()] + ', ' + MON_SHORT[d.getMonth()] + ' ' + d.getDate();
  };
  U.fmtDateLong = function (iso) {
    const d = U.fromISO(iso); if (!d) return '';
    return DOW_LONG[d.getDay()] + ', ' + MON_LONG[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
  };
  U.fmtWeekRange = function (startISO, endISO) {
    const a = U.fromISO(startISO), b = U.fromISO(endISO);
    if (!a || !b) return '';
    const sameMonth = a.getMonth() === b.getMonth();
    return MON_SHORT[a.getMonth()] + ' ' + a.getDate() + ' – ' + (sameMonth ? '' : MON_SHORT[b.getMonth()] + ' ') + b.getDate();
  };
  U.fmtMinutes = function (mins) {
    mins = Math.round(mins || 0);
    if (mins <= 0) return '0m';
    const h = Math.floor(mins / 60), m = mins % 60;
    if (h && m) return h + 'h ' + m + 'm';
    if (h) return h + 'h';
    return m + 'm';
  };
  U.fmtClock = function (secs) {
    secs = Math.max(0, Math.floor(secs));
    const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
    return (h ? h + ':' + pad(m) : pad(m)) + ':' + pad(s);
  };
  U.plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); };
  U.since = function (ts) {
    if (!ts) return 'unknown';
    const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return 'just now';
    const m = Math.round(s / 60);
    if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60);
    if (h < 24) return h + ' h ago';
    const d = Math.round(h / 24);
    return d + (d === 1 ? ' day ago' : ' days ago');
  };
  /** Milliseconds for a stored date + optional time (falls back to a sensible default). */
  U.dueTimestamp = function (iso, hm, fallbackHM) {
    const d = U.fromISO(iso);
    if (!d) return null;
    const t = hm || fallbackHM || '23:59';
    const p = String(t).split(':').map(Number);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), p[0] || 0, p[1] || 0).getTime();
  };
  /** Human phrase for the time until a deadline. */
  U.untilLabel = function (ts, hm) {
    if (ts == null) return 'no date';
    const now = Date.now(), diff = ts - now;
    const hours = Math.round(diff / 3600000);
    const time = hm ? ' at ' + U.fmtTime(hm) : '';
    if (diff < 0) {
      const d = Math.floor(-diff / 86400000);
      if (d >= 1) return 'overdue ' + d + (d === 1 ? ' day' : ' days');
      return 'overdue';
    }
    if (hours < 1) return 'due within the hour';
    if (hours < 24) return 'due in ' + hours + 'h' + time;
    const d = Math.round(diff / 86400000);
    if (d === 1) return 'due tomorrow' + time;
    return 'due in ' + d + ' days' + time;
  };

  /** Due-date phrasing used across the app. */
  U.dueInfo = function (iso, hm) {
    if (!iso) return { tone: 'none', label: 'No due date', short: '—', days: null };
    const d = U.diffDays(U.todayISO(), iso);
    const time = hm ? ' · ' + U.fmtTime(hm) : '';
    if (d < 0) return { tone: 'overdue', days: d, label: (d === -1 ? 'Yesterday' : Math.abs(d) + ' days overdue'), short: Math.abs(d) + 'd late' };
    if (d === 0) return { tone: 'today', days: 0, label: 'Due today' + time, short: 'today' };
    if (d === 1) return { tone: 'soon', days: 1, label: 'Due tomorrow' + time, short: 'tomorrow' };
    if (d <= 7) return { tone: 'soon', days: d, label: 'Due in ' + d + ' days · ' + U.fmtDateMed(iso), short: 'in ' + d + 'd' };
    if (d <= 31) return { tone: 'later', days: d, label: 'Due ' + U.fmtDateMed(iso), short: U.fmtDateShort(iso) };
    return { tone: 'later', days: d, label: (U.diffDays(iso, U.todayISO()) !== null && d > 364 ? 'Due next year' : 'Due ' + U.fmtDateMed(iso)), short: U.fmtDateShort(iso) };
  };
  U.isThisWeek = function (iso, weekStart) {
    if (!iso) return false;
    const week = U.weekDates(U.todayISO(), weekStart);
    return week.indexOf(iso) !== -1;
  };
  U.isThisMonth = function (iso) {
    if (!iso) return false;
    const d = U.fromISO(iso), n = new Date();
    return d && d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth();
  };

  /* ---------- generic helpers ---------- */
  U.clamp = function (v, lo, hi) { return Math.min(hi, Math.max(lo, v)); };
  U.sum = function (arr, fn) { return (arr || []).reduce((a, x) => a + (fn ? fn(x) : x), 0); };
  U.uniq = function (arr) { return Array.from(new Set(arr)); };
  U.groupBy = function (arr, fn) {
    const m = new Map();
    (arr || []).forEach((x) => {
      const k = fn(x);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(x);
    });
    return m;
  };
  U.sortBy = function (arr, fn, dir) {
    const d = dir === 'desc' ? -1 : 1;
    return (arr || []).slice().sort((a, b) => {
      const x = fn(a), y = fn(b);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      if (typeof x === 'string' || typeof y === 'string') return d * String(x).localeCompare(String(y));
      return d * (x - y);
    });
  };
  U.escapeRe = function (s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  U.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };
  U.attr = U.esc;
  U.initials = function (s) {
    const parts = String(s || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  };
  U.debounce = function (fn, ms) {
    let t; return function () { const a = arguments, self = this; clearTimeout(t); t = setTimeout(() => fn.apply(self, a), ms || 180); };
  };
  U.stableHash = function (s) {
    let h = 0; s = String(s || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  };

  /* ---------- DOM ---------- */
  U.h = function (tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'html') node.innerHTML = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
        else if (k === 'dataset') Object.assign(node.dataset, v);
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
        else node.setAttribute(k, v === true ? '' : v);
      }
    }
    const add = (c) => {
      if (c == null || c === false) return;
      if (Array.isArray(c)) return c.forEach(add);
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    };
    add(children);
    return node;
  };
  U.qs = function (sel, root) { return (root || document).querySelector(sel); };
  U.qsa = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  U.on = function (root, event, sel, handler) {
    root.addEventListener(event, function (e) {
      const t = e.target.closest(sel);
      if (t && root.contains(t)) handler(e, t);
    });
  };
  U.svg = function (paths, size) {
    const s = size || 18;
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + paths + '</svg>';
  };

  /* ---------- colors ---------- */
  U.SUBJECT_COLORS = [
    { name: 'Terracotta', hex: '#B4654A' },
    { name: 'Ochre', hex: '#B08334' },
    { name: 'Olive', hex: '#7C8A46' },
    { name: 'Sage', hex: '#5E8A63' },
    { name: 'Teal', hex: '#3F7E7A' },
    { name: 'Mist blue', hex: '#4C7A9C' },
    { name: 'Indigo', hex: '#5C6BA8' },
    { name: 'Plum', hex: '#7A5C93' },
    { name: 'Mauve', hex: '#9B6483' },
    { name: 'Rosewood', hex: '#A65A62' },
    { name: 'Clay', hex: '#9A7250' },
    { name: 'Slate', hex: '#68727D' }
  ];
  U.colorFor = function (i) { return U.SUBJECT_COLORS[Math.abs(i || 0) % U.SUBJECT_COLORS.length].hex; };
  U.hexA = function (hex, a) {
    let h = String(hex || '#888').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h.slice(0, 6), 16);
    if (isNaN(n)) return 'rgba(136,136,136,' + a + ')';
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  };
  U.mix = function (hex, other, t) {
    const p = (h) => { h = String(h).replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; const n = parseInt(h.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const a = p(hex), b = p(other);
    const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  };
  U.luminance = function (hex) {
    const p = (h) => { h = String(h).replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; const n = parseInt(h.slice(0, 6), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const [r, g, b] = p(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  /** Readable text colour for a coloured chip/block background. */
  U.onColor = function (hex) {
    const dark = U.mix(hex, '#000000', 0.62);
    return U.luminance(hex) > 0.42 ? U.mix(hex, '#000000', 0.72) : U.mix(hex, '#ffffff', 0.92);
  };
  /** Soft tinted chip style from a class colour. */
  U.chipStyle = function (hex) {
    return 'background:' + U.hexA(hex, 0.16) + ';color:' + U.mix(hex, '#000000', 0.35) + ';border-color:' + U.hexA(hex, 0.3);
  };

  /* ---------- files ---------- */
  U.download = function (filename, text, mime) {
    try {
      const blob = new Blob([text], { type: mime || 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 400);
      return true;
    } catch (e) { return false; }
  };
  U.readTextFile = function (file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsText(file);
    });
  };
  U.copyText = function (text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    } catch (e) { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      return Promise.resolve();
    } catch (e) { return Promise.reject(e); }
  };

  /* ---------- shared labels ---------- */
  U.ASSIGNMENT_TYPES = [
    { id: 'homework', label: 'Homework', icon: '✎' },
    { id: 'assignment', label: 'Assignment', icon: '▤' },
    { id: 'study', label: 'Study / revision', icon: '◉' },
    { id: 'project', label: 'Project', icon: '◆' },
    { id: 'reading', label: 'Reading', icon: '❯' },
    { id: 'other', label: 'Other', icon: '•' }
  ];
  U.EXAM_KINDS = [
    { id: 'quiz', label: 'Quiz' },
    { id: 'test', label: 'Test' },
    { id: 'midterm', label: 'Midterm' },
    { id: 'final', label: 'Final exam' },
    { id: 'practical', label: 'Practical / oral' }
  ];
  U.PRIORITIES = [
    { id: 1, label: 'P1 · Urgent', short: 'P1', cls: 'badge-p1', color: '#B04A38' },
    { id: 2, label: 'P2 · High', short: 'P2', cls: 'badge-p2', color: '#C07E33' },
    { id: 3, label: 'P3 · Normal', short: 'P3', cls: 'badge-p3', color: '#5E7C8A' },
    { id: 4, label: 'P4 · Someday', short: 'P4', cls: 'badge-p4', color: '#7C8577' }
  ];
  U.priority = function (n) { return U.PRIORITIES.filter((p) => p.id === Number(n))[0] || U.PRIORITIES[2]; };
  U.typeLabel = function (id) { const t = U.ASSIGNMENT_TYPES.filter((x) => x.id === id)[0]; return t ? t.label : 'Task'; };

  SB.util = U;
})();
