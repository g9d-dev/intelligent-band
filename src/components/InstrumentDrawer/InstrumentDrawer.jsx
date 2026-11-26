import AppIcon from '../AppIcon/AppIcon';
import { getInstrumentPresets } from '../../lib/instruments';
import { trackDrag } from '../../lib/trackDrag';
import './InstrumentDrawer.css';

export default function InstrumentDrawer({ open = false, iconLibrary = 'fa-cdnjs' }) {
  return (
    <aside className={`ib-instrument-drawer ${open ? 'is-open' : ''}`}>
      <div className="ib-drawer-inner">
        <div className="ib-drawer-title">添加乐器</div>
        <div className="ib-drawer-note">拖到乐器栏缝隙插入；拖到乐器上替换该轨道。同类乐器可重复添加。</div>
        {getInstrumentPresets().map(instrument => (
          <div
            key={instrument.type}
            className="ib-drawer-item"
            draggable
            data-type={instrument.type}
            title="拖拽到乐器栏"
            onDragStart={event => {
              event.stopPropagation();
              trackDrag.current = { kind: 'new', type: instrument.type };
              event.dataTransfer.effectAllowed = 'copy';
              event.dataTransfer.setData('text/plain', JSON.stringify(trackDrag.current));
            }}
            onDragEnd={() => {
              trackDrag.current = null;
            }}
          >
            <AppIcon name="grip-vertical" library={iconLibrary} />
            <span className="ib-track-dot" style={{ background: instrument.color }} />
            <span>{instrument.name}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}
