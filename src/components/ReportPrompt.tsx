import { Check, X } from 'lucide-react';
import type { CommunityReport } from '../types';
import { REPORT_TYPE_MAP } from '../data/reports';
import { formatDistance, formatReportAge } from '../lib/geo';
import { ReportIcon } from './ReportIcon';

interface ReportPromptProps {
  report: CommunityReport;
  distanceMeters: number;
  busy: 'still' | 'gone' | null;
  onStillThere: () => void;
  onGone: () => void;
  onLater: () => void;
}

/**
 * Question posée au passage à proximité d'un signalement :
 * « Ce signalement est-il toujours là ? »
 */
export function ReportPrompt({
  report,
  distanceMeters,
  busy,
  onStillThere,
  onGone,
  onLater,
}: ReportPromptProps) {
  const config = REPORT_TYPE_MAP[report.type];
  const distanceLabel =
    distanceMeters < 1000
      ? `${Math.max(5, Math.round(distanceMeters / 5) * 5)} m`
      : formatDistance(distanceMeters);

  return (
    <div className="report-prompt-layer">
      <section
        className="report-prompt"
        role="dialog"
        aria-modal="false"
        aria-labelledby="report-prompt-title"
        aria-describedby="report-prompt-detail"
      >
        <span
          className="report-prompt__icon"
          style={{ background: config.soft, color: config.ink }}
          aria-hidden="true"
        >
          <ReportIcon type={report.type} size={20} />
        </span>
        <div className="report-prompt__body">
          <span className="eyebrow">Signalement à {distanceLabel} de vous</span>
          <h2 id="report-prompt-title">Ce signalement est-il toujours là&nbsp;?</h2>
          <p id="report-prompt-detail">
            <strong>{config.markerLabel}</strong> · {report.area} ·{' '}
            {formatReportAge(report.minutesAgo, report.createdAt)}
          </p>
        </div>
        <div className="report-prompt__actions">
          <button type="button" className="report-prompt__later" onClick={onLater}>
            Plus tard
          </button>
          <button
            type="button"
            className="btn btn--soft btn--sm report-prompt__gone"
            onClick={onGone}
            disabled={busy !== null}
          >
            <X size={14} strokeWidth={2.6} aria-hidden="true" />
            {busy === 'gone' ? 'Envoi…' : 'Non, plus là'}
          </button>
          <button
            type="button"
            className="btn btn--primary-soft btn--sm report-prompt__still"
            onClick={onStillThere}
            disabled={busy !== null}
          >
            <Check size={15} strokeWidth={2.8} aria-hidden="true" />
            {busy === 'still' ? 'Envoi…' : 'Oui, toujours là'}
          </button>
        </div>
      </section>
    </div>
  );
}
