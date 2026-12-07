import type { ReactNode } from 'react';

import './acme.css';

export interface HeadingProps {
  /** The heading text. */
  children: ReactNode;
  /** Heading rank. Use `1` once per page, `2` for sections and `3` inside cards. */
  level?: 1 | 2 | 3;
}

/** A page or section heading. */
export const Heading = ({ children, level = 2 }: HeadingProps) => {
  const Tag = `h${level}` as const;
  return <Tag className={`acme-heading acme-heading--${level}`}>{children}</Tag>;
};
