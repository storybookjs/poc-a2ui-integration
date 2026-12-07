import './acme.css';

export interface ProgressBarProps {
  /** What is being measured, for example "Storage used". */
  label: string;
  /** Completion from 0 to 100. */
  value: number;
  /** Color of the filled part. */
  tone?: 'primary' | 'success' | 'warning' | 'danger';
}

/** Shows progress toward a goal as a labeled horizontal bar. */
export const ProgressBar = ({ label, value, tone = 'primary' }: ProgressBarProps) => {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div className="acme-progress">
      <div className="acme-progress__header">
        <span>{label}</span>
        <span className="acme-progress__value">{clamped}%</span>
      </div>
      <div
        className="acme-progress__track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
      >
        <div className={`acme-progress__fill acme-progress__fill--${tone}`} style={{ width: `${clamped}%` }} />
      </div>
    </div>
  );
};
