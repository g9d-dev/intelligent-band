import { configureStore } from '@reduxjs/toolkit';
import rootReducer from '../reducers/rootReducer';
import { historyMiddleware } from '../reducers/history';

export function configureAppStore(preloadedState) {
  return configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: getDefaultMiddleware => getDefaultMiddleware({
      serializableCheck: {
        ignoredActionPaths: ['meta.arg', 'payload'],
      },
    }).concat(historyMiddleware),
    devTools: typeof process === 'undefined' || process.env.NODE_ENV !== 'production',
  });
}

const store = configureAppStore();

export default store;
