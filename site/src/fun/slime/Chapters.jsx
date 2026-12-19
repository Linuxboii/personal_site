import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useScroll, useTransform, useMotionValueEvent } from 'framer-motion';
import { profile, facts, services, skills, projects, education, training, achievements } from '../../data.js';
import { useT, useMedia, Reveal, Words, FunSwitch } from '../kit.jsx';
import SlimeGL from './SlimeGL.jsx';
import CaveGL from './CaveGL.jsx';
import { Crystal, DragonEye, PrisonSeal, Mask, Octagram, Herb, rng } from './art.jsx';

/* The chapters of the Slime cut, in reading order. Each one carries the
   facts of a page from the minimalist site; the story is the arrangement.

     Sealed Cave  → home hero, facts           (S1: Predator, Veldora, a shared surname)
     Status       → about, education           (Shizu's mask; records of a previous life)
     Naming       → services, working rules    (S1: naming costs magicules; the town's first rules)
     Predator     → skills                     (S2: Great Sage becomes Raphael)
     Labyrinth    → every project, as floors   (S3: Ramiris's labyrinth, Veldora on the last floor)
     Harvest      → highlights, training       (S2: the Harvest Festival)
     Walpurgis    → contact                    (S2: the invitation to the eight)
     Founding     → footer, the way out        (S3: the founding festival) */

/* Great Sage's voice: 《Notice》, 《Report》, 《Answer》. The cut's one signature. */
export function Sage({ kind = 'Notice', children, className = '', as: Tag = 'div' }) {
  return (
    <Tag className={`slm-sage ${className}`}>
      <span className="slm-sage__k">《{kind}》</span>
      <span className="slm-sage__t">{children}</span>
    </Tag>
  );
}

