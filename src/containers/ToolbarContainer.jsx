import { useDispatch, useSelector } from 'react-redux';
import Toolbar from '../components/Toolbar/Toolbar';
import { playbackActions, projectActions, uiActions, undo, redo } from '../reducers';

export default function ToolbarContainer({
  onFileAction,
  onEditAction,
  onTogglePlay,
  onStop,
  onHint,
  enableFileImport = true,
  enableFileExport = true,
  enableMidiImport = true,
  enableMidiExport = true,
  enableCancel = true,
}) {
  const dispatch = useDispatch();
  const bpm = useSelector(state => state.project.bpm);
  const beatsPerBar = useSelector(state => state.project.beatsPerBar);
  const tool = useSelector(state => state.playback.tool);
  const playing = useSelector(state => state.playback.playing);
  const iconLibrary = useSelector(state => state.ui.iconLibrary);
  const fileMenuOpen = useSelector(state => state.ui.fileMenuOpen);
  const editMenuOpen = useSelector(state => state.ui.editMenuOpen);
  const canUndo = useSelector(state => state.history.past.length > 0);
  const canRedo = useSelector(state => state.history.future.length > 0);

  return (
    <Toolbar
      bpm={bpm}
      beatsPerBar={beatsPerBar}
      tool={tool}
      playing={playing}
      canUndo={canUndo}
      canRedo={canRedo}
      enableFileImport={enableFileImport}
      enableFileExport={enableFileExport}
      enableMidiImport={enableMidiImport}
      enableMidiExport={enableMidiExport}
      enableCancel={enableCancel}
      iconLibrary={iconLibrary}
      fileMenuOpen={fileMenuOpen}
      editMenuOpen={editMenuOpen}
      onBpmChange={value => dispatch(projectActions.setBpm(value))}
      onMeterChange={value => dispatch(projectActions.setBeatsPerBar(value))}
      onToolChange={value => dispatch(playbackActions.setTool(value))}
      onTogglePlay={onTogglePlay || (() => dispatch(playbackActions.togglePlaying()))}
      onStop={onStop || (() => dispatch(playbackActions.setPlaying(false)))}
      onUndo={() => {
        dispatch(undo());
        onHint?.(canUndo ? '已撤销' : '无可撤销操作');
      }}
      onRedo={() => {
        dispatch(redo());
        onHint?.(canRedo ? '已重做' : '无可重做操作');
      }}
      onOpenSettings={() => dispatch(uiActions.openSettings())}
      onToggleMenu={name => dispatch(uiActions.toggleMenu(name))}
      onCloseMenus={() => dispatch(uiActions.closeMenus())}
      onFileAction={onFileAction}
      onEditAction={onEditAction}
    />
  );
}
