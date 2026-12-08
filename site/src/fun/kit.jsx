import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTransform, useMotionValue, transform } from 'framer-motion';
import Lenis from 'lenis';
import { FUN_THEMES, useMode } from '../mode.js';
import { useInView } from './fx.jsx';
import './kit.css';

/* The shared machinery behind the Slime and Dexter cuts: smooth scroll,
   chapter tracking, scroll-mapped values, reveals, the opening gate, and the
   switch that lets you hop to another cut from any opening. Inception keeps
   its own copies; it came first and is tuned around them. */

/* Function-form useTransform so sticky stages stay frame-exact (see
   ScenesTop.useT for why the array form drifts). */
export function useT(reduced, value, input, output, still) {
  const map = useMemo(() => transform(input, output), [input.join(), output.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const v = useTransform(value, (x) => map(x));
  // Reduced motion still hands back a MotionValue, so callers can chain
  // useTransform on it without special cases.
  const s = useMotionValue(still);
  useEffect(() => { s.set(still); }, [s, still]);
  return reduced ? s : v;
}

export function useFonts(id, href) {
  useEffect(() => {
    if (document.getElementById(id)) return;
    const l = document.createElement('link');
    l.id = id;
    l.rel = 'stylesheet';
    l.href = href;
    document.head.appendChild(l);
  }, [id, href]);
}

/* Lenis for weight, plus a go(id) that every button in a cut can share. */
export function useSmoothScroll(reduced, prefix, { lerp = 0.09, firstId } = {}) {
  const lenis = useRef(null);
  useEffect(() => {
    if (reduced) return undefined;
    const ln = new Lenis({ lerp, smoothWheel: true, wheelMultiplier: 0.9 });
    lenis.current = ln;
    let id = requestAnimationFrame(function raf(t) {
      ln.raf(t);
      id = requestAnimationFrame(raf);
    });
    return () => {
      cancelAnimationFrame(id);
      ln.destroy();
      lenis.current = null;
    };
  }, [reduced, lerp]);

  const go = useCallback(
    (id, opts = {}) => {
      const el = document.getElementById(`${prefix}-${id}`);
      if (!el) return;
      if (lenis.current) {
        lenis.current.scrollTo(id === firstId ? 0 : el, { duration: opts.duration || 1.8, immediate: !!opts.immediate });
      } else {
        el.scrollIntoView({ behavior: opts.immediate || reduced ? 'auto' : 'smooth' });
      }
    },
    [prefix, reduced, firstId],
  );
  return { lenis, go };
}

/* Old deep links (/projects, /contact…) land on the matching chapter. */
export function useRouteJump(map, go) {
  const { pathname } = useLocation();
  useEffect(() => {
    const target = map[pathname];
    if (!target) return undefined;
    const t = setTimeout(() => go(target, { immediate: true }), 80);
    return () => clearTimeout(t);
  }, [pathname, go, map]);
}

/* Which chapter owns the middle of the screen. */
export function useActiveChapter(ids, prefix) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(`${prefix}-${id}`)).filter(Boolean);
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id.slice(prefix.length + 1)); }),
      { rootMargin: '-48% 0px -48% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ids.join(), prefix]); // eslint-disable-line react-hooks/exhaustive-deps
  return active;
}

/* Small screens get static versions of the tallest pinned stages. */
export function useMedia(query) {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const f = () => setOn(mq.matches);
    f();
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, [query]);
  return on;
}

/* Opening gate: shown once per session per cut, locks scroll while up. */
export function useIntro(key, leaveMs = 1200, lenis = null) {
  const [phase, setPhase] = useState(() => {
    try { return sessionStorage.getItem(key) ? 'gone' : 'on'; } catch { return 'on'; }
  });
  const timer = useRef(0);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const enter = useCallback(() => {
    if (phaseRef.current !== 'on') return;
    phaseRef.current = 'leaving';
    try { sessionStorage.setItem(key, '1'); } catch { /* ignore */ }
    setPhase('leaving');
    timer.current = setTimeout(() => setPhase('gone'), leaveMs);
  }, [key, leaveMs]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (phase !== 'on') return undefined;
    // overflow:hidden alone doesn't stop Lenis from scrolling on wheel.
    lenis?.current?.stop();
    document.documentElement.classList.add('fun-locked');
    const k = (e) => { if (e.key === 'Escape') enter(); };
    window.addEventListener('keydown', k);
    return () => {
      window.removeEventListener('keydown', k);
      document.documentElement.classList.remove('fun-locked');
      lenis?.current?.start();
    };
  }, [phase, enter, lenis]);
  return [phase, enter];
}

/* Appear-on-scroll by class: one observer, CSS does the motion. */
export function Reveal({ as: Tag = 'div', className = '', delay = 0, style, children, ...rest }) {
  const ref = useRef(null);
  const on = useInView(ref);
  return (
    <Tag ref={ref} className={`fk-rv ${on ? 'is-on' : ''} ${className}`} style={{ ...style, '--fk-d': `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  );
}

/* Words rise in on their own beat; screen readers get the plain line. */
export function Words({ text, as: Tag = 'h2', className = '', step = 60 }) {
  const ref = useRef(null);
  const on = useInView(ref);
  const words = text.split(' ');
  return (
    <Tag ref={ref} className={`fk-words ${on ? 'is-on' : ''} ${className}`} aria-label={text}>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span className="fk-words__w" aria-hidden="true">
            <span style={{ transitionDelay: `${i * step}ms` }}>{w}</span>
          </span>
          {i < words.length - 1 && ' '}
        </Fragment>
      ))}
    </Tag>
  );
}

/* The door between cuts. Sits on every opening, styled by the cut around it
   through --fs-* custom properties. */
export function FunSwitch({ current, className = '' }) {
  const { setFunTheme } = useMode();
  const others = FUN_THEMES.filter((t) => t.id !== current);
  const here = FUN_THEMES.find((t) => t.id === current);
  return (
    <nav className={`fun-switch ${className}`} aria-label="Other fun-mode cuts">
      <p className="fun-switch__now">
        <span>You drew</span> <strong>{here?.name}</strong>
      </p>
      <ul className="fun-switch__list">
        {others.map((t) => (
          <li key={t.id}>
            <button type="button" className="fun-switch__btn" onClick={() => setFunTheme(t.id)}>
              <span className="fun-switch__name">Watch {t.name} instead</span>
              <span className="fun-switch__line">{t.line}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
