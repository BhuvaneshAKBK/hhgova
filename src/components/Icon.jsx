// Inline SVG icon set — no emoji, no icon font, no extra request.
// Every glyph inherits currentColor and sits on a 24px grid.
const PATHS = {
  dial: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 7.4v4.6l3 2" />
      <path d="M12 3.6v1.2M12 19.2v1.2M3.6 12h1.2M19.2 12h1.2" />
    </>
  ),
  signal: (
    <>
      <circle cx="12" cy="18" r="1.5" fill="currentColor" stroke="none" />
      <path d="M8.5 15a5 5 0 0 1 7 0" />
      <path d="M6 12.5a9 9 0 0 1 12 0" />
      <path d="M3.5 10a13 13 0 0 1 17 0" />
    </>
  ),
  bolt: <path d="M13.5 3 5.8 13.2h4.4L9.9 21l7.9-10.4h-4.6z" />,
  download: (
    <>
      <path d="M12 3.5v11.5" />
      <path d="m7.2 10.6 4.8 4.8 4.8-4.8" />
      <path d="M4.2 20h15.6" />
    </>
  ),
  link: (
    <>
      <path d="M10.4 13.6a3.6 3.6 0 0 0 5.1 0l2.7-2.7a3.6 3.6 0 0 0-5.1-5.1l-1 1" />
      <path d="M13.6 10.4a3.6 3.6 0 0 0-5.1 0l-2.7 2.7a3.6 3.6 0 0 0 5.1 5.1l1-1" />
    </>
  ),
  lock: (
    <>
      <rect x="4.6" y="10.4" width="14.8" height="10" rx="2.4" />
      <path d="M8.4 10.4V7.8a3.6 3.6 0 0 1 7.2 0v2.6" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.4" r="3.2" />
      <path d="M3.4 19.6c0-3 2.5-5.4 5.6-5.4s5.6 2.4 5.6 5.4" />
      <path d="M16 5.6a3 3 0 0 1 0 5.8M17.4 14.6c1.9.7 3.2 2.5 3.2 5" />
    </>
  ),
  photo: (
    <>
      <rect x="3.4" y="5" width="17.2" height="14" rx="2.6" />
      <circle cx="9" cy="10" r="1.7" />
      <path d="m4.4 17.6 4.5-4.2 3.4 3 2.7-2.4 4.6 4" />
    </>
  ),
  formats: (
    <>
      <rect x="3.2" y="4.6" width="8" height="14.8" rx="1.8" />
      <rect x="13.4" y="4.6" width="7.4" height="7.4" rx="1.8" />
      <rect x="13.4" y="14" width="7.4" height="5.4" rx="1.8" />
    </>
  ),
  hash: (
    <>
      <path d="M9.4 3.6 7.6 20.4M16.4 3.6l-1.8 16.8" />
      <path d="M4 8.8h16M3.4 15.2h16" />
    </>
  ),
  check: <path d="m4.8 12.6 4.6 4.6L19.4 7.2" />,
  arrow: (
    <>
      <path d="M4.5 12h14.4" />
      <path d="m13.6 6.8 5.3 5.2-5.3 5.2" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4.2 21 19.8H3z" />
      <path d="M12 10v4.2" />
      <circle cx="12" cy="17.2" r=".9" fill="currentColor" stroke="none" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 11v5.4" />
      <circle cx="12" cy="8" r=".9" fill="currentColor" stroke="none" />
    </>
  ),
  x: (
    <path
      fill="currentColor"
      stroke="none"
      d="M17.3 3h3.2l-7 8 7.4 10h-3.3l-5.2-7-6 7H3.2l7.3-8.4L3.4 3h3.3l4.9 6.6zm-1.1 16h1.8L7.7 4.9H5.8z"
    />
  ),
  edit: (
    <>
      <path d="M4.6 19.4h4.2L19.1 9.1a2.4 2.4 0 0 0-3.4-3.4L5.4 16v3.4z" />
      <path d="M14.4 7.4 17.4 10.4" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11.4" height="11.4" rx="2.2" />
      <path d="M15 6.2a2.2 2.2 0 0 0-2.2-2.2H5.8A2.2 2.2 0 0 0 3.6 6.2v7a2.2 2.2 0 0 0 2.2 2.2" />
    </>
  ),
  share: (
    <>
      <path d="M12 3.8v10.4" />
      <path d="m8.2 7.2 3.8-3.6 3.8 3.6" />
      <path d="M5.4 13.4v4.8a2.4 2.4 0 0 0 2.4 2.4h8.4a2.4 2.4 0 0 0 2.4-2.4v-4.8" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.6-5.9" />
      <path d="M20.4 4.6v4.8h-4.8" />
    </>
  ),
};

export default function Icon({ name, size = 20, className = '', strokeWidth = 1.9 }) {
  const glyph = PATHS[name];
  if (!glyph) return null;
  return (
    <svg
      className={`icon icon-${name} ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {glyph}
    </svg>
  );
}
