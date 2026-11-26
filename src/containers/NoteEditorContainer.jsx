import { useDispatch, useSelector, useStore } from 'react-redux';
import NoteEditor from '../components/NoteEditor/NoteEditor';
import { playbackActions, projectActions, trackDisplayName } from '../reducers';

export default function NoteEditorContainer({
  onSeek,
  onImportMidi,
  onExportMidi,
  onSelectionAreaChange,
  onHint,
  enableMidiImport = true,
  enableMidiExport = true,
}) {
  const dispatch = useDispatch();
  const store = useStore();
  const project = useSelector(state => state.project);
  const playback = useSelector(state => state.playback);
  const ui = useSelector(state => state.ui);
  const segment = project.segments.find(item => item.id === project.editingSegmentId) || null;
  const baseTrack = project.tracks.find(item => item.id === segment?.inst) || null;
  const track = baseTrack
    ? { ...baseTrack, displayName: trackDisplayName(project.tracks, baseTrack.id) }
    : null;
  const otherSegments = project.segments
    .filter(item => item.id !== project.editingSegmentId)
    .map(segment => ({
      ...segment,
      color: project.tracks.find(item => item.id === segment.inst)?.color || '#8b93a7',
    }));

  return (
    <NoteEditor
      segment={segment}
      track={track}
      tool={playback.tool}
      selectedNoteIds={project.selectedNoteIds}
      playheadBeat={playback.playheadBeat}
      iconLibrary={ui.iconLibrary}
      previewNotes={ui.previewNotes}
      enableMidiImport={enableMidiImport}
      enableMidiExport={enableMidiExport}
      ghostNoteOpacity={ui.ghostNoteOpacity}
      otherSegments={otherSegments}
      onAddNote={payload => {
        const id = store.getState().project.nextNoteId;
        dispatch(projectActions.addNote(payload));
        return id;
      }}
      onUpdateNote={payload => dispatch(projectActions.updateNote(payload))}
      onSelectNote={payload => dispatch(projectActions.selectNote(payload))}
      onSelectNotes={payload => dispatch(projectActions.setNotesSelection(payload))}
      onMoveNotes={payload => dispatch(projectActions.moveNotes(payload))}
      onResizeNotes={payload => dispatch(projectActions.resizeNotes(payload))}
      onDeleteNotes={payload => {
        dispatch(projectActions.deleteNotes(payload));
        const count = payload.ids?.length || 0;
        if (count) onHint?.(`已删除 ${count} 个音符`);
      }}
      onSetNoteVolume={payload => dispatch(projectActions.setNoteVolume(payload))}
      onSetNoteVolumes={payload => dispatch(projectActions.setNoteVolumes(payload))}
      onAdjustNoteVolumes={payload => dispatch(projectActions.adjustNoteVolumes(payload))}
      onDeleteSegment={() => {
        if (project.editingSegmentId == null) return;
        dispatch(projectActions.deleteSegment(project.editingSegmentId));
        onHint?.('已删除乐段');
      }}
      onSeek={onSeek || (beat => dispatch(playbackActions.setPlayheadBeat(beat)))}
      onImportMidi={onImportMidi}
      onExportMidi={onExportMidi}
      onSelectionAreaChange={onSelectionAreaChange}
    />
  );
}
