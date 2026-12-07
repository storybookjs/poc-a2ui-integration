import type { ReactNode } from 'react';

import './acme.css';

export interface GridProps {
  /** The components to place into the grid cells, in order. */
  children: ReactNode;
  /** Number of equal-width columns. */
  columns?: 1 | 2 | 3 | 4;
}

/** Places its children into equal-width columns. Use it for rows of stats or cards. */
export const Grid = ({ children, columns = 2 }: GridProps) => (
  <div className={`acme-grid acme-grid--cols-${columns}`}>{children}</div>
);
