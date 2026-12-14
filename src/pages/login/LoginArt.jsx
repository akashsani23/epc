// The left half of the login page: a solar field at first light, drawn in
// SVG so it stays sharp at any size and uses the product's own colours.

const ROWS = 9;

function PanelRows() {
  // Rows recede toward a horizon at y=560; nearer rows are taller and wider.
  const rows = [];
  for (let i = 0; i < ROWS; i += 1) {
    const t = i / (ROWS - 1); // 0 = far, 1 = near
    const y = 575 + Math.pow(t, 1.7) * 360;
    const h = 6 + Math.pow(t, 1.6) * 46;
    const spread = 280 + t * 900;
    const cells = 7 + Math.round(t * 9);
    const cw = (spread * 2) / cells;
    const panels = [];
    for (let c = 0; c < cells; c += 1) {
      const x0 = 400 - spread + c * cw;
      const x1 = x0 + cw * 0.92;
      const tilt = h * 0.55;
      // Each panel is a skewed quad tilted toward the sun.
      panels.push(<path key={c} d={`M${x0},${y} L${x1},${y} L${x1 + tilt * 0.25},${y - h} L${x0 + tilt * 0.25},${y - h} Z`} />);
    }
    rows.push(
      <g key={i} opacity={0.35 + t * 0.65}>
        <g fill="url(#panel)">{panels}</g>
        <line x1={400 - spread} x2={400 + spread} y1={y + 1.5} y2={y + 1.5} stroke="#0a1416" strokeWidth={1 + t * 2} opacity="0.7" />
        <line x1={400 - spread} x2={400 + spread} y1={y - h} y2={y - h} stroke="#f6c46a" strokeWidth={0.6 + t * 0.8} opacity={0.25 + t * 0.3} />
      </g>,
    );
  }
  return rows;
}

export default function LoginArt() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 800 1000" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1517" />
          <stop offset="0.42" stopColor="#0f3236" />
          <stop offset="0.56" stopColor="#1f5a5c" />
          <stop offset="0.6" stopColor="#c98a3c" />
          <stop offset="0.62" stopColor="#0d2a2d" />
          <stop offset="1" stopColor="#0a1416" />
        </linearGradient>
        <radialGradient id="glow" cx="0.62" cy="0.56" r="0.5">
          <stop offset="0" stopColor="#f2b65a" stopOpacity="0.55" />
          <stop offset="0.35" stopColor="#e3a03a" stopOpacity="0.18" />
          <stop offset="1" stopColor="#e3a03a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="panel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b6f78" />
          <stop offset="0.55" stopColor="#15434a" />
          <stop offset="1" stopColor="#0c2a2f" />
        </linearGradient>
        <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1517" stopOpacity="0.85" />
          <stop offset="1" stopColor="#0b1517" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1517" stopOpacity="0" />
          <stop offset="1" stopColor="#0b1517" stopOpacity="0.9" />
        </linearGradient>
        <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" fill="#ffffff" opacity="0.07" />
        </pattern>
      </defs>

      <rect width="800" height="1000" fill="url(#sky)" />
      <rect width="800" height="560" fill="url(#dots)" />
      <rect width="800" height="1000" fill="url(#glow)" />

      {/* Sun, half risen, with a soft halo */}
      <circle cx="500" cy="562" r="120" fill="#e3a03a" opacity="0.08" />
      <circle cx="500" cy="562" r="64" fill="#e3a03a" opacity="0.18" />
      <circle cx="500" cy="562" r="38" fill="#f4bd63" />

      {/* Distant ridge and the substation on it */}
      <path d="M0,565 C120,548 210,552 300,558 C390,564 470,545 560,552 C660,560 720,550 800,556 L800,575 L0,575 Z" fill="#0b2225" />
      <g stroke="#0b2225" strokeWidth="2" fill="none" opacity="0.9">
        <path d="M150,556 L160,512 L170,556 M154,540 h12 M157,526 h6" />
        <path d="M230,556 L238,522 L246,556 M233,544 h10" />
        <path d="M160,516 Q199,530 238,524" strokeWidth="1" />
      </g>

      <PanelRows />

      {/* Fades so the text above and the card below read cleanly */}
      <rect y="0" width="800" height="420" fill="url(#fade)" />
      <rect y="760" width="800" height="240" fill="url(#ground)" />
    </svg>
  );
}
