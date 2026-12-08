import { useId } from 'react';

/* Hand-drawn SVG for the Dexter cut. Everything is built from the idea of
   the object (a drop, a blood orange, a glass slide, a box of donuts), never
   traced from the show. Red is the only colour that means anything. */

export const DROP_PATH = 'M12 0C12 0 0 15 0 23a12 12 0 0 0 24 0C24 15 12 0 12 0Z';

export function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* The cut's signature: one round drop. */
export function Drop({ className = '', size = 24 }) {
  return (
    <svg className={`dex-drop ${className}`} width={size} height={size * 1.46} viewBox="0 0 24 35" aria-hidden="true" focusable="false">
      <path d={DROP_PATH} fill="currentColor" />
      <ellipse cx="8" cy="22" rx="2.4" ry="4" fill="#fff" fillOpacity=".28" />
    </svg>
  );
}

/* A splash seen from above: a round body with a few satellite droplets. */
export function Splat({ className = '', seed = 3 }) {
  const r = rng(seed);
  const spikes = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2 + r() * 0.3;
    const len = 46 + r() * 26;
    return { a, len, w: 3 + r() * 5 };
  });
  const sats = Array.from({ length: 9 }, () => {
    const a = r() * Math.PI * 2;
    const d = 82 + r() * 40;
    return { x: 120 + Math.cos(a) * d, y: 120 + Math.sin(a) * d, r: 2 + r() * 4 };
  });
  return (
    <svg className={`dex-splat ${className}`} viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <circle cx="120" cy="120" r="44" />
        {spikes.map((s, i) => (
          <ellipse key={i} cx={120 + Math.cos(s.a) * s.len * 0.62} cy={120 + Math.sin(s.a) * s.len * 0.62} rx={s.len * 0.42} ry={s.w} transform={`rotate(${(s.a * 180) / Math.PI} ${120 + Math.cos(s.a) * s.len * 0.62} ${120 + Math.sin(s.a) * s.len * 0.62})`} />
        ))}
        {sats.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} />)}
      </g>
    </svg>
  );
}

/* Half a blood orange, cut face up. */
export function OrangeHalf({ className = '', flip = false }) {
  const pulp = `dex-pulp-${useId().replace(/:/g, '')}`;
  const seg = Array.from({ length: 10 }, (_, i) => i);
  return (
    <svg className={`dex-orange ${className}`} viewBox="0 0 200 200" aria-hidden="true" focusable="false" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <defs>
        <radialGradient id={pulp} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#d8433a" />
          <stop offset=".7" stopColor="#9c1d22" />
          <stop offset="1" stopColor="#6e1016" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="96" fill="#c8611f" />
      <circle cx="100" cy="100" r="88" fill="#f2e4cf" />
      <circle cx="100" cy="100" r="82" fill={`url(#${pulp})`} />
      {seg.map((i) => (
        <line key={i} x1="100" y1="100" x2={100 + Math.cos((i / 10) * Math.PI * 2) * 82} y2={100 + Math.sin((i / 10) * Math.PI * 2) * 82} stroke="#f2e4cf" strokeOpacity=".75" strokeWidth="2" />
      ))}
      <circle cx="100" cy="100" r="8" fill="#f2e4cf" />
    </svg>
  );
}

/* Glass slide: frosted label end, one drop sealed under a cover slip. */
export function Slide({ seed = 1, className = '' }) {
  const r = rng(seed * 97 + 13);
  const pts = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2;
    const rad = 15 + r() * 5;
    return `${120 + Math.cos(a) * rad},${30 + Math.sin(a) * rad * 0.92}`;
  }).join(' ');
  return (
    <svg className={`dex-slide ${className}`} viewBox="0 0 180 60" aria-hidden="true" focusable="false">
      <rect x=".5" y=".5" width="179" height="59" rx="3" fill="rgba(226,236,238,.14)" stroke="rgba(239,233,225,.35)" />
      <rect x="6" y="6" width="48" height="48" rx="2" fill="rgba(239,233,225,.82)" />
      <rect x="92" y="4" width="56" height="52" fill="rgba(239,233,225,.06)" stroke="rgba(239,233,225,.16)" />
      <polygon points={pts} fill="#a51d1d" />
      <circle cx={114} cy={24} r="3" fill="#fff" fillOpacity=".25" />
    </svg>
  );
}

/* Slice of Life, seen side-on at dawn. */
export function Boat({ className = '' }) {
  return (
    <svg className={`dex-boat ${className}`} viewBox="0 0 220 80" aria-hidden="true" focusable="false">
      <path d="M8 50h196l-18 22H34Z" fill="currentColor" />
      <path d="M62 50V28h70l18 22Z" fill="currentColor" />
      <path d="M72 34h22v10H72Zm28 0h22l8 10h-30Z" fill="#000" fillOpacity=".35" />
      <path d="M100 28V6" stroke="currentColor" strokeWidth="2" />
      <path d="M100 8l14 6-14 4" fill="currentColor" />
    </svg>
  );
}

/* A donut from above. Glaze is the only thing that changes. */
export function Donut({ glaze = '#4a2b1f', sprinkles = true, seed = 1 }) {
  const r = rng(seed);
  const bits = sprinkles
    ? Array.from({ length: 14 }, () => {
        const a = r() * Math.PI * 2;
        const d = 22 + r() * 16;
        return { x: 50 + Math.cos(a) * d, y: 50 + Math.sin(a) * d, rot: r() * 180, c: ['#efe9e1', '#b3201f', '#e8c35a', '#6aa7b8'][Math.floor(r() * 4)] };
      })
    : [];
  return (
    <svg className="dex-donut" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <circle cx="50" cy="52" r="44" fill="#000" fillOpacity=".25" />
      <circle cx="50" cy="50" r="44" fill="#c68a50" />
      <path d="M50 10c18 0 37 10 39 30 3 22-12 47-39 48C24 87 9 66 11 44 13 22 32 10 50 10Z" fill={glaze} />
      <circle cx="50" cy="50" r="13" fill="#2a1d16" />
      <circle cx="50" cy="50" r="13" fill="none" stroke="#c68a50" strokeWidth="4" />
      {bits.map((b, i) => (
        <rect key={i} x={b.x - 3.5} y={b.y - 1} width="7" height="2" rx="1" fill={b.c} transform={`rotate(${b.rot} ${b.x} ${b.y})`} />
      ))}
      <ellipse cx="34" cy="28" rx="10" ry="4" fill="#fff" fillOpacity=".14" transform="rotate(-30 34 28)" />
    </svg>
  );
}
