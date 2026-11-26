import { createSlice } from '@reduxjs/toolkit';

const HISTORY_LIMIT = 100;
export const UNDO = 'history/undo';
export const REDO = 'history/redo';

const historySlice = createSlice({
  name: 'history',
  initialState: { past: [], future: [] },
  reducers: {
    pushSnapshot(state, action) {
      state.past.push(action.payload);
      if (state.past.length > HISTORY_LIMIT) state.past.shift();
      state.future = [];
    },
    clearHistory(state) {
      state.past = [];
      state.future = [];
    },
  },
});

export const historyActions = historySlice.actions;
export const historyReducer = historySlice.reducer;

export const undo = () => ({ type: UNDO });
export const redo = () => ({ type: REDO });

function clone(value) {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(value);
    } catch (_) {
      // fall through to JSON-safe cloning for values containing functions
    }
  }
  return JSON.parse(JSON.stringify(value));
}

export const historyMiddleware = store => next => action => {
  if (action && typeof action.type === 'string' && action.type.startsWith('project/')) {
    store.dispatch(historyActions.pushSnapshot(clone(store.getState().project)));
  }
  return next(action);
};

export function applyHistory(rootState, action) {
  if (!rootState || !rootState.history) return null;
  const { past, future } = rootState.history;
  if (action.type === UNDO && past.length) {
    return {
      ...rootState,
      project: past[past.length - 1],
      history: {
        past: past.slice(0, -1),
        future: [rootState.project, ...future].slice(0, HISTORY_LIMIT),
      },
    };
  }
  if (action.type === REDO && future.length) {
    return {
      ...rootState,
      project: future[0],
      history: {
        past: [...past, rootState.project].slice(-HISTORY_LIMIT),
        future: future.slice(1),
      },
    };
  }
  return null;
}
