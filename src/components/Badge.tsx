import type { ReactNode } from 'react';

import './acme.css';

export interface BadgeProps {
  /** The badge label. Keep it to one or two words. */
  children: ReactNode;
  /** Semantic color of the badge. */
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
}

/** A small status label. */
export const Badge = ({ children, tone = 'neutral' }: BadgeProps) => (
  <span className={`acme-badge acme-badge--${tone}`}>{children}</span>
);
