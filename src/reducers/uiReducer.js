import { createSlice } from '@reduxjs/toolkit';

export const ICON_LIBRARIES = [
  'fa-official',
  'fa-jsdelivr',
  'fa-cdnjs',
  'bootstrap',
  'material',
  'emoji',
];

export const initialUiState = {
  previewNotes: true,
  segmentOpacity: 82,
  ghostNoteOpacity: 25,
  overlapMode: 'both',
  iconLibrary: 'fa-cdnjs',
  settingsOpen: false,
  drawerOpen: false,
  fileMenuOpen: false,
  editMenuOpen: false,
  hint: { message: '', id: 0 },
};

const uiSlice = createSlice({
  name: 'ui',
  initialState: initialUiState,
  reducers: {
    setPreference(state, action) {
      const { key, value } = action.payload || {};
      if (Object.prototype.hasOwnProperty.call(state, key)) state[key] = value;
    },
    setIconLibrary(state, action) {
      if (ICON_LIBRARIES.includes(action.payload)) state.iconLibrary = action.payload;
    },
    openSettings(state) {
      state.settingsOpen = true;
      state.fileMenuOpen = false;
      state.editMenuOpen = false;
    },
    closeSettings(state) {
      state.settingsOpen = false;
    },
    setDrawerOpen(state, action) {
      state.drawerOpen = !!action.payload;
    },
    toggleDrawer(state) {
      state.drawerOpen = !state.drawerOpen;
    },
    toggleMenu(state, action) {
      const name = action.payload === 'file' ? 'fileMenuOpen' : 'editMenuOpen';
      const other = action.payload === 'file' ? 'editMenuOpen' : 'fileMenuOpen';
      state[other] = false;
      state[name] = !state[name];
    },
    closeMenus(state) {
      state.fileMenuOpen = false;
      state.editMenuOpen = false;
    },
    showHint(state, action) {
      state.hint = {
        message: String(action.payload || ''),
        id: state.hint.id + 1,
      };
    },
    clearHint(state) {
      state.hint.message = '';
    },
  },
});

export const uiActions = uiSlice.actions;
export const uiReducer = uiSlice.reducer;
