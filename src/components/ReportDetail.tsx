import { useEffect, useRef } from 'react';
import { Check, ThumbsUp, X } from 'lucide-react';
import type { CommunityReport } from '../types';
import { REPORT_TYPE_MAP } from '../data/reports';
import { formatReportAge, pluralize } from '../lib/geo';
import { ReportIcon } from './ReportIcon';

interface ReportDetailProps {
  report: CommunityReport;
  confirmed: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ReportDetail({ report, confirmed, onConfirm, onClose }: ReportDetailProps) {
  const config = REPORT_TYPE_MAP[report.type];
  const detailRef = useRef<HTMLElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    restoreRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    detailRef.current?.focus({ preventScroll: true });
    return () => {
      const target = restoreRef.current;
      if (target && target.isConnected) target.focus({ preventScroll: true });
    };
  }, []);

  return (
    <section
      ref={detailRef}
      className="report-detail"
      role="dialog"
      aria-label={`Signalement : ${config.markerLabel}`}
      tabIndex={-1}
    >
      <button
        type="button"
        className="report-detail__close"
        onClick={onClose}
        aria-label="Fermer le détail du signalement"
      >
        <X size={16} aria-hidden="true" />
      </button>
      <div className="report-detail__head">
        <span
          className="report-detail__icon"
          style={{ background: config.soft, color: config.ink }}
          aria-hidden="true"
        >
          <ReportIcon type={report.type} size={20} />
        </span>
        <div className="report-detail__titles">
          <span className="eyebrow">Signalement</span>
          <h3>{config.markerLabel}</h3>
          <p>{report.area}</p>
        </div>
      </div>
      <p className="report-detail__meta">
        <span>{formatReportAge(report.minutesAgo, report.createdAt)}</span>
        <span aria-hidden="true">·</span>
        <span>{pluralize(report.confirmations, 'confirmation')}</span>
      </p>
      <div className="report-detail__actions">
        <button
          type="button"
          className={`btn btn--sm ${confirmed ? 'btn--done' : 'btn--primary-soft'}`}
          onClick={onConfirm}
          disabled={confirmed}
        >
          {confirmed ? (
            <Check size={15} strokeWidth={2.8} aria-hidden="true" />
          ) : (
            <ThumbsUp size={15} aria-hidden="true" />
          )}
          {confirmed ? 'Confirmé' : 'Toujours là'}
        </button>
        <span className="report-detail__hint">
          {confirmed ? 'Merci pour la communauté !' : 'Aidez les autres à y voir clair.'}
        </span>
      </div>
    </section>
  );
}
