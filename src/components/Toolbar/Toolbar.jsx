import DropdownMenu from '../DropdownMenu/DropdownMenu';
import AppIcon from '../AppIcon/AppIcon';
import './Toolbar.css';

const METERS = [
  { value: 4, label: '4 / 4' },
  { value: 3, label: '3 / 4' },
  { value: 2, label: '2 / 4' },
  { value: 6, label: '6 / 8' },
];

export default function Toolbar({
  bpm,
  beatsPerBar,
  tool,
  playing,
  canUndo,
  canRedo,
  enableFileImport = true,
  enableFileExport = true,
  enableMidiImport = true,
  enableMidiExport = true,
  enableCancel = true,
  iconLibrary = 'fa-cdnjs',
  fileMenuOpen = false,
  editMenuOpen = false,
  onBpmChange,
  onMeterChange,
  onToolChange,
  onTogglePlay,
  onStop,
  onUndo,
  onRedo,
  onOpenSettings,
  onToggleMenu,
  onCloseMenus,
  onFileAction,
  onEditAction,
}) {
  const fileItems = [];
  if (enableFileExport) {
    fileItems.push({ action: 'save', label: '导出工程', icon: 'floppy-disk', shortcut: '.json' });
  }
  if (enableFileImport) {
    fileItems.push({ action: 'open', label: '导入工程', icon: 'folder-open', shortcut: '.json' });
  }
  if (fileItems.length && (enableMidiImport || enableMidiExport)) {
    fileItems.push({ type: 'separator' });
  }
  if (enableMidiImport) {
    fileItems.push({
      action: 'importMidi',
      label: '导入 MIDI 到当前乐段',
      icon: 'file-arrow-up',
      shortcut: '.mid',
    });
  }
  if (enableMidiExport) {
    fileItems.push({
      action: 'exportMidi',
      label: '导出当前乐段 MIDI',
      icon: 'file-arrow-down',
      shortcut: '.mid',
    });
  }

  const editItems = [
    { action: 'copy', label: '复制', icon: 'copy', shortcut: 'Ctrl+C' },
    { action: 'paste', label: '粘贴', icon: 'paste', shortcut: 'Ctrl+V' },
    { action: 'cut', label: '剪切', icon: 'scissors', shortcut: 'Ctrl+X' },
    { action: 'delete', label: '删除', icon: 'trash-can', shortcut: 'Delete' },
    { type: 'separator' },
    { action: 'clearAll', label: '删除全部', icon: 'trash-can', shortcut: '全部乐段' },
  ];
  if (enableCancel) {
    editItems.push(
      { type: 'separator' },
      { action: 'undo', label: '撤销', icon: 'rotate-left', shortcut: 'Ctrl+Z', disabled: !canUndo },
      { action: 'redo', label: '重做', icon: 'rotate-right', shortcut: 'Ctrl+Y', disabled: !canRedo },
    );
  }

  return (
    <header className="ib-toolbar">
      <div className="ib-brand">Intelligent Band</div>

      <div className="ib-menu-group">
        <DropdownMenu
          label="文件"
          icon="folder"
          iconLibrary={iconLibrary}
          open={fileMenuOpen}
          items={fileItems}
          onToggle={() => onToggleMenu?.('file')}
          onAction={onFileAction}
          onClose={onCloseMenus}
        />
        <DropdownMenu
          label="编辑"
          icon="pen-to-square"
          iconLibrary={iconLibrary}
          open={editMenuOpen}
          items={editItems}
          onToggle={() => onToggleMenu?.('edit')}
          onAction={onEditAction}
          onClose={onCloseMenus}
        />

        <button type="button" className="ib-settings" onClick={onOpenSettings}>
          <AppIcon name="gear" library={iconLibrary} />
          <span>界面设置</span>
          <AppIcon name="caret-down" library={iconLibrary} className="ib-caret" />
        </button>
      </div>

      <div className="ib-spacer" />

      <div className="ib-tool-group">
        <button
          type="button"
          className={tool === 'select' ? 'is-active' : ''}
          onClick={() => onToolChange?.('select')}
        >
          <AppIcon name="arrow-pointer" library={iconLibrary} />选择
        </button>
        <button
          type="button"
          className={tool === 'draw' ? 'is-active' : ''}
          onClick={() => onToolChange?.('draw')}
        >
          <AppIcon name="pencil" library={iconLibrary} />画笔
        </button>
      </div>

      <div className="ib-spacer" />

      <label className="ib-field">
        <span>BPM</span>
        <input
          type="number"
          min="40"
          max="240"
          value={bpm}
          onChange={event => onBpmChange?.(event.target.value)}
        />
      </label>

      <label className="ib-field">
        <span>拍号</span>
        <select value={beatsPerBar} onChange={event => onMeterChange?.(event.target.value)}>
          {METERS.map(meter => (
            <option key={meter.value} value={meter.value}>{meter.label}</option>
          ))}
        </select>
      </label>

      <button type="button" className="ib-play" onClick={onTogglePlay}>
        <AppIcon name={playing ? 'pause' : 'play'} library={iconLibrary} />
        {playing ? '暂停' : '播放'}
      </button>
      <button type="button" className="ib-ghost" onClick={onStop}>
        <AppIcon name="stop" library={iconLibrary} />停止
      </button>
    </header>
  );
}
