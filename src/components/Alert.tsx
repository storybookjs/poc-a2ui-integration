import type { ReactNode } from 'react';

import './acme.css';

export interface AlertProps {
  /** Short summary of the message. */
  title: string;
  /** The message body. */
  children?: ReactNode;
  /** Severity of the message. */
  tone?: 'info' | 'success' | 'warning' | 'danger';
}

/** An inline message that calls attention to a state or an outcome. */
export const Alert = ({ title, children, tone = 'info' }: AlertProps) => (
  <div className={`acme-alert acme-alert--${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
    <span className="acme-alert__title">{title}</span>
    {children && <span>{children}</span>}
  </div>
);
