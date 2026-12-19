import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useScroll, useTransform, useMotionValueEvent } from 'framer-motion';
import { profile, facts, services, skills, projects, education, training, achievements } from '../../data.js';
import { useT, useMedia, Reveal, Words, FunSwitch } from '../kit.jsx';
import Spatter3D from './Spatter3D.jsx';
import SeaGL from './SeaGL.jsx';
import ColdOpenGL from './ColdOpenGL.jsx';
import { DonutPhoto, SlidePhoto } from './props3d.jsx';
import { Drop, Splat, OrangeHalf, Boat, rng } from './art.jsx';

/* The chapters of the Dexter cut, in reading order. Every fact from the
   minimalist site is here; the story is only the arrangement.

     Cold open    → home hero, facts      (the breakfast-ritual title sequence)
     The lab      → about, education      (a Miami Metro forensics badge)
     The Code     → services, how I work  (Harry's Code, one rule at a time)
     Spatter      → skills                (stringing a pattern back to its origin)
     The slides   → every project         (the box of glass slides, one drop each)
     Slice of Life → highlights, training  (the boat at dawn, a logbook)
     Donuts       → contact               (a dozen for the squad room)
     Tonight      → footer, the way out */

function Tag({ n, children }) {
  return (
    <p className="dex-tag">
      <Drop size={8} className="dex-tag__drop" />
      <span className="dex-tag__n">Exhibit {String(n).padStart(2, '0')}</span>
      <span className="dex-tag__rule" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/* Narration: what the character says over the picture. */
function Vo({ children, className = '' }) {
  return <p className={`dex-vo ${className}`}><span className="dex-vo__k">Narration</span>{children}</p>;
}

/* ============================================================== COLD OPEN */
export function ColdOpen({ go, reduced }) {
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  const copyOp = useT(reduced, p, [0, 0.09, 0.15], [1, 1, 0], 1);
  const copyY = useT(reduced, p, [0, 0.15], [0, -40], 0);
  const day = useT(reduced, p, [0.13, 0.17, 0.84, 0.88], [0, 1, 1, 0], 0);
  // The HUD flips to ink while the bright morning shots are on screen.
  // Only touch <html> when the answer changes, not on every scroll frame.
  const dayOn = useRef(null);
  useMotionValueEvent(p, 'change', (v) => {
    const on = !reduced && v > 0.15 && v < 0.86;
    if (on !== dayOn.current) { dayOn.current = on; document.documentElement.classList.toggle('dex-day', on); }
  });
  useEffect(() => () => document.documentElement.classList.remove('dex-day'), []);

  const s1 = useT(reduced, p, [0.16, 0.2, 0.34, 0.37], [0, 1, 1, 0], 0);
  const dropY = useT(reduced, p, [0.18, 0.27], ['-46vh', '0vh'], '0vh');
  const dropO = useT(reduced, p, [0.18, 0.2, 0.27, 0.275], [0, 1, 1, 0], 0);
  const splatS = useT(reduced, p, [0.27, 0.3], [0.1, 1], 1);
  const splatO = useT(reduced, p, [0.268, 0.272], [0, 1], 1);

  const s2 = useT(reduced, p, [0.37, 0.41, 0.53, 0.56], [0, 1, 1, 0], 0);
  const halfL = useT(reduced, p, [0.41, 0.48], ['0%', '-34%'], '-34%');
  const halfR = useT(reduced, p, [0.41, 0.48], ['0%', '34%'], '34%');
  const halfRot = useT(reduced, p, [0.41, 0.48], [0, -8], -8);

  const s3 = useT(reduced, p, [0.56, 0.6, 0.71, 0.74], [0, 1, 1, 0], 0);
  const floss = useT(reduced, p, [0.6, 0.68], [1, 0], 0);
  const flossD = useTransform(floss, (k) => `M40 ${60 - 0}Q200 ${60 + k * 56} 360 60`);

  const s4 = useT(reduced, p, [0.74, 0.77, 0.84, 0.87], [0, 1, 1, 0], 0);
  const door = useT(reduced, p, [0.76, 0.84], [0, 1], 1);
  const doorS = useTransform(door, (k) => 1 - k * 0.92);

  const end = useT(reduced, p, [0.88, 0.93, 1], [0, 1, 1], 0);
  const endDrop = useT(reduced, p, [0.88, 0.95], ['-40vh', '0vh'], '0vh');

  const [heroGone, setHeroGone] = useState(false);
  useMotionValueEvent(p, 'change', (v) => setHeroGone(!reduced && v > 0.15));

  const [first, ...rest] = profile.name.split(' ');

  return (
    <section id="dex-open" ref={ref} className={`dex-ch dex-open ${reduced ? 'is-still' : ''}`} aria-label="Cold open — home">
      <div className="dex-open__stage">
        <motion.div className="dex-open__day" style={{ opacity: day }} aria-hidden="true" />
        <ColdOpenGL progress={p} reduced={reduced} />

        <motion.div className="dex-open__copy" style={{ opacity: copyOp, y: copyY, visibility: heroGone ? 'hidden' : 'visible' }}>
          <Tag n={1}>Cold open · Hyderabad, not Miami</Tag>
          <h1 className="dex-open__name"><span>{first}</span> <span>{rest.join(' ')}</span></h1>
          <p className="dex-open__role">{profile.role} · {profile.tagline}</p>
          <p className="dex-open__pitch">{profile.pitch}</p>
          <div className="dex-actions">
            <button type="button" className="dex-btn dex-btn--solid" onClick={() => go('slides')}>Open the slide box</button>
            <button type="button" className="dex-btn" onClick={() => go('donuts')}>Get in touch</button>
          </div>
          <dl className="dex-open__facts">
            {facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
          </dl>
        </motion.div>

        <motion.div className="dex-shot" style={{ opacity: s1 }} aria-hidden="true">
          <div className="dex-shot__pic dex-shot__pic--drop">
            <motion.span className="dex-shot__fall" style={{ y: dropY, opacity: dropO }}><Drop size={28} /></motion.span>
            <motion.span className="dex-shot__splat" style={{ scale: splatS, opacity: splatO }}><Splat seed={5} /></motion.span>
          </div>
          <p className="dex-shot__time">07:02</p>
          <p className="dex-shot__line">A nick while shaving. One drop, nearly round. Low velocity, if you were wondering.</p>
        </motion.div>

        <motion.div className="dex-shot" style={{ opacity: s2 }} aria-hidden="true">
          <div className="dex-shot__pic dex-shot__pic--orange">
            <motion.span style={{ x: halfL, rotate: halfRot }}><OrangeHalf /></motion.span>
            <motion.span style={{ x: halfR }}><OrangeHalf flip /></motion.span>
          </div>
          <p className="dex-shot__time">07:09</p>
          <p className="dex-shot__line">A blood orange, halved. Clean edges: a sharp knife and a calm hand.</p>
        </motion.div>

        <motion.div className="dex-shot" style={{ opacity: s3 }} aria-hidden="true">
          <div className="dex-shot__pic dex-shot__pic--floss">
            <svg viewBox="0 0 400 140">
              <motion.path d={flossD} fill="none" stroke="#2a2423" strokeWidth="2" />
              <circle cx="40" cy="60" r="18" fill="#d9b9a0" />
              <circle cx="360" cy="60" r="18" fill="#d9b9a0" />
            </svg>
          </div>
          <p className="dex-shot__time">07:14</p>
          <p className="dex-shot__line">Floss, pulled tight. Precision is a habit, not a mood.</p>
        </motion.div>

        <motion.div className="dex-shot" style={{ opacity: s4 }} aria-hidden="true">
          <div className="dex-shot__pic dex-shot__pic--door">
            <span className="dex-door__frame"><motion.span className="dex-door__leaf" style={{ scaleX: doorS }} /></span>
          </div>
          <p className="dex-shot__time">07:30</p>
          <p className="dex-shot__line">Shirt on, laces tight, door locked. Time to blend in.</p>
        </motion.div>

        <motion.div className="dex-open__end" style={{ opacity: end }} aria-hidden="true">
          <p className="dex-open__tonight">Tonight’s the <span className="dex-nowrap">night<motion.span className="dex-open__period" style={{ y: endDrop }}><Drop size={20} /></motion.span></span></p>
          <p className="dex-open__case">The case of {profile.name}</p>
        </motion.div>

        <button type="button" className="dex-cue" onClick={() => go('lab')}>
          <span>Scroll to begin the day</span><span className="dex-cue__line" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

/* ==================================================================== LAB */
export function Lab({ reduced }) {
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const sway = useT(reduced, p, [0, 0.5, 1], [-5, 0, 3], 0);
  return (
    <section id="dex-lab" ref={ref} className="dex-ch dex-lab" aria-label="The lab — about and education">
      <div className="dex-wrap dex-lab__grid">
        <div className="dex-lab__badge-col">
          <motion.div className="dex-badge" style={{ rotate: sway }}>
            <span className="dex-badge__clip" aria-hidden="true" />
            <p className="dex-badge__dept">Forensics · Digital</p>
            <div className="dex-badge__photo" aria-hidden="true">SK</div>
            <p className="dex-badge__name">{profile.name}</p>
            <p className="dex-badge__role">{profile.role}</p>
            <p className="dex-badge__id">ID 2026-SK · {profile.location}</p>
          </motion.div>
        </div>
        <div>
          <Tag n={2}>The lab</Tag>
          <Words text="By day, I analyse evidence. The rest of the day, too." className="dex-h2" />
          <Vo>{profile.pitch}</Vo>
          <h3 className="dex-h3">Background check</h3>
          <ol className="dex-file">
            {education.map((e, i) => (
              <Reveal as="li" key={e.title} delay={i * 80}>
                <span className="dex-file__when">{e.period}</span>
                <span className="dex-file__what">{e.title}</span>
                <span className="dex-file__where">{e.org}</span>
              </Reveal>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/* =================================================================== CODE */
/* Harry's Code, as it applies to running an agency. */
const CODE = [
  { t: 'Be sure.', b: 'Every engagement starts with a process map of how the firm actually works, drawn in week one, before a line of code.' },
  { t: 'Leave nothing of yours behind.', b: "Everything is deployed into the client's own accounts and API keys. The firm owns the build, the data and the keys." },
  { t: 'Plan everything.', b: 'Fixed price against a written scope. Milestone billing: scope, build, handover. An optional monthly retainer after handover.' },
  { t: 'Pick your moment.', b: 'No go-lives in the run-up to GST, TDS or ITR due dates. Changes land when the practice can absorb them.' },
  { t: 'Evidence, always.', b: 'Assistants cite the exact passage they answered from. Anything uncertain goes to a partner instead of becoming a guess.' },
  { t: 'Never hurt an innocent.', b: 'Logged, documented, security-reviewed and handed over. Official WhatsApp API only, opt-outs honoured, no bulk spam.' },
];

function Rule({ r, i, n, p, reduced }) {
  const a = i / n;
  const b = (i + 1) / n;
  const input = i === 0 ? [0, b - 0.03, b] : i === n - 1 ? [a, a + 0.03, 1] : [a, a + 0.03, b - 0.03, b];
  const output = i === 0 ? [1, 1, 0] : i === n - 1 ? [0, 1, 1] : [0, 1, 1, 0];
  const o = useT(reduced, p, input, output, 1);
  const y = useTransform(o, [0, 1], [24, 0]);
  return (
    <motion.li className="dex-rule" style={{ opacity: o, y }}>
      <span className="dex-rule__n">Rule {i + 1} of {n}</span>
      <h3 className="dex-rule__t">{r.t}</h3>
      <p className="dex-rule__b">{r.b}</p>
    </motion.li>
  );
}

export function Code({ reduced: r }) {
  const compact = useMedia('(max-height: 560px)');
  const reduced = r || compact;
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const bar = useT(reduced, p, [0, 1], [0, 1], 1);
  return (
    <section id="dex-code" className={`dex-ch dex-code ${reduced ? 'is-still' : ''}`} aria-label="The Code — services and how I work">
      <div className="dex-wrap dex-services">
        <Tag n={3}>What I do for a living</Tag>
        <Words text="Three lines of work. All of them careful." className="dex-h2" />
        <ol className="dex-services__list">
          {services.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 100}>
              <span className="dex-services__n">{String(i + 1).padStart(2, '0')}</span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </Reveal>
          ))}
        </ol>
      </div>
      <div ref={ref} className="dex-code__track">
        <div className="dex-code__stage">
          <div className="dex-wrap">
            <p className="dex-code__harry">Harry taught me a code. It works just as well for running an agency.</p>
            <ol className="dex-rules">
              {CODE.map((c, i) => <Rule key={c.t} r={c} i={i} n={CODE.length} p={p} reduced={reduced} />)}
            </ol>
            <span className="dex-code__bar" aria-hidden="true"><motion.i style={{ scaleX: bar }} /></span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ================================================================ SPATTER */
const ORIGIN = { x: 500, y: 330 };

/* A wall label sits beside its stain, or above it when the satellites trail
   flat to the side, so the drops never run through the text. rad is in
   three.js space, where y points up. */
function labelAt(rad) {
  const c = Math.cos(rad);
  const above = Math.abs(c) > 0.85 && Math.sin(rad) > -0.3;
  if (above) return { '--tx': '-50%', '--ty': 'calc(-100% - 20px)' };
  // drops climbing diagonally would cross a label on their own side
  const right = c > 0 || (c < -0.5 && Math.sin(rad) < -0.3);
  return { '--tx': right ? '40px' : 'calc(-100% - 40px)', '--ty': '-50%' };
}

export function Spatter({ reduced }) {
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const names = [...skills.aiAutomation, ...skills.cybersecurity].map((s) => s.name);
  const stains = useMemo(() => {
    const r = rng(23);
    return names.map((name, i) => {
      const rad = (i / names.length) * Math.PI * 2 + (r() - 0.5) * 0.3;
      const d = 210 + r() * 160;
      const x = Math.max(70, Math.min(930, ORIGIN.x + Math.cos(rad) * d * 1.3));
      const y = Math.max(70, Math.min(560, ORIGIN.y + Math.sin(rad) * d * 0.62));
      const real = Math.atan2(y - ORIGIN.y, x - ORIGIN.x);
      return { name, x, y, rad: real, deg: (real * 180) / Math.PI, rx: 12 + r() * 8, ry: 6 + r() * 3 };
    });
  }, [names.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const originO = useT(reduced, p, [0.62, 0.7], [0, 1], 1);
  const labelsO = useT(reduced, p, [0.1, 0.2], [0, 1], 1);
  const head = useT(reduced, p, [0, 0.06, 0.66, 0.72], [1, 1, 1, 0], 0);
  const verdict = useT(reduced, p, [0.72, 0.8], [0, 1], 1);
  const dayOn = useRef(null);
  useMotionValueEvent(p, 'change', (v) => {
    const on = !reduced && v > 0.001 && v < 0.999;
    if (on !== dayOn.current) { dayOn.current = on; document.documentElement.classList.toggle('dex-day', on); }
  });
  useEffect(() => {
    if (reduced) document.documentElement.classList.remove('dex-day');
    return () => document.documentElement.classList.remove('dex-day');
  }, [reduced]);

  return (
    <section id="dex-spatter" className={`dex-ch dex-spatter ${reduced ? 'is-still' : ''}`} aria-label="Spatter analysis — skills">
      <div ref={ref} className="dex-spatter__track">
        <div className="dex-spatter__stage">
          <div className="dex-wall">
            <motion.div className="dex-wall__head" style={{ opacity: head }}>
              <Tag n={4}>Spatter analysis</Tag>
              <h2 className="dex-h2 dex-h2--ink">Every stain points back to where it started.</h2>
            </motion.div>
            <div className="dex-wall__plot">
              <Spatter3D stains={stains} origin={ORIGIN} progress={p} reduced={reduced} />
              <motion.div className="dex-wall__labels" style={{ opacity: labelsO }} aria-hidden="true">
                {stains.map((s) => (
                  <span key={s.name} style={{ left: `${s.x / 10}%`, top: `${s.y / 6}%`, ...labelAt(s.rad) }}>{s.name}</span>
                ))}
              </motion.div>
              <motion.p className="dex-wall__origin" style={{ opacity: originO, left: `${ORIGIN.x / 10}%`, top: `${ORIGIN.y / 6}%` }} aria-hidden="true">
                Point of origin: {profile.name}
              </motion.p>
            </div>
            <motion.p className="dex-wall__verdict" style={{ opacity: verdict }}>Twelve skills, one source. Consistent with a single, very deliberate person.</motion.p>
          </div>
        </div>
      </div>

      <div className="dex-wrap dex-report">
        <Reveal className="dex-report__col">
          <p className="dex-report__k">Lab report · Section A</p>
          <h3 className="dex-h3">AI and automation</h3>
          <dl>{skills.aiAutomation.map((s) => <div key={s.name}><dt>{s.name}</dt><dd>{s.detail}</dd></div>)}</dl>
        </Reveal>
        <Reveal className="dex-report__col" delay={120}>
          <p className="dex-report__k">Lab report · Section B</p>
          <h3 className="dex-h3">Cybersecurity</h3>
          <dl>{skills.cybersecurity.map((s) => <div key={s.name}><dt>{s.name}</dt><dd>{s.detail}</dd></div>)}</dl>
        </Reveal>
        <Reveal className="dex-report__kit" delay={200}>
          <p className="dex-report__k">Kit</p>
          <ul>{skills.tools.map((t) => <li key={t}>{t}</li>)}</ul>
        </Reveal>
      </div>
    </section>
  );
}

/* ================================================================= SLIDES */
function Viewer({ p, n, onClose, sheet }) {
  const ref = useRef(null);
  useEffect(() => {
    if (sheet) ref.current?.focus();
  }, [sheet, n]);
  return (
    <article ref={ref} tabIndex={-1} className={`dex-viewer ${sheet ? 'is-sheet' : ''}`} aria-label={`Slide ${n}: ${p.title}`}>
      {sheet && <button type="button" className="dex-viewer__close" onClick={onClose}>Close</button>}
      <div className="dex-viewer__lens" aria-hidden="true"><SlidePhoto seed={n} className="dex-viewer__slide" /></div>
      <p className="dex-viewer__n">Slide SK-{String(n).padStart(2, '0')} · {[p.role, p.year].filter(Boolean).join(' · ')}</p>
      <h3 className="dex-viewer__t">{p.title}</h3>
      {p.kicker && <p className="dex-viewer__k">{p.kicker}</p>}
      <p className="dex-viewer__s">{p.summary || p.short}</p>
      {p.stats && <dl className="dex-viewer__stats">{p.stats.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}</dl>}
      {p.detail && <ul className="dex-viewer__d">{p.detail.map((d) => <li key={d}>{d}</li>)}</ul>}
      {p.stack && <p className="dex-viewer__stack">{p.stack.join(' · ')}</p>}
      {p.link && <a className="dex-btn dex-btn--sm" href={p.link} target="_blank" rel="noreferrer">Visit {p.title} <span aria-hidden="true">↗</span></a>}
    </article>
  );
}

export function Slides({ reduced }) {
  const ref = useRef(null);
  const [sel, setSel] = useState(0);
  const [sheet, setSheet] = useState(false);
  const narrow = useMedia('(max-width: 900px)');
  const opener = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start end', 'start 20%'] });
  const lid = useT(reduced, p, [0.3, 1], ['0%', '-104%'], '-104%');
  const lidO = useT(reduced, p, [0.8, 1], [1, 0], 0);

  // The sheet owns the wheel and the keyboard while it's open, then hands
  // focus back to the slide that opened it.
  useEffect(() => {
    if (!sheet) return undefined;
    const k = (e) => { if (e.key === 'Escape') setSheet(false); };
    window.addEventListener('keydown', k);
    document.documentElement.classList.add('fun-locked');
    return () => {
      window.removeEventListener('keydown', k);
      document.documentElement.classList.remove('fun-locked');
      opener.current?.focus({ preventScroll: true });
    };
  }, [sheet]);

  const pick = (i, e) => {
    setSel(i);
    if (narrow) { opener.current = e.currentTarget; setSheet(true); }
  };

  return (
    <section id="dex-slides" className="dex-ch dex-slides" aria-label="The slide box — projects">
      <div className="dex-wrap">
        <Tag n={5}>The slide box</Tag>
        <Words text="Everyone keeps something. I keep slides." className="dex-h2" />
        <p className="dex-lede">{projects.length} slides, one drop each, every one a thing I built. Pick one up and hold it to the light.</p>
      </div>
      <div className="dex-wrap dex-slides__grid">
        <div ref={ref} className="dex-box">
          <motion.div className="dex-box__lid" style={{ y: lid, opacity: lidO }} aria-hidden="true"><span>SK · 2023–2026</span></motion.div>
          <ol className="dex-box__rows">
            {projects.map((pr, i) => (
              <li key={pr.title}>
                <button type="button" className={`dex-slot ${sel === i ? 'is-on' : ''}`} aria-pressed={sel === i} onClick={(e) => pick(i, e)}>
                  <SlidePhoto seed={i + 1} />
                  <span className="dex-slot__n">SK-{String(i + 1).padStart(2, '0')}</span>
                  <span className="dex-slot__t">{pr.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        {!narrow && <div className="dex-slides__side"><Viewer p={projects[sel]} n={sel + 1} /></div>}
      </div>
      {narrow && sheet && (
        <div className="dex-sheet" role="dialog" aria-modal="true" aria-label={projects[sel].title} data-lenis-prevent>
          <button type="button" className="dex-sheet__scrim" aria-label="Close" onClick={() => setSheet(false)} />
          <Viewer p={projects[sel]} n={sel + 1} sheet onClose={() => setSheet(false)} />
        </div>
      )}
    </section>
  );
}

/* ================================================================== BOAT */
export function SliceOfLife({ reduced }) {
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const boatX = useT(reduced, p, [0, 1], ['-14vw', '84vw'], '40vw');
  const sun = useT(reduced, p, [0, 0.8], ['22vh', '-8vh'], '-8vh');
  const dawn = useT(reduced, p, [0, 0.7], [0, 1], 1);
  return (
    <section id="dex-boat" className={`dex-ch dex-boatch ${reduced ? 'is-still' : ''}`} aria-label="Slice of Life — highlights and training">
      <div ref={ref} className="dex-boat__track">
        <div className="dex-sea">
          <SeaGL progress={p} reduced={reduced} />
          <motion.div className="dex-sea__dawn" style={{ opacity: dawn }} aria-hidden="true" />
          <motion.span className="dex-sea__sun" style={{ y: sun }} aria-hidden="true" />
          <span className="dex-sea__water" aria-hidden="true" />
          <motion.span className="dex-sea__boat" style={{ x: boatX }} aria-hidden="true"><Boat /><span className="dex-sea__name">Slice of Life</span></motion.span>
          <div className="dex-wrap dex-sea__head">
            <Tag n={6}>Slice of Life</Tag>
            <h2 className="dex-h2">Out on the water at dawn, I keep a log of the good days.</h2>
          </div>
        </div>
      </div>
      <div className="dex-wrap dex-boat__body">
        <ol className="dex-log">
          {achievements.map((a, i) => (
            <Reveal as="li" key={a} delay={i * 80}>
              <span className="dex-log__n">Log {String(i + 1).padStart(2, '0')}</span>
              <span>{a}</span>
            </Reveal>
          ))}
        </ol>
        <h3 className="dex-h3 dex-boat__h3">Training</h3>
        <ol className="dex-file">
          {training.map((t, i) => (
            <Reveal as="li" key={t.title} delay={i * 100}>
              <span className="dex-file__when">{t.period}</span>
              <span className="dex-file__what">{t.title}</span>
              <span className="dex-file__where">{t.org} · {t.detail}</span>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ================================================================ DONUTS */
export function Donuts({ reduced }) {
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start end', 'center center'] });
  const lid = useT(reduced, p, [0.35, 0.9], [0, -112], -112);
  const s = profile.socials;
  const items = [
    { k: 'Email', v: profile.emailPrimary, href: `mailto:${profile.emailPrimary}`, glaze: '#4a2b1f' },
    { k: 'Call', v: profile.phone, href: `tel:${profile.phone.replace(/\s/g, '')}`, glaze: '#efe3cf' },
    { k: 'LinkedIn', v: 'sushanthkasturi', href: s.linkedin, glaze: '#a8322f' },
    { k: 'GitHub', v: 'Linuxboii', href: s.github, glaze: '#efe3cf', plain: true },
    { k: 'AvlokAI', v: 'avlokai.com', href: s.website, glaze: '#4a2b1f', plain: true },
    { k: 'Sgt. Doakes', v: 'Saved for him. He won’t take it.', glaze: '#a8322f' },
  ];
  return (
    <section id="dex-donuts" className="dex-ch dex-donuts" aria-label="Donuts — contact">
      <div className="dex-wrap dex-donuts__grid">
        <div>
          <Tag n={7}>The squad room</Tag>
          <Words text="I brought donuts." className="dex-h2" />
          <Vo>It is what I do. Every morning, a box for the squad room. If you run a CA or accounting firm, or you are building something that should not leak, take one. Each comes with a way to reach me.</Vo>
          <p className="dex-donuts__where">{profile.location}</p>
        </div>
        <div ref={ref} className="dex-dbox">
          <motion.div className="dex-dbox__lid" style={{ rotateX: lid }} aria-hidden="true"><span>Glazed · 6</span></motion.div>
          <ul className="dex-dbox__tray">
            {items.map((it, i) => {
              const inner = (
                <>
                  <DonutPhoto glaze={it.glaze} sprinkles={!it.plain} seed={i + 4} />
                  <span className="dex-dbox__k">{it.k}</span>
                  <span className="dex-dbox__v">{it.v}</span>
                </>
              );
              return (
                <li key={it.k}>
                  {it.href
                    ? <a className="dex-dnut" href={it.href} target={it.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">{inner}</a>
                    : <span className="dex-dnut dex-dnut--off">{inner}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ================================================================ TONIGHT */
export function Tonight({ onLeave, current }) {
  return (
    <footer id="dex-end" className="dex-ch dex-end" aria-label="Tonight — footer">
      <div className="dex-wrap dex-end__inner">
        <Tag n={8}>End of file</Tag>
        <p className="dex-end__quote">“Tonight’s the night. And it’s going to happen again and again.”</p>
        <div className="dex-actions dex-actions--center">
          <button type="button" className="dex-btn dex-btn--solid" onClick={onLeave}>Close the case</button>
        </div>
        <FunSwitch current={current} className="dex-switch" />
        <ul className="dex-credits">
          <li>Sergeant Doakes is still watching.</li>
          <li>Masuka was kept away from the slide box. Mostly.</li>
          <li>© {new Date().getFullYear()} {profile.name} · Hyderabad</li>
        </ul>
      </div>
    </footer>
  );
}
