import { TRACK_PRESETS } from '../reducers/projectReducer';

const APP = 'intelligent-band';
const VERSION = 1;
const STEP = 0.25;
const MIN_BARS = 8;
const MAX_BARS = 1024;
const PRESET_MAP = new Map(TRACK_PRESETS.map(item => [item.type, item]));

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const num = (value, fallback) => {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
};
const snap = value => Math.round(value / STEP) * STEP;

function trailingId(value, fallback = 1) {
  const match = String(value || '').match(/(\d+)$/);
  return match ? Math.max(fallback, Number(match[1]) + 1) : fallback;
}

export function buildItbdPayload(project) {
  return {
    app: APP,
    version: VERSION,
    format: 'gzip-json',
    bpm: project.bpm,
    beatsPerBar: project.beatsPerBar,
    grid: STEP,
    bars: project.bars,
    tracks: project.tracks.map((track, order) => ({
      id: track.id,
      type: track.type,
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

export async function encodeItbdJson(payload) {
  const raw = new TextEncoder().encode(JSON.stringify(payload));
  if (typeof CompressionStream !== 'function') return raw;
  const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function decodeItbdJson(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream !== 'function') throw new Error('当前浏览器不支持 gzip 解压');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return JSON.parse(await new Response(stream).text());
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function normalizeItbd(data) {
  if (!data || typeof data !== 'object') throw new Error('工程文件内容无效');
  if (data.app && data.app !== APP) throw new Error('不是 Intelligent Band 工程文件');
  if (data.version && data.version > VERSION) throw new Error('工程文件版本过新');

  const bpm = clamp(Math.round(num(data.bpm, 120)), 40, 240);
  const beatsPerBar = clamp(Math.round(num(data.beatsPerBar, 4)), 1, 16);
  const rawTracks = Array.isArray(data.tracks) ? [...data.tracks] : [];
  rawTracks.sort((a, b) => num(a?.order, 0) - num(b?.order, 0));

  const tracks = [];
  const trackMap = new Map();
  const trackIds = new Set();
  let nextTrackId = 1;

  for (const raw of rawTracks) {
    const type = String(raw?.type || raw?.id || '');
    const preset = PRESET_MAP.get(type);
    if (!preset) continue;
    const rawId = String(raw?.id || '');
    let id = rawId || `${type}-${tracks.length + 1}`;
    while (trackIds.has(id)) id = `${type}-${nextTrackId++}`;
    trackIds.add(id);
    trackMap.set(rawId || id, id);
    nextTrackId = Math.max(nextTrackId, trailingId(id, nextTrackId));
    tracks.push({ id, ...preset });
  }

  if (!tracks.length) throw new Error('工程文件中没有可用乐器');

  let nextSegmentId = 1;
  let nextNoteId = 1;
  const segments = [];
  let maxEnd = 0;

  for (const rawSegment of Array.isArray(data.segments) ? data.segments : []) {
    const rawInst = String(rawSegment?.inst || '');
    const inst = trackMap.get(rawInst) || (trackIds.has(rawInst) ? rawInst : tracks[0].id);
    const start = Math.max(0, snap(num(rawSegment?.start, 0)));
    const rawNotes = Array.isArray(rawSegment?.notes) ? rawSegment.notes : [];
    const notes = [];
    for (const rawNote of rawNotes) {
      const noteStart = Math.max(0, snap(num(rawNote?.start, 0)));
      const noteLen = Math.max(STEP, snap(num(rawNote?.len, STEP)));
      notes.push({
        id: nextNoteId++,
        start: noteStart,
        len: noteLen,
        pitch: clamp(Math.round(num(rawNote?.pitch, 60)), 21, 108),
        volume: clamp(Math.round(num(rawNote?.volume, 100)), 0, 100),
      });
      maxEnd = Math.max(maxEnd, start + noteStart + noteLen);
    }
    const len = Math.max(STEP, snap(num(rawSegment?.len, Math.max(STEP, Math.max(...notes.map(n => n.start + n.len), 0)))));
    const id = nextSegmentId++;
    segments.push({ id, inst, start, len, notes });
  }

  const neededBars = Math.ceil(maxEnd / beatsPerBar) + 4;
  const bars = clamp(Math.max(Math.round(num(data.bars, MIN_BARS)), neededBars), MIN_BARS, MAX_BARS);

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
