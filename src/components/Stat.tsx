import './acme.css';

export interface StatProps {
  /** What the number measures, for example "Monthly revenue". */
  label: string;
  /** The formatted value, for example "$48.2k" or "1,204". */
  value: string;
  /** The formatted change against the previous period, for example "+12.4%". */
  delta?: string;
  /** Direction of the change. It sets the color of the delta. */
  trend?: 'up' | 'down' | 'flat';
}

/** A single key figure with its label and an optional change indicator. */
export const Stat = ({ label, value, delta, trend = 'flat' }: StatProps) => (
  <div className="acme-stat">
    <span className="acme-stat__label">{label}</span>
    <div className="acme-stat__row">
      <span className="acme-stat__value">{value}</span>
      {delta && <span className={`acme-stat__delta acme-stat__delta--${trend}`}>{delta}</span>}
    </div>
  </div>
);
