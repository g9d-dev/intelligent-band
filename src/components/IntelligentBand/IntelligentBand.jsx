import Toolbar from '../Toolbar/Toolbar';
import InstrumentDrawer from '../InstrumentDrawer/InstrumentDrawer';
import UiSettingsModal from '../UiSettingsModal/UiSettingsModal';
import './IntelligentBand.css';

export default function IntelligentBand({
  state,
  actions = {},
  jsonInputRef,
  midiInputRef,
  toolbar,
  instrumentDrawer,
  trackList,
  noteEditor,
  settings,
  hint,
  style,
  className = '',
}) {
  const project = state?.project || {};
  const playback = state?.playback || {};
  const ui = state?.ui || {};
  const history = state?.history || {};

  return (
    <div className={`ib-app ${className}`} style={style}>
      {toolbar || <Toolbar
        bpm={project.bpm}
        beatsPerBar={project.beatsPerBar}
        tool={playback.tool}
        playing={playback.playing}
        canUndo={history.past?.length > 0}
        canRedo={history.future?.length > 0}
        iconLibrary={ui.iconLibrary}
        fileMenuOpen={ui.fileMenuOpen}
        editMenuOpen={ui.editMenuOpen}
        onBpmChange={actions.setBpm}
        onMeterChange={actions.setBeatsPerBar}
        onToolChange={actions.setTool}
        onTogglePlay={actions.togglePlay}
        onStop={actions.stop}
        onUndo={actions.undo}
        onRedo={actions.redo}
        onOpenSettings={actions.openSettings}
        onToggleMenu={actions.toggleMenu}
        onCloseMenus={actions.closeMenus}
        onFileAction={actions.fileAction}
        onEditAction={actions.editAction}
      />}

      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={actions.onJsonInputChange}
      />
      <input
        ref={midiInputRef}
        type="file"
        accept=".mid,.midi,audio/midi"
        hidden
        onChange={actions.onMidiInputChange}
      />

      <div className={`ib-workspace ${ui.drawerOpen ? 'drawer-open' : ''}`}>
        {instrumentDrawer || <InstrumentDrawer
          open={ui.drawerOpen}
          iconLibrary={ui.iconLibrary}
        />}
        <div className="ib-workspace-main">
          {trackList}
          {noteEditor}
        </div>
      </div>

      {settings || <UiSettingsModal
        open={ui.settingsOpen}
        iconLibrary={ui.iconLibrary}
        previewNotes={ui.previewNotes}
        segmentOpacity={ui.segmentOpacity}
        ghostNoteOpacity={ui.ghostNoteOpacity}
        overlapMode={ui.overlapMode}
        onClose={actions.closeSettings}
        onPreferenceChange={actions.setPreference}
        onIconLibraryChange={actions.setIconLibrary}
      />}

      {hint}
    </div>
  );
}
