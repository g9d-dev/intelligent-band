import { createSlice } from '@reduxjs/toolkit';

export const initialPlaybackState = {
  playing: false,
  playheadBeat: 0,
  tool: 'select',
};

const playbackSlice = createSlice({
  name: 'playback',
  initialState: initialPlaybackState,
  reducers: {
    setPlaying(state, action) {
      state.playing = Boolean(action.payload);
    },
    togglePlaying(state) {
      state.playing = !state.playing;
    },
    setPlayheadBeat(state, action) {
      const beat = Number(action.payload);
      if (Number.isFinite(beat)) state.playheadBeat = Math.max(0, beat);
    },
    setTool(state, action) {
      if (['select', 'draw'].includes(action.payload)) state.tool = action.payload;
    },
  },
});

export const playbackActions = playbackSlice.actions;
export const playbackReducer = playbackSlice.reducer;
