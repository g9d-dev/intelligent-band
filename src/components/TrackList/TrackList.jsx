import { useEffect, useRef, useState } from 'react';
import AppIcon from '../AppIcon/AppIcon';
import { clipBox, lockCursor, startEdgeAutoScroll } from '../../lib/interaction';
import { parseTrackDrag, trackDrag } from '../../lib/trackDrag';
import { trackDisplayName } from '../../reducers/projectReducer';
import './TrackList.css';

const STEP = 0.25;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const snap = value => Math.round(value / STEP) * STEP;

const hexA = (color, alpha) => {
  const hex = String(color || '#5b9dff').replace('#', '');
  if (hex.length !== 6) return color;
  const value = parseInt(hex, 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
};

function findOverlaps(segments) {
  const byInst = new Map();
  for (const segment of segments) {
    if (!byInst.has(segment.inst)) byInst.set(segment.inst, []);
    byInst.get(segment.inst).push(segment);
  }
  const ids = new Map();
  const zones = [];
  for (const [inst, list] of byInst) {
    const sorted = [...list].sort((a, b) => a.start - b.start);
    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i];
      const aEnd = a.start + a.len;
      for (let j = i + 1; j < sorted.length; j++) {
        const b = sorted[j];
        if (b.start >= aEnd - 1e-6) break;
        const start = Math.max(a.start, b.start);
        const end = Math.min(aEnd, b.start + b.len);
        if (end - start <= 1e-6) continue;
        ids.set(a.id, (ids.get(a.id) || 0) + 1);
        ids.set(b.id, (ids.get(b.id) || 0) + 1);
        zones.push({ inst, start, len: end - start });
      }
    }
  }
  return { ids, zones };
}

