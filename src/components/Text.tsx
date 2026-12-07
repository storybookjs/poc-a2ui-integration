import type { ReactNode } from 'react';

import './acme.css';

export interface TextProps {
  /** The text to show. */
  children: ReactNode;
  /** Use `muted` for secondary information. */
  tone?: 'default' | 'muted';
  /** Text size. */
  size?: 'md' | 'sm';
}

/** A paragraph of body text. */
export const Text = ({ children, tone = 'default', size = 'md' }: TextProps) => (
  <p
    className={['acme-text', tone === 'muted' ? 'acme-text--muted' : '', size === 'sm' ? 'acme-text--sm' : '']
      .filter(Boolean)
      .join(' ')}
  >
    {children}
  </p>
);
