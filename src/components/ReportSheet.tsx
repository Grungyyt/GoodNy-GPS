import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { Info, X } from 'lucide-react';
import type { ReportType } from '../types';
import { REPORT_TYPES } from '../data/reports';
import { ReportIcon } from './ReportIcon';

interface ReportSheetProps {
  onClose: () => void;
  onPick: (type: ReportType) => void;
}

/**
 * Sélecteur de signalement : popover ancré en bas à droite sur desktop,
 * bottom sheet sur mobile. Le focus entre dans la feuille, y reste tant
 * qu'elle est ouverte (Tab / Maj+Tab), puis revient à l'élément déclencheur.
 */
export function ReportSheet({ onClose, onPick }: ReportSheetProps) {
  const sheetRef = useRef<HTMLElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    restoreRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    sheetRef.current?.focus({ preventScroll: true });
    return () => {
      const target = restoreRef.current;
      if (target && target.isConnected) target.focus({ preventScroll: true });
    };
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab') return;
    const sheet = sheetRef.current;
    if (!sheet) return;
    const focusables = Array.from(
      sheet.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusables.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === sheet || active === first) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="report-layer">
      <button
        type="button"
        className="report-layer__scrim"
        onClick={onClose}
        aria-label="Fermer le panneau de signalement"
        tabIndex={-1}
      />
      <section
        ref={sheetRef}
        className="report-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-sheet-title"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <header className="report-sheet__head">
          <div>
            <span className="eyebrow">Contribution</span>
            <h2 id="report-sheet-title">Que se passe-t-il ?</h2>
            <p>Prévenez les conducteurs autour de vous.</p>
          </div>
          <button
            type="button"
            className="icon-btn icon-btn--soft"
            onClick={onClose}
            aria-label="Fermer"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        <div className="report-grid">
          {REPORT_TYPES.map((config) => (
            <button
              key={config.type}
              type="button"
              className="report-option"
              onClick={() => onPick(config.type)}
              style={{ '--report-color': config.color } as CSSProperties}
            >
              <span
                className="report-option__icon"
                style={{ background: config.soft, color: config.ink }}
                aria-hidden="true"
              >
                <ReportIcon type={config.type} size={19} />
              </span>
              <span className="report-option__text">
                <strong>{config.label}</strong>
                <small>{config.description}</small>
              </span>
            </button>
          ))}
        </div>

        <p className="report-sheet__note">
          <Info size={14} aria-hidden="true" />
          Votre signalement sera visible 24 h par les conducteurs proches. À leur passage, ils
          pourront confirmer qu’il est toujours là.
        </p>
      </section>
    </div>
  );
}
