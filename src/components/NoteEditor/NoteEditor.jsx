import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import AppIcon from '../AppIcon/AppIcon';
import { clipBox, lockCursor, startEdgeAutoScroll } from '../../lib/interaction';
import './NoteEditor.css';

const LOW_PITCH = 21;
const HIGH_PITCH = 108;
const ROW_H = 14;
const ED_PX_BEAT = 96;
const STEP = 0.25;
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const snap = value => Math.round(value / STEP) * STEP;
const pitchName = pitch => `${NOTE_NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`;
const isBlack = pitch => [1, 3, 6, 8, 10].includes(pitch % 12);
const opacityOf = volume => 0.3 + 0.7 * clamp(Number(volume ?? 100), 0, 100) / 100;

function uncoveredGhostPieces(start, end, pitch, segment) {
  const blockers = [];
  for (const note of segment.notes || []) {
    if (note.pitch !== pitch || !Number.isFinite(note.start) || !Number.isFinite(note.len)) continue;
    const noteStart = note.start;
    const noteEnd = note.start + note.len;
    if (noteEnd <= noteStart || noteEnd <= start || noteStart >= end) continue;
    blockers.push([Math.max(noteStart, start), Math.min(noteEnd, end)]);
  }
  if (!blockers.length) return [[start, end]];
  blockers.sort((a, b) => a[0] - b[0]);
  const pieces = [];
  let cursor = start;
  for (const [blockStart, blockEnd] of blockers) {
    if (blockStart > cursor) pieces.push([cursor, blockStart]);
    if (blockEnd > cursor) cursor = blockEnd;
  }
  if (cursor < end) pieces.push([cursor, end]);
  return pieces;
}

