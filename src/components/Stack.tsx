import type { ReactNode } from 'react';

import './acme.css';

export interface StackProps {
  /** The components to lay out, in order. */
  children: ReactNode;
  /** Layout axis. Use `horizontal` for a row of small items such as badges and buttons. */
  direction?: 'vertical' | 'horizontal';
  /** Space between the children. */
  gap?: 'sm' | 'md' | 'lg';
  /** Cross-axis alignment of the children. */
  align?: 'start' | 'center' | 'end' | 'stretch';
  /** Pushes the first and last child to opposite edges. */
  spread?: boolean;
}

/** Lays out its children along one axis with consistent spacing. The default page-level container. */
export const Stack = ({
  children,
  direction = 'vertical',
  gap = 'md',
  align = 'stretch',
  spread = false,
}: StackProps) => (
  <div
    className={[
      'acme-stack',
      `acme-stack--${direction}`,
      `acme-stack--gap-${gap}`,
      `acme-stack--align-${align}`,
      spread ? 'acme-stack--justify-between' : '',
    ]
      .filter(Boolean)
      .join(' ')}
  >
    {children}
  </div>
);
