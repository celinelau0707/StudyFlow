/* StudyFlow — tiny dependency-free SVG charts */
(function () {
  'use strict';
  const U = SB.util;
  const C = {};

  /** Circular progress ring. */
  C.ring = function (o) {
    o = o || {};
    const size = o.size || 96;
    const stroke = o.stroke || 9;
    const max = o.max > 0 ? o.max : 1;
    const value = Math.max(0, Number(o.value) || 0);
    const pct = U.clamp(value / max, 0, 1);
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;
    const color = o.color || 'var(--accent)';
    const fill = o.bg || 'var(--surface-3)';
    return '' +
      '<div class="ring" style="width:' + size + 'px;height:' + size + 'px">' +
      '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + fill + '" stroke-width="' + stroke + '"/>' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + stroke +
      '" stroke-linecap="round" stroke-dasharray="' + circ + '" stroke-dashoffset="' + (circ * (1 - pct)) +
      '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>' +
      '</svg>' +
      '<div class="ring-text"><span class="ring-num">' + U.esc(o.label != null ? o.label : Math.round(pct * 100) + '%') + '</span>' +
      (o.caption ? '<span class="ring-cap">' + U.esc(o.caption) + '</span>' : '') +
      '</div></div>';
  };

  /** Vertical bar chart: data = [{label, value, today}] */
  C.bars = function (data, o) {
    o = o || {};
    const max = Math.max(o.max || 0, Math.max.apply(null, data.map((d) => Number(d.value) || 0)) , 1);
    const fmt = o.format || ((v) => Math.round(v));
    return '<div class="day-bars">' + data.map((d) => {
      const v = Number(d.value) || 0;
      const h = Math.round((v / max) * 100);
      return '<div class="day-bar-col" title="' + U.esc(d.label + ': ' + fmt(v)) + '">' +
        '<div class="day-bar' + (v <= 0 ? ' empty' : '') + (d.today ? ' today' : '') + '" style="height:' + (v <= 0 ? 3 : Math.max(4, h)) + '%;' + (d.color ? 'background:' + d.color : '') + '"></div>' +
        '<div class="day-label">' + U.esc(d.short || d.label) + '</div>' +
        '</div>';
    }).join('') + '</div>';
  };

  /** Horizontal comparison bars: data = [{name, value, color}] */
  C.hBars = function (data, o) {
    o = o || {};
    const max = Math.max(o.max || 0, Math.max.apply(null, data.map((d) => Number(d.value) || 0)), 1);
    const fmt = o.format || ((v) => Math.round(v));
    if (!data.length) return '<p class="small muted" style="padding:8px 0">' + U.esc(o.empty || 'Nothing recorded yet.') + '</p>';
    return data.map((d) => {
      const v = Number(d.value) || 0;
      return '<div class="subj-bar-row">' +
        '<div class="subj-bar-name" title="' + U.esc(d.name) + '">' + U.esc(d.name) + '</div>' +
        '<div class="subj-bar-track"><div class="subj-bar-fill" style="width:' + Math.max(2, Math.round((v / max) * 100)) + '%;background:' + (d.color || 'var(--accent)') + '"></div></div>' +
        '<div class="subj-bar-val">' + U.esc(fmt(v)) + '</div>' +
        '</div>';
    }).join('');
  };

  SB.charts = C;
})();
