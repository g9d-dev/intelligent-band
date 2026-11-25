import { createSlice } from '@reduxjs/toolkit';

const TRACK_PRESETS = [
  { type: 'lead', name: '主音 Lead', color: '#5b9dff', synth: 'lead' },
  { type: 'pad', name: '和声 Pad', color: '#4dd4ac', synth: 'pad' },
  { type: 'bass', name: '贝斯 Bass', color: '#ffb454', synth: 'bass' },
  { type: 'drum', name: '鼓组 Drum', color: '#ff6f91', synth: 'drum' },
  { type: 'piano', name: '钢琴 Piano', color: '#c78bff', synth: 'piano' },
  { type: 'flute', name: '笛子 Flute', color: '#ffd36e', synth: 'flute' },
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const INSTRUMENTS = TRACK_PRESETS;

export function trackDisplayName(tracks, id) {
  const track = tracks.find(item => item.id === id);
  if (!track) return '未知乐器';
  const preset = TRACK_PRESETS.find(item => item.type === track.type) || track;
  const same = tracks.filter(item => item.type === track.type);
  const index = same.findIndex(item => item.id === id);
  return same.length > 1 ? `${preset.name} ${index + 1}` : preset.name;
}

const MIN_BARS = 30;
const MAX_BARS = 1024;
const BAR_THRESHOLD_RATIO = 2 / 3;

function maxSegmentEnd(state) {
  return (state.segments || []).reduce((max, segment) => (
    Math.max(max, (segment.start || 0) + (segment.len || 0))
  ), 0);
}

function autoBars(state) {
  const beatsPerBar = Math.max(1, state.beatsPerBar || 4);
  const needed = Math.ceil(maxSegmentEnd(state) / (beatsPerBar * BAR_THRESHOLD_RATIO));
  state.bars = clamp(Math.max(MIN_BARS, needed), MIN_BARS, MAX_BARS);
}

function demoNotes(count, idOffset, pitchBase, step = 0.25) {
  return Array.from({ length: count }, (_, index) => ({
    id: idOffset + index,
    start: index * step,
    len: 0.2,
    pitch: clamp(pitchBase + (index % 7) * 2, 21, 108),
    volume: 100,
  }));
}

export const initialProjectState = {
  bpm: 120,
  beatsPerBar: 4,
  bars: 30,
  pxPerBeat: 56,
  nextTrackId: 1,
  nextSegmentId: 179,
  nextNoteId: 829,
  tracks: TRACK_PRESETS.map(preset => ({ id: preset.type, ...preset })),
  segments: [
    { id: 1, inst: 'piano', start: 0, len: 16, notes: demoNotes(15, 1, 60) },
    { id: 17, inst: 'piano', start: 16, len: 16, notes: demoNotes(15, 101, 64) },
    { id: 33, inst: 'piano', start: 32, len: 16, notes: demoNotes(17, 201, 67) },
    { id: 51, inst: 'piano', start: 48, len: 16, notes: demoNotes(15, 301, 72) },
    { id: 67, inst: 'bass', start: 0, len: 32, notes: demoNotes(30, 401, 36, 0.5) },
    { id: 98, inst: 'bass', start: 32, len: 32, notes: demoNotes(30, 501, 40, 0.5) },
    { id: 129, inst: 'pad', start: 0, len: 64, notes: demoNotes(48, 601, 55, 0.5) },
    { id: 178, inst: 'drum', start: 0, len: 64, notes: demoNotes(128, 701, 36, 0.25) },
  ],
  selectedTrackIds: [],
  selectedSegmentIds: [],
  selectedNoteIds: [],
  editingSegmentId: null,
  focus: null,
};

function toggleInArray(list, id, additive) {
  if (!additive) return [id];
  return list.includes(id) ? list.filter(item => item !== id) : [...list, id];
}

function editingIdAfter(ids, currentId) {
  if (ids.length === 1) return ids[0];
  return ids.includes(currentId) ? null : currentId;
}

const projectSlice = createSlice({
  name: 'project',
  initialState: initialProjectState,
  reducers: {
    setBpm(state, action) {
      state.bpm = clamp(Math.round(Number(action.payload) || 120), 40, 240);
    },
    setBeatsPerBar(state, action) {
      state.beatsPerBar = clamp(Math.round(Number(action.payload) || 4), 1, 16);
      autoBars(state);
    },
    setBars(state, action) {
      state.bars = clamp(Math.round(Number(action.payload) || MIN_BARS), MIN_BARS, MAX_BARS);
      autoBars(state);
    },
    setPxPerBeat(state, action) {
      state.pxPerBeat = clamp(Math.round(Number(action.payload) || 56), 16, 240);
    },
    addTrack(state, action) {
      const preset = TRACK_PRESETS.find(item => item.type === action.payload)
        || TRACK_PRESETS[0];
      let id;
      do {
        id = `${preset.type}-${state.nextTrackId++}`;
      } while (state.tracks.some(track => track.id === id));
      state.tracks.push({ id, ...preset });
      state.selectedTrackIds = [id];
      state.focus = 'segment';
    },
    insertTrack(state, action) {
      const { type, index } = action.payload || {};
      const preset = TRACK_PRESETS.find(item => item.type === type);
      if (!preset) return;
      let id;
      do {
        id = `${preset.type}-${state.nextTrackId++}`;
      } while (state.tracks.some(track => track.id === id));
      state.tracks.splice(clamp(Math.round(index || 0), 0, state.tracks.length), 0, {
        id,
        ...preset,
      });
      state.selectedTrackIds = [id];
      state.focus = 'segment';
    },
    replaceTrackType(state, action) {
      const { id, type } = action.payload || {};
      const preset = TRACK_PRESETS.find(item => item.type === type);
      const track = state.tracks.find(item => item.id === id);
      if (!preset || !track) return;
      track.type = preset.type;
      track.name = preset.name;
      track.color = preset.color;
      track.synth = preset.synth;
      state.selectedTrackIds = [id];
    },
    renameTrack(state, action) {
      const track = state.tracks.find(item => item.id === action.payload.id);
      if (!track) return;
      track.name = String(action.payload.name || track.name);
    },
    removeTrack(state, action) {
      const id = action.payload;
      state.tracks = state.tracks.filter(track => track.id !== id);
      state.segments = state.segments.filter(segment => segment.inst !== id);
      state.selectedTrackIds = state.selectedTrackIds.filter(trackId => trackId !== id);
      if (!state.segments.some(segment => segment.id === state.editingSegmentId)) {
        state.editingSegmentId = state.segments[0]?.id ?? null;
      }
      autoBars(state);
    },
    moveTrack(state, action) {
      const { from, to } = action.payload;
      if (!Number.isInteger(from) || !Number.isInteger(to)
        || from < 0 || from >= state.tracks.length
        || to < 0 || to > state.tracks.length) return;
      let target = to;
      if (from < target) target--;
      if (target === from) return;
      const [track] = state.tracks.splice(from, 1);
      state.tracks.splice(target, 0, track);
    },
    selectTrack(state, action) {
      const { id, additive = false } = action.payload || {};
      state.selectedTrackIds = toggleInArray(state.selectedTrackIds, id, additive);
    },
    selectSegment(state, action) {
      const { id, additive = false } = action.payload || {};
      state.selectedSegmentIds = toggleInArray(state.selectedSegmentIds, id, additive);
      state.editingSegmentId = editingIdAfter(state.selectedSegmentIds, state.editingSegmentId);
      state.selectedNoteIds = [];
      state.focus = state.selectedSegmentIds.length ? 'segment' : null;
    },
    setSegmentsSelection(state, action) {
      const ids = (action.payload?.ids || []).filter(id => state.segments.some(segment => segment.id === id));
      state.selectedSegmentIds = ids;
      state.editingSegmentId = ids.length === 1 ? ids[0] : null;
      state.selectedNoteIds = [];
      state.focus = ids.length ? 'segment' : null;
    },
    selectNote(state, action) {
      const { id, additive = false } = action.payload || {};
      state.selectedNoteIds = toggleInArray(state.selectedNoteIds, id, additive);
      state.focus = state.selectedNoteIds.length ? 'note' : 'segment';
    },
    setNotesSelection(state, action) {
      const { segmentId, ids = [] } = action.payload || {};
      state.selectedNoteIds = ids;
      state.editingSegmentId = segmentId;
      state.focus = ids.length ? 'note' : 'segment';
    },
    clearSelection(state) {
      state.selectedTrackIds = [];
      state.selectedSegmentIds = [];
      state.selectedNoteIds = [];
      state.editingSegmentId = null;
      state.focus = null;
    },
    addSegment(state, action) {
      const { inst, start = 0, len = 8 } = action.payload || {};
      if (!state.tracks.some(track => track.id === inst)) return;
      const id = state.nextSegmentId++;
      state.segments.push({ id, inst, start, len, notes: [] });
      autoBars(state);
      state.selectedSegmentIds = [id];
      state.editingSegmentId = id;
      state.focus = 'segment';
    },
    setSegmentRange(state, action) {
      const { id, start, len } = action.payload;
      const segment = state.segments.find(item => item.id === id);
      if (!segment) return;
      if (Number.isFinite(start)) segment.start = Math.max(0, start);
      if (Number.isFinite(len)) segment.len = Math.max(0.25, len);
      autoBars(state);
    },
    setNotes(state, action) {
      const { segmentId, notes } = action.payload;
      const segment = state.segments.find(item => item.id === segmentId);
      if (!segment) return;
      segment.notes = notes.map(note => ({
        ...note,
        id: Number.isFinite(note.id) ? note.id : state.nextNoteId++,
      }));
      const maxEnd = segment.notes.reduce((max, note) => Math.max(max, note.start + note.len), 0);
      segment.len = Math.max(segment.len, Math.ceil(maxEnd * 4) / 4);
      autoBars(state);
    },
    setNoteVolume(state, action) {
      const { segmentId, noteId, volume } = action.payload;
      const note = state.segments
        .find(item => item.id === segmentId)
        ?.notes.find(item => item.id === noteId);
      if (note) note.volume = clamp(Math.round(Number(volume) || 0), 0, 100);
    },
    addNote(state, action) {
      const { segmentId, note } = action.payload || {};
      const segment = state.segments.find(item => item.id === segmentId);
      if (!segment) return;
      const id = state.nextNoteId++;
      segment.notes.push({
        id,
        start: Math.max(0, Number(note?.start) || 0),
        len: Math.max(0.25, Number(note?.len) || 0.25),
        pitch: clamp(Math.round(Number(note?.pitch) || 60), 21, 108),
        volume: clamp(Math.round(Number(note?.volume ?? 100)), 0, 100),
      });
      const maxEnd = segment.notes.reduce((max, item) => Math.max(max, item.start + item.len), 0);
      segment.len = Math.max(segment.len, Math.ceil(maxEnd * 4) / 4);
      autoBars(state);
      state.selectedNoteIds = [id];
      state.focus = 'note';
    },
    updateNote(state, action) {
      const { segmentId, noteId, patch } = action.payload || {};
      const note = state.segments
        .find(item => item.id === segmentId)
        ?.notes.find(item => item.id === noteId);
      if (!note || !patch) return;
      if (Number.isFinite(patch.start)) note.start = Math.max(0, patch.start);
      if (Number.isFinite(patch.len)) note.len = Math.max(0.25, patch.len);
      if (Number.isFinite(patch.pitch)) note.pitch = clamp(Math.round(patch.pitch), 21, 108);
      if (Number.isFinite(patch.volume)) note.volume = clamp(Math.round(patch.volume), 0, 100);
      autoBars(state);
    },
    moveNote(state, action) {
      const { segmentId, noteId, deltaStart, deltaPitch } = action.payload || {};
      const segment = state.segments.find(item => item.id === segmentId);
      const note = segment?.notes.find(item => item.id === noteId);
      if (!note) return;
      note.start = clamp(
        Math.round((note.start + (deltaStart || 0)) * 4) / 4,
        0,
        Math.max(0, segment.len - note.len),
      );
      note.pitch = clamp(note.pitch + (deltaPitch || 0), 21, 108);
    },
    moveNotes(state, action) {
      const { segmentId, ids = [], deltaStart = 0, deltaPitch = 0 } = action.payload || {};
      const segment = state.segments.find(item => item.id === segmentId);
      if (!segment) return;
      const targets = new Set(ids);
      for (const note of segment.notes) {
        if (!targets.has(note.id)) continue;
        note.start = clamp(
          Math.round((note.start + deltaStart) * 4) / 4,
          0,
          Math.max(0, segment.len - note.len),
        );
        note.pitch = clamp(note.pitch + deltaPitch, 21, 108);
      }
    },
    resizeNotes(state, action) {
      const { segmentId, ids = [], edge, delta = 0 } = action.payload || {};
      const segment = state.segments.find(item => item.id === segmentId);
      if (!segment || (edge !== 'l' && edge !== 'r')) return;
      const targets = new Set(ids);
      for (const note of segment.notes) {
        if (!targets.has(note.id)) continue;
        const deltaBeats = Math.round(delta * 4) / 4;
        if (edge === 'l') {
          const originalEnd = note.start + note.len;
          const nextStart = clamp(note.start + deltaBeats, 0, originalEnd - 0.25);
          note.len = Math.max(0.25, originalEnd - nextStart);
          note.start = nextStart;
        } else {
          note.len = clamp(
            note.len + deltaBeats,
            0.25,
            Math.max(0.25, segment.len - note.start),
          );
        }
      }
    },
    setNoteVolumes(state, action) {
      const { segmentId, ids = [], volume } = action.payload || {};
      const segment = state.segments.find(item => item.id === segmentId);
      if (!segment) return;
      const targets = new Set(ids);
      for (const note of segment.notes) {
        if (targets.has(note.id)) note.volume = clamp(Math.round(volume), 0, 100);
      }
    },
    adjustNoteVolumes(state, action) {
      const { segmentId, ids = [], delta = 0 } = action.payload || {};
      const segment = state.segments.find(item => item.id === segmentId);
      if (!segment) return;
      const targets = new Set(ids);
      for (const note of segment.notes) {
        if (targets.has(note.id)) note.volume = clamp(Math.round((note.volume ?? 100) + delta), 0, 100);
      }
    },
    deleteNotes(state, action) {
      const { segmentId, ids } = action.payload || {};
      const segment = state.segments.find(item => item.id === segmentId);
      if (!segment) return;
      const remove = new Set(ids || []);
      segment.notes = segment.notes.filter(note => !remove.has(note.id));
      state.selectedNoteIds = state.selectedNoteIds.filter(id => !remove.has(id));
      state.focus = state.selectedNoteIds.length ? 'note' : 'segment';
    },
    selectAllSegments(state) {
      state.selectedSegmentIds = state.segments.map(segment => segment.id);
      state.selectedNoteIds = [];
      state.editingSegmentId = null;
      state.focus = state.segments.length ? 'segment' : null;
    },
    selectAllNotes(state, action) {
      const segment = state.segments.find(item => item.id === action.payload);
      if (!segment) return;
      state.selectedNoteIds = segment.notes.map(note => note.id);
      state.editingSegmentId = segment.id;
      state.focus = segment.notes.length ? 'note' : 'segment';
    },
    updateSegments(state, action) {
      const updates = action.payload?.updates || [];
      for (const update of updates) {
        const segment = state.segments.find(item => item.id === update.id);
        if (!segment) continue;
        if (Number.isFinite(update.len)) segment.len = Math.max(0.25, update.len);
        if (Number.isFinite(update.start)) segment.start = Math.max(0, update.start);
        if (update.inst && state.tracks.some(track => track.id === update.inst)) {
          segment.inst = update.inst;
        }
      }
      autoBars(state);
    },
    deleteSegment(state, action) {
      const id = action.payload;
      state.segments = state.segments.filter(segment => segment.id !== id);
      state.selectedSegmentIds = state.selectedSegmentIds.filter(segmentId => segmentId !== id);
      if (state.editingSegmentId === id) state.editingSegmentId = null;
      state.selectedNoteIds = [];
      state.focus = state.selectedSegmentIds.length ? 'segment' : null;
      autoBars(state);
    },
    deleteSelected(state) {
      const segmentIds = new Set(state.selectedSegmentIds);
      const noteIds = new Set(state.selectedNoteIds);
      const deleteNotes = (state.focus === 'note' && noteIds.size)
        || (!segmentIds.size && noteIds.size);
      if (deleteNotes) {
        for (const segment of state.segments) {
          segment.notes = segment.notes.filter(note => !noteIds.has(note.id));
        }
        state.selectedNoteIds = [];
        state.focus = state.editingSegmentId != null ? 'segment' : null;
        autoBars(state);
        return;
      }
      if (segmentIds.size) {
        state.segments = state.segments.filter(segment => !segmentIds.has(segment.id));
        state.selectedSegmentIds = [];
        state.selectedNoteIds = [];
        if (segmentIds.has(state.editingSegmentId)) state.editingSegmentId = null;
        state.focus = state.selectedSegmentIds.length ? 'segment' : null;
        autoBars(state);
      }
    },
    clearSegments(state) {
      state.segments = [];
      state.selectedSegmentIds = [];
      state.selectedNoteIds = [];
      state.editingSegmentId = null;
      state.focus = null;
      autoBars(state);
    },
    loadProject(state, action) {
      const next = { ...state, ...action.payload };
      next.bars = clamp(Math.round(Number(next.bars) || MIN_BARS), MIN_BARS, MAX_BARS);
      autoBars(next);
      return next;
    },
  },
});

export const projectActions = projectSlice.actions;
export const projectReducer = projectSlice.reducer;
export { TRACK_PRESETS };
