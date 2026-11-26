import '@fortawesome/fontawesome-free/css/all.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import '@fontsource/material-symbols-rounded/index.css';
import './styles/global.scss';
import IntelligentBandContainer from './containers/IntelligentBandContainer';

export { default as IntelligentBand } from './containers/IntelligentBandContainer';
export { default as IntelligentBandView } from './components/IntelligentBand/IntelligentBand';

export { default as AppIcon } from './components/AppIcon/AppIcon';
export { default as DropdownMenu } from './components/DropdownMenu/DropdownMenu';
export { default as Toolbar } from './components/Toolbar/Toolbar';
export { default as TimelineRuler } from './components/TimelineRuler/TimelineRuler';
export { default as TrackList } from './components/TrackList/TrackList';
export { default as InstrumentDrawer } from './components/InstrumentDrawer/InstrumentDrawer';
export { default as NoteEditor } from './components/NoteEditor/NoteEditor';
export { default as UiSettingsModal } from './components/UiSettingsModal/UiSettingsModal';
export { default as HintToast } from './components/HintToast/HintToast';

export { default as ToolbarContainer } from './containers/ToolbarContainer';
export { default as TrackListContainer } from './containers/TrackListContainer';
export { default as NoteEditorContainer } from './containers/NoteEditorContainer';
export { default as UiSettingsModalContainer } from './containers/UiSettingsModalContainer';
export { default as HintToastContainer } from './containers/HintToastContainer';

export { configureAppStore, default as defaultStore } from './store';
export * from './reducers';
export { default as AudioEngine } from './lib/audioEngine';
export * from './lib/midi';
export * from './lib/workspace';
export * from './lib/instruments';
export { violinInstrument } from './lib/violin';
export * from './lib/trackDrag';

export default IntelligentBandContainer;
