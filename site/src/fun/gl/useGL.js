import { useEffect, useRef } from 'react';
import { ACESFilmicToneMapping, PCFSoftShadowMap, WebGLRenderer } from 'three';

/* One harness for every WebGL set piece in fun mode.

   The component renders an empty <div ref> (React never puts children in
   it); this hook appends its own <canvas> there. Owning the canvas means a
   context can really be released: browsers keep only a handful of WebGL
   contexts alive and kill the oldest past that, so

   - the renderer is created when the box comes within 1.5 screens, and
     destroyed (forceContextLoss, canvas removed) when it goes further away
   - it renders only while actually on screen
   - `setup(renderer, { still, lite })` returns { frame(t, dt), resize(w,h), dispose() }
   - `still` (reduced motion) renders a single frame at a fixed time
   - the wrapper gets data-gl="on" after the first frame and "off" if the
     context is lost or never came up, so CSS can show a fallback:
       .x[data-gl='on'] ~ .fallback { visibility: hidden }

   Every renderer is filmic: ACES tone mapping, sRGB out, soft shadows on
   request. The first ~90 frames are timed; a slow device gets `fun-lite`
   (no bloom, DPR 1) for the rest of the session. */

const LITE_KEY = 'fun-lite';
let liteChecked = false;

export function isLite() {
  if (typeof window === 'undefined') return true;
  const root = document.documentElement;
  if (root.classList.contains('inc-lite') || root.classList.contains('fun-lite')) return true;
  try { if (sessionStorage.getItem(LITE_KEY) === '1') return true; } catch { /* private mode */ }
  try { if (window.matchMedia('(prefers-reduced-data: reduce)').matches) return true; } catch { /* old browser */ }
  return (navigator.hardwareConcurrency || 8) <= 2;
}

function goLite() {
  document.documentElement.classList.add('fun-lite');
  try { sessionStorage.setItem(LITE_KEY, '1'); } catch { /* ignore */ }
  window.dispatchEvent(new Event('inc-lite'));
}

/* Shared frame-time sampler: whichever piece is running feeds it. */
const samples = [];
function sample(ms) {
  if (liteChecked || document.hidden) return;
  samples.push(ms);
  if (samples.length < 90) return;
  liteChecked = true;
  samples.sort((a, b) => a - b);
  if (samples[45] > 22) goLite();
}

/* '150% 0px' → '300% 0px': the tear-down margin, twice the build margin. */
function far(margin) {
  return margin.replace(/(-?\d*\.?\d+)%/g, (_, n) => `${Math.max(Number(n) * 2, Number(n) + 100)}%`);
}

export function useGL(setup, deps = [], { maxDpr = 1.5, antialias = true, still = false, alpha = true, near = '150% 0px' } = {}) {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    host.dataset.gl = 'off';

    let canvas = null;
    let renderer = null;
    let api = null;
    let w = 0;
    let h = 0;
    let visible = false;
    let raf = 0;
    let last = 0;
    let drawn = false;
    let ro = null;

    const dpr = () => Math.min(window.devicePixelRatio || 1, isLite() ? 1 : maxDpr);

    const size = () => {
      if (!renderer) return;
      const r = host.getBoundingClientRect();
      const nw = Math.max(1, Math.round(r.width));
      const nh = Math.max(1, Math.round(r.height));
      if (nw === w && nh === h) return;
      w = nw;
      h = nh;
      renderer.setSize(w, h, false);
      api.resize?.(w, h);
      if (still && visible) once();
    };

    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      if (last) sample(now - last);
      last = now;
      api.frame?.(still ? 2.5 : now / 1000, still ? 0 : dt);
      if (!drawn) {
        drawn = true;
        host.dataset.gl = 'on';
      }
    };
    const loop = (now) => {
      if (!renderer) return;
      draw(now);
      if (visible && !still) raf = requestAnimationFrame(loop);
    };
    function once() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame((now) => { if (renderer) draw(now); });
    }
    const start = () => {
      cancelAnimationFrame(raf);
      if (!renderer || !visible) return;
      last = 0;
      raf = requestAnimationFrame(loop);
    };

    const onLost = (e) => {
      e.preventDefault();
      host.dataset.gl = 'off';
      destroy();
    };

    function create() {
      if (renderer) return;
      canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      host.appendChild(canvas);
      try {
        renderer = new WebGLRenderer({ canvas, antialias: antialias && !isLite(), alpha, stencil: false, powerPreference: 'high-performance' });
      } catch {
        canvas.remove();
        canvas = null;
        renderer = null;
        return;
      }
      canvas.addEventListener('webglcontextlost', onLost);
      renderer.setPixelRatio(dpr());
      renderer.toneMapping = ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1;
      renderer.shadowMap.type = PCFSoftShadowMap;
      try {
        api = setup(renderer, { still, lite: isLite() }) || {};
      } catch (err) {
        console.error('[fun-gl]', err);
        destroy();
        return;
      }
      w = 0;
      h = 0;
      drawn = false;
      size();
      ro = new ResizeObserver(size);
      ro.observe(host);
      if (still) once(); else start();
    }

    function destroy() {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      ro = null;
      if (api) {
        try { api.dispose?.(); } catch { /* already gone */ }
        api = null;
      }
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss();
        renderer = null;
      }
      if (canvas) {
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.remove();
        canvas = null;
      }
      drawn = false;
    }

    const onLite = () => {
      if (!renderer) return;
      renderer.setPixelRatio(dpr());
      api.lite?.();
      w = 0;
      size();
    };
    window.addEventListener('inc-lite', onLite);

    // Build within `near`, tear down only once twice as far away: a set you
    // scroll just past and back to is not rebuilt (textures, shaders) on
    // every crossing, which is where the jank on slower phones came from.
    const nearIO = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) create();
    }, { rootMargin: near });
    nearIO.observe(host);
    const farIO = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting && renderer) {
        destroy();
        host.dataset.gl = 'off';
      }
    }, { rootMargin: far(near) });
    farIO.observe(host);

    const seeIO = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (!renderer) return;
      if (!visible) cancelAnimationFrame(raf);
      else if (still) once();
      else start();
    });
    seeIO.observe(host);

    return () => {
      window.removeEventListener('inc-lite', onLite);
      nearIO.disconnect();
      farIO.disconnect();
      seeIO.disconnect();
      destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, still]);

  return hostRef;
}

/* A motion value, a plain number (reduced-motion useT), or nothing. */
export function readP(v, fallback = 0) {
  if (v == null) return fallback;
  if (typeof v === 'number') return v;
  return typeof v.get === 'function' ? v.get() : fallback;
}

export function seeded(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
