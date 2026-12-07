import type { ReactNode } from 'react';

import './acme.css';

export interface ButtonProps {
  /** The button label. */
  children: ReactNode;
  /** Visual weight. Use `primary` for the single main action of a view. */
  variant?: 'primary' | 'secondary' | 'ghost';
  /** Control size. */
  size?: 'sm' | 'md';
  /** Prevents interaction and dims the button. */
  disabled?: boolean;
  /** Called when the user activates the button. */
  onClick?: () => void;
}

/** Triggers an action. */
export const Button = ({
  children,
  variant = 'secondary',
  size = 'md',
  disabled = false,
  onClick,
}: ButtonProps) => (
  <button
    type="button"
    className={`acme-button acme-button--${variant} acme-button--${size}`}
    disabled={disabled}
    onClick={onClick}
  >
    {children}
  </button>
);
