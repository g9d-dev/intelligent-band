const EDGE_ZONE = 54;
const EDGE_SPEED = 22;

const clampUnit = value => Math.min(1, Math.max(0, value));

export function lockCursor(cursor) {
  if (!cursor || typeof document === 'undefined') return () => {};
  const previous = document.body.style.cursor;
  document.body.style.cursor = cursor;
  return () => {
    document.body.style.cursor = previous;
  };
}

export function clipBox(startX, startY, endX, endY, bounds) {
  const left = Math.min(startX, endX);
  const right = Math.max(startX, endX);
  const top = Math.min(startY, endY);
  const bottom = Math.max(startY, endY);

  const clippedLeft = Math.max(left, bounds.left);
  const clippedRight = Math.min(right, bounds.right);
  const clippedTop = Math.max(top, bounds.top);
  const clippedBottom = Math.min(bottom, bounds.bottom);

  return {
    left: clippedLeft,
    top: clippedTop,
    width: Math.max(0, clippedRight - clippedLeft),
    height: Math.max(0, clippedBottom - clippedTop),
    contentLeft: left,
    contentRight: right,
    contentTop: top,
    contentBottom: bottom,
  };
}

export function startEdgeAutoScroll(element, getPoint, onChange) {
  if (!element) return () => {};

  let frame = 0;
  let stopped = false;

  const step = () => {
    if (stopped) return;
    const rect = element.getBoundingClientRect();
    const point = getPoint();
    const zoneX = Math.min(EDGE_ZONE, Math.max(16, rect.width / 3));
    const zoneY = Math.min(EDGE_ZONE, Math.max(16, rect.height / 3));
    let dx = 0;
    let dy = 0;

    if (point.clientX < rect.left + zoneX) {
      dx = -EDGE_SPEED * clampUnit((rect.left + zoneX - point.clientX) / zoneX);
    } else if (point.clientX > rect.right - zoneX) {
      dx = EDGE_SPEED * clampUnit((point.clientX - (rect.right - zoneX)) / zoneX);
    }

    if (point.clientY < rect.top + zoneY) {
      dy = -EDGE_SPEED * clampUnit((rect.top + zoneY - point.clientY) / zoneY);
    } else if (point.clientY > rect.bottom - zoneY) {
      dy = EDGE_SPEED * clampUnit((point.clientY - (rect.bottom - zoneY)) / zoneY);
    }

    if (dx || dy) {
      const beforeLeft = element.scrollLeft;
      const beforeTop = element.scrollTop;
      element.scrollLeft += dx;
      element.scrollTop += dy;
      if (element.scrollLeft !== beforeLeft || element.scrollTop !== beforeTop) {
        onChange?.();
      }
    }

    frame = requestAnimationFrame(step);
  };

  frame = requestAnimationFrame(step);
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
  };
}