const hexA = (color, alpha) => {
  const hex = String(color || '#5b9dff').replace('#', '');
  if (hex.length !== 6) return color;
  const value = parseInt(hex, 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
};

export default function NoteEditor({
  segment,
  track,
  tool = 'select',
  selectedNoteIds = [],
  playheadBeat = 0,
  iconLibrary = 'fa-cdnjs',
  enableMidiImport = true,
  enableMidiExport = true,
  previewNotes = true,
  ghostNoteOpacity = 25,
  otherSegments = [],
  onAddNote,
  onUpdateNote,
  onSelectNote,
  onSelectNotes,
  onMoveNotes,
  onResizeNotes,
  onDeleteNotes,
  onSetNoteVolume,
  onSetNoteVolumes,
  onAdjustNoteVolumes,
  onSeek,
  onImportMidi,
  onExportMidi,
  onDeleteSegment,
  onSelectionAreaChange,
}) {
  const [notePreview, setNotePreview] = useState(null);
  const [box, setBox] = useState(null);
  const [boxSelectionIds, setBoxSelectionIds] = useState([]);
  const [volumeDelta, setVolumeDelta] = useState(0);
  const interactionRef = useRef(null);
  const rootRef = useRef(null);
  const rollRef = useRef(null);
  const previousSegmentRef = useRef(null);
  const scrollMemoryRef = useRef({ top: 0, left: 0 });

  useEffect(() => () => {
    if (interactionRef.current?.cleanup) interactionRef.current.cleanup();
  }, []);

  useLayoutEffect(() => {
    const roll = rollRef.current;
    if (!roll || !segment) {
      previousSegmentRef.current = null;
      return;
    }
    if (previousSegmentRef.current === segment.id) {
      roll.scrollTop = scrollMemoryRef.current.top;
      roll.scrollLeft = scrollMemoryRef.current.left;
    } else {
      roll.scrollTop = Math.max(0, (HIGH_PITCH - 60) * ROW_H - 100);
      roll.scrollLeft = 0;
    }
    previousSegmentRef.current = segment.id;
  }, [segment?.id]);

  if (!segment) {
    return (
      <section
        className="ib-note-editor ib-note-editor-empty"
        onPointerEnter={() => onSelectionAreaChange?.('editor')}
        onPointerLeave={() => onSelectionAreaChange?.(null)}
      >
        <AppIcon name="folder-open" library={iconLibrary} className="ib-empty-icon" />
        <strong>选择上方任意一个乐段开始编辑曲调</strong>
        <span>选择音符后可用 Delete 删除，画笔工具可添加音符</span>
      </section>
    );
  }

  const notes = segment.notes || [];
  const trackColor = track?.color || '#5b9dff';
  const width = Math.max(1, segment.len || 1) * ED_PX_BEAT;
  const pitches = Array.from({ length: HIGH_PITCH - LOW_PITCH + 1 }, (_, i) => HIGH_PITCH - i);
  const selectedIds = new Set(box ? boxSelectionIds : selectedNoteIds);
  const selectedNotes = notes.filter(note => selectedIds.has(note.id));
  const playheadX = (playheadBeat - (segment.start || 0)) * ED_PX_BEAT;

  const beginInteraction = handlers => {
    interactionRef.current?.cleanup?.();
    const releaseCursor = lockCursor(handlers.cursor);
    let stopAutoScroll = null;

    const onMove = event => handlers.onMove?.(event);
    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      stopAutoScroll?.();
      stopAutoScroll = null;
      releaseCursor();
    };
    const onUp = event => {
      cleanup();
      interactionRef.current = null;
      handlers.onUp?.(event);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    interactionRef.current = {
      cleanup,
      setAutoScroll: (element, getPoint, onChange) => {
        stopAutoScroll?.();
        stopAutoScroll = startEdgeAutoScroll(element, getPoint, onChange);
      },
    };
  };

  const handleGridPointerDown = event => {
    if (event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const beat = clamp(snap((event.clientX - rect.left) / ED_PX_BEAT), 0, Math.max(0, segment.len - STEP));
    const pitch = clamp(HIGH_PITCH - Math.floor((event.clientY - rect.top) / ROW_H), LOW_PITCH, HIGH_PITCH);
    if (tool === 'draw') {
      const id = onAddNote?.({
        segmentId: segment.id,
        note: { start: beat, len: STEP, pitch, volume: 100 },
      });
      if (id == null) return;

      const scrollElement = rollRef.current;
      const startScrollLeft = scrollElement?.scrollLeft || 0;
      const anchor = beat;
      let lastX = event.clientX;
      let current = { id, start: beat, len: STEP, pitch };

      const applyDraw = clientX => {
        const scrollDelta = (scrollElement?.scrollLeft || 0) - startScrollLeft;
        const currentBeat = clamp(
          snap((clientX + scrollDelta - rect.left) / ED_PX_BEAT),
          0,
          segment.len,
        );
        const start = Math.min(anchor, currentBeat);
        const end = Math.max(anchor, currentBeat);
        const nextStart = clamp(start, 0, Math.max(0, segment.len - STEP));
        const nextLen = clamp(end - nextStart, STEP, Math.max(STEP, segment.len - nextStart));
        current = { id, start: nextStart, len: nextLen, pitch };
        setNotePreview({ [id]: current });
      };

      beginInteraction({
        cursor: 'crosshair',
        onMove: moveEvent => {
          lastX = moveEvent.clientX;
          applyDraw(lastX);
          interactionRef.current?.setAutoScroll(
            scrollElement,
            () => ({ clientX: lastX, clientY: event.clientY }),
            () => applyDraw(lastX),
          );
        },
        onUp: () => {
          setNotePreview(null);
          if (current.start !== anchor || current.len !== STEP) {
            onUpdateNote?.({
              segmentId: segment.id,
              noteId: id,
              patch: { start: current.start, len: current.len },
            });
          }
        },
      });
      return;
    }

    const scrollElement = rollRef.current;
    const startX = event.clientX;
    const startY = event.clientY;
    const startScrollLeft = scrollElement?.scrollLeft || 0;
    const startScrollTop = scrollElement?.scrollTop || 0;
    let lastX = event.clientX;
    let lastY = event.clientY;
    let moved = false;
    let ids = [];

    const applyBox = (clientX, clientY) => {
      const rollRect = scrollElement?.getBoundingClientRect();
      const keysRight = scrollElement
        ?.querySelector('.ib-keys')
        ?.getBoundingClientRect().right ?? rollRect?.left ?? clientX;
      const bounds = rollRect
        ? {
          left: Math.max(rollRect.left, keysRight - 1),
          right: rollRect.right,
          top: rollRect.top,
          bottom: rollRect.bottom,
        }
        : {
          left: clientX,
          right: clientX,
          top: clientY,
          bottom: clientY,
        };
      const scrollLeftDelta = (scrollElement?.scrollLeft || 0) - startScrollLeft;
      const scrollTopDelta = (scrollElement?.scrollTop || 0) - startScrollTop;
      const anchorX = startX - scrollLeftDelta;
      const anchorY = startY - scrollTopDelta;
      const clipped = clipBox(anchorX, anchorY, clientX, clientY, bounds);
      setBox({
        left: clipped.left,
        top: clipped.top,
        width: clipped.width,
        height: clipped.height,
      });

      const { contentLeft, contentRight, contentTop, contentBottom } = clipped;
      ids = [];
      if (contentRight <= contentLeft || contentBottom <= contentTop) {
        setBoxSelectionIds(ids);
        return;
      }
      rootRef.current?.querySelectorAll('.ib-note:not(.ib-note-ghost)').forEach(element => {
        const itemRect = element.getBoundingClientRect();
        if (itemRect.right > contentLeft && itemRect.left < contentRight
          && itemRect.bottom > contentTop && itemRect.top < contentBottom) {
          ids.push(Number(element.dataset.noteId));
        }
      });
      setBoxSelectionIds(ids);
    };

    beginInteraction({
      cursor: 'crosshair',
      onMove: moveEvent => {
        if (!moved && Math.abs(moveEvent.clientX - startX) < 5
          && Math.abs(moveEvent.clientY - startY) < 5) return;
        moved = true;
        lastX = moveEvent.clientX;
        lastY = moveEvent.clientY;
        applyBox(lastX, lastY);
        interactionRef.current?.setAutoScroll(
          scrollElement,
          () => ({ clientX: lastX, clientY: lastY }),
          () => applyBox(lastX, lastY),
        );
      },
      onUp: () => {
        setBox(null);
        setBoxSelectionIds([]);
        if (moved) {
          onSelectNotes?.({ segmentId: segment.id, ids });
        } else {
          onSelectNotes?.({ segmentId: segment.id, ids: [] });
          onSeek?.(snap(segment.start + beat));
        }
      },
    });
  };

  const handleNotePointerDown = (event, note, edge = 'move') => {
    if (event.button !== 0) return;
    event.stopPropagation();
    if (event.shiftKey) {
      onSelectNote?.({ id: note.id, additive: true });
      return;
    }

    const ids = edge === 'move' && selectedIds.has(note.id) && selectedNoteIds.length > 1
      ? selectedNoteIds
      : [note.id];
    if (!selectedIds.has(note.id)) onSelectNote?.({ id: note.id, additive: false });

    const scrollElement = rollRef.current;
    const startScrollLeft = scrollElement?.scrollLeft || 0;
    const startScrollTop = scrollElement?.scrollTop || 0;
    const startX = event.clientX;
    const startY = event.clientY;
    let lastX = event.clientX;
    let lastY = event.clientY;
    const originals = ids.map(id => {
      const item = notes.find(candidate => candidate.id === id);
      return item ? { id, start: item.start, len: item.len, pitch: item.pitch } : null;
    }).filter(Boolean);
    const minStart = Math.min(...originals.map(item => item.start));
    const maxEnd = Math.max(...originals.map(item => item.start + item.len));
    const minPitch = Math.min(...originals.map(item => item.pitch));
    const maxPitch = Math.max(...originals.map(item => item.pitch));
    let current = originals.map(item => ({ ...item }));
    const applyDrag = (clientX, clientY) => {
      const scrollLeftDelta = (scrollElement?.scrollLeft || 0) - startScrollLeft;
      const scrollTopDelta = (scrollElement?.scrollTop || 0) - startScrollTop;
      let deltaStart = snap((clientX + scrollLeftDelta - startX) / ED_PX_BEAT);
      let deltaPitch = -Math.round((clientY + scrollTopDelta - startY) / ROW_H);
      if (edge === 'move') {
        if (minStart + deltaStart < 0) deltaStart = -minStart;
        if (maxEnd + deltaStart > segment.len) deltaStart = segment.len - maxEnd;
        if (minPitch + deltaPitch < LOW_PITCH) deltaPitch = LOW_PITCH - minPitch;
        if (maxPitch + deltaPitch > HIGH_PITCH) deltaPitch = HIGH_PITCH - maxPitch;
      }
      current = originals.map(item => {
        if (edge === 'l') {
          const originalEnd = item.start + item.len;
          const start = clamp(item.start + deltaStart, 0, originalEnd - STEP);
          return {
            id: item.id,
            start,
            len: Math.max(STEP, originalEnd - start),
            pitch: item.pitch,
          };
        }
        if (edge === 'r') {
          return {
            id: item.id,
            start: item.start,
            len: clamp(item.len + deltaStart, STEP, Math.max(STEP, segment.len - item.start)),
            pitch: item.pitch,
          };
        }
        return {
          id: item.id,
          start: item.start + deltaStart,
          len: item.len,
          pitch: item.pitch + deltaPitch,
        };
      });
      setNotePreview(Object.fromEntries(current.map(item => [item.id, item])));
    };

    beginInteraction({
      cursor: edge === 'move' ? 'grabbing' : 'ew-resize',
      onMove: moveEvent => {
        lastX = moveEvent.clientX;
        lastY = moveEvent.clientY;
        applyDrag(lastX, lastY);
        interactionRef.current?.setAutoScroll(
          scrollElement,
          () => ({ clientX: lastX, clientY: lastY }),
          () => applyDrag(lastX, lastY),
        );
      },
      onUp: () => {
        setNotePreview(null);
        const changed = current.some((item, index) => (
          item.start !== originals[index].start
          || item.len !== originals[index].len
          || item.pitch !== originals[index].pitch
        ));
        if (!changed) return;
        const idsChanged = current.map(item => item.id);
        if (edge === 'move') {
          const first = current[0];
          onMoveNotes?.({
            segmentId: segment.id,
            ids: idsChanged,
            deltaStart: first.start - originals[0].start,
            deltaPitch: first.pitch - originals[0].pitch,
          });
        } else {
          onResizeNotes?.({
            segmentId: segment.id,
            ids: idsChanged,
            edge,
            delta: current[0][edge === 'l' ? 'start' : 'len'] - originals[0][edge === 'l' ? 'start' : 'len'],
          });
        }
      },
    });
  };

  const gridStyle = {
    width,
    height: pitches.length * ROW_H,
    backgroundImage: `
      repeating-linear-gradient(90deg, rgba(255,255,255,.13) 0 1px, transparent 1px ${ED_PX_BEAT}px),
      repeating-linear-gradient(90deg, rgba(255,255,255,.045) 0 1px, transparent 1px ${ED_PX_BEAT * STEP}px),
      repeating-linear-gradient(180deg, rgba(255,255,255,.045) 0 ${ROW_H}px, transparent ${ROW_H}px ${ROW_H * 2}px)`,
  };

  return (
    <section
      ref={rootRef}
      className="ib-note-editor"
      onPointerEnter={() => onSelectionAreaChange?.('note')}
      onPointerLeave={() => onSelectionAreaChange?.(null)}
    >
      <div className="ib-ed-head">
        <span className="ib-ed-dot" style={{ background: trackColor }} />
        <strong>{track?.displayName || track?.name || '未知乐器'}</strong>
        <span className="ib-ed-meta">
          起始 {segment.start} 拍 · 长度 {segment.len} 拍 · {notes.length} 个音符
        </span>
        <span className="ib-ed-spacer" />
        {enableMidiImport && (
          <button type="button" className="ib-mini" onClick={onImportMidi}>导入 MIDI</button>
        )}
        {enableMidiExport && (
          <button type="button" className="ib-mini" onClick={onExportMidi}>导出 MIDI</button>
        )}
        <button
          type="button"
          className="ib-mini"
          onClick={() => onDeleteNotes?.({ segmentId: segment.id, ids: notes.map(note => note.id) })}
        >
          清空音符
        </button>
        <button type="button" className="ib-mini ib-mini-danger" onClick={onDeleteSegment}>
          删除此乐段
        </button>
      </div>

      <div className="ib-ed-body">
        <div
          ref={rollRef}
          className="ib-roll"
          onScroll={event => {
            scrollMemoryRef.current = {
              top: event.currentTarget.scrollTop,
              left: event.currentTarget.scrollLeft,
            };
          }}
        >
          <div className="ib-roll-inner">
            <div className="ib-keys">
              {pitches.map(pitch => (
                <div key={pitch} className={`ib-key ${isBlack(pitch) ? 'is-black' : ''}`}>
                  {pitchName(pitch)}
                </div>
              ))}
            </div>

            <div className="ib-note-grid" style={gridStyle} onPointerDown={handleGridPointerDown}>
              {previewNotes && otherSegments.flatMap(other => (other.notes || []).flatMap(note => {
                const absStart = other.start + note.start;
                const absEnd = absStart + note.len;
                const segStart = segment.start;
                const segEnd = segStart + segment.len;
                if (absEnd <= segStart || absStart >= segEnd) return [];
                const from = Math.max(absStart, segStart) - segStart;
                const to = Math.min(absEnd, segEnd) - segStart;
                const color = other.color || '#8b93a7';
                const alpha = clamp(ghostNoteOpacity, 5, 70) / 100;
                return uncoveredGhostPieces(from, to, note.pitch, segment).map(([pieceStart, pieceEnd], index) => (
                  <div
                    key={`ghost-${other.id}-${note.id}-${index}`}
                    className="ib-note ib-note-ghost"
                    style={{
                      left: pieceStart * ED_PX_BEAT,
                      top: (HIGH_PITCH - note.pitch) * ROW_H + 1,
                      width: Math.max(1, (pieceEnd - pieceStart) * ED_PX_BEAT - 2),
                      height: ROW_H - 2,
                      backgroundImage: `repeating-linear-gradient(45deg, ${hexA(color, alpha)} 0 3px, ${hexA(color, alpha * 0.18)} 3px 7px)`,
                    }}
                  />
                ));
              }))}

              {notes.map(note => {
                const current = notePreview?.[note.id] || note;
                return (
                  <div
                    key={note.id}
                    data-note-id={note.id}
                    className={`ib-note ${selectedIds.has(note.id) ? 'is-selected' : ''}`}
                    style={{
                      left: current.start * ED_PX_BEAT,
                      top: (HIGH_PITCH - current.pitch) * ROW_H,
                      width: Math.max(4, current.len * ED_PX_BEAT),
                      height: ROW_H - 2,
                      background: trackColor,
                      opacity: opacityOf(note.volume),
                    }}
                    title={`${pitchName(note.pitch)} · ${note.start}–${note.start + note.len} 拍 · 音量 ${note.volume}`}
                    onPointerDown={event => handleNotePointerDown(event, note, 'move')}
                    onContextMenu={event => {
                      event.preventDefault();
                      onDeleteNotes?.({ segmentId: segment.id, ids: [note.id] });
                    }}
                  >
                    <span
                      className="ib-note-handle is-left"
                      onPointerDown={event => handleNotePointerDown(event, note, 'l')}
                    />
                    <span
                      className="ib-note-handle is-right"
                      onPointerDown={event => handleNotePointerDown(event, note, 'r')}
                    />
                  </div>
                );
              })}

              {playheadX >= 0 && playheadX <= width && (
                <div className="ib-note-playhead" style={{ left: playheadX }} />
              )}
            </div>
          </div>
        </div>

        {selectedNotes.length > 0 && (
          <aside className="ib-note-sidebar">
            <div className="ib-sb-title">音量</div>
            {selectedNotes.length === 1 ? (
              <>
                <div className="ib-sb-hint">0 ~ 100</div>
                <input
                  type="range"
                  className="ib-sb-slider"
                  min="0"
                  max="100"
                  value={selectedNotes[0].volume ?? 100}
                  onChange={event => onSetNoteVolume?.({
                    segmentId: segment.id,
                    noteId: selectedNotes[0].id,
                    volume: Number(event.target.value),
                  })}
                />
                <input
                  type="text"
                  className="ib-sb-input"
                  value={selectedNotes[0].volume ?? 100}
                  onChange={event => onSetNoteVolume?.({
                    segmentId: segment.id,
                    noteId: selectedNotes[0].id,
                    volume: Number(event.target.value) || 0,
                  })}
                />
              </>
            ) : (
              <>
                <div className="ib-sb-hint">增减量<br />输入 +10 / -10</div>
                <input
                  type="range"
                  className="ib-sb-slider"
                  min="-100"
                  max="100"
                  value={volumeDelta}
                  onChange={event => setVolumeDelta(Number(event.target.value))}
                  onPointerUp={() => {
                    if (volumeDelta) onAdjustNoteVolumes?.({
                      segmentId: segment.id,
                      ids: selectedNotes.map(note => note.id),
                      delta: volumeDelta,
                    });
                    setVolumeDelta(0);
                  }}
                />
                <input
                  type="text"
                  className="ib-sb-input"
                  value={`${volumeDelta >= 0 ? '+' : ''}${volumeDelta}`}
                  onChange={event => {
                    const value = Number(event.target.value) || 0;
                    setVolumeDelta(value);
                    onAdjustNoteVolumes?.({
                      segmentId: segment.id,
                      ids: selectedNotes.map(note => note.id),
                      delta: value,
                    });
                  }}
                />
                <div className="ib-sb-sub">{selectedNotes.length} 个音符</div>
              </>
            )}
          </aside>
        )}
      </div>

      {box && <div className="ib-select-box" style={box} />}
    </section>
  );
}
