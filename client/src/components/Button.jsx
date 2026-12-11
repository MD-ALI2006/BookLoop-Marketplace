import { Link } from 'react-router';

/**
 * <Button variant="primary|secondary|ghost|danger" size="sm" loading to="/path">
 * Renders a router Link when `to` is given, otherwise a <button>.
 */
export function Button({
  variant = 'primary',
  size,
  block = false,
  loading = false,
  to,
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}) {
  const classes = ['btn', `btn--${variant}`, size && `btn--${size}`, block && 'btn--block', className]
    .filter(Boolean)
    .join(' ');

  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
