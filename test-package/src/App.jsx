import { useState } from 'react';
import IntelligentBand from 'intelligent-band';
import './App.css';

export default function App() {
  const [fileEnabled, setFileEnabled] = useState(true);
  const [midiEnabled, setMidiEnabled] = useState(true);

  return (
    <div className="test-app">
      <header className="test-toolbar">
        <strong>intelligent-band 包导入测试</strong>
        <label>
          <input
            type="checkbox"
            checked={fileEnabled}
            onChange={event => setFileEnabled(event.target.checked)}
          />
          文件导入导出
        </label>
        <label>
          <input
            type="checkbox"
            checked={midiEnabled}
            onChange={event => setMidiEnabled(event.target.checked)}
          />
          MIDI 功能
        </label>
        <span className="test-version">npm package · latest</span>
      </header>

      <main className="test-editor">
        <IntelligentBand
          width="100%"
          height="100%"
          enableFileImport={fileEnabled}
          enableFileExport={fileEnabled}
          enableMidiImport={midiEnabled}
          enableMidiExport={midiEnabled}
        />
      </main>
    </div>
  );
}
