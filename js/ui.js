/* StudyFlow — modals, toasts, form builder, pickers */
(function () {
  'use strict';
  const U = SB.util;
  const UI = {};
  const modalRoot = document.getElementById('modalRoot');
  const toastRoot = document.getElementById('toastRoot');
  const stack = [];

  /* ---------- icons ---------- */
  const ICONS = {
    today: '<rect x="3.5" y="4.5" width="17" height="16" rx="2.5"/><path d="M3.5 9.5h17M8 3v3M16 3v3"/><path d="M8 13.5h3"/>',
    schedule: '<rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M8.5 9.5v11M14.5 9.5v11M3 15h18"/>',
    assignments: '<path d="M5 4.5h9.5L19 9v10.5H5z"/><path d="M14 4.5V9h5"/><path d="M8 13h7M8 16.5h5"/>',
    exams: '<path d="M6 3.5h12v17l-6-3.2-6 3.2z"/><path d="M9.5 9.5h5M9.5 13h3"/>',
    tasks: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M7.5 12l2.4 2.4L16.5 8"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4.2l2.6 1.6M9.5 2.6h5"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v3.5M16 3v3.5"/><circle cx="8.6" cy="14" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="14" r="1.1" fill="currentColor" stroke="none"/><circle cx="15.4" cy="14" r="1.1" fill="currentColor" stroke="none"/>',
    classes: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15.5H6.5A2.5 2.5 0 0 0 4 21V5.5Z"/><path d="M8 7.5h7M8 11h5"/>',
    activities: '<circle cx="12" cy="9.3" r="5.4"/><path d="M8.6 13.9L7.2 21l4.8-2.5L16.8 21l-1.4-7.1"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 2.6 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9.5 4.6a2 2 0 1 1 4 0A1.7 1.7 0 0 0 16.4 5.8l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21.4 11a2 2 0 1 1 0 4Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4L20 8l-4-4L4 16z"/><path d="M14.5 5.5l4 4"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    play: '<path d="M8 5.5l11 6.5-11 6.5z"/>',
    pause: '<path d="M9 5.5v13M15 5.5v13"/>',
    stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
    download: '<path d="M12 4v11M7.5 11L12 15.5 16.5 11M5 19.5h14"/>',
    upload: '<path d="M12 19.5V8.5M7.5 12.5L12 8l4.5 4.5M5 4.5h14"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    book: '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15.5H7.5A2.5 2.5 0 0 0 5 21V5.5Z"/>',
    grip: '<circle cx="9" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.4" fill="currentColor" stroke="none"/>',
    star: '<path d="M12 4l2.4 5 5.6.7-4 3.9 1 5.6-5-2.8-5 2.8 1-5.6-4-3.9 5.6-.7z"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6.5A2.5 2.5 0 0 0 4 5.5v6A2.5 2.5 0 0 0 6.5 14"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    bell: '<path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4 1.5 5.5 1.5 5.5H5S6.5 14 6.5 10Z"/><path d="M10 19a2 2 0 0 0 4 0"/>'
  };
  UI.icon = function (name, size) {
    const p = ICONS[name] || ICONS.check;
    return '<svg viewBox="0 0 24 24" width="' + (size || 18) + '" height="' + (size || 18) + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  };
  UI.rawIcon = function (name, size) { return UI.icon(name, size); };

  /* ---------- toast ---------- */
  UI.toast = function (message, opts) {
    opts = opts || {};
    const node = U.h('div', { class: 'toast ' + (opts.type || '') });
    node.appendChild(U.h('span', { text: message }));
    if (opts.actionLabel && opts.onAction) {
      node.appendChild(U.h('button', { text: opts.actionLabel, onclick: () => { opts.onAction(); node.remove(); } }));
    }
    toastRoot.appendChild(node);
    const ms = opts.ms || (opts.actionLabel ? 6500 : 2600);
    setTimeout(() => {
      node.style.transition = 'opacity .2s, transform .2s';
      node.style.opacity = '0'; node.style.transform = 'translateY(6px)';
      setTimeout(() => node.remove(), 220);
    }, ms);
    return node;
  };

  /* ---------- modal ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && stack.length) {
      const top = stack[stack.length - 1];
      if (top.dismissable !== false) { e.stopPropagation(); top.close(); }
    }
  });

  UI.modal = function (opts) {
    opts = opts || {};
    const overlay = U.h('div', { class: 'overlay' });
    const modal = U.h('div', { class: 'modal ' + (opts.wide ? 'wide' : ''), role: 'dialog', 'aria-modal': 'true' });
    const head = U.h('div', { class: 'modal-head' });
    head.appendChild(U.h('h2', { text: opts.title || '' }));
    const closeBtn = U.h('button', { class: 'icon-btn', title: 'Close (Esc)', html: UI.icon('close'), onclick: () => close() });
    head.appendChild(closeBtn);
    const body = U.h('div', { class: 'modal-body' });
    const foot = U.h('div', { class: 'modal-foot' });
    modal.appendChild(head);
    modal.appendChild(body);
    modal.appendChild(foot);
    overlay.appendChild(modal);
    modalRoot.appendChild(overlay);

    if (typeof opts.body === 'string') body.innerHTML = opts.body;
    else if (opts.body) body.appendChild(opts.body);

    const handle = { overlay: overlay, modal: modal, body: body, foot: foot, dismissable: opts.dismissable !== false };
    handle.close = function () {
      const i = stack.indexOf(handle);
      if (i >= 0) stack.splice(i, 1);
      overlay.remove();
      if (opts.onClose) opts.onClose();
    };
    handle.setTitle = function (t) { head.querySelector('h2').textContent = t; };
    if (opts.footer === false) foot.remove();
    else if (opts.footer) { if (typeof opts.footer === 'string') foot.innerHTML = opts.footer; else foot.appendChild(opts.footer); }
    /* safety: never stack two identical dialogs opened by the same click */
    const now = Date.now();
    if (opts.title && UI._lastTitle === opts.title && now - (UI._lastAt || 0) < 400 && stack.length) {
      stack[stack.length - 1].close();
    }
    UI._lastTitle = opts.title || null;
    UI._lastAt = now;
    stack.push(handle);
    overlay.addEventListener('mousedown', function (e) { if (e.target === overlay && handle.dismissable) close(); });
    setTimeout(() => {
      const focusable = modal.querySelector('input:not([type=hidden]),textarea,select,button.btn-primary');
      if (focusable) { try { focusable.focus(); if (focusable.select && focusable.type === 'text') focusable.select(); } catch (e) { /* ignore */ } }
    }, 30);
    return handle;
  };
  function close() {
    if (stack.length) stack[stack.length - 1].close();
  }
  UI.closeTop = close;

  UI.confirm = function (opts) {
    opts = typeof opts === 'string' ? { message: opts } : (opts || {});
    return new Promise((resolve) => {
      let settled = false;
      let m = null;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        if (m) m.close();
        resolve(value);
      };
      const body = U.h('div', {}, [U.h('p', { text: opts.message || 'Are you sure?', class: 'small' })]);
      if (opts.detail) body.appendChild(U.h('p', { class: 'small muted', text: opts.detail }));
      const foot = U.h('div', { class: 'row' });
      foot.appendChild(U.h('div', { class: 'spacer' }));
      foot.appendChild(U.h('button', { class: 'btn', text: opts.cancelLabel || 'Cancel', onclick: () => finish(false) }));
      foot.appendChild(U.h('button', {
        class: 'btn ' + (opts.danger ? 'btn-danger' : 'btn-primary'), text: opts.confirmLabel || 'Confirm',
        onclick: () => finish(true)
      }));
      m = UI.modal({ title: opts.title || 'Please confirm', body: body, footer: foot, onClose: () => finish(false) });
    });
  };

  /** Delete with an undo toast — safer than a blocking confirm. */
  UI.deleteWithUndo = function (collection, id, label) {
    const item = SB.store.byId(collection, id);
    if (!item) return;
    const index = SB.store.list(collection).indexOf(item);
    SB.store.remove(collection, id);
    UI.toast('Deleted “' + (label || 'item') + '”', {
      actionLabel: 'Undo',
      onAction: function () {
        const arr = SB.store.list(collection);
        arr.splice(Math.max(0, index), 0, item);
        SB.store.commit('undo-delete');
      }
    });
  };

  /* ---------- selection picker ---------- */
  UI.pick = function (opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      let settled = false;
      let m = null;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        if (m) m.close();
        resolve(value);
      };
      const body = U.h('div', { class: 'list' });
      (opts.options || []).forEach((o) => {
        const btn = U.h('button', { class: 'task', style: { textAlign: 'left', width: '100%', cursor: 'pointer' } });
        if (o.color) btn.appendChild(U.h('span', { class: 'prio-bar', style: { background: o.color } }));
        else if (o.icon) btn.appendChild(U.h('span', { class: 'stat-icon', style: { width: '32px', height: '32px', flex: '0 0 32px' }, html: UI.icon(o.icon, 17) }));
        const txt = U.h('span', { class: 'grow' });
        txt.appendChild(U.h('span', { class: 'task-title', text: o.label }));
        if (o.desc) txt.appendChild(U.h('span', { class: 'small muted', style: { display: 'block', marginTop: '3px' }, text: o.desc }));
        btn.appendChild(txt);
        btn.appendChild(U.h('span', { class: 'muted', html: UI.icon('chevron', 16) }));
        btn.addEventListener('click', () => finish(o.id));
        body.appendChild(btn);
      });
      if (opts.note) body.appendChild(U.h('p', { class: 'small muted', text: opts.note }));
      m = UI.modal({ title: opts.title || 'Choose one', body: body, footer: false, onClose: () => finish(null) });
    });
  };

  /* ---------- form builder ---------- */
  function fieldNode(f, values) {
    const wrap = U.h('div', { class: 'field', style: { gridColumn: 'span ' + (f.span || 1) } });
    const val = values && values[f.name] != null ? values[f.name] : f.value;
    if (f.type !== 'checkbox' && f.type !== 'html') {
      const lab = U.h('label', { class: 'field-label', for: 'f_' + f.name, text: f.label || '' });
      wrap.appendChild(lab);
    }
    let input;
    const common = { id: 'f_' + f.name, name: f.name };
    switch (f.type) {
      case 'textarea':
        input = U.h('textarea', Object.assign({ class: 'textarea', rows: f.rows || 3, placeholder: f.placeholder || '' }, common));
        input.value = val == null ? '' : val;
        break;
      case 'select':
        input = U.h('select', Object.assign({ class: 'select' }, common));
        (f.options || []).forEach((o) => {
          const opt = U.h('option', { value: o.value, text: o.label });
          if (String(o.value) === String(val == null ? '' : val)) opt.selected = true;
          input.appendChild(opt);
        });
        break;
      case 'checkbox':
        input = U.h('label', { class: 'check' });
        input.appendChild(U.h('input', Object.assign({ type: 'checkbox' }, common)));
        input.firstChild.checked = !!val;
        input.appendChild(U.h('span', { text: f.label || '' }));
        break;   /* the wrapping label is appended once, after the switch */
      case 'days': {
        input = U.h('div', { class: 'day-toggles', id: 'f_' + f.name, dataset: { name: f.name } });
        const cur = Array.isArray(val) ? val.map(Number) : [];
        for (let i = 0; i < 7; i++) {
          const b = U.h('button', { type: 'button', class: 'day-toggle' + (cur.indexOf(i) >= 0 ? ' on' : ''), text: U.DOW_MIN[i], dataset: { day: i } });
          b.addEventListener('click', () => b.classList.toggle('on'));
          input.appendChild(b);
        }
        break;
      }
      case 'priority': {
        input = U.h('div', { class: 'day-toggles', id: 'f_' + f.name });
        U.PRIORITIES.forEach((p) => {
          const b = U.h('button', { type: 'button', class: 'day-toggle', style: { width: 'auto', padding: '6px 12px' }, text: p.short + ' · ' + p.label.split('· ')[1], dataset: { prio: p.id } });
          if (Number(val || f.value || 3) === p.id) b.classList.add('on');
          b.addEventListener('click', () => {
            U.qsa('button', input).forEach((x) => x.classList.remove('on'));
            b.classList.add('on');
          });
          input.appendChild(b);
        });
        break;
      }
      case 'seg': {
        input = U.h('div', { class: 'day-toggles', id: 'f_' + f.name, dataset: { seg: f.name } });
        (f.options || []).forEach((o) => {
          const b = U.h('button', { type: 'button', class: 'day-toggle', style: { width: 'auto', padding: '7px 14px' }, text: o.label, dataset: { value: o.value } });
          if (String(val == null ? f.value : val) === String(o.value)) b.classList.add('on');
          b.addEventListener('click', () => {
            U.qsa('button', input).forEach((x) => x.classList.remove('on'));
            b.classList.add('on');
            if (f.onChange) f.onChange(o.value, input);
          });
          input.appendChild(b);
        });
        break;
      }
      case 'color': {
        input = U.h('div', { id: 'f_' + f.name });
        const row = U.h('div', { class: 'swatch-row' });
        const custom = U.h('input', { class: 'input', style: { marginTop: '9px', maxWidth: '150px' }, placeholder: '#B4654A' });
        const cur = String(val || U.SUBJECT_COLORS[0].hex).toUpperCase();
        U.SUBJECT_COLORS.forEach((c) => {
          const sw = U.h('button', { type: 'button', class: 'swatch' + (c.hex.toUpperCase() === cur ? ' sel' : ''), style: { background: c.hex }, title: c.name, dataset: { hex: c.hex } });
          sw.addEventListener('click', () => {
            U.qsa('.swatch', row).forEach((x) => x.classList.remove('sel'));
            sw.classList.add('sel');
            custom.value = c.hex;
          });
          row.appendChild(sw);
        });
        custom.value = cur;
        custom.addEventListener('input', () => {
          const v = custom.value.trim();
          U.qsa('.swatch', row).forEach((x) => x.classList.toggle('sel', x.dataset.hex.toUpperCase() === v.toUpperCase()));
        });
        input.appendChild(row);
        input.appendChild(custom);
        break;
      }
      case 'range': {
        input = U.h('div', { id: 'f_' + f.name });
        const r = U.h('input', Object.assign({ type: 'range', min: f.min || 0, max: f.max || 100, step: f.step || 5, style: { width: '100%', accentColor: 'var(--accent)' } }, common));
        r.value = val == null ? (f.value || 0) : val;
        const out = U.h('span', { class: 'small muted', text: (r.value || 0) + (f.suffix || '') });
        r.addEventListener('input', () => { out.textContent = r.value + (f.suffix || ''); });
        input.appendChild(r);
        input.appendChild(out);
        break;
      }
      case 'html':
        input = U.h('div', { html: f.html || '' });
        break;
      case 'number':
      case 'date':
      case 'time':
      case 'text':
      default:
        input = U.h('input', Object.assign({ class: 'input', type: f.type || 'text', placeholder: f.placeholder || '' }, common));
        if (f.min != null) input.min = f.min;
        if (f.max != null) input.max = f.max;
        if (f.step != null) input.step = f.step;
        input.value = val == null ? '' : val;
        break;
    }
    wrap.appendChild(input);
    if (f.hint) wrap.appendChild(U.h('div', { class: 'field-hint', text: f.hint }));
    return wrap;
  }

  UI.readForm = function (container, fields) {
    const out = {};
    fields.forEach((f) => {
      const el = container.querySelector('#f_' + f.name);
      if (!el) { out[f.name] = f.type === 'days' ? [] : ''; return; }
      switch (f.type) {
        case 'checkbox': {
          /* the id can be on the wrapping label or on the checkbox itself */
          const box = (el.tagName || '').toLowerCase() === 'input' ? el : el.querySelector('input');
          out[f.name] = !!(box && box.checked);
          break;
        }
        case 'days': out[f.name] = U.qsa('.day-toggle.on', el).map((b) => Number(b.dataset.day)); break;
        case 'priority': {
          const on = el.querySelector('.day-toggle.on');
          out[f.name] = on ? Number(on.dataset.prio) : 3;
          break;
        }
        case 'seg': {
          const on = el.querySelector('.day-toggle.on');
          out[f.name] = on ? on.dataset.value : ((f.options && f.options[0]) ? f.options[0].value : '');
          break;
        }
        case 'color': {
          const sel = el.querySelector('.swatch.sel');
          const custom = el.querySelector('input.input').value.trim();
          out[f.name] = (custom && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(custom)) ? custom : (sel ? sel.dataset.hex : U.SUBJECT_COLORS[0].hex);
          break;
        }
        case 'range': out[f.name] = Number(el.querySelector('input').value); break;
        case 'number': out[f.name] = el.value === '' ? null : Number(el.value); break;
        case 'html': break;
        default: out[f.name] = el.value == null ? '' : String(el.value).trim();
      }
    });
    return out;
  };

  /** Build a form body element from field specs. */
  UI.buildForm = function (fields, values) {
    const grid = U.h('div', { class: 'form-grid', style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '13px' } });
    fields.forEach((f) => grid.appendChild(fieldNode(f, values)));
    return grid;
  };

  /**
   * Standard add/edit dialog.
   * opts: {title, fields, values, submitLabel, onSubmit(values)->bool|undefined, extraFooter:[nodes], wide, deleteLabel, onDelete}
   */
  UI.openForm = function (opts) {
    const fields = opts.fields || [];
    const body = UI.buildForm(fields, opts.values);
    const foot = U.h('div', { class: 'row', style: { width: '100%' } });
    if (opts.deleteLabel) {
      foot.appendChild(U.h('button', {
        class: 'btn btn-danger', text: opts.deleteLabel,
        onclick: () => { m.close(); if (opts.onDelete) opts.onDelete(); }
      }));
    }
    (opts.extraFooter || []).forEach((n) => foot.appendChild(n));
    foot.appendChild(U.h('div', { class: 'spacer' }));
    foot.appendChild(U.h('button', { class: 'btn', text: 'Cancel', onclick: () => m.close() }));
    const submit = U.h('button', {
      class: 'btn btn-primary', text: opts.submitLabel || 'Save',
      onclick: () => {
        const values = UI.readForm(body, fields);
        const missing = fields.filter((f) => f.required && (values[f.name] === '' || values[f.name] == null || (Array.isArray(values[f.name]) && !values[f.name].length)));
        if (missing.length) {
          UI.toast('Please fill in: ' + missing.map((f) => f.label).join(', '), { type: 'err' });
          const el = body.querySelector('#f_' + missing[0].name);
          if (el && el.focus) el.focus();
          return;
        }
        const res = opts.onSubmit ? opts.onSubmit(values) : true;
        if (res !== false) m.close();
      }
    });
    foot.appendChild(submit);
    const m = UI.modal({ title: opts.title, body: body, footer: foot, wide: opts.wide });
    body.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); submit.click(); }
    });
    if (opts.afterRender) opts.afterRender(body, m);
    return m;
  };

  /** Small popover-style chooser for quick values. */
  UI.quickPick = function (anchor, options, onPick) {
    const rect = anchor.getBoundingClientRect();
    const menu = U.h('div', {
      class: 'card', style: {
        position: 'fixed', zIndex: 300, minWidth: '190px', padding: '6px',
        left: Math.min(rect.left, window.innerWidth - 230) + 'px', top: (rect.bottom + 6) + 'px', boxShadow: 'var(--shadow-lg)'
      }
    });
    options.forEach((o) => {
      const b = U.h('button', { class: 'nav-item', style: { width: '100%' }, text: o.label });
      b.addEventListener('click', () => { menu.remove(); back.remove(); onPick(o.value); });
      menu.appendChild(b);
    });
    const back = U.h('div', { style: { position: 'fixed', inset: '0', zIndex: 299 }, onclick: () => { menu.remove(); back.remove(); } });
    document.body.appendChild(back);
    document.body.appendChild(menu);
  };

  SB.ui = UI;
})();
