import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import { profile, skills, projects, achievements, training, navLinks } from '../data.js';
import { useMode } from '../mode.js';
import { Chars, Pop, Weather, useDream } from './fx.jsx';
import { Skyline, rng } from './art.jsx';
import { Label, LevelTag, Hand, useT } from './ScenesTop.jsx';
import Hallway from './gl/Hallway.jsx';
import TotemGL from './gl/TotemGL.jsx';
import PeaksGL from './gl/PeaksGL.jsx';
import LimboGL from './gl/LimboGL.jsx';
import { useWake } from './cinema.jsx';
import Room from './Room.jsx';

/* Scroll-driven readouts write straight to the DOM, so a counter ticking
   every frame never re-renders the section around it. */
function Live({ value, format }) {
  const ref = useRef(null);
  useMotionValueEvent(value, 'change', (v) => {
    if (ref.current) ref.current.textContent = format(v);
  });
  return <span ref={ref}>{format(value.get())}</span>;
}

function useMedia(q) {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [q]);
  return m;
}

const pad = (n) => String(n).padStart(2, '0');

/* ================================================================= HOTEL */
/* Level 2 is where the crew works. Every skill on the site is a role on the
   team, and every role is played by the same person. */
const all = [...skills.aiAutomation.map((s) => ({ ...s, track: 'AI automation' })), ...skills.cybersecurity.map((s) => ({ ...s, track: 'Security' }))];
const pick = (...names) => names.map((n) => all.find((s) => s.name === n)).filter(Boolean);

const crew = [
  {
    role: 'The Point Man',
    brief: 'Does the research, runs the logistics, and knows every detail of the job before anyone goes under.',
    skills: pick('Agency Delivery'),
  },
  {
    role: 'The Architect',
    brief: 'Builds the levels. Designs mazes that still hold together once real people are walking through them.',
    skills: pick('Workflow Automation', 'Integrations & APIs'),
  },
  {
    role: 'The Forger',
    brief: "Takes on someone else's role convincingly enough to be trusted with it.",
    skills: pick('AI Agents'),
  },
  {
    role: 'The Chemist',
    brief: 'Mixes the compound that keeps the dream stable, even three levels down.',
    skills: pick('LLM Engineering', 'RAG Systems'),
  },
  {
    role: 'The Extractor',
    brief: 'Gets inside a system, finds what matters, and gets out clean, with the evidence.',
    skills: pick('Ethical Hacking & VAPT', 'Digital Forensics', 'Scripting'),
  },
  {
    role: 'The Projections',
    brief: 'The subconscious defends itself. Infrastructure should too.',
    skills: pick('SOC Operations', 'Network Security', 'Linux'),
  },
];

const skillMeta = [
  { label: 'Primary', value: 'AI automation' },
  { label: 'Foundation', value: 'Cybersecurity' },
  { label: 'Tools', value: `${skills.tools.length} in rotation` },
];

