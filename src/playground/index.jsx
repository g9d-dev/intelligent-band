import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import IntelligentBandContainer from '../containers/IntelligentBandContainer';
import '@fortawesome/fontawesome-free/css/all.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import '@fontsource/material-symbols-rounded/index.css';
import '../styles/global.scss';

const container = document.getElementById('root');
const root = createRoot(container);

root.render(
  <StrictMode>
    <IntelligentBandContainer />
  </StrictMode>,
);
