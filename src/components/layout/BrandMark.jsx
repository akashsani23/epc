/** Sun over a panel grid: the product mark. */
export function BrandMark({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#0d5c63" />
      <circle cx="21.5" cy="10.5" r="4" fill="#e3a03a" />
      <g fill="#ffffff">
        <path d="M6 17.5h5.2l-1 6.5H5z" opacity=".95" />
        <path d="M12.4 17.5h5.2l-.5 6.5h-5.2z" opacity=".8" />
        <path d="M18.8 17.5H24l.2 6.5H18.3z" opacity=".65" />
      </g>
    </svg>
  );
}
