import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Provider, useDispatch, useSelector, useStore } from 'react-redux';
import IntelligentBand from '../components/IntelligentBand/IntelligentBand';
import ToolbarContainer from './ToolbarContainer';
import TimelineRuler from '../components/TimelineRuler/TimelineRuler';
import TrackListContainer from './TrackListContainer';
import NoteEditorContainer from './NoteEditorContainer';
import UiSettingsModalContainer from './UiSettingsModalContainer';
import HintToastContainer from './HintToastContainer';
import defaultStore from '../store';
import AudioEngine from '../lib/audioEngine';
import {
  buildWorkspacePayload,
  normalizeWorkspace,
  serializeWorkspace,
} from '../lib/workspace';
import { setExtraInstruments } from '../lib/instruments';
import { midiToNotes, parseMidi, serializeMidi } from '../lib/midi';
import {
  playbackActions,
  projectActions,
  uiActions,
  undo,
  redo,
} from '../reducers';

const UI_PREFS_KEY = 'intelligent-band:ui-prefs';
const PREF_KEYS = [
  'previewNotes',
  'segmentOpacity',
  'ghostNoteOpacity',
  'overlapMode',
  'iconLibrary',
];

function clone(value) {
  return typeof structuredClone === 'function'
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function toCssSize(value) {
  if (value == null || value === '') return undefined;
  return typeof value === 'number' || /^\d+(\.\d+)?$/.test(String(value))
    ? `${value}px`
    : value;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ConnectedIntelligentBand({
  width,
  height,
  enableFileImport = true,
  enableFileExport = true,
  enableMidiImport = true,
  enableMidiExport = true,
  enableCancel = true,
  extraInstruments = [],
  workspace,
  onWorkspaceChange,
  ...props
}) {
  setExtraInstruments(extraInstruments);
  const dispatch = useDispatch();
  const store = useStore();
  const state = useSelector(root => root);
  const jsonInputRef = useRef(null);
  const midiInputRef = useRef(null);
  const clipboardRef = useRef(null);
  const engineRef = useRef(null);
  const hoverAreaRef = useRef(null);
  const showHint = useCallback(message => {
    dispatch(uiActions.showHint(message));
  }, [dispatch]);
  const onWorkspaceChangeRef = useRef(onWorkspaceChange);
  const lastEmittedWorkspaceRef = useRef(null);
  const suppressWorkspaceEmitRef = useRef(false);
  const controlledWorkspace = workspace !== undefined && workspace !== null;

  const normalizedWorkspace = useMemo(() => {
    if (!controlledWorkspace) return null;
    try {
      return normalizeWorkspace(workspace);
    } catch (error) {
      console.error('工作区数据无效', error);
      return null;
    }
  }, [controlledWorkspace, workspace]);

  useEffect(() => {
    onWorkspaceChangeRef.current = onWorkspaceChange;
  }, [onWorkspaceChange]);

  useEffect(() => {
    if (!controlledWorkspace || !normalizedWorkspace) return;
    const nextSignature = JSON.stringify(buildWorkspacePayload(normalizedWorkspace));
    const currentSignature = JSON.stringify(buildWorkspacePayload(store.getState().project));
    if (nextSignature === currentSignature) return;
    suppressWorkspaceEmitRef.current = true;
    lastEmittedWorkspaceRef.current = nextSignature;
    dispatch(projectActions.loadProject(normalizedWorkspace));
    suppressWorkspaceEmitRef.current = false;
  }, [controlledWorkspace, dispatch, normalizedWorkspace, store]);

  useEffect(() => {
    const unsubscribe = store.subscribe(() => {
      if (suppressWorkspaceEmitRef.current) return;
      const payload = buildWorkspacePayload(store.getState().project);
      const signature = JSON.stringify(payload);
      if (signature === lastEmittedWorkspaceRef.current) return;
      lastEmittedWorkspaceRef.current = signature;
      onWorkspaceChangeRef.current?.(payload);
    });
    return unsubscribe;
  }, [store]);

  const project = state.project;
  const ui = state.ui;

  useEffect(() => {
    const engine = new AudioEngine(
      () => store.getState().project,
      {
        onPlayingChange: playing => dispatch(playbackActions.setPlaying(playing)),
        onBeat: beat => dispatch(playbackActions.setPlayheadBeat(beat)),
      },
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [dispatch, store]);

  useEffect(() => {
    try {
      const prefs = JSON.parse(localStorage.getItem(UI_PREFS_KEY) || 'null');
      if (!prefs || typeof prefs !== 'object') return;
      for (const key of PREF_KEYS) {
        if (Object.prototype.hasOwnProperty.call(prefs, key)) {
          dispatch(uiActions.setPreference({ key, value: prefs[key] }));
        }
      }
    } catch (_) {
      // ignore malformed local preferences
    }
  }, [dispatch]);

  useEffect(() => {
    const prefs = {};
    for (const key of PREF_KEYS) prefs[key] = ui[key];
    try {
      localStorage.setItem(UI_PREFS_KEY, JSON.stringify(prefs));
    } catch (_) {
      // localStorage may be unavailable in embedded contexts
    }
  }, [
    ui.previewNotes,
    ui.segmentOpacity,
    ui.ghostNoteOpacity,
    ui.overlapMode,
    ui.iconLibrary,
  ]);

  const handleFileAction = useCallback(async action => {
    const current = store.getState().project;
    if (action === 'open') {
      if (!enableFileImport) return;
      jsonInputRef.current?.click();
      return;
    }
    if (action === 'importMidi') {
      if (!enableMidiImport) return;
      midiInputRef.current?.click();
      return;
    }
    if (action === 'save') {
      if (!enableFileExport) return;
      try {
        const text = serializeWorkspace(buildWorkspacePayload(current));
        downloadBlob(
          new Blob([text], { type: 'application/json;charset=utf-8' }),
          `intelligent-band-${new Date().toISOString().slice(0, 10)}.json`,
        );
        showHint?.(`已保存工程 JSON（${text.length} 字符）`);
      } catch (error) {
        console.error('保存工程 JSON 失败', error);
        showHint?.('保存工程 JSON 失败');
      }
      return;
    }
    if (action === 'exportMidi') {
      if (!enableMidiExport) return;
      const segment = current.segments.find(item => item.id === current.editingSegmentId);
      if (!segment || !segment.notes.length) {
        showHint?.('当前乐段没有可导出的音符');
        return;
      }
      const bytes = serializeMidi(segment, current);
      const track = current.tracks.find(item => item.id === segment.inst);
      const base = (track?.name || '乐段').replace(/[^\w\u4e00-\u9fa5-]+/g, '_');
      downloadBlob(new Blob([bytes], { type: 'audio/midi' }), `${base}_seg${segment.id}.mid`);
      showHint?.('已导出当前乐段 MIDI');
    }
  }, [enableFileExport, enableFileImport, enableMidiExport, enableMidiImport, showHint, store]);

  const handleJsonInputChange = useCallback(async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const loaded = normalizeWorkspace(await file.text());
      engineRef.current?.stop();
      dispatch(projectActions.loadProject(loaded));
      showHint?.(`已读取工程 JSON：${loaded.tracks.length} 个乐器 / ${loaded.segments.length} 个乐段`);
    } catch (error) {
      console.error('读取工程 JSON 失败', error);
      showHint?.('读取工程 JSON 失败');
    }
  }, [dispatch, showHint]);

  const handleMidiInputChange = useCallback(async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const parsed = parseMidi(await file.arrayBuffer());
      const { notes, clampedPitch } = midiToNotes(parsed);
      const current = store.getState().project;
      let segment = current.segments.find(item => item.id === current.editingSegmentId);
      let segmentId = segment?.id;
      if (!segment) {
        segmentId = current.nextSegmentId;
        dispatch(projectActions.addSegment({ inst: current.tracks[0].id, start: 0, len: 8 }));
      }
      const base = segment && current.selectedNoteIds.length ? segment.notes : [];
      dispatch(projectActions.setNotes({
        segmentId,
        notes: [...base, ...notes].map(note => ({ ...note, id: undefined })),
      }));
      const message = [`已导入 ${notes.length} 个音符`];
      if (clampedPitch) message.push(`${clampedPitch} 个音高已限制`);
      showHint?.(message.join(' · '));
    } catch (error) {
      console.error('MIDI 导入失败', error);
      showHint?.('MIDI 导入失败');
    }
  }, [dispatch, showHint, store]);

  const copySelection = useCallback(() => {
    const current = store.getState().project;
    const clip = {
      type: 'note',
      data: [],
      baseStart: 0,
      segmentId: current.editingSegmentId,
    };

    const area = hoverAreaRef.current || current.focus;
    const copyNotes = (area === 'note' && current.selectedNoteIds.length > 0)
      || (!current.selectedSegmentIds.length && current.selectedNoteIds.length > 0);

    if (copyNotes) {
      const segment = current.segments.find(item => item.id === clip.segmentId);
      const notes = segment?.notes.filter(note => current.selectedNoteIds.includes(note.id)) || [];
      clip.type = 'note';
      clip.data = notes.map(note => clone({
        start: note.start,
        len: note.len,
        pitch: note.pitch,
        volume: note.volume ?? 100,
      }));
      if (clip.data.length) clip.baseStart = Math.min(...clip.data.map(note => note.start));
    } else if (current.selectedSegmentIds.length) {
      const segments = current.segments.filter(item => current.selectedSegmentIds.includes(item.id));
      clip.type = 'segment';
      clip.data = segments.map(item => ({
        inst: item.inst,
        start: item.start,
        len: item.len,
        notes: item.notes.map(note => ({
          start: note.start,
          len: note.len,
          pitch: note.pitch,
          volume: note.volume ?? 100,
        })),
      }));
      if (clip.data.length) clip.baseStart = Math.min(...clip.data.map(item => item.start));
    }

    clipboardRef.current = clip.data.length ? clip : null;
    return clipboardRef.current;
  }, [store]);

  const handleEditAction = useCallback(action => {
    const root = store.getState();
    const current = root.project;
    const playheadBeat = root.playback.playheadBeat;
    const history = root.history;

    if (action === 'undo') {
      if (!enableCancel) return;
      if (!history.past.length) {
        showHint?.('无可撤销操作');
        return;
      }
      dispatch(undo());
      showHint?.('已撤销');
      return;
    }
    if (action === 'redo') {
      if (!enableCancel) return;
      if (!history.future.length) {
        showHint?.('无可重做操作');
        return;
      }
      dispatch(redo());
      showHint?.('已重做');
      return;
    }
    if (action === 'delete') {
      if (current.selectedSegmentIds.length || current.selectedNoteIds.length) {
        dispatch(projectActions.deleteSelected());
        return;
      }
      showHint?.('没有可删除的内容');
      return;
    }
    if (action === 'clearAll') {
      if (!current.segments.length) {
        showHint?.('没有可删除的内容');
        return;
      }
      dispatch(projectActions.clearSegments());
      showHint?.(`已删除 ${current.segments.length} 个乐段`);
      return;
    }
    if (action === 'copy' || action === 'cut') {
      const clip = copySelection();
      if (!clip) {
        showHint?.('没有可复制的内容');
        return;
      }
      const label = clip.type === 'segment' ? '乐段' : '音符';
      if (action === 'cut') {
        dispatch(projectActions.deleteSelected());
        showHint?.(`已剪切 ${clip.data.length} 个${label}`);
      } else {
        showHint?.(`已复制 ${clip.data.length} 个${label}`);
      }
      return;
    }
    if (action !== 'paste') return;

    const clip = clipboardRef.current;
    if (!clip) {
      showHint?.('剪贴板为空');
      return;
    }

    const target = current.segments.find(item => item.id === current.editingSegmentId);
    const area = hoverAreaRef.current || current.focus;
    const pasteIntoNotes = area === 'note' && target != null;

    if (clip.type === 'segment' && !pasteIntoNotes) {
      const offset = playheadBeat - clip.baseStart;
      const ids = new Set();
      clip.data.forEach(item => {
        const segmentId = store.getState().project.nextSegmentId;
        dispatch(projectActions.addSegment({
          inst: item.inst,
          start: Math.max(0, item.start + offset),
          len: item.len,
        }));
        dispatch(projectActions.setNotes({ segmentId, notes: item.notes }));
        ids.add(segmentId);
      });
      showHint?.(`已粘贴 ${ids.size} 个乐段`);
      return;
    }

    if (!target) {
      showHint?.('请先选中一个乐段，再粘贴音符');
      return;
    }
    const phInSeg = playheadBeat - target.start;
    if (phInSeg < 0 || phInSeg > target.len) {
      showHint?.('进度线不在当前乐段内，无法粘贴音符');
      return;
    }

    const entries = clip.type === 'segment'
      ? clip.data.flatMap(item => item.notes.map(note => ({ ...note, start: item.start + note.start })))
      : clip.data;
    const offset = phInSeg - clip.baseStart;
    const newNotes = [];
    for (const note of entries) {
      const nextStart = note.start + offset;
      let start = nextStart;
      let len = note.len;
      if (nextStart < 0) {
        const overflow = -nextStart;
        if (overflow >= len - 0.001) continue;
        start = 0;
        len -= overflow;
      } else if (nextStart + len > target.len) {
        const maxLen = target.len - nextStart;
        if (maxLen <= 0.24) continue;
        len = Math.min(len, maxLen);
      }
      newNotes.push({ ...note, id: undefined, start, len });
    }
    if (!newNotes.length) {
      showHint?.('粘贴区域超出范围');
      return;
    }
    dispatch(projectActions.setNotes({
      segmentId: target.id,
      notes: [...target.notes, ...newNotes],
    }));
    showHint?.(`已粘贴 ${newNotes.length} 个音符（已选中）`);
  }, [copySelection, dispatch, enableCancel, showHint, store]);

  const seek = useCallback(beat => {
    engineRef.current?.seek(beat);
  }, []);

  const actions = useMemo(() => ({
    setBpm: value => dispatch(projectActions.setBpm(value)),
    setBeatsPerBar: value => dispatch(projectActions.setBeatsPerBar(value)),
    setTool: value => dispatch(playbackActions.setTool(value)),
    togglePlay: () => engineRef.current?.toggle(),
    stop: () => engineRef.current?.stop(),
    seek,
    undo: () => dispatch(undo()),
    redo: () => dispatch(redo()),
    openSettings: () => dispatch(uiActions.openSettings()),
    closeSettings: () => dispatch(uiActions.closeSettings()),
    toggleMenu: name => dispatch(uiActions.toggleMenu(name)),
    closeMenus: () => dispatch(uiActions.closeMenus()),
    setPreference: (key, value) => dispatch(uiActions.setPreference({ key, value })),
    setIconLibrary: value => dispatch(uiActions.setIconLibrary(value)),
    selectTrack: payload => dispatch(projectActions.selectTrack(payload)),
    selectSegment: payload => dispatch(projectActions.selectSegment(payload)),
    addTrack: type => dispatch(projectActions.addTrack(type)),
    removeTrack: id => dispatch(projectActions.removeTrack(id)),
    fileAction: handleFileAction,
    editAction: handleEditAction,
    onJsonInputChange: handleJsonInputChange,
    onMidiInputChange: handleMidiInputChange,
  }), [
    dispatch,
    handleEditAction,
    handleFileAction,
    handleJsonInputChange,
    handleMidiInputChange,
    seek,
  ]);

  useEffect(() => {
    const handleKeyDown = event => {
      const tag = (event.target.tagName || '').toLowerCase();
      if (['input', 'textarea', 'select'].includes(tag)) return;
      const ctrl = event.ctrlKey || event.metaKey;
      const key = (event.key || '').toLowerCase();

      if (event.key === 'Escape') {
        if (store.getState().ui.drawerOpen) {
          dispatch(uiActions.setDrawerOpen(false));
        }
        dispatch(uiActions.closeMenus());
        dispatch(uiActions.closeSettings());
        return;
      }
      if (ctrl && key === 'a') {
        event.preventDefault();
        const current = store.getState().project;
        const area = hoverAreaRef.current || current.focus;
        if (area === 'note') {
          dispatch(projectActions.selectAllNotes(current.editingSegmentId));
          const segment = current.segments.find(item => item.id === current.editingSegmentId);
          showHint?.(segment ? `已选择 ${segment.notes.length} 个音符` : '当前乐段没有可选音符');
        } else if (area === 'segment') {
          dispatch(projectActions.selectAllSegments());
          if (current.segments.length) showHint?.(`已选择 ${current.segments.length} 个乐段`);
          else showHint?.('没有可选乐段');
        } else {
          showHint?.('请先将鼠标移到乐段区或音符区');
        }
        return;
      }
      if (enableCancel && ctrl && key === 'z') {
        event.preventDefault();
        handleEditAction('undo');
      } else if (enableCancel && ctrl && key === 'y') {
        event.preventDefault();
        handleEditAction('redo');
      } else if (ctrl && key === 'c') {
        event.preventDefault();
        handleEditAction('copy');
      } else if (ctrl && key === 'x') {
        event.preventDefault();
        handleEditAction('cut');
      } else if (ctrl && key === 'v') {
        event.preventDefault();
        handleEditAction('paste');
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        handleEditAction('delete');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dispatch, enableCancel, handleEditAction, showHint, store]);

  return (
    <IntelligentBand
      {...props}
      state={state}
      actions={actions}
      style={{ width: toCssSize(width), height: toCssSize(height) }}
      jsonInputRef={jsonInputRef}
      midiInputRef={midiInputRef}
      toolbar={<ToolbarContainer
        onFileAction={handleFileAction}
        onEditAction={handleEditAction}
        onTogglePlay={() => engineRef.current?.toggle()}
        onStop={() => engineRef.current?.stop()}
        onHint={showHint}
        enableFileImport={enableFileImport}
        enableFileExport={enableFileExport}
        enableMidiImport={enableMidiImport}
        enableMidiExport={enableMidiExport}
        enableCancel={enableCancel}
      />}
      trackList={<TrackListContainer
        ruler={<TimelineRuler
          bars={state.project.bars}
          beatsPerBar={state.project.beatsPerBar}
          pxPerBeat={state.project.pxPerBeat}
          onSeek={seek}
        />}
        onSeek={seek}
        onSelectionAreaChange={area => { hoverAreaRef.current = area; }}
        onHint={showHint}
      />}
      noteEditor={<NoteEditorContainer
        onSeek={seek}
        onImportMidi={enableMidiImport ? () => midiInputRef.current?.click() : undefined}
        onExportMidi={enableMidiExport ? () => handleFileAction('exportMidi') : undefined}
        onSelectionAreaChange={area => { hoverAreaRef.current = area; }}
        onHint={showHint}
        enableMidiImport={enableMidiImport}
        enableMidiExport={enableMidiExport}
      />}
      settings={<UiSettingsModalContainer onHint={showHint} />}
      hint={<HintToastContainer />}
    />
  );
}

export default function IntelligentBandContainer({ store = defaultStore, ...props }) {
  return (
    <Provider store={store}>
      <ConnectedIntelligentBand {...props} />
    </Provider>
  );
}