export function Hotel() {
  const ref = useRef(null);
  const { reduced } = useDream();
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const tilt = useT(reduced, p, [0, 0.5, 1], [-1.6, 1.6, -0.8], 0);
  const wall = useT(reduced, p, [0, 1], [0, -160], 0);
  const grav = useT(reduced, p, [0, 1], [-30, 30], 0);

  return (
    <section id="inc-l2" ref={ref} className="inc-scene inc-l2" aria-label="Level 2, the hotel — skills">
      <motion.div className="inc-l2__wall" style={{ y: wall }} aria-hidden="true" />
      <div className="inc-l2__glow" aria-hidden="true" />
      <div className="inc-gravity" aria-hidden="true">
        <motion.span className="inc-gravity__needle" style={{ rotate: grav }} />
        <span className="inc-gravity__k">Gravity</span>
        <span className="inc-gravity__v">{reduced ? '0°' : <Live value={p} format={(v) => `${Math.round(-30 + v * 60)}°`} />}</span>
      </div>
      <motion.div className="inc-wrap" style={{ rotate: tilt }}>
        <LevelTag slug="Int. Hotel — night" n="02" name="The hotel" factor="400" />
        <Label>Skills</Label>
        <Chars text="The crew." className="inc-h2" />
        <p className="inc-lede">
          Every job needs a team. This one has six roles and one name on the call sheet. AI automation pays the bills
          today; cybersecurity is how I learned to think about systems.
        </p>
        <dl className="inc-plaques">
          {skillMeta.map((m) => (
            <div key={m.label} className="inc-plaque">
              <dt>{m.label}</dt>
              <dd>{m.value}</dd>
            </div>
          ))}
        </dl>

        <ol className="inc-crew">
          {crew.map((c, i) => (
            <Pop as="li" key={c.role} className="inc-role" delay={(i % 3) * 100}>
              <div className="inc-role__head">
                <span className="inc-role__n">{pad(i + 1)}</span>
                <span className="inc-role__cast">Played by {profile.name.split(' ')[0]}</span>
              </div>
              <h3 className="inc-role__title">{c.role}</h3>
              <p className="inc-role__brief">{c.brief}</p>
              <ul className="inc-role__skills">
                {c.skills.map((s) => (
                  <li key={s.name}>
                    <span className="inc-role__skill">
                      {s.name}
                      <em>{s.track}</em>
                    </span>
                    <span className="inc-role__detail">{s.detail}</span>
                  </li>
                ))}
              </ul>
            </Pop>
          ))}
        </ol>
        <p className="inc-callsheet">
          <span>All roles</span>
          <span className="inc-callsheet__dots" aria-hidden="true" />
          <span>{profile.name}</span>
        </p>

        <div className="inc-group">
          <div className="inc-group__head">
            <h3 className="inc-h3">The kit</h3>
            <span className="inc-mono">Tools &amp; stack · {skills.tools.length} in rotation</span>
          </div>
          <ul className="inc-kit">
            {skills.tools.map((t, i) => (
              <li key={t} style={{ '--i': i }}>
                <span className="inc-kit__n" aria-hidden="true">{pad(i + 1)}</span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </motion.div>
    </section>
  );
}

/* ============================================================== CORRIDOR */
const projMeta = [
  { label: 'Projects', value: `${projects.length} listed` },
  { label: 'Products', value: projects.filter((p) => p.role === 'Product').map((p) => p.title).join(' · ') },
  { label: 'Focus', value: 'AI automation · Security' },
];

function tone(p) {
  if (p.role === 'Playground' || p.role === 'Tool') return 'teal';
  if (p.role === 'Product' || p.role === 'Founder') return 'amber';
  if (p.role === 'Security build' || p.role === 'Training engagements') return 'steel';
  return 'red';
}

/* A hotel room door. The whole door is the handle: a stretched button on the
   title opens the room behind it. The card lock shows green when the project
   is live and red when it is "do not disturb". */
function Door({ p, i }) {
  const [open, setOpen] = useState(false);
  return (
    <>
    <article className={`inc-door inc-door--${tone(p)} inc-door--knock`}>
      <div className="inc-door__plate" aria-hidden="true">{201 + i}</div>
      <div className="inc-door__meta">
        <span className="inc-mono">{p.role}</span>
        {p.year && <span className="inc-mono">{p.year}</span>}
      </div>
      <h3 className="inc-door__title">
        <button type="button" className="inc-door__open" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`Room ${201 + i}, ${p.title}: open the door`}>
          {p.title}
        </button>
      </h3>
      {p.sanskrit ? (
        <p className="inc-door__kicker">
          <span lang="sa">{p.sanskrit}</span> <span className="inc-door__meaning">· {p.meaning}</span>
        </p>
      ) : (
        p.kicker && <p className="inc-door__kicker">{p.kicker}</p>
      )}
      <p className="inc-door__short">{p.short || p.summary}</p>
      <ul className="inc-chips inc-chips--door">
        {p.stack.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <div className="inc-door__foot">
        <span className={`inc-door__lock ${p.link ? 'is-live' : ''}`} aria-hidden="true"><i /></span>
        <span className="inc-door__expand" aria-hidden="true">Open file</span>
        {p.link ? (
          <a className="inc-cbtn inc-cbtn--sm" href={p.link} target="_blank" rel="noreferrer" aria-label={`Open ${p.title}`}>
            Visit <span aria-hidden="true">↗</span>
          </a>
        ) : (
          <span className="inc-door__locked">Do not disturb</span>
        )}
      </div>
    </article>
    <AnimatePresence>
      {open && <Room p={p} i={i} tone={tone(p)} onClose={() => setOpen(false)} />}
    </AnimatePresence>
    </>
  );
}

export function Hallway3() {
  const { reduced } = useDream();
  const wide = useMedia('(min-width: 900px)') && !reduced;
  const runRef = useRef(null);
  const stackRef = useRef(null);
  const trackRef = useRef(null);
  const [dims, setDims] = useState({ max: 0, h: 0 });

  useLayoutEffect(() => {
    if (!wide) return undefined;
    const measure = () => {
      const t = trackRef.current;
      if (!t) return;
      const max = Math.max(0, t.scrollWidth - window.innerWidth);
      setDims({ max, h: max + window.innerHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(trackRef.current);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [wide]);

  const { scrollYProgress: p } = useScroll({ target: wide ? runRef : stackRef, offset: wide ? ['start start', 'end end'] : ['start end', 'end start'] });
  const x = useTransform(p, (v) => -v * dims.max);
  const sway = useTransform(p, (v) => Math.sin(v * Math.PI * 6) * 1.2);

  const intro = (
    <div className="inc-hall__intro">
      <LevelTag slug="Int. Hotel corridor — night" n="02" name="The corridor" factor="400" />
      <Label>Projects</Label>
      <Chars text="Selected work." className="inc-h2" />
      <p className="inc-lede">
        A mix of AvlokAI products, small tools, playgrounds and cybersecurity labs. Client projects are anonymised or
        omitted; everything behind these doors is mine to talk about. Open any door for the full file.
      </p>
      <dl className="inc-plaques inc-plaques--stack">
        {projMeta.map((m) => (
          <div key={m.label} className="inc-plaque">
            <dt>{m.label}</dt>
            <dd>{m.value}</dd>
          </div>
        ))}
      </dl>
      {wide && <Hand>keep scrolling. gravity is about to turn the hallway over.</Hand>}
    </div>
  );

  if (!wide) {
    return (
      <section id="inc-hall" ref={stackRef} className="inc-scene inc-hall inc-hall--stack" aria-label="The corridor — projects">
        <div className="inc-hall__bg" aria-hidden="true">
          <Hallway progress={p} reduced={reduced} />
        </div>
        <div className="inc-wrap">
          {intro}
          <div className="inc-hall__list">
            {projects.map((pr, i) => (
              <Pop key={pr.title} delay={(i % 2) * 80}>
                <Door p={pr} i={i} />
              </Pop>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="inc-hall" className="inc-scene inc-hall" aria-label="The corridor — projects">
      <div ref={runRef} className="inc-hall__run" style={{ height: dims.h || '400vh' }}>
        <div className="inc-hall__stage">
          <Hallway progress={p} className="inc-hall__gl" />
          <div className="inc-hall__vignette" aria-hidden="true" />
          <motion.div ref={trackRef} className="inc-hall__track" style={{ x, rotate: sway }}>
            {intro}
            {projects.map((pr, i) => (
              <Door key={pr.title} p={pr} i={i} />
            ))}
            <div className="inc-hall__end" aria-hidden="true">
              <span className="inc-hall__end-k">End of the corridor</span>
              <span className="inc-paren">(the stairwell only goes one way from here. down.)</span>
            </div>
          </motion.div>
          <div className="inc-hall__hud" aria-hidden="true">
            <span>
              Room <Live value={p} format={(v) => String(Math.min(projects.length, Math.max(1, Math.round(v * (projects.length - 1)) + 1)) + 200)} />
            </span>
            <span>Roll <Live value={p} format={(v) => `${pad(Math.round(v * 360) % 360)}°`} /></span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================== FORTRESS */
/* Ridge lines for the mountains: three layers, back to front, each lighter
   with distance. No outlines; atmosphere does the work. */
function Peaks() {
  const ridges = useMemo(() => {
    const r = rng(31);
    return [0, 1, 2].map((layer) => {
      const base = 300 - layer * 60;
      const amp = 170 - layer * 40;
      let d = `M0 400 L0 ${base}`;
      for (let x = 0; x <= 1600; x += 40 + r() * 70) {
        d += ` L${x.toFixed(0)} ${(base - r() * amp).toFixed(0)}`;
      }
      return `${d} L1600 ${base} L1600 400 Z`;
    });
  }, []);
  return (
    <svg className="inc-peaks" viewBox="0 0 1600 400" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="inc-pk0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9d4dd" /><stop offset="1" stopColor="#9aabb9" /></linearGradient>
        <linearGradient id="inc-pk1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e9eef2" /><stop offset=".5" stopColor="#a9b8c4" /><stop offset="1" stopColor="#7d8f9e" /></linearGradient>
        <linearGradient id="inc-pk2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f5f8fa" /><stop offset=".4" stopColor="#c4d0d9" /><stop offset="1" stopColor="#dde5eb" /></linearGradient>
        <linearGradient id="inc-pkfog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dfe7ed" stopOpacity="0" /><stop offset="1" stopColor="#e6edf2" stopOpacity=".9" /></linearGradient>
      </defs>
      {ridges.map((d, i) => (
        <g key={i}>
          <path d={d} fill={`url(#inc-pk${i})`} />
          {i < 2 && <rect x="0" y="120" width="1600" height="280" fill="url(#inc-pkfog)" />}
        </g>
      ))}
    </svg>
  );
}

const BOLTS = 16;
function SteelDoor({ wheel }) {
  return (
    <div className="inc-steel">
      <div className="inc-steel__face">
        {Array.from({ length: BOLTS }, (_, i) => (
          <span key={i} className="inc-steel__bolt" style={{ '--a': `${(i / BOLTS) * 360}deg` }} />
        ))}
        <div className="inc-steel__plate">
          <span>Level 3 · Secure</span>
        </div>
        <motion.div className="inc-steel__wheel" style={{ rotate: wheel }}>
          <span /><span /><span />
          <i />
        </motion.div>
      </div>
    </div>
  );
}

export function Fortress3() {
  const vaultRef = useRef(null);
  const { reduced } = useDream();
  const { scrollYProgress: p } = useScroll({ target: vaultRef, offset: ['start 85%', 'center 45%'] });
  const wheel = useT(reduced, p, [0, 0.55], [0, 540], 540);
  const door = useT(reduced, p, [0.5, 1], [0, -104], -104);
  const glow = useT(reduced, p, [0.55, 1], [0, 1], 1);

  return (
    <section id="inc-l3" className="inc-scene inc-l3" aria-label="Level 3, the fortress — highlights and training">
      <Weather kind="snow" />
      <div className="inc-l3__fog" aria-hidden="true" />
      <div className="inc-l3__peaks" aria-hidden="true">
        <PeaksGL still={reduced} className="inc-l3__gl" />
        <Peaks />
      </div>
      <div className="inc-wrap">
        <LevelTag slug="Ext. Mountain fortress — day — snow" n="03" name="The fortress" factor="8,000" />
        <Label>Highlights · 2026</Label>
        <Chars text="The vault." className="inc-h2" />
        <Hand>whatever sits in the vault at the bottom is the idea that sticks.</Hand>

        <div className="inc-vault" ref={vaultRef}>
          <div className="inc-vault__inside">
            <motion.div className="inc-vault__light" style={{ opacity: glow }} aria-hidden="true" />
            <h3 className="inc-vault__title">Highlights</h3>
            <ol className="inc-vault__list">
              {achievements.map((a, i) => (
                <li key={a}>
                  <span className="inc-vault__n" aria-hidden="true">{pad(i + 1)}</span>
                  {a}
                </li>
              ))}
            </ol>
          </div>
          <motion.div className="inc-vault__door" style={{ rotateY: door }} aria-hidden="true">
            <SteelDoor wheel={wheel} />
          </motion.div>
        </div>

        <div className="inc-group">
          <div className="inc-group__head">
            <h3 className="inc-h3">Training</h3>
            <span className="inc-mono">Clearance · issued</span>
          </div>
          <div className="inc-tickets">
            {training.map((t, i) => (
              <Pop key={t.title} className="inc-ticket" delay={i * 120}>
                <span className="inc-ticket__stub" aria-hidden="true">
                  <b>Access</b>
                  <span>{pad(i + 1)}</span>
                </span>
                <span className="inc-ticket__body">
                  <span className="inc-mono">{t.period}</span>
                  <span className="inc-ticket__title">{t.title}</span>
                  <span className="inc-ticket__org">{t.org}</span>
                  <span className="inc-ticket__detail">{t.detail}</span>
                </span>
              </Pop>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ================================================================= LIMBO */
const contactMeta = [
  { label: 'Reply time', value: 'Within one working day' },
  { label: 'Based', value: `${profile.location} · IST` },
  { label: 'Open to', value: 'Automation builds · Security reviews' },
];

const nextSteps = [
  { step: '01', title: 'You send the mess', body: 'The process, the spreadsheet, the inbox. Rough notes are fine.' },
  { step: '02', title: 'I reply with a read', body: 'What is worth automating, what is not, and roughly what it takes.' },
  { step: '03', title: 'We scope it', body: 'A short call, then a fixed scope with a delivery date attached.' },
];

function handleSubmit(e) {
  e.preventDefault();
  const f = e.currentTarget;
  const name = f.name_field.value.trim();
  const email = f.email.value.trim();
  const subject = f.subject.value.trim() || `Inbound from ${name || 'portfolio'}`;
  const message = f.message.value.trim();
  const body = `${message}\n\n- ${name}\n${email}`;
  const to = profile.emailPrimary;
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  window.open(gmailUrl, '_blank', 'noopener,noreferrer');
}

/* An isometric flight of stairs that climbs forever: the whole flight slides
   down exactly one step per loop, so it never arrives and never runs out. */
const ISO = { s: 16, r: 0.55, w: 3 };
function isoPt(x, y, z) {
  const { s } = ISO;
  return `${(168 + (x - y) * 0.866 * s).toFixed(1)},${(112 + (x + y) * 0.5 * s - z * s).toFixed(1)}`;
}
function EndlessStairs() {
  const { r, w } = ISO;
  const steps = [];
  for (let i = 11; i >= -2; i -= 1) {
    const x0 = -(i + 1);
    const x1 = -i;
    const z = (i + 1) * r;
    const zb = i * r;
    steps.push(
      <g key={i}>
        <polygon className="inc-endless__side" points={[isoPt(x0, w, -4), isoPt(x1, w, -4), isoPt(x1, w, z), isoPt(x0, w, z)].join(' ')} />
        <polygon className="inc-endless__riser" points={[isoPt(x1, 0, zb), isoPt(x1, w, zb), isoPt(x1, w, z), isoPt(x1, 0, z)].join(' ')} />
        <polygon className="inc-endless__tread" points={[isoPt(x0, 0, z), isoPt(x1, 0, z), isoPt(x1, w, z), isoPt(x0, w, z)].join(' ')} />
      </g>,
    );
  }
  return (
    <svg className="inc-endless" viewBox="0 0 220 150" aria-hidden="true">
      <defs>
        <clipPath id="inc-stair-clip"><rect x="0" y="0" width="220" height="150" /></clipPath>
        <linearGradient id="inc-stair-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".25" stopColor="#fff" stopOpacity="1" />
          <stop offset=".8" stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="inc-stair-mask"><rect width="220" height="150" fill="url(#inc-stair-fade)" /></mask>
      </defs>
      <g clipPath="url(#inc-stair-clip)" mask="url(#inc-stair-mask)">
        <g className="inc-endless__steps" style={{ '--dx': `${(0.866 * ISO.s).toFixed(2)}px`, '--dy': `${(0.5 * ISO.s + r * ISO.s).toFixed(2)}px` }}>
          {steps}
        </g>
      </g>
    </svg>
  );
}

function Crumble({ side }) {
  const bits = useMemo(() => {
    const r = rng(side === 'l' ? 5 : 9);
    return Array.from({ length: 14 }, () => ({ x: r() * 100, s: 3 + r() * 9, d: r() * 6, t: 5 + r() * 4 }));
  }, [side]);
  return bits.map((b, i) => (
    <span key={i} className="inc-crumb" style={{ left: `${b.x}%`, width: b.s, height: b.s * 0.7, animationDelay: `${b.d}s`, animationDuration: `${b.t}s` }} />
  ));
}

export function Limbo() {
  const ref = useRef(null);
  const { reduced } = useDream();
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const cliffL = useT(reduced, p, [0, 1], [60, 220], 120);
  const cliffR = useT(reduced, p, [0, 1], [120, 260], 160);
  const tiltL = useT(reduced, p, [0, 1], [-1, -6], -3);
  const tiltR = useT(reduced, p, [0, 1], [2, 8], 4);
  const LIMBO = ['#6f8587', '#647b7e', '#7a8f90'];

  return (
    <section id="inc-limbo" ref={ref} className="inc-scene inc-limbo" aria-label="Limbo — contact">
      <div className="inc-limbo__sky" aria-hidden="true" />
      <div className="inc-limbo__sun" aria-hidden="true" />
      <div className="inc-limbo__glwrap" aria-hidden="true">
        <LimboGL progress={p} reduced={reduced} className="inc-limbo__gl" />
      </div>
      <motion.div className="inc-limbo__cliff inc-limbo__cliff--l" style={{ y: cliffL, rotate: tiltL }} aria-hidden="true">
        <Skyline seed={41} width={700} height={620} crumble palette={LIMBO} lit="#e6d2ab" unlit="#4d6366" litChance={0.06} stroke="none" />
        <Crumble side="l" />
      </motion.div>
      <motion.div className="inc-limbo__cliff inc-limbo__cliff--r" style={{ y: cliffR, rotate: tiltR }} aria-hidden="true">
        <Skyline seed={77} width={700} height={620} crumble palette={LIMBO} lit="#e6d2ab" unlit="#4d6366" litChance={0.06} stroke="none" />
        <Crumble side="r" />
      </motion.div>

      <div className="inc-wrap inc-limbo__wrap">
        <LevelTag slug="Ext. Limbo — shoreline — dusk" n="∞" name="Limbo" factor="∞" />
        <Label>Contact</Label>
        <Chars text="Let's talk." className="inc-h2 inc-h2--giant" />
        <p className="inc-lede">
          Tell me what's slowing your team down. Manual ops, fragile spreadsheets, an inbox you can't keep up with. I'll
          tell you whether it's worth automating.
        </p>
        <dl className="inc-msgs">
          {contactMeta.map((m, i) => (
            <Pop key={m.label} className="inc-msg" delay={i * 100}>
              <dt>{m.label}</dt>
              <dd>{m.value}</dd>
            </Pop>
          ))}
        </dl>

        <div className="inc-limbo__grid">
          <div className="inc-limbo__left">
            <ul className="inc-ashore">
              <li>
                <span className="inc-ashore__k">Email</span>
                <a href={`mailto:${profile.emailPrimary}`}>{profile.emailPrimary}</a>
                <span className="inc-ashore__or">
                  Or <a href={`mailto:${profile.emailFallback}`}>{profile.emailFallback}</a>
                </span>
              </li>
              <li>
                <span className="inc-ashore__k">Phone</span>
                <a href={`tel:${profile.phone.replace(/\s+/g, '')}`}>{profile.phone}</a>
              </li>
              <li>
                <span className="inc-ashore__k">Location</span>
                <span>{profile.location}</span>
              </li>
            </ul>
            <div className="inc-buoys">
              <a className="inc-cbtn inc-cbtn--sm" href={profile.socials.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
              <a className="inc-cbtn inc-cbtn--sm" href={profile.socials.github} target="_blank" rel="noreferrer">GitHub</a>
              <a className="inc-cbtn inc-cbtn--sm" href={profile.socials.website} target="_blank" rel="noreferrer">AvlokAI</a>
            </div>

            <div className="inc-stairs">
              <div className="inc-stairs__head">
                <p className="inc-stairs__title">What happens next</p>
                <EndlessStairs />
              </div>
              <ol>
                {nextSteps.map((s, i) => (
                  <Pop as="li" key={s.step} className="inc-stair" delay={i * 120}>
                    <span className="inc-stair__n">{s.step}</span>
                    <span>
                      <b>{s.title}</b>
                      <span>{s.body}</span>
                    </span>
                  </Pop>
                ))}
              </ol>
              <Hand>a staircase that only goes up. impossible, but it gets you there.</Hand>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="inc-postcard">
            <div className="inc-postcard__top" aria-hidden="true">
              <span className="inc-postcard__air">Message from limbo</span>
              <span className="inc-postcard__ref">Ref · {profile.name.split(' ').map((w) => w[0]).join('')}-∞</span>
            </div>
            <p className="inc-postcard__lead">Plant an idea</p>
            <div className="inc-postcard__row">
              <label>
                <span className="inc-postcard__k">Name</span>
                <input name="name_field" placeholder="Your name" required />
              </label>
              <label>
                <span className="inc-postcard__k">Email</span>
                <input name="email" type="email" placeholder="you@firm.in" required />
              </label>
            </div>
            <label>
              <span className="inc-postcard__k">Subject</span>
              <input name="subject" placeholder="What is this about" />
            </label>
            <label>
              <span className="inc-postcard__k">Message</span>
              <textarea name="message" rows={7} placeholder="What are you trying to automate, ship, or secure?" required />
            </label>
            <button type="submit" className="inc-cbtn inc-cbtn--solid">
              Send message <span aria-hidden="true">→</span>
            </button>
          </form>
        </div>
      </div>

      <div className="inc-limbo__sea" aria-hidden="true">
        <span className="inc-limbo__swell" />
        <span className="inc-limbo__swell inc-limbo__swell--b" />
      </div>
    </section>
  );
}

/* ================================================================== KICK */
/* The synchronised kick. Every level is a track; one cue runs across all of
   them; the kicks line up on the same beat so everyone wakes together. */
const tracks = [
  { lvl: 'Level 03', place: 'Fortress', kick: 'The charges blow' },
  { lvl: 'Level 02', place: 'Hotel', kick: 'The elevator drops' },
  { lvl: 'Level 01', place: 'City', kick: 'The van hits the water' },
  { lvl: 'Reality', place: 'Flight', kick: 'Wake before landing' },
];
const KICK_AT = 0.72;

function KickTrack({ t, i, p }) {
  const fill = useTransform(p, (v) => Math.max(0, Math.min(1, v)));
  const [hit, setHit] = useState(false);
  useMotionValueEvent(p, 'change', (v) => setHit(v >= KICK_AT));
  return (
    <li className={`inc-track ${hit ? 'is-hit' : ''}`} style={{ '--i': i }}>
      <span className="inc-track__lvl">
        <b>{t.lvl}</b>
        {t.place}
      </span>
      <span className="inc-track__lane">
        <motion.span className="inc-track__fill" style={{ scaleX: fill }} />
        <span className="inc-track__kick" style={{ left: `${KICK_AT * 100}%` }}>
          <span className="inc-track__label">{t.kick}</span>
        </span>
      </span>
    </li>
  );
}

const featured = projects.filter((p) => p.featured);
const pageTarget = { '/': 'real', '/about': 'l1', '/skills': 'l2', '/projects': 'hall', '/contact': 'limbo' };

export function Kick() {
  const seqRef = useRef(null);
  const { go, reduced } = useDream();
  const { toggleFun } = useMode();
  const wake = useWake(toggleFun);
  const { scrollYProgress: p } = useScroll({ target: seqRef, offset: ['start 85%', 'end 35%'] });
  const head = useTransform(p, (v) => `${Math.min(1, v) * 100}%`);
  const one = useMotionValue(1);
  const prog = reduced ? one : p;

  const rewind = () => {
    document.documentElement.classList.add('inc-rewinding');
    go('real', { duration: 2.6 });
    setTimeout(() => document.documentElement.classList.remove('inc-rewinding'), 2700);
  };

  return (
    <footer id="inc-kick" className="inc-scene inc-kick" aria-label="The kick — footer">
      <div className="inc-wrap">
        <LevelTag slug="Int. Van — falling — slow motion" n="↑" name="The kick" />
        <Chars text="The kick." className="inc-h2" />
        <p className="inc-lede">
          Every level wakes on the same beat. When you're ready, wake up into the plain site, or go back under for
          another round.
        </p>

        <div className="inc-seq" ref={seqRef}>
          <div className="inc-seq__cue">
            <span>Music cue</span>
            <span className="inc-seq__wave" aria-hidden="true">{Array.from({ length: 48 }, (_, i) => <i key={i} style={{ '--h': `${20 + Math.abs(Math.sin(i * 1.7)) * 80}%` }} />)}</span>
          </div>
          <ol className="inc-tracks">
            {tracks.map((t, i) => (
              <KickTrack key={t.lvl} t={t} i={i} p={prog} />
            ))}
          </ol>
          {!reduced && (
            <div className="inc-seq__overlay" aria-hidden="true">
              <motion.span className="inc-seq__head" style={{ left: head }} />
            </div>
          )}
          <p className="inc-seq__note">Synchronised · all levels · one beat</p>
        </div>

        <div className="inc-actions">
          <button type="button" className="inc-cbtn inc-cbtn--solid" onClick={wake}>
            Wake up <span aria-hidden="true">⏏</span>
          </button>
          <button type="button" className="inc-cbtn" onClick={rewind}>
            Go back under <span aria-hidden="true">↺</span>
          </button>
        </div>

        <div className="inc-foot">
          <div>
            <p className="inc-foot__name">{profile.name}</p>
            <p className="inc-foot__tag">{profile.tagline}</p>
          </div>
          <nav aria-label="Pages">
            <p className="inc-foot__k">Pages</p>
            <ul>
              {navLinks.map((l) => (
                <li key={l.to}>
                  <button type="button" onClick={() => go(pageTarget[l.to])}>{l.label}</button>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <p className="inc-foot__k">Products</p>
            <ul>
              {featured.map((pr) => (
                <li key={pr.title}>
                  <a href={pr.link} target="_blank" rel="noreferrer">{pr.title}</a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="inc-foot__k">Elsewhere</p>
            <ul>
              <li><a href={`mailto:${profile.emailPrimary}`}>{profile.emailPrimary}</a></li>
              <li><a href={profile.socials.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
              <li><a href={profile.socials.github} target="_blank" rel="noreferrer">GitHub</a></li>
            </ul>
          </div>
        </div>

        <div className="inc-ending">
          <div className="inc-ending__stage" aria-hidden="true">
            <TotemGL mode="ending" />
            <div className="inc-ending__cut"><span>Cut to black</span></div>
          </div>
          <div className="inc-ending__credits">
            <p className="inc-ending__k">Written, directed and built by</p>
            <p className="inc-ending__name">{profile.name}</p>
            <div className="inc-ending__legal">
              <p>© {new Date().getFullYear()} {profile.name}. All rights reserved.</p>
              <p className="inc-mono">{profile.role} · {profile.location}</p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
