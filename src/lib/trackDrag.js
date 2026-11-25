export const trackDrag = { current: null };

export function parseTrackDrag(value) {
  try {
    const data = typeof value === 'string' ? JSON.parse(value) : value;
    if (data && (data.kind === 'new' || data.kind === 'move')) return data;
  } catch (_) {
    return null;
  }
  return null;
}
