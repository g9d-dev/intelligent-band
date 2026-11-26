import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import IntelligentBandContainer from '../containers/IntelligentBandContainer';
import defaultStore from '../store';
import { buildWorkspacePayload, serializeWorkspace } from '../lib/workspace';
import { violinInstrument } from '../lib/violin';
import '@fortawesome/fontawesome-free/css/all.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import '@fontsource/material-symbols-rounded/index.css';
import '../styles/global.scss';
import './import-test.css';

const extraInstruments = [violinInstrument];

const initialText = serializeWorkspace(buildWorkspacePayload(defaultStore.getState().project));

function ImportTest() {
  const [text, setText] = useState(initialText);
  const [workspace, setWorkspace] = useState(() => JSON.parse(initialText));
  const [error, setError] = useState('');

  const handleTextChange = event => {
    const next = event.target.value;
    setText(next);
    try {
      setWorkspace(JSON.parse(next));
      setError('');
    } catch (parseError) {
      setError(parseError.message);
    }
  };

  const handleWorkspaceChange = payload => {
    const next = serializeWorkspace(payload);
    setText(next);
    setWorkspace(payload);
    setError('');
  };

  return (
    <div className="import-test">
      <div className="import-test-editor">
        <IntelligentBandContainer
          workspace={workspace}
          onWorkspaceChange={handleWorkspaceChange}
          extraInstruments={extraInstruments}
          width="100%"
          height="60vh"
        />
      </div>
      <div className="import-test-json">
        <div className="import-test-head">
          <strong>工作区 JSON</strong>
          <span>可直接修改；合法 JSON 会实时同步到上方编辑器</span>
          {error && <span className="import-test-error">{error}</span>}
        </div>
        <textarea
          value={text}
          onChange={handleTextChange}
          spellCheck={false}
          aria-label="工作区 JSON"
        />
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<ImportTest />);
