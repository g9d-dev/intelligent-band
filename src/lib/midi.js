const MIDI_PPQ = 480;
const STEP = 0.25;
const LOW_PITCH = 21;
const HIGH_PITCH = 108;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const snapBeat = value => Math.round((Number(value) || 0) / STEP) * STEP;

function readId(view, offset) {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
}

function readVlq(view, cursor) {
  let value = 0;
  let byte = 0;
  do {
    if (cursor.offset >= view.byteLength) throw new Error('MIDI 数据不完整');
    byte = view.getUint8(cursor.offset++);
    value = (value << 7) | (byte & 0x7f);
  } while (byte & 0x80);
  return value;
}

function writeVlq(value, out) {
  let buffer = value & 0x7f;
  while ((value >>= 7) > 0) buffer = (buffer << 8) | ((value & 0x7f) | 0x80);
  for (;;) {
    out.push(buffer & 0xff);
    if (buffer & 0x80) buffer >>= 8;
    else break;
  }
}

function write16(out, value) {
  out.push((value >> 8) & 0xff, value & 0xff);
}

function write32(out, value) {
  out.push((value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff);
}

function writeString(out, str) {
  for (let i = 0; i < str.length; i++) out.push(str.charCodeAt(i) & 0xff);
}

export function parseMidi(buffer) {
  const view = new DataView(buffer);
  if (view.byteLength < 14 || readId(view, 0) !== 'MThd') throw new Error('不是有效的 MIDI 文件');
  const headerLength = view.getUint32(4, false);
  if (headerLength < 6) throw new Error('MIDI 文件头无效');
  const trackCount = view.getUint16(10, false);
  const division = view.getUint16(12, false);
  if (!(division & 0x7fff)) throw new Error('暂不支持 SMPTE 时间格式的 MIDI');
  const ppq = division;
  let offset = 8 + headerLength;
  let tempo = 500000;
  let skippedTicks = 0;
  const open = new Map();
  const notes = [];

  for (let track = 0; track < trackCount && offset + 8 <= view.byteLength; track++) {
    const id = readId(view, offset);
    const size = view.getUint32(offset + 4, false);
    const end = Math.min(view.byteLength, offset + 8 + size);
    if (id !== 'MTrk') {
      offset = end;
      continue;
    }
    let pointer = offset + 8;
    let tick = 0;
    let running = null;
    while (pointer < end) {
      const cursor = { offset: pointer };
      tick += readVlq(view, cursor);
      pointer = cursor.offset;
      if (pointer >= end) throw new Error('MIDI 事件数据不完整');
      let status = view.getUint8(pointer);
      if (status & 0x80) {
        running = status >= 0x80 && status <= 0xef ? status : null;
        pointer++;
      } else if (running != null) {
        status = running;
      } else {
        throw new Error('MIDI 事件缺少状态字节');
      }

      if (status === 0xff) {
        const meta = view.getUint8(pointer++);
        const lengthCursor = { offset: pointer };
        const length = readVlq(view, lengthCursor);
        pointer = lengthCursor.offset;
        if (meta === 0x51 && length >= 3 && pointer + 3 <= end) {
          tempo = (view.getUint8(pointer) << 16)
            | (view.getUint8(pointer + 1) << 8)
            | view.getUint8(pointer + 2);
        }
        pointer += length;
      } else if (status === 0xf0 || status === 0xf7) {
        const lengthCursor = { offset: pointer };
        const length = readVlq(view, lengthCursor);
        pointer = Math.min(end, lengthCursor.offset + length);
      } else {
        const type = status & 0xf0;
        const dataLength = type === 0xc0 || type === 0xd0 ? 1 : 2;
        if (pointer + dataLength > end) throw new Error('MIDI 通道事件不完整');
        const data1 = view.getUint8(pointer);
        const data2 = dataLength === 2 ? view.getUint8(pointer + 1) : 0;
        pointer += dataLength;
        if (type === 0x90 && data2 > 0) {
          const key = `${status}:${data1}`;
          if (!open.has(key)) open.set(key, []);
          open.get(key).push({ tick, velocity: data2 });
        } else if (type === 0x80 || (type === 0x90 && data2 === 0)) {
          const key = `${0x90 | (status & 0x0f)}:${data1}`;
          const stack = open.get(key);
          if (stack?.length) {
            const on = stack.pop();
            const lengthTicks = tick - on.tick;
            if (lengthTicks > 0) {
              notes.push({
                startTick: on.tick,
                lenTick: lengthTicks,
                pitch: data1,
                velocity: on.velocity,
              });
            } else skippedTicks++;
          } else skippedTicks++;
        }
      }
    }
    offset = end;
  }

  if (!notes.length) throw new Error('MIDI 文件中没有可导入的音符');
  notes.sort((a, b) => a.startTick - b.startTick || a.pitch - b.pitch);
  return { notes, ppq, tempo, skippedTicks };
}

export function midiToNotes(parsed) {
  let clampedPitch = 0;
  const notes = [];
  for (const event of parsed.notes) {
    let start = snapBeat(event.startTick / parsed.ppq);
    let len = snapBeat(event.lenTick / parsed.ppq);
    let pitch = Math.round(event.pitch);
    if (pitch < LOW_PITCH || pitch > HIGH_PITCH) {
      pitch = clamp(pitch, LOW_PITCH, HIGH_PITCH);
      clampedPitch++;
    }
    if (start < 0) {
      len += start;
      start = 0;
    }
    len = Math.max(STEP, len);
    notes.push({
      start,
      len,
      pitch,
      volume: clamp(Math.round(event.velocity / 127 * 100), 1, 100),
    });
  }
  return { notes, clampedPitch };
}

export function serializeMidi(segment, { bpm = 120, beatsPerBar = 4 } = {}) {
  const out = [];
  writeString(out, 'MThd');
  write32(out, 6);
  write16(out, 0);
  write16(out, 1);
  write16(out, MIDI_PPQ);

  writeString(out, 'MTrk');
  const trackLengthOffset = out.length;
  write32(out, 0);

  const usPerBeat = clamp(Math.round(60000000 / clamp(bpm, 40, 240)), 1, 0xffffff);
  const events = [
    {
      tick: 0,
      order: 0,
      data: [0xff, 0x51, 0x03, (usPerBeat >> 16) & 0xff, (usPerBeat >> 8) & 0xff, usPerBeat & 0xff],
    },
    {
      tick: 0,
      order: 0,
      data: [0xff, 0x58, 0x04, clamp(beatsPerBar, 1, 16), 2, 24, 8],
    },
  ];

  let endTick = 0;
  for (const note of segment.notes || []) {
    const start = clamp(note.start || 0, 0, segment.len);
    const end = clamp(start + Math.max(STEP, note.len || 0), 0, segment.len);
    if (end <= start) continue;
    const pitch = clamp(Math.round(note.pitch), LOW_PITCH, HIGH_PITCH);
    const velocity = clamp(Math.round((note.volume ?? 100) / 100 * 127), 1, 127);
    const onTick = Math.round(start * MIDI_PPQ);
    const offTick = Math.round(end * MIDI_PPQ);
    events.push({ tick: onTick, order: 2, data: [0x90, pitch, velocity] });
    events.push({ tick: offTick, order: 1, data: [0x80, pitch, 0] });
    endTick = Math.max(endTick, offTick);
  }

  events.push({ tick: endTick, order: 3, data: [0xff, 0x2f, 0x00] });
  events.sort((a, b) => a.tick - b.tick || a.order - b.order);

  let lastTick = 0;
  for (const event of events) {
    writeVlq(Math.max(0, event.tick - lastTick), out);
    lastTick = event.tick;
    for (const byte of event.data) out.push(byte & 0xff);
  }

  const trackLength = out.length - trackLengthOffset - 4;
  out[trackLengthOffset] = (trackLength >>> 24) & 0xff;
  out[trackLengthOffset + 1] = (trackLength >>> 16) & 0xff;
  out[trackLengthOffset + 2] = (trackLength >>> 8) & 0xff;
  out[trackLengthOffset + 3] = trackLength & 0xff;
  return new Uint8Array(out);
}
