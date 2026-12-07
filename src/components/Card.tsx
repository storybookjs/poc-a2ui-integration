import type { ReactNode } from 'react';

import './acme.css';

export interface CardProps {
  /** Short title shown at the top of the card. */
  title?: string;
  /** One line of supporting text below the title. */
  subtitle?: string;
  /** The card content. */
  children: ReactNode;
}

/** A bordered surface that groups related content under an optional title. */
export const Card = ({ title, subtitle, children }: CardProps) => (
  <section className="acme-card">
    {(title || subtitle) && (
      <header className="acme-card__header">
        {title && <h3 className="acme-card__title">{title}</h3>}
        {subtitle && <p className="acme-card__subtitle">{subtitle}</p>}
      </header>
    )}
    {children}
  </section>
);
