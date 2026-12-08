import { useEffect, useRef } from 'react';

/* Hand-built SVG for the Slime cut. No fan art, no screenshots: every shape
   is drawn here from the idea of the thing, so the reference reads without
   borrowing anyone's frames. */

/* ----------------------------------------------------------------- SLIME */
/* The teardrop with the little peak. Squash/stretch is CSS on the body; the
   eyes blink on their own clock. `mood` swaps the eyes for the happy arcs. */
export function SlimeBody({ className = '', mood = 'calm', id = 'a' }) {
  const eyes = useRef(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let t;
    const blink = () => {
      eyes.current?.classList.add('is-blink');
      setTimeout(() => eyes.current?.classList.remove('is-blink'), 140);
      t = setTimeout(blink, 2600 + Math.random() * 3200);
    };
    t = setTimeout(blink, 1800);
    return () => clearTimeout(t);
  }, []);
  return (
    <svg className={`slm-body ${className}`} viewBox="0 0 200 180" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`slm-fill-${id}`} cx="42%" cy="30%" r="78%">
          <stop offset="0" stopColor="#c9ecfd" />
          <stop offset=".42" stopColor="#7fcbf2" />
          <stop offset="1" stopColor="#2f86c4" />
        </radialGradient>
        <radialGradient id={`slm-core-${id}`} cx="50%" cy="60%" r="50%">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".35" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="slm-body__shadow" cx="100" cy="168" rx="70" ry="8" />
      <g className="slm-body__jelly">
        <path
          d="M100 14c6 14 16 24 30 34 26 18 48 38 48 70 0 30-34 46-78 46S22 148 22 118c0-32 22-52 48-70 14-10 24-20 30-34Z"
          fill={`url(#slm-fill-${id})`}
        />
        <ellipse cx="100" cy="118" rx="52" ry="30" fill={`url(#slm-core-${id})`} />
        <path d="M58 70c8-12 20-20 30-24" stroke="#fff" strokeOpacity=".7" strokeWidth="6" strokeLinecap="round" fill="none" />
        <circle cx="52" cy="86" r="4" fill="#fff" fillOpacity=".6" />
        <g ref={eyes} className={`slm-eyes slm-eyes--${mood}`}>
          {mood === 'happy' ? (
            <>
              <path d="M74 104q8-10 16 0" />
              <path d="M110 104q8-10 16 0" />
            </>
          ) : (
            <>
              <ellipse cx="82" cy="102" rx="4.2" ry="9" />
              <ellipse cx="118" cy="102" rx="4.2" ry="9" />
            </>
          )}
        </g>
      </g>
    </svg>
  );
}

/* ---------------------------------------------------------------- CRYSTAL */
/* Magic ore and the cave's crystal teeth. Seeded so layout never jumps. */
export function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function Crystal({ h = 120, tilt = 0, tone = 0 }) {
  const w = h * 0.32;
  const shades = [
    ['#1d2a4a', '#2a3d68', '#16203a'],
    ['#22345c', '#355081', '#1a2747'],
    ['#2b4774', '#4a73a8', '#1e3258'],
  ][tone];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} style={{ transform: `rotate(${tilt}deg)` }} aria-hidden="true" focusable="false">
      <polygon points={`${w / 2},0 ${w},${h * 0.28} ${w * 0.86},${h} ${w * 0.14},${h} 0,${h * 0.28}`} fill={shades[0]} />
      <polygon points={`${w / 2},0 ${w},${h * 0.28} ${w * 0.86},${h} ${w / 2},${h}`} fill={shades[1]} />
      <polygon points={`${w / 2},0 ${w * 0.62},${h * 0.3} ${w / 2},${h}`} fill="#9fd6f5" fillOpacity=".18" />
      <polygon points={`0,${h * 0.28} ${w * 0.14},${h} ${w * 0.3},${h}`} fill={shades[2]} />
    </svg>
  );
}

