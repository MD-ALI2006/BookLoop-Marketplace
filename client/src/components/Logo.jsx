export function Logo() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      {/* Fill via style so the CSS variable resolves (SVG attributes don't support var()). */}
      <rect width="32" height="32" rx="7" style={{ fill: 'var(--green)' }} />
      <rect x="8" y="7" width="5" height="18" rx="1" fill="#F7F8F6" />
      <rect x="14.5" y="10" width="4" height="15" rx="1" fill="#E4B43C" />
      <rect x="20" y="8" width="4.5" height="17" rx="1" fill="#F7F8F6" transform="rotate(8 22 16)" />
    </svg>
  );
}
