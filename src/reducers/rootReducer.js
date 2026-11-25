import { combineReducers } from '@reduxjs/toolkit';
import { projectReducer } from './projectReducer';
import { uiReducer } from './uiReducer';
import { playbackReducer } from './playbackReducer';
import { historyReducer, applyHistory } from './history';

const combinedReducer = combineReducers({
  project: projectReducer,
  ui: uiReducer,
  playback: playbackReducer,
  history: historyReducer,
});

export function rootReducer(state, action) {
  const historical = applyHistory(state, action);
  if (historical) return historical;
  return combinedReducer(state, action);
}

export default rootReducer;
