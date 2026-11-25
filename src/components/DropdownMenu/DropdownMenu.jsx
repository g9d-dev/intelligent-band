import { useEffect, useRef } from 'react';
import AppIcon from '../AppIcon/AppIcon';
import './DropdownMenu.css';

export default function DropdownMenu({
  label,
  icon,
  iconLibrary = 'fa-cdnjs',
  open = false,
  items = [],
  onToggle,
  onAction,
  onClose,
  className = '',
}) {
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleDocumentClick = event => {
      if (rootRef.current && !rootRef.current.contains(event.target)) onClose?.();
    };
    document.addEventListener('pointerdown', handleDocumentClick);
    return () => document.removeEventListener('pointerdown', handleDocumentClick);
  }, [open, onClose]);

  return (
    <div ref={rootRef} className={`ib-menu ${open ? 'is-open' : ''} ${className}`}>
      <button type="button" className="ib-menu-toggle" onClick={onToggle}>
        <AppIcon name={icon} library={iconLibrary} />
        <span>{label}</span>
        <AppIcon name="caret-down" library={iconLibrary} className="ib-caret" />
      </button>
      <div className="ib-menu-popup" role="menu">
        {items.map((item, index) => item.type === 'separator'
          ? <div key={`sep-${index}`} className="ib-menu-sep" />
          : (
            <button
              key={item.action || item.label}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => onAction?.(item.action)}
            >
              <AppIcon name={item.icon} library={iconLibrary} />
              <span className="ib-menu-label">{item.label}</span>
              {item.shortcut && <span className="ib-menu-shortcut">{item.shortcut}</span>}
            </button>
          ))}
      </div>
    </div>
  );
}