export default function TrackList({
  tracks = [],
  segments = [],
  selectedTrackIds = [],
  selectedSegmentIds = [],
  editingSegmentId = null,
  bars = 16,
  beatsPerBar = 4,
  pxPerBeat = 56,
  playheadBeat = 0,
  iconLibrary = 'fa-cdnjs',
  segmentOpacity = 82,
  previewNotes = true,
  overlapMode = 'both',
  drawerOpen = false,
  tool = 'select',
  ruler,
  onToggleDrawer,
  onSelectTrack,
  onSelectSegment,
  onSelectSegments,
  onClearSelection,
  onUpdateSegments,
  onCreateSegment,
  onAddTrack,
  onRemoveTrack,
  onMoveTrack,
  onInsertOrReplaceTrack,
  onSeek,
  onSelectionAreaChange,
}) {
  const rootRef = useRef(null);
  const interactionRef = useRef(null);
  const [box, setBox] = useState(null);
  const [boxSelection, setBoxSelection] = useState([]);
  const [preview, setPreview] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [draggingTrackId, setDraggingTrackId] = useState(null);
  const laneWidth = bars * beatsPerBar * pxPerBeat;
  const opacity = clamp(segmentOpacity, 20, 100) / 100;
  const allNotes = segments.flatMap(segment => segment.notes || []);
  const pitchLo = allNotes.length ? Math.min(...allNotes.map(note => note.pitch)) : 36;
  const pitchHi = allNotes.length ? Math.max(...allNotes.map(note => note.pitch)) : 84;
  const pitchSpan = Math.max(1, pitchHi - pitchLo);
  const effectiveSegments = segments.map(segment => (
    preview?.[segment.id] ? { ...segment, ...preview[segment.id] } : segment
  ));
  const overlap = findOverlaps(effectiveSegments);
  const overlapClass = overlapMode === 'blend'
    ? 'is-blend'
    : (overlapMode === 'hatch' ? 'is-hatch' : 'is-both');

  useEffect(() => () => {
    if (interactionRef.current?.cleanup) interactionRef.current.cleanup();
  }, []);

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

  const handleSegmentPointerDown = (event, segment) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    if (event.shiftKey) {
      onSelectSegment?.({ id: segment.id, additive: true });
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const edge = event.clientX - rect.left < 10
      ? 'l'
      : (rect.right - event.clientX < 10 ? 'r' : 'move');
    const multi = edge === 'move'
      && selectedSegmentIds.includes(segment.id)
      && selectedSegmentIds.length > 1;
    const ids = multi ? selectedSegmentIds : [segment.id];
    if (!multi) onSelectSegment?.({ id: segment.id, additive: false });

    const scrollElement = rootRef.current;
    const startScrollLeft = scrollElement?.scrollLeft || 0;
    const startX = event.clientX;
    let lastX = event.clientX;
    let lastY = event.clientY;
    const originals = ids.map(id => {
      const item = segments.find(candidate => candidate.id === id);
      return item
        ? {
          id,
          start: item.start,
          len: item.len,
          inst: item.inst,
          trackIndex: tracks.findIndex(track => track.id === item.inst),
        }
        : null;
    }).filter(Boolean);
    const minStart = Math.min(...originals.map(item => item.start));
    const draggedTrackIndex = tracks.findIndex(track => track.id === segment.inst);

    const laneIndexAtClientY = clientY => {
      const rows = rootRef.current?.querySelectorAll('.ib-track-lane-row') || [];
      for (let index = 0; index < rows.length; index++) {
        const rowRect = rows[index].getBoundingClientRect();
        if (clientY >= rowRect.top && clientY <= rowRect.bottom) return index;
      }
      return null;
    };

    let current = originals.map(item => ({ ...item }));
    const applyDrag = (clientX, clientY) => {
      const scrollDelta = (scrollElement?.scrollLeft || 0) - startScrollLeft;
      let delta = snap((clientX + scrollDelta - startX) / pxPerBeat);
      if (edge === 'move' && minStart + delta < 0) delta = -minStart;
      const targetLane = edge === 'move' ? laneIndexAtClientY(clientY) : null;
      const instDelta = targetLane == null || draggedTrackIndex < 0
        ? 0
        : targetLane - draggedTrackIndex;
      current = originals.map(item => {
        if (edge === 'l') {
          const originalEnd = item.start + item.len;
          const start = Math.max(0, item.start + delta);
          return {
            id: item.id,
            start,
            len: Math.max(STEP, originalEnd - start),
            inst: item.inst,
          };
        }
        if (edge === 'r') {
          return {
            id: item.id,
            start: item.start,
            len: Math.max(STEP, item.len + delta),
            inst: item.inst,
          };
        }
        const nextTrackIndex = clamp(
          item.trackIndex + instDelta,
          0,
          Math.max(0, tracks.length - 1),
        );
        return {
          id: item.id,
          start: item.start + delta,
          len: item.len,
          inst: targetLane == null ? item.inst : (tracks[nextTrackIndex]?.id || item.inst),
        };
      });
      setPreview(Object.fromEntries(current.map(item => [item.id, item])));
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
        setPreview(null);
        if (current.some((item, index) => (
          item.start !== originals[index].start
          || item.len !== originals[index].len
          || item.inst !== originals[index].inst
        ))) {
          onUpdateSegments?.({ updates: current });
        }
      },
    });
  };

  const handleLanePointerDown = (event, track) => {
    if (event.button !== 0 || event.target.closest('.ib-segment')) return;
    const rect = event.currentTarget.getBoundingClientRect();

    if (tool === 'draw') {
      const anchor = clamp(snap((event.clientX - rect.left) / pxPerBeat), 0, totalBeats);
      const id = onCreateSegment?.({ inst: track.id, start: anchor, len: STEP });
      if (id == null) return;
      const scrollElement = rootRef.current;
      const startScrollLeft = scrollElement?.scrollLeft || 0;
      let lastX = event.clientX;
      let current = { id, start: anchor, len: STEP };

      const applyCreate = clientX => {
        const scrollDelta = (scrollElement?.scrollLeft || 0) - startScrollLeft;
        const currentBeat = Math.max(0, snap((clientX + scrollDelta - rect.left) / pxPerBeat));
        const start = Math.min(anchor, currentBeat);
        const end = Math.max(anchor, currentBeat);
        current = { id, start, len: Math.max(STEP, end - start) };
        setPreview({ [id]: current });
      };

      beginInteraction({
        cursor: 'crosshair',
        onMove: moveEvent => {
          lastX = moveEvent.clientX;
          applyCreate(lastX);
          interactionRef.current?.setAutoScroll(
            scrollElement,
            () => ({ clientX: lastX, clientY: event.clientY }),
            () => applyCreate(lastX),
          );
        },
        onUp: () => {
          setPreview(null);
          const final = current.len <= STEP ? { ...current, len: 1 } : current;
          onUpdateSegments?.({ updates: [final] });
        },
      });
      return;
    }

    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;
    let ids = [];
    let lastX = event.clientX;
    let lastY = event.clientY;
    const scrollElement = rootRef.current;
    const startScrollLeft = scrollElement?.scrollLeft || 0;
    const startScrollTop = scrollElement?.scrollTop || 0;

    const applyBox = (clientX, clientY) => {
      const areaRect = scrollElement?.getBoundingClientRect();
      const labelsRight = scrollElement
        ?.querySelector('.ib-labels-col')
        ?.getBoundingClientRect().right ?? areaRect?.left ?? clientX;
      const bounds = areaRect
        ? {
          left: Math.max(areaRect.left, labelsRight - 1),
          right: areaRect.right,
          top: areaRect.top,
          bottom: areaRect.bottom,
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
        setBoxSelection(ids);
        return;
      }
      rootRef.current?.querySelectorAll('.ib-segment').forEach(element => {
        const itemRect = element.getBoundingClientRect();
        if (itemRect.right > contentLeft && itemRect.left < contentRight
          && itemRect.bottom > contentTop && itemRect.top < contentBottom) {
          ids.push(Number(element.dataset.segmentId));
        }
      });
      setBoxSelection(ids);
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
        setBoxSelection([]);
        if (moved) {
          onSelectSegments?.({ ids });
        } else {
          onClearSelection?.();
          onSeek?.(snap(clamp((startX - rect.left) / pxPerBeat, 0, totalBeats)));
        }
      },
    });
  };

  const totalBeats = bars * beatsPerBar;
  const effectiveSelectedIds = box ? boxSelection : selectedSegmentIds;

  const handlePlayheadPointerDown = event => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    const lanes = rootRef.current?.querySelector('.ib-track-lanes');
    if (!lanes) return;
    const rect = lanes.getBoundingClientRect();
    const scrollElement = rootRef.current;
    const startScrollLeft = scrollElement?.scrollLeft || 0;
    let lastX = event.clientX;
    const applySeek = clientX => {
      const scrollDelta = (scrollElement?.scrollLeft || 0) - startScrollLeft;
      onSeek?.(snap(clamp((clientX + scrollDelta - rect.left) / pxPerBeat, 0, totalBeats)));
    };
    beginInteraction({
      cursor: 'ew-resize',
      onMove: moveEvent => {
        lastX = moveEvent.clientX;
        applySeek(lastX);
        interactionRef.current?.setAutoScroll(
          scrollElement,
          () => ({ clientX: lastX, clientY: event.clientY }),
          () => applySeek(lastX),
        );
      },
    });
  };

  const clearDropTarget = () => setDropTarget(null);

  const readDrag = event => trackDrag.current
    || parseTrackDrag(event.dataTransfer?.getData('text/plain'));

  const dropIndexFromElements = (elements, clientY) => {
    const list = Array.from(elements || []);
    const index = list.findIndex(element => {
      const rect = element.getBoundingClientRect();
      return clientY < (rect.top + rect.bottom) / 2;
    });
    return index < 0 ? list.length : index;
  };

  const inMiddleBand = (clientY, rect) => {
    const ratio = (clientY - rect.top) / Math.max(1, rect.height);
    return ratio > 0.22 && ratio < 0.78;
  };

  const getDropInfo = (event, source) => {
    const drag = readDrag(event);
    if (!drag) return null;
    const elements = source === 'lanes'
      ? rootRef.current?.querySelectorAll('.ib-track-lane-row')
      : rootRef.current?.querySelectorAll('.ib-track-label-row');
    const index = dropIndexFromElements(elements, event.clientY);
    const hit = source === 'lanes'
      ? event.target.closest('.ib-track-lane-row')
      : event.target.closest('.ib-track-label-row');
    let replaceId = null;
    if (drag.kind === 'new' && hit) {
      const id = source === 'lanes' ? hit.dataset.inst : hit.dataset.trackId;
      if (id && inMiddleBand(event.clientY, hit.getBoundingClientRect())) replaceId = id;
    }
    return { drag, index, replaceId };
  };

  const handleTrackDragOver = (event, source) => {
    const info = getDropInfo(event, source);
    if (!info) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = info.drag.kind === 'move' ? 'move' : 'copy';
    setDropTarget({ index: info.index, replaceId: info.replaceId });
  };

  const handleTrackDrop = (event, source) => {
    const info = getDropInfo(event, source);
    if (!info) return;
    event.preventDefault();
    clearDropTarget();
    if (info.drag.kind === 'move') {
      const from = tracks.findIndex(track => track.id === info.drag.trackId);
      if (from >= 0) onMoveTrack?.({ from, to: info.index });
    } else {
      onInsertOrReplaceTrack?.({
        type: info.drag.type,
        index: info.index,
        replaceId: info.replaceId,
      });
    }
    trackDrag.current = null;
    setDraggingTrackId(null);
  };

  return (
    <div
      ref={rootRef}
      className="ib-tracks-area"
      onPointerEnter={() => onSelectionAreaChange?.('segment')}
      onPointerLeave={() => onSelectionAreaChange?.(null)}
    >
      <div
        className="ib-labels-col"
        onDragOver={event => handleTrackDragOver(event, 'labels')}
        onDrop={event => handleTrackDrop(event, 'labels')}
        onDragLeave={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) clearDropTarget();
        }}
      >
        <div className="ib-labels-head">
          <span>乐器</span>
          <button
            type="button"
            className={drawerOpen ? 'is-active' : ''}
            title="添加乐器"
            onClick={() => {
              if (onToggleDrawer) onToggleDrawer();
              else onAddTrack?.('piano');
            }}
          >
            <AppIcon name="plus" library={iconLibrary} />
          </button>
        </div>
        {tracks.map((track, index) => {
          const selected = selectedTrackIds.includes(track.id);
          const replace = dropTarget?.replaceId === track.id;
          const before = !dropTarget?.replaceId && dropTarget?.index === index;
          const after = !dropTarget?.replaceId
            && dropTarget?.index === tracks.length
            && index === tracks.length - 1;
          const classes = [
            'ib-track-label-row',
            selected ? 'is-selected' : '',
            draggingTrackId === track.id ? 'is-dragging' : '',
            replace ? 'is-drop-replace' : '',
            before ? 'is-drop-before' : '',
            after ? 'is-drop-after' : '',
          ].filter(Boolean).join(' ');
          return (
            <div
              key={track.id}
              data-track-id={track.id}
              className={classes}
              draggable
              onDragStart={event => {
                if (event.target.closest('.ib-track-remove')) {
                  event.preventDefault();
                  return;
                }
                trackDrag.current = { kind: 'move', trackId: track.id };
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', JSON.stringify(trackDrag.current));
                setDraggingTrackId(track.id);
              }}
              onDragEnd={() => {
                trackDrag.current = null;
                setDraggingTrackId(null);
                clearDropTarget();
              }}
              onClick={event => onSelectTrack?.({ id: track.id, additive: event.shiftKey })}
            >
              <span className="ib-track-dot" style={{ background: track.color }} />
              <span className="ib-track-name">{trackDisplayName(tracks, track.id)}</span>
              <button
                type="button"
                className="ib-track-remove"
                title="删除此乐器及其乐段"
                onClick={event => {
                  event.stopPropagation();
                  onRemoveTrack?.(track.id);
                }}
              >
                <AppIcon name="xmark" library={iconLibrary} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="ib-tracks-scroll">
        {ruler}
        <div
          className="ib-track-lanes"
          style={{ width: laneWidth }}
          onDragOver={event => handleTrackDragOver(event, 'lanes')}
          onDrop={event => handleTrackDrop(event, 'lanes')}
          onDragLeave={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) clearDropTarget();
          }}
        >
          {tracks.map(track => {
            const trackSegments = effectiveSegments.filter(segment => segment.inst === track.id);
            const zones = overlap.zones.filter(zone => zone.inst === track.id);
            return (
              <div
                key={track.id}
                data-inst={track.id}
                className="ib-track-lane-row"
                onPointerDown={event => handleLanePointerDown(event, track)}
              >
                {trackSegments.map(segment => {
                  const current = segment;
                  const selected = effectiveSelectedIds.includes(segment.id);
                  const editing = editingSegmentId === segment.id;
                  const overlapCount = overlap.ids.get(segment.id) || 0;
                  const bodyColor = opacity < 0.72 ? '#f4f7ff' : '#0b1020';
                  const notes = segment.notes || [];
                  const stripHeight = clamp((48 - 4) / pitchSpan * 1.4, 2, 5);
                  return (
                    <div
                      key={segment.id}
                      role="button"
                      tabIndex={-1}
                      data-segment-id={segment.id}
                      className={`ib-segment ${selected ? 'is-selected' : ''} ${editing ? 'is-editing' : ''} ${overlapCount ? 'is-overlap' : ''} ${preview?.[segment.id] ? 'is-dragging' : ''}`}
                      style={{
                        left: current.start * pxPerBeat,
                        width: Math.max(6, current.len * pxPerBeat),
                        background: `linear-gradient(180deg, ${hexA(track.color, opacity)}, ${hexA(track.color, opacity * 0.66)})`,
                        borderColor: hexA(track.color, Math.max(0.55, opacity)),
                      }}
                      onPointerDown={event => handleSegmentPointerDown(event, segment)}
                      title={`${track.name} #${segment.id} · ${notes.length} 音符`}
                    >
                      <span className="ib-segment-handle is-left" />
                      <span className="ib-segment-handle is-right" />
                      {previewNotes && notes.length > 0 && (
                        <span className="ib-segment-preview">
                          {notes.map(note => (
                            <span
                              key={note.id}
                              className="ib-preview-note"
                              style={{
                                left: note.start * pxPerBeat,
                                top: (pitchHi - note.pitch) / pitchSpan * 44 + stripHeight / 2,
                                width: Math.max(2, note.len * pxPerBeat),
                                height: stripHeight,
                              }}
                            />
                          ))}
                        </span>
                      )}
                      {overlapCount > 0 && overlapMode !== 'off' && (
                        <span className="ib-segment-overlap-badge">重叠 {overlapCount} 段</span>
                      )}
                      <span
                        className="ib-segment-body"
                        style={{
                          color: bodyColor,
                          textShadow: opacity < 0.72
                            ? '0 1px 3px rgba(0,0,0,.9)'
                            : '0 1px 0 rgba(255,255,255,.25)',
                        }}
                      >
                        {track.name.split(' ')[0]} #{segment.id} · {notes.length}音符
                      </span>
                    </div>
                  );
                })}
                {overlapMode !== 'off' && zones.map((zone, index) => (
                  <div
                    key={`${zone.inst}-${index}`}
                    className={`ib-overlap-zone ${overlapClass}`}
                    style={{
                      left: zone.start * pxPerBeat,
                      width: Math.max(2, zone.len * pxPerBeat),
                    }}
                    title={`${zone.len} 拍重叠区间`}
                  />
                ))}
              </div>
            );
          })}
        </div>
        {playheadBeat >= 0 && playheadBeat * pxPerBeat <= laneWidth && (
          <div
            className="ib-tracks-playhead"
            style={{ left: playheadBeat * pxPerBeat }}
            onPointerDown={handlePlayheadPointerDown}
          >
            <div className="ib-tracks-playhead-grip" />
          </div>
        )}
      </div>

      {box && <div className="ib-select-box" style={box} />}
    </div>
  );
}
