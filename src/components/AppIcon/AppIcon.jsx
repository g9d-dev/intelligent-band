import './AppIcon.css';

const ICONS = {
  'caret-down': { bootstrap: 'bi-caret-down-fill', material: 'expand_more', emoji: '▼' },
  'copy': { bootstrap: 'bi-copy', material: 'content_copy', emoji: '📄' },
  'file-arrow-up': { bootstrap: 'bi-file-earmark-arrow-up', material: 'upload_file', emoji: '📤' },
  'file-arrow-down': { bootstrap: 'bi-file-earmark-arrow-down', material: 'download', emoji: '📥' },
  'floppy-disk': { bootstrap: 'bi-floppy', material: 'save', emoji: '💾' },
  'folder': { bootstrap: 'bi-folder', material: 'folder', emoji: '📁' },
  'folder-open': { bootstrap: 'bi-folder2-open', material: 'folder_open', emoji: '📂' },
  'gear': { bootstrap: 'bi-gear', material: 'settings', emoji: '⚙️' },
  'grip-vertical': { bootstrap: 'bi-grip-vertical', material: 'drag_indicator', emoji: '⠿' },
  'paste': { bootstrap: 'bi-clipboard', material: 'content_paste', emoji: '📋' },
  'pen-to-square': { bootstrap: 'bi-pencil-square', material: 'edit', emoji: '📝' },
  'pencil': { bootstrap: 'bi-pencil', material: 'edit', emoji: '✏️' },
  'play': { bootstrap: 'bi-play-fill', material: 'play_arrow', emoji: '▶️' },
  'pause': { bootstrap: 'bi-pause-fill', material: 'pause', emoji: '⏸️' },
  'plus': { bootstrap: 'bi-plus-lg', material: 'add', emoji: '➕' },
  'rotate-left': { bootstrap: 'bi-arrow-counterclockwise', material: 'undo', emoji: '↩️' },
  'rotate-right': { bootstrap: 'bi-arrow-clockwise', material: 'redo', emoji: '↪️' },
  'scissors': { bootstrap: 'bi-scissors', material: 'content_cut', emoji: '✂️' },
  'stop': { bootstrap: 'bi-stop-fill', material: 'stop', emoji: '⏹️' },
  'trash-can': { bootstrap: 'bi-trash3', material: 'delete', emoji: '🗑️' },
  'xmark': { bootstrap: 'bi-x-lg', material: 'close', emoji: '❌' },
  'arrow-pointer': { bootstrap: 'bi-cursor', material: 'near_me', emoji: '👆' },
};

export default function AppIcon({ name, library = 'fa-cdnjs', className = '', ...rest }) {
  const mapped = ICONS[name] || {};
  const classes = ['ib-icon', className].filter(Boolean).join(' ');

  if (library === 'emoji') {
    return <span className={classes} aria-hidden="true" {...rest}>{mapped.emoji || '•'}</span>;
  }

  if (library === 'material' || library === 'bootstrap') {
    const material = library === 'material';
    const classNameValue = material
      ? `${classes} material-symbols-rounded`
      : `${classes} bi ${mapped.bootstrap || 'bi-question-circle'}`;
    const content = material ? (mapped.material || 'help') : '';
    return material
      ? <span className={classNameValue} aria-hidden="true" {...rest}>{content}</span>
      : <i className={classNameValue} aria-hidden="true" {...rest} />;
  }

  return <i className={`${classes} fa-solid fa-${name}`} aria-hidden="true" {...rest} />;
}
