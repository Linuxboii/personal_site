import { useEffect, useState } from 'react';
import { ACESFilmicToneMapping, PCFSoftShadowMap, WebGLRenderer } from 'three';
import { disposeScene, studioEnv } from './real.js';

/* Studio shots for small repeated props (donuts, slides, a drop of blood).
   Six donuts on screen would be six WebGL contexts; instead one offscreen
   renderer photographs each prop once, in idle time, to a PNG data URL and
   then lets the context go. The SVG version stays on screen until its
   photo is ready, and for good if WebGL is missing.

   build(renderer) returns { scene, camera } and may return dispose(). */

const cache = new Map();
const queue = [];
let renderer = null;
let releaseTimer = 0;
let running = false;

const idle = (fn) => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 60));

function getRenderer() {
  if (renderer) return renderer;
  const canvas = document.createElement('canvas');
  renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: false, stencil: false, preserveDrawingBuffer: true });
  renderer.debug.checkShaderErrors = !!import.meta.env?.DEV;
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  return renderer;
}

/* Every prop is shot in the same studio, so the room's reflections are
   baked once per session instead of once per photo (that bake was most of
   each photo's cost). Gone with the renderer. */
const envs = new Map();
export function bakeEnv(r, sigma) {
  let e = envs.get(sigma);
  if (!e) { e = studioEnv(r, sigma); envs.set(sigma, e); }
  return e;
}

function release() {
  envs.forEach((e) => e.dispose());
  envs.clear();
  if (!renderer) return;
  renderer.dispose();
  renderer.forceContextLoss();
  renderer = null;
}

function pump() {
  if (running) return;
  running = true;
  idle(() => {
    const job = queue.shift();
    if (!job) { running = false; return; }
    clearTimeout(releaseTimer);
    const finish = (url) => {
      job.resolve(url);
      running = false;
      if (queue.length) pump();
      else releaseTimer = setTimeout(release, 1500);
    };
    let shot = null;
    let r = null;
    try {
      r = getRenderer();
      r.setPixelRatio(1);
      r.setSize(job.w, job.h, false);
      shot = job.build(r);
    } catch (err) {
      console.warn('[fun-bake]', err);
      finish(null);
      return;
    }
    // Compile off the main thread first (KHR_parallel_shader_compile), then
    // shoot in a later idle slot: a first draw would otherwise block on the
    // driver for every new material.
    const shootNow = () => idle(() => {
      let url = null;
      try {
        r.render(shot.scene, shot.camera);
        url = r.domElement.toDataURL('image/png');
        shot.dispose?.();
        disposeScene(shot.scene);
      } catch (err) {
        console.warn('[fun-bake]', err);
      }
      finish(url);
    });
    let warm = null;
    try { warm = r.compileAsync(shot.scene, shot.camera); } catch { /* render compiles */ }
    if (warm?.then) warm.then(shootNow, shootNow); else shootNow();
  });
}

export function bake(key, w, h, build) {
  if (cache.has(key)) return cache.get(key);
  const p = new Promise((resolve) => {
    queue.push({ w, h, build, resolve });
    pump();
  });
  cache.set(key, p);
  return p;
}

/* URL of the photo, or null while it develops (or if it never will). */
export function useBaked(key, w, h, build) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let live = true;
    bake(key, w, h, build).then((u) => { if (live) setUrl(u); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return url;
}
