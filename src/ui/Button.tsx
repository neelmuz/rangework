import type { ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
  full?: boolean;
}

export function Button({
  variant = 'primary',
  full = false,
  className,
  type = 'button',
  ...rest
}: Props) {
  const classes = [
    styles.button,
    styles[variant],
    full ? styles.full : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return <button type={type} className={classes} {...rest} />;
}
