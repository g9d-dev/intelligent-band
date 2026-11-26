import { useDispatch, useSelector, useStore } from 'react-redux';
import TrackList from '../components/TrackList/TrackList';
import { projectActions, uiActions } from '../reducers';

export default function TrackListContainer({ ruler, onSeek, onSelectionAreaChange, onHint }) {
  const dispatch = useDispatch();
  const store = useStore();
  const project = useSelector(state => state.project);
  const playheadBeat = useSelector(state => state.playback.playheadBeat);
  const tool = useSelector(state => state.playback.tool);
  const ui = useSelector(state => state.ui);

  return (
    <TrackList
      tracks={project.tracks}
      segments={project.segments}
      selectedTrackIds={project.selectedTrackIds}
      selectedSegmentIds={project.selectedSegmentIds}
      editingSegmentId={project.editingSegmentId}
      bars={project.bars}
      beatsPerBar={project.beatsPerBar}
      pxPerBeat={project.pxPerBeat}
      playheadBeat={playheadBeat}
      iconLibrary={ui.iconLibrary}
      segmentOpacity={ui.segmentOpacity}
      previewNotes={ui.previewNotes}
      overlapMode={ui.overlapMode}
      drawerOpen={ui.drawerOpen}
      tool={tool}
      ruler={ruler}
      onToggleDrawer={() => dispatch(uiActions.toggleDrawer())}
      onSelectTrack={payload => dispatch(projectActions.selectTrack(payload))}
      onSelectSegment={payload => dispatch(projectActions.selectSegment(payload))}
      onSelectSegments={payload => {
        dispatch(projectActions.setSegmentsSelection(payload));
        if (payload.ids?.length) onHint?.(`已选择 ${payload.ids.length} 个乐段`);
      }}
      onClearSelection={() => dispatch(projectActions.clearSelection())}
      onCreateSegment={payload => {
        const id = store.getState().project.nextSegmentId;
        dispatch(projectActions.addSegment(payload));
        return id;
      }}
      onUpdateSegments={payload => {
        dispatch(projectActions.updateSegments(payload));
        const count = payload.updates?.length || 0;
        if (count) onHint?.(`已更新 ${count} 个乐段`);
      }}
      onSeek={onSeek}
      onSelectionAreaChange={onSelectionAreaChange}
      onAddTrack={type => {
        dispatch(projectActions.addTrack(type));
        onHint?.('已添加乐器');
      }}
      onRemoveTrack={id => {
        dispatch(projectActions.removeTrack(id));
        onHint?.('已删除乐器');
      }}
      onMoveTrack={payload => {
        dispatch(projectActions.moveTrack(payload));
        onHint?.('已调整乐器顺序');
      }}
      onInsertOrReplaceTrack={payload => {
        const { type, index, replaceId } = payload || {};
        if (replaceId) {
          dispatch(projectActions.replaceTrackType({ id: replaceId, type }));
          onHint?.('已替换乐器，乐段已保留');
        } else {
          dispatch(projectActions.insertTrack({ type, index }));
          onHint?.('已添加乐器');
        }
      }}
    />
  );
}
