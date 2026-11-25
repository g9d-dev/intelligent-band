import { useEffect, useState } from 'react';
import './HintToast.css';

export default function HintToast({ message = '', id = 0 }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!message) {
      setVisible(false);
      return undefined;
    }
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 1600);
    return () => clearTimeout(timer);
  }, [id, message]);

  return (
    <div className={`ib-hint-toast ${visible ? 'is-visible' : ''}`} role="status">
      {message}
    </div>
  );
}
