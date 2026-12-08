import React, { useState } from 'react';
import { Delete, Lock, X } from 'lucide-react';

interface PinModalProps {
  expectedPin: string;
  title?: string;
  subtitle?: string;
  onUnlock: () => void;
  onCancel: () => void;
}

export const PinModal: React.FC<PinModalProps> = ({
  expectedPin,
  title = 'Clinician Unlock',
  subtitle = 'Enter your clinician PIN to exit Kiosk Mode',
  onUnlock,
  onCancel,
}) => {
  const [entered, setEntered] = useState('');
  const [error, setError] = useState(false);

  const pinLen = Math.max(4, expectedPin.length);

  const handleDigit = (digit: string) => {
    if (entered.length >= pinLen) return;
    const next = entered + digit;
    setEntered(next);
    setError(false);

    if (next.length === expectedPin.length) {
      if (next === expectedPin) {
        onUnlock();
      } else {
        setError(true);
        setTimeout(() => {
          setEntered('');
        }, 450);
      }
    }
  };

  const handleBackspace = () => {
    setEntered((prev) => prev.slice(0, -1));
    setError(false);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="pin-modal">
        <button type="button" className="icon-close-btn" onClick={onCancel} aria-label="Close">
          <X size={20} />
        </button>

        <div className="pin-header">
          <div className="pin-icon-badge">
            <Lock size={22} />
          </div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>

        <div className={`pin-dots ${error ? 'shake' : ''}`}>
          {Array.from({ length: expectedPin.length }).map((_, idx) => (
            <span
              key={idx}
              className={`pin-dot ${idx < entered.length ? 'filled' : ''} ${error ? 'error' : ''}`}
            />
          ))}
        </div>
        {error && <div className="pin-error-text">Incorrect PIN. Try again.</div>}

        <div className="pin-keypad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button key={d} type="button" className="pin-key" onClick={() => handleDigit(d)}>
              {d}
            </button>
          ))}
          <button type="button" className="pin-key muted" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="pin-key" onClick={() => handleDigit('0')}>
            0
          </button>
          <button
            type="button"
            className="pin-key muted"
            onClick={handleBackspace}
            aria-label="Backspace"
          >
            <Delete size={22} />
          </button>
        </div>
      </div>
    </div>
  );
};
