import { createContext, createElement, useCallback, useContext, useEffect, useState } from 'react';

/* Three design modes over the same content.
   'min' is the site as designed: quiet, editorial, lots of air.
   'max' is the same information turned up — acid palette, tiled patterns,
   hard offset shadows, a marquee. Nothing is added or removed.
   'fun' is a different animal: one long scrollytelling page told as a story
   instead of split across pages. It comes in three cuts (FUN_THEMES), and
   the door picks one at random each time you walk through it:

     inception — a dream heist told in levels             (src/fun)
     slime     — a reincarnation told in Great Sage notices (src/fun/slime)
     dexter    — a case file told in one Miami night        (src/fun/dexter)

   The mode lives on <html data-mode> so min/max can be styled entirely in CSS
   (src/max.css); fun swaps the whole shell in App.jsx. */

export const MODE_KEY = 'sk-mode';
export const PREV_KEY = 'sk-mode-prev';
export const THEME_KEY = 'sk-fun-theme';
export const MODES = ['min', 'max', 'fun'];

export const FUN_THEMES = [
  { id: 'inception', name: 'Inception', line: 'A dream within a site', introKey: 'inc-intro-seen' },
  { id: 'slime', name: 'Slime', line: 'That time I got reincarnated as a portfolio', introKey: 'slm-intro-seen' },
  { id: 'dexter', name: 'Dexter', line: 'Tonight’s the night', introKey: 'dex-intro-seen' },
];
const THEME_IDS = FUN_THEMES.map((t) => t.id);

const ModeContext = createContext({
  mode: 'min',
  funTheme: 'inception',
  setMode: () => {},
  toggleMode: () => {},
  toggleFun: () => {},
  setFunTheme: () => {},
});

function safeGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function safeSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* private mode */ }
}
function forgetIntro(id) {
  const t = FUN_THEMES.find((x) => x.id === id);
  try { if (t) sessionStorage.removeItem(t.introKey); } catch { /* ignore */ }
}

function read() {
  if (typeof window === 'undefined') return 'min';
  // ?mode=max|fun wins once, so any mode can be linked to directly.
  const param = new URLSearchParams(window.location.search).get('mode');
  if (MODES.includes(param)) return param;
  if (THEME_IDS.includes(new URLSearchParams(window.location.search).get('fun'))) return 'fun';
  const stored = safeGet(MODE_KEY);
  return MODES.includes(stored) ? stored : 'min';
}

function readTheme() {
  if (typeof window === 'undefined') return 'inception';
  // ?fun=slime|dexter|inception links straight to one cut.
  const param = new URLSearchParams(window.location.search).get('fun');
  if (THEME_IDS.includes(param)) return param;
  const stored = safeGet(THEME_KEY);
  return THEME_IDS.includes(stored) ? stored : 'inception';
}

/* Any cut except the one you saw last, so the door never feels stuck. */
function pickTheme(last) {
  const pool = THEME_IDS.filter((id) => id !== last);
  return pool[Math.floor(Math.random() * pool.length)];
}

export function ModeProvider({ children }) {
  const [mode, setMode] = useState(read);
  const [funTheme, setTheme] = useState(readTheme);

  useEffect(() => {
    document.documentElement.dataset.mode = mode;
    safeSet(MODE_KEY, mode);
    if (mode !== 'fun') safeSet(PREV_KEY, mode);
  }, [mode]);

  useEffect(() => {
    document.documentElement.dataset.fun = funTheme;
    safeSet(THEME_KEY, funTheme);
  }, [funTheme]);

  // min <-> max. From fun, this lands on max (the "louder" sibling).
  const toggleMode = useCallback(() => setMode((m) => (m === 'max' ? 'min' : 'max')), []);

  // Into a random cut, or back out to whichever mode you came from. Walking
  // in always shows the opening, because that is where the other cuts live.
  const toggleFun = useCallback(() => {
    if (mode !== 'fun') {
      const next = pickTheme(funTheme);
      forgetIntro(next);
      window.scrollTo(0, 0);
      setTheme(next);
      setMode('fun');
      return;
    }
    const prev = safeGet(PREV_KEY);
    setMode(prev === 'max' ? 'max' : 'min');
  }, [mode, funTheme]);

  // Hop to a different cut from inside fun mode; lands on its opening.
  const setFunTheme = useCallback((id) => {
    if (!THEME_IDS.includes(id)) return;
    forgetIntro(id);
    window.scrollTo(0, 0);
    setTheme(id);
    setMode('fun');
  }, []);

  return createElement(
    ModeContext.Provider,
    { value: { mode, funTheme, setMode, toggleMode, toggleFun, setFunTheme } },
    children,
  );
}

export function useMode() {
  return useContext(ModeContext);
}
