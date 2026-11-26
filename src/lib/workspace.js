import { findInstrumentPreset, toTrackData } from './instruments';

const APP = 'intelligent-band';
const VERSION = 2;
const STEP = 0.25;
const MIN_BARS = 30;
const MAX_BARS = 1024;
const BAR_THRESHOLD_RATIO = 2 / 3;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const num = (value, fallback) => {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
};
const snap = value => Math.round(value / STEP) * STEP;
const intOr = (value, fallback) => {
  const result = Math.round(num(value, fallback));
  return Number.isFinite(result) ? result : fallback;
};

function trailingId(value, fallback = 1) {
  const match = String(value || '').match(/(\d+)$/);
  return match ? Math.max(fallback, Number(match[1]) + 1) : fallback;
}

export function buildWorkspacePayload(project) {
  return {
    app: APP,
    version: VERSION,
    format: 'json',
    bpm: project.bpm,
    beatsPerBar: project.beatsPerBar,
    bars: project.bars,
    grid: STEP,
    tracks: project.tracks.map((track, order) => ({
      id: track.id,
      type: track.type,
      name: track.name,
      order,
    })),
    segments: project.segments.map(segment => ({
      id: segment.id,
      inst: segment.inst,
      start: segment.start,
      len: segment.len,
      notes: segment.notes.map(note => ({
        id: note.id,
        start: note.start,
        len: note.len,
        pitch: note.pitch,
        volume: note.volume ?? 100,
      })),
    })),
  };
}

export function serializeWorkspace(payload) {
  return JSON.stringify(payload, null, 2);
}

export function parseWorkspace(value) {
  if (!value || typeof value === 'object') return value;
  if (ArrayBuffer.isView(value)) {
    return JSON.parse(new TextDecoder().decode(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)));
  }
  if (value instanceof ArrayBuffer) {
    return JSON.parse(new TextDecoder().decode(new Uint8Array(value)));
  }
  if (typeof value === 'string') return JSON.parse(value);
  throw new Error('工作区数据格式无效');
}

export function normalizeWorkspace(value) {
  const data = parseWorkspace(value);
  if (!data || typeof data !== 'object') throw new Error('工程文件内容无效');
  if (data.app && data.app !== APP) throw new Error('不是 Intelligent Band 工程文件');
  if (data.version && data.version > VERSION) throw new Error('工程文件版本过新');

  const bpm = clamp(intOr(data.bpm, 120), 40, 240);
  const beatsPerBar = clamp(intOr(data.beatsPerBar, 4), 1, 16);
  const rawTracks = Array.isArray(data.tracks) ? [...data.tracks] : [];
  rawTracks.sort((a, b) => num(a?.order, 0) - num(b?.order, 0));

  const tracks = [];
  const trackMap = new Map();
  const trackIds = new Set();
  let nextTrackId = 1;

  for (const raw of rawTracks) {
    const preset = findInstrumentPreset(raw?.type) || findInstrumentPreset(raw?.name);
    if (!preset) continue;
    const rawId = String(raw?.id || '');
    let id = rawId || `${preset.type}-${tracks.length + 1}`;
    while (trackIds.has(id)) id = `${preset.type}-${nextTrackId++}`;
    trackIds.add(id);
    trackMap.set(rawId || id, id);
    nextTrackId = Math.max(nextTrackId, trailingId(id, nextTrackId));
    tracks.push(toTrackData(id, preset));
  }

  if (!tracks.length) throw new Error('工程文件中没有可用乐器');

  let nextSegmentId = 1;
  let nextNoteId = 1;
  const usedNoteIds = new Set();
  const segments = [];
  let maxEnd = 0;

  for (const rawSegment of Array.isArray(data.segments) ? data.segments : []) {
    const rawInst = String(rawSegment?.inst || '');
    const inst = trackMap.get(rawInst) || (trackIds.has(rawInst) ? rawInst : tracks[0].id);
    const start = Math.max(0, snap(num(rawSegment?.start, 0)));
    const rawNotes = Array.isArray(rawSegment?.notes) ? rawSegment.notes : [];
    const notes = [];

    for (const rawNote of rawNotes) {
      let id = intOr(rawNote?.id, 0);
      if (!id || usedNoteIds.has(id)) id = nextNoteId;
      while (usedNoteIds.has(id)) id++;
      usedNoteIds.add(id);
      nextNoteId = Math.max(nextNoteId, id + 1);
      const noteStart = Math.max(0, snap(num(rawNote?.start, 0)));
      const noteLen = Math.max(STEP, snap(num(rawNote?.len, STEP)));
      notes.push({
        id,
        start: noteStart,
        len: noteLen,
        pitch: clamp(intOr(rawNote?.pitch, 60), 21, 108),
        volume: clamp(intOr(rawNote?.volume, 100), 0, 100),
      });
      maxEnd = Math.max(maxEnd, start + noteStart + noteLen);
    }

    const fallbackLen = Math.max(STEP, ...notes.map(note => note.start + note.len));
    const len = Math.max(STEP, snap(num(rawSegment?.len, fallbackLen)));
    let id = intOr(rawSegment?.id, 0);
    if (!id || segments.some(segment => segment.id === id)) id = nextSegmentId;
    while (segments.some(segment => segment.id === id)) id++;
    nextSegmentId = Math.max(nextSegmentId, id + 1);
    segments.push({ id, inst, start, len, notes });
    maxEnd = Math.max(maxEnd, start + len);
  }

  const neededBars = Math.max(
    MIN_BARS,
    Math.ceil(maxEnd / (beatsPerBar * BAR_THRESHOLD_RATIO)),
  );
  const bars = clamp(Math.max(neededBars, intOr(data.bars, MIN_BARS)), MIN_BARS, MAX_BARS);

  return {
    bpm,
    beatsPerBar,
    bars,
    tracks,
    segments,
    nextTrackId,
    nextSegmentId,
    nextNoteId,
    selectedTrackIds: [],
    selectedSegmentIds: [],
    selectedNoteIds: [],
    editingSegmentId: segments[0]?.id ?? null,
    focus: segments.length ? 'segment' : null,
  };
}
