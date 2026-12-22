import { violinInstrument } from './violin';

export const BASE_INSTRUMENTS = [
  { type: 'lead', name: '主音 Lead', color: '#5b9dff', synth: 'lead' },
  { type: 'pad', name: '和声 Pad', color: '#4dd4ac', synth: 'pad' },
  { type: 'bass', name: '贝斯 Bass', color: '#ffb454', synth: 'bass' },
  { type: 'drum', name: '鼓组 Drum', color: '#ff6f91', synth: 'drum' },
  { type: 'piano', name: '钢琴 Piano', color: '#c78bff', synth: 'piano' },
  { type: 'flute', name: '笛子 Flute', color: '#ffd36e', synth: 'flute' },
  { ...violinInstrument, type: 'violin', color: '#7ee787' },
];

const EXTRA_COLORS = ['#7ee787', '#ff9f68', '#8ab4ff', '#f778ba', '#d2a8ff', '#ffe066'];
let extraPresets = [];

const slug = value => String(value || 'instrument')
  .toLowerCase()
  .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
  .replace(/^-|-$/g, '') || 'instrument';

export function setExtraInstruments(list = []) {
  const seen = new Map();
  extraPresets = (Array.isArray(list) ? list : [])
    .filter(item => item && typeof item.name === 'string' && item.name.trim())
    .map((item, index) => {
      const base = `extra-${slug(item.name)}`;
      const count = seen.get(base) || 0;
      seen.set(base, count + 1);
      const type = count === 0 ? base : `${base}-${count + 1}`;
      return {
        type,
        name: item.name,
        color: item.color || EXTRA_COLORS[index % EXTRA_COLORS.length],
        synth: 'custom',
        extra: true,
        play: typeof item.play === 'function' ? item.play : null,
      };
    });
}

export function getInstrumentPresets() {
  return [...BASE_INSTRUMENTS, ...extraPresets];
}

export function findInstrumentPreset(typeOrName) {
  const key = String(typeOrName || '');
  return getInstrumentPresets().find(item => item.type === key || item.name === key) || null;
}

export function toTrackData(id, preset) {
  return {
    id,
    type: preset.type,
    name: preset.name,
    color: preset.color,
    synth: preset.synth,
  };
}

export function instrumentPresetFromTrack(track) {
  if (!track) return null;
  return findInstrumentPreset(track.type) || findInstrumentPreset(track.name) || track;
}
