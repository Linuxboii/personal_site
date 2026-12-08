import { useEffect, useState } from 'react';

/* Original scores for the Slime and Dexter cuts, synthesised live with Web
   Audio like Inception's drone: no samples, no borrowed melodies. Only ever
   starts from a click.

     slime   a soft pad in D major pentatonic with glassy chimes through a
             delay: a crystal cave that turns out to be friendly
     dexter  a low bowed ostinato in D minor under a dry marimba figure on a
             3-3-2 pulse: Miami, late, very tidy */

let ctx = null;
let current = null;
const listeners = new Set();

function audio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = ctx || new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function bus(c, level) {
  const out = c.createGain();
  out.gain.setValueAtTime(0.0001, c.currentTime);
  out.gain.exponentialRampToValueAtTime(level, c.currentTime + 2.5);
  const delay = c.createDelay(1);
  const fb = c.createGain();
  const wet = c.createGain();
  delay.delayTime.value = 0.36;
  fb.gain.value = 0.32;
  wet.gain.value = 0.3;
  delay.connect(fb).connect(delay);
  delay.connect(wet).connect(out);
  out.connect(c.destination);
  return { out, send: delay };
}

/* A bell: fundamental plus an inharmonic partial, fast decay. */
function bell(c, b, t, f, gain, decay = 2.4, ratio = 2.76) {
  [[1, gain], [ratio, gain * 0.35]].forEach(([m, g]) => {
    const o = c.createOscillator();
    const v = c.createGain();
    o.type = 'sine';
    o.frequency.value = f * m;
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(g, t + 0.008);
    v.gain.exponentialRampToValueAtTime(0.0001, t + decay / m);
    o.connect(v);
    v.connect(b.out);
    v.connect(b.send);
    o.start(t);
    o.stop(t + decay + 0.1);
  });
}

/* A held, filtered chord voice. */
function pad(c, b, t, notes, dur, { type = 'triangle', cutoff = 900, gain = 0.05 } = {}) {
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = cutoff;
  const v = c.createGain();
  v.gain.setValueAtTime(0.0001, t);
  v.gain.linearRampToValueAtTime(gain, t + dur * 0.35);
  v.gain.linearRampToValueAtTime(0.0001, t + dur * 1.05);
  lp.connect(v).connect(b.out);
  notes.forEach((n) => {
    [-6, 6].forEach((det) => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = hz(n);
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur * 1.1);
    });
  });
}

const SCORES = {
  slime: {
    level: 0.22,
    bar: 4,
    chords: [
      [50, 57, 64, 66],
      [47, 54, 62, 69],
      [43, 50, 57, 64],
      [45, 52, 59, 66],
    ],
    scale: [74, 76, 78, 81, 83, 86, 88, 90, 93],
    play(c, b, bar, t0) {
      pad(c, b, t0, this.chords[bar % 4], this.bar, { cutoff: 1100, gain: 0.045 });
      const hits = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < hits; i += 1) {
        const at = t0 + (Math.floor(Math.random() * 8) / 8) * this.bar;
        const n = this.scale[Math.floor(Math.random() * this.scale.length)];
        bell(c, b, at, hz(n), 0.05 + Math.random() * 0.03, 2.8);
      }
    },
  },
  dexter: {
    level: 0.26,
    bar: 2.6,
    bass: [38, 38, 34, 33],
    motif: [62, 65, 69, 73, 64, 65],
    play(c, b, bar, t0) {
      const step = this.bar / 8;
      pad(c, b, t0, [this.bass[bar % 4], this.bass[bar % 4] + 12], this.bar, { type: 'sawtooth', cutoff: 420, gain: 0.05 });
      // 3-3-2: hits on eighths 0, 3 and 6
      [0, 3, 6].forEach((s, i) => {
        const n = this.motif[(bar * 3 + i) % this.motif.length];
        bell(c, b, t0 + s * step, hz(n), 0.06, 0.9, 4);
      });
      if (bar % 4 === 3) bell(c, b, t0 + 7 * step, hz(74), 0.035, 0.9, 4);
    },
  },
};

function start(kind) {
  const c = audio();
  if (!c || current) return;
  const s = SCORES[kind];
  const b = bus(c, s.level);
  let bar = 0;
  let next = c.currentTime + 0.1;
  const tick = () => {
    while (next < c.currentTime + 0.6) {
      s.play(c, b, bar, next);
      bar += 1;
      next += s.bar;
    }
  };
  tick();
  const id = setInterval(tick, 150);
  current = { kind, id, b };
}

function stop() {
  if (!current || !ctx) return;
  const { id, b } = current;
  current = null;
  clearInterval(id);
  const t = ctx.currentTime;
  b.out.gain.cancelScheduledValues(t);
  b.out.gain.setTargetAtTime(0.0001, t, 0.4);
  setTimeout(() => b.out.disconnect(), 2500);
}

export const score = {
  set(kind, on) {
    if (on) start(kind);
    else stop();
    listeners.forEach((f) => f(!!current));
  },
};

/* [on, setOn] for one cut's score; stops when the cut unmounts. */
export function useScore(kind) {
  const [on, setOn] = useState(!!current);
  useEffect(() => {
    listeners.add(setOn);
    return () => {
      listeners.delete(setOn);
      score.set(kind, false);
    };
  }, [kind]);
  return [on, (v) => score.set(kind, v)];
}
