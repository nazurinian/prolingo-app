// All rects are in layout viewport coordinates, including visualViewport offsets.
export function readingBounds(viewport, margin = 12) {
  const visual = window.visualViewport;
  const frame = viewport === window ? null : viewport.getBoundingClientRect();
  let top = Math.max(visual?.offsetTop || 0, frame?.top || 0);
  let bottom = Math.min((visual?.offsetTop || 0) + (visual?.height || innerHeight), frame?.bottom ?? Infinity);
  for (const selector of ['[data-app-header]', '[data-master-toolbar-shell]', '[data-shared-card-bilingual-toolbar]']) {
    const node = document.querySelector(selector);
    if (!node || !['fixed','sticky'].includes(getComputedStyle(node).position)) continue;
    const r = node.getBoundingClientRect();
    if (r.top <= top + 2 && r.bottom > top) top = r.bottom;
  }
  const player = document.querySelector('[data-global-player]')?.getBoundingClientRect();
  if (player?.height && player.bottom > top) bottom = Math.min(bottom, player.top);
  return { top: top + margin, bottom: Math.max(top + margin + 1, bottom - margin) };
}

export function adaptiveOffset(rect, zone, entry) {
  const height = zone.bottom - zone.top;
  const fraction = rect.height / height;
  if (!entry && rect.top >= zone.top - 1 && rect.bottom <= zone.bottom + 1) return 0;
  if (!entry && fraction > 1 && rect.top <= zone.top && rect.bottom >= zone.bottom) return 0;
  const spare = Math.max(0, height - rect.height);
  const inset = entry
    ? fraction <= .35 ? spare / 2 : fraction <= .8 ? Math.max(0, .43 * height - rect.height / 2) : 0
    : rect.top < zone.top ? Math.max(0, spare - .2 * height) : Math.min(spare, .2 * height);
  return rect.top - zone.top - inset;
}

export function tableParking({ list, isMobile, index, stride, inset = 0 }) {
  const rows = list.querySelector('[data-table-rows]');
  if (!rows || index < 0) return null;
  const element = isMobile ? document.scrollingElement : list;
  const toolbar = list.querySelector('[data-master-toolbar-shell]');
  const sticky = toolbar && getComputedStyle(toolbar).position === 'sticky' ? toolbar.offsetHeight : 0;
  const origin = rows.getBoundingClientRect().top + element.scrollTop - (isMobile ? 0 : list.getBoundingClientRect().top);
  const top = origin + index * stride - sticky - (isMobile ? 10 + inset : parseFloat(getComputedStyle(rows.parentElement).paddingTop) || 0);
  return Math.min(Math.max(0, top), Math.max(0, element.scrollHeight - element.clientHeight));
}

export function returnNeeded(rect, zone, shown) {
  const height = zone.bottom - zone.top;
  if (rect.height > height) {
    const visible = Math.min(rect.bottom, zone.bottom) - Math.max(rect.top, zone.top);
    return visible / height < (shown ? .55 : .35);
  }
  const clipped = Math.max(zone.top - rect.top, rect.bottom - zone.bottom);
  return clipped > (shown ? 2 : 6);
}