function Kicker({ arc, children }) {
  return (
    <p className="slm-kicker">
      <span className="slm-kicker__arc">{arc}</span>
      <span className="slm-kicker__rule" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/* ============================================================ SEALED CAVE */
export function Cave({ go, reduced }) {
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  const copyOp = useT(reduced, p, [0, 0.1, 0.17], [1, 1, 0], 1);
  const copyY = useT(reduced, p, [0, 0.17], [0, -48], 0);
  const slimeX = useT(reduced, p, [0, 0.18], ['22vw', '0vw'], '0vw');
  const slimeS = useT(reduced, p, [0, 0.18, 0.86, 1], [1, 1.12, 1.12, 1.3], 1);
  const far = useT(reduced, p, [0, 1], [0, -80], 0);
  const near = useT(reduced, p, [0, 1], [0, -260], 0);

  const b1 = useT(reduced, p, [0.17, 0.22, 0.33, 0.37], [0, 1, 1, 0], 0);
  const herbK = useT(reduced, p, [0.2, 0.34], [0, 1], 1);
  const b2 = useT(reduced, p, [0.37, 0.42, 0.56, 0.6], [0, 1, 1, 0], 0);
  const lid = useT(reduced, p, [0.36, 0.46, 0.8, 0.86], [0.02, 1, 1, 0.02], 1);
  const eyeOp = useT(reduced, p, [0.34, 0.4, 0.82, 0.88], [0, 1, 1, 0], 0);
  const b3 = useT(reduced, p, [0.6, 0.64, 0.76, 0.8], [0, 1, 1, 0], 0);
  const b4 = useT(reduced, p, [0.82, 0.88, 1], [0, 1, 1], 0);
  const sealS = useT(reduced, p, [0.3, 0.42, 0.8, 0.92], [0.7, 1, 1, 0.05], 1);
  const sealOp = useT(reduced, p, [0.3, 0.42, 0.86, 0.92], [0, 0.55, 0.55, 0], 0);
  const sealR = useT(reduced, p, [0, 1], [0, 140], 0);
  const factsOp = useT(reduced, p, [0, 0.12, 0.17], [1, 1, 0], 1);

  const herbX = useTransform(herbK, (k) => `${(1 - k) * -28}vw`);
  const herbY = useTransform(herbK, (k) => `${(1 - k) * 10 - Math.sin(k * Math.PI) * 14}vh`);
  const herbO = useTransform(herbK, [0, 0.9, 1], [1, 1, 0]);

  const crystals = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: 16 }, (_, i) => ({
      x: (i / 16) * 100 + r() * 4,
      h: 70 + r() * 190,
      tilt: (r() - 0.5) * 24,
      tone: Math.floor(r() * 3),
      near: i % 3 === 0 && (i < 4 || i > 11),
    }));
  }, []);

  // Once the hero has faded, take its buttons out of the tab order too.
  const [heroGone, setHeroGone] = useState(false);
  useMotionValueEvent(p, 'change', (v) => setHeroGone(!reduced && v > 0.17));

  const [first, ...rest] = profile.name.split(' ');

  return (
    <section id="slm-cave" ref={ref} className={`slm-ch slm-cave ${reduced ? 'is-still' : ''}`} aria-label="The sealed cave — home">
      <div className="slm-cave__stage">
        <CaveGL progress={p} reduced={reduced} />
        <motion.div className="slm-cave__layer slm-cave__layer--far" style={{ y: far }} aria-hidden="true">
          {crystals.filter((c) => !c.near).map((c, i) => (
            <span key={i} style={{ left: `${c.x}%` }}><Crystal h={c.h * 0.7} tilt={c.tilt} tone={c.tone} /></span>
          ))}
        </motion.div>

        <motion.div className="slm-cave__eye" style={{ opacity: eyeOp }} aria-hidden="true">
          <motion.div style={{ scaleY: lid }}><DragonEye /></motion.div>
        </motion.div>
        <motion.div className="slm-cave__seal" style={{ opacity: sealOp, scale: sealS, rotate: sealR }} aria-hidden="true">
          <PrisonSeal />
        </motion.div>

        <motion.div className="slm-cave__slime" style={{ x: slimeX, scale: slimeS }} aria-hidden="true">
          <SlimeGL still={reduced} />
        </motion.div>
        <motion.div className="slm-cave__herb" style={{ x: herbX, y: herbY, opacity: herbO }} aria-hidden="true">
          <Herb />
        </motion.div>

        <motion.div className="slm-cave__layer slm-cave__layer--near" style={{ y: near }} aria-hidden="true">
          {crystals.filter((c) => c.near).map((c, i) => (
            <span key={i} style={{ left: `${c.x}%` }}><Crystal h={c.h * 1.3} tilt={c.tilt} tone={2} /></span>
          ))}
        </motion.div>

        <motion.div className="slm-cave__copy" style={{ opacity: copyOp, y: copyY, visibility: heroGone ? 'hidden' : 'visible' }}>
          <Kicker arc="Season 1">The sealed cave</Kicker>
          <h1 className="slm-cave__name">
            <span>{first}</span> <span>{rest.join(' ')}</span>
          </h1>
          <p className="slm-cave__role">{profile.role} · {profile.tagline}</p>
          <p className="slm-cave__pitch">{profile.pitch}</p>
          <div className="slm-actions">
            <button type="button" className="slm-btn slm-btn--solid" onClick={() => go('labyrinth')}>Enter the labyrinth</button>
            <button type="button" className="slm-btn" onClick={() => go('walpurgis')}>Get in touch</button>
          </div>
        </motion.div>

        <motion.div className="slm-cave__beat" style={{ opacity: b1 }} aria-hidden="true">
          <Sage kind="Notice">Unique skill “Predator” acquired. A Hipokute herb has been absorbed and analysed.</Sage>
        </motion.div>
        <motion.div className="slm-cave__beat slm-cave__beat--mid" style={{ opacity: b2 }} aria-hidden="true">
          <p className="slm-voice">“Kuahahaha. So, little one, you can see me.”</p>
          <p className="slm-caption">Storm Dragon Veldora · three hundred years inside the Infinity Prison</p>
        </motion.div>
        <motion.div className="slm-cave__beat slm-cave__beat--mid" style={{ opacity: b3 }} aria-hidden="true">
          <Sage kind="Report">Surnames exchanged. The dragon is a Tempest now, and so are you.</Sage>
        </motion.div>
        <motion.div className="slm-cave__beat slm-cave__beat--low" style={{ opacity: b4 }} aria-hidden="true">
          <Sage kind="Report">Predator has stored the dragon, prison and all. The cave is quiet. Time to build a town.</Sage>
        </motion.div>

        <motion.dl className="slm-cave__facts" style={{ opacity: factsOp, visibility: heroGone ? 'hidden' : 'visible' }}>
          {facts.map((f) => (
            <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>
          ))}
        </motion.dl>
        <button type="button" className="slm-cue" onClick={() => go('status')}>
          <span>Scroll to wake</span><span className="slm-cue__line" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

/* ================================================================= STATUS */
export function Status() {
  return (
    <section id="slm-status" className="slm-ch slm-status" aria-label="Status — about and education">
      <div className="slm-wrap">
        <Kicker arc="Status">Who woke up in the cave</Kicker>
        <Words text="Name, race, title. The usual window." className="slm-h2" />
        <div className="slm-status__grid">
          <Reveal className="slm-window">
            <p className="slm-window__bar"><span>Status</span><span className="slm-window__dots" aria-hidden="true"><i /><i /><i /></span></p>
            <dl className="slm-window__dl">
              <div><dt>Name</dt><dd>{profile.name}</dd></div>
              <div><dt>Race</dt><dd>Human</dd></div>
              <div><dt>Title</dt><dd>{profile.role}</dd></div>
              {facts.map((f) => (
                <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>
              ))}
            </dl>
            <p className="slm-window__pitch">{profile.pitch}</p>
          </Reveal>
          <div className="slm-status__side">
            <Reveal className="slm-mask-card" delay={120}>
              <Mask />
              <p>Shizu’s mask. Some things you inherit from the people who taught you; the rest you earn in the cave.</p>
            </Reveal>
            <Reveal as="h3" className="slm-h3" delay={160}>Records from the previous world</Reveal>
            <ol className="slm-records">
              {education.map((e, i) => (
                <Reveal as="li" key={e.title} delay={200 + i * 80}>
                  <span className="slm-records__when">{e.period}</span>
                  <span className="slm-records__what">{e.title}</span>
                  <span className="slm-records__where">{e.org}</span>
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ================================================================= NAMING */
/* Naming a monster costs the namer magicules. Name too many in one night
   and you fall into low-power sleep for three days. Ask Rigurd. */
const CHARTER = [
  { t: 'Survey the forest first', b: 'Every engagement starts with a process map of how the firm actually works, drawn in week one, before a line of code.' },
  { t: 'The town belongs to its people', b: "Everything is deployed into the client's own accounts and API keys. The firm owns the build, the data and the keys." },
  { t: 'Sign the treaty in writing', b: 'Fixed price against a written scope. Milestone billing: scope, build, handover. An optional monthly retainer after handover.' },
  { t: 'Never march on a festival day', b: 'No go-lives in the run-up to GST, TDS or ITR due dates. Changes land when the practice can absorb them.' },
  { t: 'Great Sage cites; it never guesses', b: 'Assistants cite the exact passage they answered from. Anything uncertain goes to a partner instead of becoming a guess.' },
  { t: 'Do not harm the humans', b: 'Logged, documented, security-reviewed and handed over. Official WhatsApp API only, opt-outs honoured, no bulk spam.' },
];

function NamedCard({ s, i, p, reduced }) {
  const start = 0.12 + i * 0.22;
  const k = useT(reduced, p, [start, start + 0.12], [0, 1], 1);
  const y = useTransform(k, [0, 1], [28, 0]);
  const blur = useTransform(k, (v) => `blur(${((1 - v) * 6).toFixed(2)}px)`);
  const line = useTransform(k, [0, 1], [0, 1]);
  return (
    <motion.li className="slm-named" style={{ y }}>
      <span className="slm-named__n">Named · {['I', 'II', 'III'][i]}</span>
      <motion.h3 className="slm-named__t" style={{ filter: blur, opacity: k }}>{s.title}</motion.h3>
      <motion.span className="slm-named__rule" style={{ scaleX: line }} aria-hidden="true" />
      <p className="slm-named__b">{s.body}</p>
    </motion.li>
  );
}

export function Naming({ reduced: r }) {
  const compact = useMedia('(max-width: 820px)');
  const reduced = r || compact;
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const mana = useT(reduced, p, [0.1, 0.8], [1, 0.08], 0.08);
  // The readout ticks with scroll: write it straight into the DOM rather
  // than re-rendering the whole stage (every card in it) at each percent.
  const pctRef = useRef(null);
  useMotionValueEvent(p, 'change', (v) => {
    if (reduced || !pctRef.current) return;
    const m = Math.max(0.08, Math.min(1, 1 - ((v - 0.1) / 0.7) * 0.92));
    const t = `${Math.round(m * 100)}%`;
    if (pctRef.current.textContent !== t) pctRef.current.textContent = t;
  });
  const sleep = useT(reduced, p, [0.8, 0.86], [0, 1], 1);

  return (
    <section id="slm-naming" className={`slm-ch slm-naming ${reduced ? 'is-still' : ''}`} aria-label="Naming — services and working rules">
      <div ref={ref} className="slm-naming__track">
        <div className="slm-naming__stage">
          <div className="slm-wrap">
            <Kicker arc="Season 1">Naming</Kicker>
            <h2 className="slm-h2">A name is a promise. It costs the one who gives it.</h2>
            <ol className="slm-named-list">
              {services.map((s, i) => <NamedCard key={s.title} s={s} i={i} p={p} reduced={reduced} />)}
            </ol>
            <div className="slm-mana" hidden={reduced}>
              <span className="slm-mana__k">Magicules</span>
              <span className="slm-mana__bar" aria-hidden="true"><motion.i style={{ scaleX: mana }} /></span>
              <span className="slm-mana__v" ref={pctRef}>100%</span>
            </div>
            <motion.div style={{ opacity: sleep }}>
              <Sage kind="Warning" className="slm-naming__sleep">Magicules low. Entering low-power sleep. Rigurd will keep watch.</Sage>
            </motion.div>
          </div>
        </div>
      </div>

      <div className="slm-wrap slm-charter">
        <Kicker arc="The town">The charter</Kicker>
        <Words text="Six rules, posted at the gate of Tempest." className="slm-h2" />
        <ol className="slm-charter__list">
          {CHARTER.map((r, i) => (
            <Reveal as="li" key={r.t} className="slm-charter__item" delay={(i % 3) * 90}>
              <span className="slm-charter__n">Article {i + 1}</span>
              <h3>{r.t}</h3>
              <p>{r.b}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* =============================================================== PREDATOR */
function Morsel({ name, i, n, p, reduced, radius }) {
  const a = (i / n) * Math.PI * 2 - Math.PI / 2;
  const start = 0.1 + (i / n) * 0.42;
  const k = useT(reduced, p, [start, start + 0.08], [0, 1], 1);
  const x = useTransform(k, (v) => Math.cos(a) * radius * (1 - v) * 1.25);
  const y = useTransform(k, (v) => Math.sin(a) * radius * (1 - v) * 0.6);
  const s = useTransform(k, [0, 0.85, 1], [1, 0.6, 0.2]);
  const o = useTransform(k, [0, 0.8, 1], [1, 0.9, 0]);
  return <motion.span className="slm-morsel" style={{ x, y, scale: s, opacity: o }}><span>{name}</span></motion.span>;
}

export function Predator({ reduced }) {
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const tools = skills.tools;
  const [radius, setRadius] = useState(300);
  const [eaten, setEaten] = useState(reduced ? tools.length : 0);
  useEffect(() => {
    const r = () => setRadius(Math.min(340, window.innerWidth * 0.36));
    r();
    window.addEventListener('resize', r);
    return () => window.removeEventListener('resize', r);
  }, []);
  useMotionValueEvent(p, 'change', (v) => {
    if (reduced) return;
    let n = 0;
    tools.forEach((_, i) => { if (v >= 0.1 + (i / tools.length) * 0.42 + 0.08) n += 1; });
    setEaten(n);
  });

  const a1 = useT(reduced, p, [0, 0.06, 0.52, 0.58], [0, 1, 1, 0], 0);
  const flash = useT(reduced, p, [0.6, 0.65, 0.74], [0, 0.9, 0], 0);
  const oldN = useT(reduced, p, [0.6, 0.65], [1, 0], 0);
  const newN = useT(reduced, p, [0.65, 0.72], [0, 1], 1);
  const a2 = useT(reduced, p, [0.66, 0.72, 1], [0, 1, 1], 1);
  const glowS = useT(reduced, p, [0.58, 0.7], [1, 1.18], 1);

  return (
    <section id="slm-predator" className="slm-ch slm-predator" aria-label="Predator — skills">
      <div ref={ref} className="slm-predator__track">
        <div className="slm-predator__stage">
          <div className="slm-predator__head slm-wrap">
            <Kicker arc="Season 2">Predator</Kicker>
            <h2 className="slm-h2 slm-h2--center">Swallow it, analyse it, keep what it teaches.</h2>
          </div>
          <div className="slm-predator__ring" aria-hidden="true">
            {tools.map((t, i) => <Morsel key={t} name={t} i={i} n={tools.length} p={p} reduced={reduced} radius={radius} />)}
            <motion.div className="slm-predator__slime" style={{ scale: glowS }}><SlimeGL still={reduced} mood={eaten === tools.length ? 'happy' : 'calm'} /></motion.div>
          </div>
          <div className="slm-predator__notice">
            <motion.div style={{ opacity: a1 }}>
              <Sage kind="Report">Predation in progress. <span className="slm-num">{eaten}</span> of {tools.length} tools analysed.</Sage>
            </motion.div>
            <motion.div style={{ opacity: a2 }} className="slm-predator__evolved">
              <Sage kind="Notice">Great Sage has evolved into the Ultimate Skill Raphael, Lord of Wisdom. Predator has become Beelzebub.</Sage>
            </motion.div>
          </div>
          <motion.div className="slm-flash" style={{ opacity: flash }} aria-hidden="true" />
          <div className="slm-predator__names" aria-hidden="true">
            <span className="slm-evo"><motion.span style={{ opacity: oldN }}>Great Sage</motion.span><motion.span style={{ opacity: newN }}>Raphael</motion.span></span>
            <span className="slm-evo"><motion.span style={{ opacity: oldN }}>Predator</motion.span><motion.span style={{ opacity: newN }}>Beelzebub</motion.span></span>
          </div>
        </div>
      </div>

      <div className="slm-wrap slm-skills">
        <Reveal className="slm-skillset">
          <p className="slm-skillset__k">Ultimate skill · Raphael, Lord of Wisdom</p>
          <h3 className="slm-h3">AI and automation</h3>
          <ul>
            {skills.aiAutomation.map((s) => (
              <li key={s.name}><span>{s.name}</span><span>{s.detail}</span></li>
            ))}
          </ul>
        </Reveal>
        <Reveal className="slm-skillset" delay={120}>
          <p className="slm-skillset__k">Ultimate skill · Beelzebub, Lord of Gluttony</p>
          <h3 className="slm-h3">Cybersecurity</h3>
          <ul>
            {skills.cybersecurity.map((s) => (
              <li key={s.name}><span>{s.name}</span><span>{s.detail}</span></li>
            ))}
          </ul>
        </Reveal>
        <Reveal className="slm-skillset slm-skillset--wide" delay={200}>
          <p className="slm-skillset__k">Stored in the stomach</p>
          <p className="slm-tools">{tools.join(' · ')}</p>
        </Reveal>
      </div>
    </section>
  );
}

/* ============================================================== LABYRINTH */
function Floor({ p, n, onSeen }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) onSeen(n); }, { rootMargin: '-45% 0px -45% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [n, onSeen]);
  const floor = `B${String(n).padStart(2, '0')}`;
  const id = `slm-floor-${n}`;
  return (
    <Reveal as="li" className={`slm-floor ${p.lead ? 'slm-floor--lead' : ''} ${open ? 'is-open' : ''}`}>
      <div ref={ref}>
        <button type="button" className="slm-floor__head" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
          <span className="slm-floor__n">{floor}</span>
          <span className="slm-floor__title">{p.title}</span>
          <span className="slm-floor__short">{p.kicker || p.short}</span>
          <span className="slm-floor__meta">{[p.role, p.year].filter(Boolean).join(' · ')}</span>
          <span className="slm-floor__plus" aria-hidden="true" />
        </button>
        {p.lead && p.stats && (
          <dl className="slm-floor__stats">
            {p.stats.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
          </dl>
        )}
        <div id={id} className="slm-floor__body" hidden={!open}>
          <p>{p.summary || p.short}</p>
          {p.detail && <ul>{p.detail.map((d) => <li key={d}>{d}</li>)}</ul>}
          {p.stack && <p className="slm-floor__stack">{p.stack.join(' · ')}</p>}
          {p.link && <a className="slm-btn slm-btn--sm" href={p.link} target="_blank" rel="noreferrer">Visit {p.title} <span aria-hidden="true">↗</span></a>}
        </div>
      </div>
    </Reveal>
  );
}

export function Labyrinth() {
  const [floor, setFloor] = useState(1);
  const total = projects.length;
  return (
    <section id="slm-labyrinth" className="slm-ch slm-labyrinth" aria-label="The labyrinth — projects">
      <div className="slm-wrap">
        <Kicker arc="Season 3">Ramiris’s labyrinth</Kicker>
        <Words text="Every floor under the town is something I built." className="slm-h2" />
        <p className="slm-lede">Ramiris dug the labyrinth beneath Tempest. Each floor holds one project; open a floor to read it. Fall as far as you like.</p>
      </div>
      <div className="slm-wrap slm-labyrinth__body">
        <div className="slm-gauge" aria-hidden="true">
          <span className="slm-gauge__k">Floor</span>
          <span className="slm-gauge__v">B{String(floor).padStart(2, '0')}</span>
          <span className="slm-gauge__bar"><i style={{ transform: `scaleY(${floor / total})` }} /></span>
          <span className="slm-gauge__of">of {total}</span>
        </div>
        <ol className="slm-floors">
          {projects.map((p, i) => <Floor key={p.title} p={p} n={i + 1} onSeen={setFloor} />)}
          <Reveal as="li" className="slm-floor slm-floor--last">
            <p className="slm-floor__n">B100</p>
            <p className="slm-floor__boss">The boss room. Veldora is in there, reading manga. He asks that you knock.</p>
          </Reveal>
        </ol>
      </div>
    </section>
  );
}

/* ================================================================ HARVEST */
export function Harvest({ reduced }) {
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const light = useT(reduced, p, [0.1, 0.5], [0, 1], 1);
  const rise = useT(reduced, p, [0, 1], [80, -120], 0);
  const motes = useMemo(() => {
    const r = rng(41);
    return Array.from({ length: 22 }, () => ({ x: r() * 100, y: r() * 100, s: 2 + r() * 4, d: 6 + r() * 8, o: r() * -12 }));
  }, []);
  return (
    <section id="slm-harvest" ref={ref} className="slm-ch slm-harvest" aria-label="The harvest festival — highlights and training">
      <motion.div className="slm-harvest__light" style={{ opacity: light }} aria-hidden="true" />
      <motion.div className="slm-harvest__motes" style={{ y: rise }} aria-hidden="true">
        {motes.map((m, i) => (
          <i key={i} style={{ left: `${m.x}%`, top: `${m.y}%`, width: m.s, height: m.s, animationDuration: `${m.d}s`, animationDelay: `${m.o}s` }} />
        ))}
      </motion.div>
      <div className="slm-wrap">
        <Kicker arc="Season 2">The harvest festival</Kicker>
        <Reveal><Sage kind="Report" className="slm-sage--lg">Conditions met. The harvest festival begins. Gifts are being distributed.</Sage></Reveal>
        <Words text="What the festival gave back." className="slm-h2" />
        <ol className="slm-gifts">
          {achievements.map((a, i) => (
            <Reveal as="li" key={a} delay={i * 80}>
              <span className="slm-gifts__n">Gift {i + 1}</span>
              <span>{a}</span>
            </Reveal>
          ))}
        </ol>
        <h3 className="slm-h3 slm-harvest__h3">Training</h3>
        <ul className="slm-records slm-records--wide">
          {training.map((t, i) => (
            <Reveal as="li" key={t.title} delay={i * 100}>
              <span className="slm-records__when">{t.period}</span>
              <span className="slm-records__what">{t.title}</span>
              <span className="slm-records__where">{t.org} · {t.detail}</span>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ============================================================== WALPURGIS */
export function Walpurgis({ reduced: r }) {
  const compact = useMedia('(max-width: 720px), (max-height: 620px)');
  const reduced = r || compact;
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const flap = useT(reduced, p, [0.08, 0.3], [0, -178], -178);
  const sealO = useT(reduced, p, [0.04, 0.12], [1, 0], 0);
  const sealS = useT(reduced, p, [0.04, 0.12], [1, 1.3], 1.3);
  const letterY = useT(reduced, p, [0.2, 0.5, 0.62, 0.8], ['0%', '-52%', '-52%', '-36%'], '0%');
  const letterZ = useT(reduced, p, [0.6, 0.61], [1, 6], 6);
  const flapZ = useT(reduced, p, [0.19, 0.2], [4, 0], 0);
  const headO = useT(reduced, p, [0, 0.06, 0.2, 0.28], [1, 1, 1, 0], 1);
  const s = profile.socials;
  return (
    <section id="slm-walpurgis" className={`slm-ch slm-walpurgis ${reduced ? 'is-still' : ''}`} aria-label="Walpurgis — contact">
      <div ref={ref} className="slm-walpurgis__track">
        <div className="slm-walpurgis__stage">
          <motion.div className="slm-walpurgis__head" style={{ opacity: headO }}>
            <Kicker arc="Season 2">Walpurgis</Kicker>
            <h2 className="slm-h2 slm-h2--center">Eight seats at the table. An invitation for one more.</h2>
          </motion.div>
          <div className="slm-env">
            <div className="slm-env__back" aria-hidden="true" />
            <motion.article className="slm-letter" style={{ y: letterY, zIndex: letterZ }}>
              <p className="slm-letter__to">To whoever scrolled this far,</p>
              <p className="slm-letter__p">If you run a CA or accounting firm, or you are building something that should not leak, write to me. Ranga can carry the reply.</p>
              <ul className="slm-letter__list">
                <li><span>Write</span><a href={`mailto:${profile.emailPrimary}`}>{profile.emailPrimary}</a></li>
                <li><span>Call</span><a href={`tel:${profile.phone.replace(/\s/g, '')}`}>{profile.phone}</a></li>
                <li><span>Where</span><span>{profile.location}</span></li>
                <li><span>Elsewhere</span>
                  <span className="slm-letter__links">
                    <a href={s.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
                    <a href={s.github} target="_blank" rel="noreferrer">GitHub</a>
                    <a href={s.website} target="_blank" rel="noreferrer">AvlokAI</a>
                  </span>
                </li>
              </ul>
              <p className="slm-letter__sign">Sushanth</p>
            </motion.article>
            <div className="slm-env__front" aria-hidden="true" />
            <motion.div className="slm-env__flap" style={{ rotateX: flap, zIndex: flapZ }} aria-hidden="true">
              <motion.span className="slm-env__seal" style={{ opacity: sealO, scale: sealS }}><Octagram /></motion.span>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* =============================================================== FOUNDING */
export function Founding({ onLeave, onCook, current }) {
  return (
    <footer id="slm-founding" className="slm-ch slm-founding" aria-label="The founding festival — footer">
      <div className="slm-wrap slm-founding__inner">
        <Kicker arc="Season 3">The founding festival</Kicker>
        <Words text="The town is open. Thank you for visiting Tempest." className="slm-h2 slm-h2--center" />
        <div className="slm-founding__slime" aria-hidden="true"><SlimeGL mood="happy" /></div>
        <div className="slm-actions slm-actions--center">
          <button type="button" className="slm-btn slm-btn--solid" onClick={onLeave}>Return to the other world</button>
          <button type="button" className="slm-btn" onClick={onCook}>Taste Shion’s cooking</button>
        </div>
        <FunSwitch current={current} className="slm-switch" />
        <ul className="slm-credits">
          <li>No Gobtas were seriously harmed in the making of this site.</li>
          <li>Milim was told this counts as being friends. She agreed.</li>
          <li>© {new Date().getFullYear()} {profile.name} · Hyderabad</li>
        </ul>
      </div>
    </footer>
  );
}