/* ----------------------------------------------------------- VELDORA EYE */
/* Three hundred years under the Infinity Prison. One eye opens. */
export function DragonEye({ className = '' }) {
  return (
    <svg className={`slm-eye ${className}`} viewBox="0 0 320 160" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="slm-iris" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#ffe9a6" />
          <stop offset=".55" stopColor="#e7b54a" />
          <stop offset="1" stopColor="#8a5a17" />
        </radialGradient>
        <clipPath id="slm-lid">
          <path className="slm-eye__lid" d="M10 80Q160 -20 310 80Q160 180 10 80Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#slm-lid)">
        <rect width="320" height="160" fill="#140d05" />
        <circle cx="160" cy="80" r="62" fill="url(#slm-iris)" />
        <path d="M160 26q14 54 0 108q-14-54 0-108Z" fill="#0d0703" />
      </g>
      <path d="M10 80Q160 -20 310 80Q160 180 10 80Z" fill="none" stroke="#e7b54a" strokeOpacity=".35" strokeWidth="1.5" />
    </svg>
  );
}

/* The seal of the Infinity Prison: two counter-turning rings of script. */
export function PrisonSeal({ className = '' }) {
  const ticks = Array.from({ length: 48 }, (_, i) => i);
  return (
    <svg className={`slm-seal ${className}`} viewBox="0 0 400 400" aria-hidden="true" focusable="false">
      <g className="slm-seal__a">
        <circle cx="200" cy="200" r="188" fill="none" stroke="currentColor" strokeWidth="1" />
        <circle cx="200" cy="200" r="172" fill="none" stroke="currentColor" strokeWidth=".6" strokeDasharray="2 6" />
        {ticks.map((i) => (
          <rect key={i} x="198.5" y="14" width="3" height={i % 4 ? 8 : 16} fill="currentColor" transform={`rotate(${i * 7.5} 200 200)`} />
        ))}
      </g>
      <g className="slm-seal__b">
        <circle cx="200" cy="200" r="132" fill="none" stroke="currentColor" strokeWidth=".8" />
        <polygon points="200,72 311,264 89,264" fill="none" stroke="currentColor" strokeWidth=".8" />
        <polygon points="200,328 89,136 311,136" fill="none" stroke="currentColor" strokeWidth=".8" />
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------ SHIZU MASK */
/* The anti-magic mask: plain, white, one long crack. Inherited, not won. */
export function Mask({ className = '' }) {
  return (
    <svg className={`slm-mask ${className}`} viewBox="0 0 160 200" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="slm-mask-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbf8f2" />
          <stop offset="1" stopColor="#d8d2c6" />
        </linearGradient>
      </defs>
      <path d="M80 6C122 6 150 40 150 92c0 56-30 100-70 102C40 192 10 148 10 92 10 40 38 6 80 6Z" fill="url(#slm-mask-g)" />
      <path d="M40 92q14-12 28 0q-14 8-28 0Z" fill="#1a1d26" />
      <path d="M92 92q14-12 28 0q-14 8-28 0Z" fill="#1a1d26" />
      <path d="M104 18l-6 24 8 14-10 22 6 18" fill="none" stroke="#8c8478" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M68 150q12 6 24 0" fill="none" stroke="#b9b1a4" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------- OCTAGRAM */
/* Walpurgis: eight seats, one table. Pressed into wax. */
export function Octagram({ className = '' }) {
  const pts = (r, off) =>
    Array.from({ length: 8 }, (_, i) => {
      const a = (Math.PI / 4) * i + off;
      return `${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`;
    }).join(' ');
  return (
    <svg className={`slm-octa ${className}`} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <polygon points={pts(34, -Math.PI / 2)} fill="none" stroke="currentColor" strokeWidth="1.2" />
      <polygon points={pts(34, -Math.PI / 2 + Math.PI / 8)} fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="50" cy="50" r="10" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

/* Hipokute herb: the first thing ever predated in the cave. */
export function Herb({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 40 48" aria-hidden="true" focusable="false">
      <path d="M20 46V18" stroke="#6fbf8e" strokeWidth="2" strokeLinecap="round" />
      <path d="M20 26C10 24 6 16 8 8c8 2 12 8 12 18Z" fill="#5fae7e" />
      <path d="M20 22c8-2 12-10 10-18-8 2-11 8-10 18Z" fill="#7fcf9b" />
      <path d="M20 34c-6 0-10-4-11-9 6 0 10 3 11 9Z" fill="#4f9a6c" />
    </svg>
  );
}
