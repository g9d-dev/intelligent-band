import AppIcon from '../AppIcon/AppIcon';
import './UiSettingsModal.css';

const ICON_LIBRARIES = [
  ['fa-official', 'Font Awesome · 官方 CDN'],
  ['fa-jsdelivr', 'Font Awesome · jsDelivr'],
  ['fa-cdnjs', 'Font Awesome · cdnjs'],
  ['bootstrap', 'Bootstrap Icons'],
  ['material', 'Material Symbols'],
  ['emoji', '原生 Emoji'],
];

const OVERLAP_MODES = [
  ['both', '高亮 + 混合'],
  ['blend', '透明混合'],
  ['hatch', '斜纹标注'],
  ['off', '关闭'],
];

export default function UiSettingsModal({
  open = false,
  iconLibrary = 'fa-cdnjs',
  previewNotes = true,
  segmentOpacity = 82,
  ghostNoteOpacity = 25,
  overlapMode = 'both',
  onClose,
  onPreferenceChange,
  onIconLibraryChange,
}) {
  if (!open) return null;

  return (
    <div
      className="ib-modal-mask"
      onPointerDown={event => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className="ib-modal" role="dialog" aria-modal="true" aria-labelledby="ib-settings-title">
        <div className="ib-modal-head">
          <strong id="ib-settings-title">界面设置</strong>
          <button type="button" className="ib-modal-close" onClick={onClose} title="关闭">
            <AppIcon name="xmark" library={iconLibrary} />
          </button>
        </div>
        <div className="ib-modal-body">
          <label className="ib-setting-row">
            <span>乐段透明度</span>
            <input
              type="range"
              min="20"
              max="100"
              step="5"
              value={segmentOpacity}
              onChange={event => onPreferenceChange?.('segmentOpacity', Number(event.target.value))}
            />
            <span className="ib-readonly">{segmentOpacity}%</span>
          </label>

          <label className="ib-setting-row">
            <span>阴影透明度</span>
            <input
              type="range"
              min="5"
              max="70"
              step="5"
              value={ghostNoteOpacity}
              onChange={event => onPreferenceChange?.('ghostNoteOpacity', Number(event.target.value))}
            />
            <span className="ib-readonly">{ghostNoteOpacity}%</span>
          </label>

          <label className="ib-setting-row">
            <span>乐段重叠时</span>
            <select
              value={overlapMode}
              onChange={event => onPreferenceChange?.('overlapMode', event.target.value)}
            >
              {OVERLAP_MODES.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>

          <div className="ib-setting-row">
            <span>来自其他乐段音符预览</span>
            <input
              type="checkbox"
              checked={previewNotes}
              onChange={event => onPreferenceChange?.('previewNotes', event.target.checked)}
            />
          </div>

          <label className="ib-setting-row">
            <span>表情包库</span>
            <select value={iconLibrary} onChange={event => onIconLibraryChange?.(event.target.value)}>
              {ICON_LIBRARIES.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>

          <p className="ib-modal-note">偏好会自动保存到本地浏览器。</p>
        </div>
      </div>
    </div>
  );
}
